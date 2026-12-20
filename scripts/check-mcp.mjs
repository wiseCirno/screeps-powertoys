// Run explicitly against a trusted local EXE and an already shared MCP directory.
// No credentials, inbox, conversation, action tools, or printing RPC payloads.
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {isAbsolute} from 'node:path'
import {parseArgs} from 'node:util'

const {values:{exe,data,extended}}=parseArgs({options:{
  exe:{type:'string'},data:{type:'string'},extended:{type:'boolean'}
}})
if(!exe||!data||!isAbsolute(exe)||!isAbsolute(data)){
  console.error('Usage: node scripts/check-mcp.mjs --exe <absolute EXE> --data <absolute MCP directory> [--extended]')
  process.exit(2)
}
const child=spawn(exe,['--mcp-stdio','--data',data],{windowsHide:true,stdio:['pipe','pipe','ignore']})
const reader=createInterface({input:child.stdout})[Symbol.asyncIterator]()
child.on('error',()=>{console.error('Cannot start MCP');process.exitCode=1})
child.stdin.on('error',()=>{process.exitCode=1})
let id=0,failures=0
const send=body=>child.stdin.write(JSON.stringify({jsonrpc:'2.0',...body})+'\n')
async function ask(method,params){
  send({id:++id,method,params})
  const timer=setTimeout(()=>child.kill(),161000)
  try{
    const {value}=await reader.next()
    const message=JSON.parse(value)
    if(message.error||message.id!==id||!message.result)throw Error()
    return message.result
  }finally{clearTimeout(timer)}
}
async function run(){
  const init=await ask('initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'powertoys-read-check',version:'1'}})
  send({method:'notifications/initialized'})
  const {tools}=await ask('tools/list',{})
  console.log('PowerToys',init.serverInfo.version,tools.length,'tools')
  const passed=new Set()
  async function check(name,args,valid){
    if(!tools.some(t=>t.name===name&&t.annotations?.readOnlyHint===true&&!t.annotations.destructiveHint))throw Error()
    const start=Date.now()
    const result=await ask('tools/call',{name,arguments:args})
    const text=result.content?.[0]?.text
    const body=result.isError?null:JSON.parse(text)
    const ok=body&&valid(body)
    if(ok)passed.add(name)
    else failures++
    const category=['Desktop connection lost','Desktop busy','Enable desktop','No snapshot','limited','incomplete',
      'network','invalid','denied','cancelled','unavailable'].find(k=>text?.startsWith(k))
    const wait=category==='limited'&&text.match(/cooldown up to (\d+)s/)?.[1]
    console.log(name,Date.now()-start+'ms',ok?'OK':category||'failed',wait?wait+'s':'',
      body?.partial?'partial':'',body?.warning?'warning':'')
    return ok?body:null
  }
  const rows=r=>Array.isArray(r.rows)
  const resource='H',limit=5,days=7
  // Consecutive RPCs on one stdio session previously failed after the first.
  for(let i=0;i<2;i++){
    await check('finance_summary',{days},v=>Array.isArray(v.daily))
    await check('market_quotes',{resource},v=>v.rows?.[0]?.type===resource)
    await check('order_book',{resource,limit},v=>rows(v.asks)&&rows(v.bids))
    await check('market_chart',{resource,limit},v=>v.resource===resource&&Array.isArray(v.bars))
    await check('ledger',{days,limit},rows)
  }
  if(extended){
    await check('market_chart',{resource,limit,frame:'dayK'},v=>v.frame==='dayK'&&Array.isArray(v.bars))
    await check('account_summary',{},v=>!!v.account)
    const rooms=await check('list_rooms',{},v=>Array.isArray(v.rooms))
    const room=rooms?.rooms.find(r=>r.home)?.name||rooms?.rooms[0]?.name
    if(room){
      await check('get_room',{room},v=>v.room?.name===room)
      await check('room_history',{room},v=>Array.isArray(v.history))
      await check('room_map',{room},v=>v.terrain?.length===2500&&Array.isArray(v.buildings))
    }else console.log('No room available for room-specific checks')
    await check('resource_stock',{resource},v=>v.inventory?.resource===resource&&Number.isFinite(v.inventory.total))
    await check('refresh_data',{section:'docs'},v=>v.entries>0)
    const id='Creep.moveTo'
    await check('search_api',{query:id},v=>v.matches?.length>0)
    await check('get_api',{id},v=>v.entry?.id===id)
    await check('api_cpu',{id},v=>v.entry?.id===id)
    await check('list_api',{prefix:'Creep.',limit},v=>v.rows?.length>0)
    const ranks=await check('room_rankings',{limit},rows)
    const player=ranks?.rows[0]?.name
    if(player){
      await check('player_rooms',{player,limit},rows)
      await check('search_players',{query:player},v=>Array.isArray(v.players))
    }
    const combat=await check('pvp_rankings',{limit},rows)
    const fighter=combat?.rows[0]?.name||player
    if(fighter)await check('player_battles',{player:fighter,limit},rows)
    await check('account_ranks',{},v=>!!v.season)
    await check('room_activity',{metric:'energyControl',limit},rows)
    await check('terminals',{limit},rows)
    await check('transport_cost',{home:'W1N1',destination:'W2N2',amount:100},v=>v.energy>0)
    await check('sale_picks',{},v=>Array.isArray(v.picks))
    await check('recipe',{resource:'OH',amount:100},v=>!!v.inputs)
  }
  console.log(passed.size,'distinct read tools passed,',failures,'failed calls')
  if(failures)process.exitCode=1
}
try{await run()}catch{
  console.error('Check MCP access, executable and stdio protocol.')
  process.exitCode=1
}finally{child.stdin.end()}
