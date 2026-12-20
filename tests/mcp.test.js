import test from 'node:test'
import assert from 'node:assert/strict'
import {configuration,manualData} from '../ui/mcp-config.js'
import {highlight} from '../ui/code-tokens.js'

import {rankings,finance,chart,marketChart,paginate} from '../ui/mcp-data.js'
import tools from '../ui/mcp-tools.json' with {type:'json'}
test('client snippets preserve Windows paths and use stdio without keys',()=>{
  const exe="D:\\User's files\\工具\\Screeps PowerToys.exe"
  for(const client of ['codex','deepseek','generic']){
    const stdio=configuration(client,exe)
    assert.ok(stdio.includes(JSON.stringify(exe)))
    assert.match(stdio,/--mcp-stdio/)
    assert.doesNotMatch(stdio,/http|TOKEN|Bearer/i)
  }
  assert.deepEqual(JSON.parse(configuration('generic',exe)).mcpServers.screeps,{command:exe,args:['--mcp-stdio']})
  assert.deepEqual(JSON.parse(configuration('generic',exe,exe)).mcpServers.screeps.args,['--mcp-stdio','--data',exe])
})
test('tool schemas separate privileged operations and reject additional fields',()=>{
  assert.equal(new Set(tools.map(t=>t.name)).size,tools.length)
  assert.deepEqual(tools.filter(t=>!t.annotations.readOnlyHint).map(t=>t.name),['transfer','trade','place_order','send_message'])
  for(const spec of tools){
    assert.equal(spec.inputSchema.additionalProperties,false)
    if(!spec.annotations.readOnlyHint)assert.equal(spec._meta.source,'desktop')
    for(const k of spec.inputSchema.required)assert.ok(spec.inputSchema.properties[k])
    assert.ok(!Object.hasOwn(spec.inputSchema.properties,'session'))
  }
})
test('rank snapshots separate individual damage and room totals, including players without rooms',()=>{
  const data=rankings({tick:8,at:100,total:100,owners:[{name:'Ada',rooms:[['W1S1',8]],reserved:['E1N1'],rank:1}],
    rows:[{room:'E0N1',rank:1,damage:100,last:7,parts:[{id:1,name:'Ada',damage:25},{id:2,name:'Lin',damage:75}]}]},'user','shard0')
  assert.equal(data.players.find(p=>p.name==='Lin').share,.75)
  assert.equal(data.players.find(p=>p.name==='Ada').pvpRank,2)
  assert.equal(data.rooms[1].level,0)
  assert.equal(data.battles.find(r=>!r.player).damage,100)
  assert.equal(data.battles.find(r=>r.player==='Ada').damage,25)
})
test('MCP charts and finance keep dates, bounded output, unpriced sales and original costs',()=>{
  const history=Array.from({length:12},(_,i)=>({date:'2026-09-'+String(i+1).padStart(2,'0'),price:100+i,volume:30}))
  const data=chart({type:'energy',history},{limit:3})
  assert.equal(data.bars.length,3)
  assert.equal(data.histogram.length,3)
  assert.equal(data.bars.at(-1).close,111)
  const rows=[{day:'2026-09-02',side:'sell',change:80,profit:null},{day:'2026-09-02',side:'buy',change:-20}]
  assert.deepEqual(paginate(rows,{offset:1,limit:1}).rows,[rows[1]])
  const f=finance({rows},{days:1},true,+new Date(2026,8,2))
  assert.equal(f.daily[0].cashFlow,60)
  assert.equal(f.daily[0].unpricedSales,1)
})
test('MCP write requests use live previews and cannot post if declined or revoked',async t=>{
  const calls=[]
  globalThis.window={__TAURI__:{core:{invoke:async(cmd,args)=>{
    calls.push(cmd)
    if(cmd==='trade_preview')return {id:'ticket',quote:args.input}
    if(cmd==='trade_submit')return {status:'txConfirmed',filled:10}
    if(cmd==='read')return {id:'012345678901234567890abc',name:'Ada'}
    if(cmd==='send_message')return {ok:1}
    throw Error(cmd)
  }}}}
  globalThis.document={querySelector:()=>null}
  t.after(()=>{delete globalThis.window;delete globalThis.document})
  const {orderInput,executeTool}=await import('../ui/mcp-live.js')
  const args={resource:'energy',amount:10,home:'W1S1',destination:'E1S1'}
  const client={user:{session:1,profile:{id:'x'}},shard:'shard1',active:()=>true,approve:()=>false,verify:()=>true}
  const tx={home:args.home,resource:'energy',amount:5,side:'buy',order:'012345678901234567890abc',price:2.3}
  assert.equal(orderInput('trade',tx).op,'buyNow')
  assert.equal(orderInput('place_order',{...tx,side:'sell'}).op,'askOrder')
  assert.throws(()=>orderInput('trade',{...tx,price:1.3333}))
  await assert.rejects(executeTool(client,'transfer',args))
  await assert.rejects(executeTool({...client,approve:()=>true,verify:()=>false},'trade',tx))
  await assert.rejects(executeTool(client,'send_message',{player:'Ada',text:'Hello'}))
  assert.deepEqual(calls,['trade_preview','trade_preview','read'])
  await executeTool({...client,approve:()=>true},'place_order',tx)
  assert.deepEqual(calls.slice(-2),['trade_preview','trade_submit'])
  await assert.rejects(executeTool({...client,user:{...client.user,demo:true}},'transfer',args))
})
test('reference snapshots contain plain text and documented fields only',()=>{
  const item={id:'Test',cpu:{level:'high'},blocks:[{textContent:' example ',innerHTML:'unsafe'}],private:1}
  const data=manualData({at:10,items:new Map([['Test',item]])})
  assert.equal(data.items[0].text,'example')
  assert.equal(data.items[0].cpu,'high')
  assert.ok(!JSON.stringify(data).includes('unsafe'))
  assert.equal(data.items[0].private,undefined)
})
test('examples preserve indentation, internal newlines and long source lines',()=>{
  const text='  first\n\n'+'second '.repeat(65)+'last'
  let output=''
  highlight({textContent:' \r\n\n'+text+'\n ',querySelector:()=>null},{append:s=>{output+=s}})
  assert.equal(output,text)
})

test('MCP price charts reuse daily history and mark stale fallbacks without hiding other failures',async()=>{
  const row={type:'H',historyAt:100,history:[{date:'2026-12-12',price:2,volume:10}]}
  const blocked=async()=>{throw 'limited'}
  const cached=await marketChart(row,{},blocked,300)
  assert.equal(cached.warning,undefined)
  assert.equal(cached.bars[0].close,2)
  const stale=await marketChart(row,{},blocked,4000000)
  assert.equal(stale.historyAt,100)
  assert.equal(stale.stale,true)
  assert.equal(stale.warning,'limited')
  assert.equal((await marketChart(row,{},async()=>({...row,historyAt:4000000}),4000000)).historyAt,4000000)
  await assert.rejects(marketChart({type:'H'},{},blocked),e=>e==='limited')
  await assert.rejects(marketChart(row,{},async()=>{throw 'denied'}),e=>e==='denied')
  assert.deepEqual((await marketChart(row,{frame:'intraday'},blocked)).bars,[])
})
