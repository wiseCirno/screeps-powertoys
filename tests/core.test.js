import test from 'node:test'
import assert from 'node:assert/strict'
import {battleRows,rank,coordinates,series,combine,roomSnapshot,statement,topResources,sortTrades,expand} from '../ui/logic.js'
import {market,battles,overview} from '../ui/data.js'
import {initialHistory,travel} from '../ui/navigation.js'
import {messages,languages} from '../ui/i18n.js'
import {demo} from '../ui/sample.js'
import {readFileSync} from 'node:fs'

test('every language covers all static and dynamic UI labels',()=>{
  for(const [key,values] of Object.entries(messages)){
    assert.equal(values.length,Object.keys(languages).length,key)
    assert.ok(values.every(Boolean))
  }
  for(const page of ['app.js','app.jsx','preferences.jsx','components/boards.jsx','components/price-panel.jsx','components/quotes.jsx','components/territories.jsx','components/font-picker.jsx','overview.js','market.js','conflicts.js','common.js']){
    const source=readFileSync(new URL('../ui/'+page,import.meta.url),'utf8')
    for(const m of source.matchAll(/~([a-zA-Z]+)~|\bt\('([A-Za-z]+)'\)/g))assert.ok(messages[m[1]||m[2]],m[0])
  }
})
test('overview, battle replay and live room are distinct internal history entries',()=>{
  const view=h=>h.entries[h.index]
  const live=travel(initialHistory,{room:'E9N3'})
  assert.deepEqual(view(live),{page:'overview',tool:'roomsWorld',room:'E9N3',settings:null})
  const ranking=travel(live,'conflicts')
  const replay=travel(ranking,{room:'E9N3',tick:12345})
  assert.equal(view(replay).tick,12345)
  assert.equal(view(travel(replay,-1)).tool,'conflicts')
  assert.deepEqual(view(travel(replay,{room:'E9N3'})),view(live))
  assert.equal(travel(replay,{room:'E9N3',tick:-1}),replay)
  assert.equal(travel(replay,{room:'unknown'}),replay)
})
test('map grid covers all sectors and sums repeated contributors without NPCs',()=>{
  assert.equal(new Set(coordinates(122,122)).size,14884)
  const data={gameTime:22,stats:{W0S1:{pvpDamage180:[{value:1,user:'a'},{value:2,user:'a'},{value:1,user:'b'},{value:6,user:2}]}},users:{a:{username:'A'},b:{username:'B'}}}
  const [row]=rank(battleRows(data,['W0S1']))
  assert.equal(row.damage,4);assert.equal(row.parts[0].damage,3)
  assert.throws(()=>battleRows(data,['W1S1']))
})
test('room reservations and aligned time buckets are required',()=>{
  assert.throws(()=>roomSnapshot([{type:'controller',reservation:{user:'other'}}],'me',false))
  assert.throws(()=>series({}))
  assert.throws(()=>combine([{history:[{end:1}]},{history:[{end:2}]}]))
})
test('shard without owned rooms remains usable',async()=>{
  const call=async k=>({me:{id:'a'},overview:{shards:{}},time:{time:42}})[k]
  assert.deepEqual((await overview(call)).rooms,[])
})
test('map scan survives missing optional combat times',async()=>{
  const call=async k=>{
    if(k==='world')return {width:2,height:2}
    if(k==='map')return {gameTime:3,stats:{E0S0:{pvpDamage180:[{user:'a',value:9}]},W0S0:{},W0N0:{},E0N0:{}},users:{}}
    throw Error()
  }
  const s=await battles(call,()=>{})
  assert.equal(s.rows[0].last,null);assert.equal(s.total,9)
})
test('exclude trades from other shards, unknown prices are never free',()=>{
  const row={shard:'shard1',at:Date.now(),kind:'market.sell',pays:false,type:'oxidant',amount:100,change:10000}
  const db={rows:{a:row,b:{...row,shard:'shard0'}},prices:{}}
  const result=statement(db,'shard1')
  assert.equal(result.length,1)
  assert.equal(result[0].profit,null)
  assert.deepEqual(expand('oxidant',100),{O:500,energy:200})
})
test('top three and numeric sort use the whole filtered period, with nulls last',()=>{
  const rows=[['A',8],['B',9],['A',3],['C',null],['D',1]].map(([type,profit])=>({side:'sell',amount:1,type,profit,change:2}))
  assert.deepEqual(topResources(rows,'profit').map(r=>r.type),['A','B','D'])
  for(const desc of [true,false])assert.equal(sortTrades(rows,'profit',desc).at(-1).profit,null)
})
test('a repeated statement page is idempotent',async()=>{
  const item={_id:'t',type:'market.buy',date:new Date().toISOString(),change:-5,shard:'shard3',market:{amount:1,resourceType:'H'}}
  const call=async k=>({world:{width:20},ledger:{page:0,list:[item]},price:{stats:[]}})[k]
  call.shard='shard3'
  const db={rows:{},prices:{}}
  for(let i=0;i<2;i++)assert.equal((await market(call,db,()=>{})).rows.length,1)
})
test('offline sample exercises each page',()=>{
  for(const page of ['market','conflicts','overview']){
    const data=demo(page,'shard2')
    assert.ok((data.rows||data.rooms).length)
  }
})
test('opt-in archive retains only the chosen shard, drops old records and unexpected fields',async()=>{
  const {compact}=await import('../ui/archive.js')
  const now=Date.now()
  const stored=compact({rows:{a:{shard:'shard2',at:now},b:{shard:'shard3',at:now},c:{shard:'shard2',at:0}},
    prices:{},unexpected:1},'shard2',now)
  assert.deepEqual(Object.keys(stored.rows),['a'])
  assert.ok(!('unexpected' in stored))
})

test('The default theme follows the OS, retaining separate per-mode changes',async()=>{
  const {colors,defaults,validColor}=await import('../ui/theme.js')
  assert.deepEqual(colors(defaults,false),{mode:'light',accent:'#CA7554',bg:'#F8F6F1',fg:'#38342E',font:'system-ui'})
  assert.deepEqual(colors(defaults,true),{mode:'dark',accent:'#CA7554',bg:'#1E1D1B',fg:'#E8E4DC',font:'system-ui'})
  const custom={light:{bg:'invalid',font:' '},dark:{accent:'#aabbcc',font:'Consolas'}}
  const theme={...defaults,custom}
  assert.deepEqual(colors(theme,false),colors(defaults,false))
  assert.equal(colors(theme,true).accent,'#AABBCC')
  assert.equal(colors({...theme,mode:'dark'},false).font,'Consolas')
  assert.equal(validColor('#ccc;'),false)
})

test('the system font is the default in every preset, names remain searchable across locales',async()=>{
  const {fontStack,palettes,fontChoices}=await import('../ui/theme.js')
  assert.ok(Object.values(palettes).flatMap(p=>[p.dark,p.light]).every(p=>p.font==='system-ui'))
  assert.match(fontStack('system-ui'),/^system-ui,/)
  const families=[{'en-us':'SimSun','zh-cn':'宋体','zh-tw':'新宋體'},{'en-us':'SimSun'}, {'ja-jp':'テスト'},{}]
  const zh=fontChoices(families,'zh-CN'),en=fontChoices(families,'en')
  const cn=zh.find(f=>f.value==='SimSun')
  assert.equal(cn.label,'宋体')
  assert.ok(cn.names.includes('SimSun')&&cn.names.includes('新宋體'))
  assert.equal(en.find(f=>f.value==='SimSun').label,'SimSun')
  assert.equal(zh.filter(f=>f.value==='SimSun').length,1)
  assert.ok(en.some(f=>f.value==='テスト'))
})

test('a refresh keeps the previous snapshot and late data never populates a different shard',async()=>{
  let fails=false
  const invoke=async(cmd,{kind,shard})=>{
    if(fails)throw 'network'
    if(kind==='me')return {id:'test',name:'Test'}
    return kind==='time'?{time:shard==='shard2'?123:456}:{}
  }
  globalThis.window={__TAURI__:{core:{invoke}}}
  globalThis.document=Object.assign(new EventTarget(),{hidden:false,documentElement:{lang:'en'}})
  globalThis.localStorage={getItem:()=>null}
  const {mountBoard,clearAccount}=await import('../ui/app.js')
  const account={profile:{id:'test'}}
  const states=[],sync=()=>new Promise(r=>setImmediate(r))
  let active
  try{
    active=mountBoard(account,'shard2','overview',s=>states.push(s))
    assert.ok(states.at(-1).busy&&!states.at(-1).snapshot)
    active.destroy()
    active=mountBoard(account,'shard1','overview',s=>states.push(s))
    await sync()
    assert.equal(states.at(-1).snapshot.tick,456)
    assert.ok(!states.some(s=>s.snapshot?.tick===123))
    active.destroy()
    active=mountBoard(account,'shard2','overview',s=>states.push(s))
    assert.equal(states.at(-1).snapshot.tick,123)
    account.demo=true
    active.refresh()
    assert.ok(states.at(-1).busy&&states.at(-1).snapshot.tick===123)
    await sync()
    assert.equal(states.at(-1).busy,false)
    active.destroy()
    account.demo=false
    fails=true
    active=mountBoard(account,'shard3','overview',s=>states.push(s))
    await sync()
    assert.equal(states.at(-1).error,'network')
    assert.equal(states.at(-1).busy,false)
  }finally{
    active?.destroy();clearAccount()
    delete globalThis.window;delete globalThis.document;delete globalThis.localStorage
  }
})
