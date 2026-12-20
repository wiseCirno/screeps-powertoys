import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {playerMatches} from '../ui/players.js'
import {routeQuery,routeResult,applyFill,quantityLimit,discover,matchingOrders,draft,resources,samplePreview} from '../ui/trading.js'
import {freight,recipes} from '../ui/logic.js'

const transfer={op:'transfer',resource:'energy',quantity:'175',home:'E1S1',destination:'W1S2'}
test('only terminal resources, integer quantities and explicit priced orders',()=>{
  assert.equal(new Set(resources).size,84)
  assert.ok(Object.keys(recipes).every(r=>resources.includes(r)))
  for(const fields of [{resource:'pixel'},{quantity:'0'},{quantity:'1e3'},{quantity:'-1'},{quantity:'1.1'},{destination:'E1S1'},{destination:'W01S2'},{op:'buyNow'},{op:'bidOrder',price:'1.1111'}]){
    assert.equal(draft({...transfer,...fields}),undefined)
  }
  assert.equal(draft({...transfer,op:'askOrder',price:'.123'}).price,.123)
  assert.equal(draft(transfer).amount,175)
  assert.equal(freight({home:'W49N0',other:'E49N0',pays:true,amount:1000},100),964)
  assert.equal(samplePreview(draft(transfer)).quote.fee,17)
})
test('discovery is shard-specific, cancellable and checks room and terminal owners',async()=>{
  const names=['W1S1','W1S2','W1S3','W1S4','W1S5','W1S6'],seen=[]
  const read=async(kind,key)=>{
    if(kind==='playerRooms')return {shards:{shard2:[...names,'W1S1','bad'],shard1:['W2S2']}}
    seen.push(key)
    if(key==='W1S5')throw 'unavailable'
    return {objects:[
      {type:'controller',level:key==='W1S2'?4:8,user:key==='W1S3'?'other':'peer'},
      {type:'terminal',user:key==='W1S4'?'other':'peer',store:{energy:499},storeCapacity:500}
    ]}
  }
  const result=await discover(read,'shard2','peer',()=>true,()=>{})
  assert.deepEqual(seen,names)
  assert.deepEqual(result.list.map(d=>d.room),['W1S1','W1S6'])
  assert.equal(result.list[0].free,1)
  assert.equal(result.missed,1)
  seen.length=0
  await discover(read,'shard2','peer',()=>seen.length<1,()=>{})
  assert.equal(seen.length,1)
})
test('buying lists competing asks, selling lists competing bids, excluding own orders',()=>{
  const item={_id:'a'.repeat(24),user:'other',amount:150,price:200,type:'sell',roomName:'E3S2',resourceType:'Z'}
  const data={list:[item,{...item,price:90},{...item,user:'me'},{...item,amount:0},{...item,type:'buy',price:80}]}
  assert.deepEqual(matchingOrders(data,'Z','buyNow','me').map(o=>o.price),[90,200])
  assert.deepEqual(matchingOrders(data,'Z','sellNow','me').map(o=>o.price),[80])
  assert.deepEqual(matchingOrders(data,'U','sellNow','me'),[])
})

test('route scan is a single read-only check keyed to a nonce, with unknown rooms left unclassified',()=>{
  const rows=Array.from({length:120},(_,i)=>({id:String(i),room:'E'+i+'S999'}))
  const nonce='a'.repeat(32)
  const q=routeQuery('W52S41',[{room:'bogus'},...rows,...rows],'102',nonce)
  assert.ok(JSON.stringify(q.expression).length<=1024)
  const checked=[]
  const Game={time:78867754,map:{hasTerminalConnection:(a,b)=>{
    assert.equal(a,'W52S41');checked.push(b);return b==='E102S999'
  }}}
  const line=runInNewContext(q.expression,{Game})
  assert.deepEqual(checked,q.rooms)
  assert.equal(new Set(checked).size,88)
  const result=routeResult(q,line)
  assert.equal(result.tick,Game.time)
  assert.equal(result.routes.get('E102S999'),true)
  assert.equal(result.routes.get('E0S999'),false)
  assert.equal(result.routes.get('E119S999'),undefined)
  for(const text of [line.slice(0,-1),line+'0',line.replace(nonce,'other'),'unrelated'])assert.equal(routeResult(q,text),undefined)
  assert.throws(()=>routeQuery('bad',rows,null,nonce))
})

// Execute the very templates embedded by Rust, in an isolated mock game.
function game(){
  const calls=[],Memory={}
  const terminal={id:'s',my:true,cooldown:0,isActive:()=>true,store:{energy:1000,X:500,getFreeCapacity:()=>1500},
    send:(...args)=>{calls.push(['send',...args]);return 0}}
  const counter={type:'sell',price:80,amount:300,roomName:'E2S2',resourceType:'X'}
  const market={credits:90000,orders:{},calcTransactionCost:()=>4,getOrderById:()=>counter,
    deal:(...args)=>{calls.push(['deal',...args]);return 0},createOrder:o=>{calls.push(['create',o]);return 0}}
  const Game={shard:{name:'shard2'},time:100,market,rooms:{E1S1:{terminal}}}
  const run=(kind,args)=>{
    const src=readFileSync(new URL('../src-tauri/src/trading/'+kind+'.js',import.meta.url),'utf8')
      .split(/\r?\n/).map(l=>l.trim()).join('')
    return runInNewContext(src+'(...'+JSON.stringify(args)+')',{Game,Memory})
  }
  return {calls,Game,market,terminal,counter,Memory,run}
}
const base=['i','shard2',106,'s','E1S1','X',100],send=[...base,'E2S2',4,'d']
test('one-shot send supports unseen rooms and never repeats a nonce or runs stale',()=>{
  const g=game()
  g.run('send',send);g.run('send',send)
  assert.deepEqual(g.calls,[['send','X',100,'E2S2']])
  for(const change of [g=>g.Game.time++,g=>g.Game.shard.name='shard1',g=>g.terminal.cooldown=5,
    g=>g.terminal.store.energy=3,g=>g.Game.rooms.E2S2={terminal:{id:'replaced'}},g=>g.market.calcTransactionCost=()=>12,g=>g.Memory._sptV1=["foreign"]]){
    const h=game();h.Game.time=106;change(h);h.run('send',send)
    assert.equal(h.calls.length,0)
  }
})
test('transfer verification needs the selected recipient and correct route, resource, tick and amount',()=>{
  const g=game()
  const args=['i','shard2','E1S1','X',100,'E2S2',null,'',null,'Demo']
  g.run('send',[...send,'Demo'])
  const tx={from:'E1S1',to:'E2S2',resourceType:'X',amount:100,time:100,recipient:{username:'Demo'}}
  for(const bad of [{time:99},{amount:99},{order:{}},{resourceType:'Z'},{to:'E1S1'},{recipient:{username:'Else'}}]){
    g.market.outgoingTransactions=[{...tx,...bad}]
    g.run('check',args);assert.equal(g.Memory._sptV1[3],null)
  }
  g.market.outgoingTransactions=[tx]
  g.run('check',args);assert.equal(g.Memory._sptV1[3],100)
  assert.equal(g.calls.length,1)
})

test('direct deal checks current price, availability, own orders, side, free space and credits',()=>{
  const args=[...base,'E2S2',4,'j','sell',80]
  for(const change of [g=>g.counter.price++,g=>g.counter.amount=99,g=>g.market.orders.j={},g=>g.counter.type='buy',
    g=>g.terminal.store.getFreeCapacity=()=>80,g=>g.market.credits=100]){
    const h=game();change(h);h.run('deal',args)
    assert.equal(h.calls.length,0)
  }
  for(const side of ['buy','sell']){
    const g=game();g.counter.type=side
    g.run('deal',[...base,'E2S2',4,'j',side,80])
    assert.deepEqual(g.calls,[['deal','j',100,'E1S1']])
    const buy=side==='sell'
    g.market[buy?'incomingTransactions':'outgoingTransactions']=[{from:buy?'E2S2':'E1S1',to:buy?'E1S1':'E2S2',resourceType:'X',amount:70,time:100,order:{id:'j',price:80}}]
    g.run('check',['i','shard2','E1S1','X',100,'E2S2','j',buy?'buy':'sell',80,''])
    assert.equal(g.Memory._sptV1[3],70)
  }
})
test('an unreachable route never trades, never retries, and reports other connected terminals',()=>{
  for(const [kind,side] of [['deal','buy'],['deal','sell'],['send',null]]){
    const g=game()
    g.counter.type=side
    g.Game.rooms.W1N1={terminal:{my:true}}
    g.Game.rooms.W2S3={terminal:{my:false}}
    g.Game.map={hasTerminalConnection:(from,to)=>from!=='E1S1'&&to==='E2S2'}
    const args=side?[...base,'E2S2',4,'j',side,80]:send
    g.run(kind,args)
    assert.equal(g.Memory._sptV1[2],-2)
    assert.deepEqual([...g.Memory._sptV1[5]],['W1N1'])
    g.Game.map.hasTerminalConnection=()=>true
    g.run(kind,args)
    assert.equal(g.calls.length,0)
    g.run(kind,['new-confirmation',...args.slice(1)])
    assert.equal(g.calls.length,1)
    assert.equal(g.calls[0][0],kind)
  }
})
test('listings charge fees independently of inventory, and receipt checks never place an order',()=>{
  for(const side of ['sell','buy']){
    const g=game();g.terminal.store.X=0;g.terminal.cooldown=9;g.market.credits=400
    g.run('list',[...base,side,80])
    const order={type:side,roomName:'E1S1',resourceType:'X',totalAmount:100,price:80}
    assert.deepEqual(JSON.parse(JSON.stringify(g.calls)),[['create',order]])
    const args=['i','shard2','E1S1','X',100,'',null,side,80,'']
    g.run('check',args);assert.equal(g.Memory._sptV1[3],null)
    g.market.orders.test={...order,created:101,id:'added'}
    g.run('check',args);assert.equal(g.Memory._sptV1[3],'added')
    assert.equal(g.calls.length,1)
    const h=game();h.market.credits=399;h.run('list',[...base,side,80]);assert.equal(h.calls.length,0)
  }
})

test('resource-scoped public books omit user and resourceType on both sides',()=>{
  const item={_id:'a'.repeat(24),amount:150,price:65,type:'sell',roomName:'E3S2'}
  const data={list:[item,{...item,type:'buy',price:60},{...item,resourceType:'O'}]}
  assert.deepEqual(matchingOrders(data,'energy','buyNow','me').map(o=>o.price),[65])
  assert.deepEqual(matchingOrders(data,'energy','sellNow','me').map(o=>o.price),[60])
})
test('slider caps buy by capacity and sell by inventory, reserving all freight',()=>{
  const depot={room:'E1S1',free:500,store:{energy:1000,U:243}}
  const max=(op,extra={})=>quantityLimit({op,depot,resource:'energy',...extra})
  assert.equal(max('buyNow'),500)
  assert.equal(max('bidOrder'),500)
  assert.equal(max('askOrder'),1000)
  assert.equal(max('sellNow',{resource:'U'}),243)
  assert.equal(max('buyNow',{order:{room:'E1S2',amount:64}}),64)
  assert.equal(max('transfer',{peer:{free:90},destination:'E2S2'}),90)
  for(const op of ['transfer','sellNow']){
    const n=max(op,{destination:'E11S1',order:{room:'E11S1',amount:2000}})
    const total=amount=>amount+freight({home:'E1S1',other:'E11S1',pays:true,amount})
    assert.ok(total(n)<=1000&&total(n+1)>1000)
  }
  depot.store.energy=0
  assert.equal(max('sellNow',{resource:'U',order:{room:'E11S1',amount:2000}}),0)
})
test('partial player search ranks explicit matches, substring and initials',()=>{
  const list=['FriendAlice','AlIce','Alpine','A_long_path','Alpine','Alice-2']
  assert.deepEqual(playerMatches(list,'alice'),['AlIce','Alice-2','FriendAlice'])
  assert.deepEqual(playerMatches(list,'aLGp'),['A_long_path'])
  assert.deepEqual(playerMatches(list,'   '),[])
})

test('a confirmed fill reduces only the selected order and removes empty levels',()=>{
  const book={bids:[{id:'a',amount:50}],asks:[{id:'b',amount:60}]}
  assert.equal(applyFill(book,'a',null),book)
  const partial=applyFill(book,'a',10)
  assert.equal(partial.bids[0].amount,40)
  assert.deepEqual(partial.asks,book.asks)
  assert.deepEqual(applyFill(partial,'a',40).bids,[])
  assert.equal(book.bids[0].amount,50)
})
