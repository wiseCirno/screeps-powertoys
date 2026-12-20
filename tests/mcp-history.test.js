import 'fake-indexeddb/auto'
import test from 'node:test'
import assert from 'node:assert/strict'

test('daily charts survive a desktop restart without a new history request and stay shard-scoped',async t=>{
  const calls=[]
  const date=new Date().toISOString().slice(0,10)
  globalThis.window={__TAURI__:{core:{invoke:async(cmd,{kind,shard})=>{
    assert.equal(cmd,'read')
    calls.push(kind)
    if(kind==='catalog')return {list:[{_id:'H',avgPrice:1}]}
    if(kind==='world')return {width:100}
    if(kind==='price'&&shard==='shard1')return {stats:[{volume:12,date,avgPrice:11}]}
    throw 'limited'
  }}}}
  globalThis.document=Object.assign(new EventTarget(),{documentElement:{lang:'en'}})
  globalThis.localStorage={getItem:()=>null}
  const {mountBoard,clearAccount}=await import('../ui/app.js')
  const {executeTool}=await import('../ui/mcp-live.js')
  t.after(()=>{
    clearAccount()
    delete globalThis.window
    delete globalThis.document
    delete globalThis.localStorage
  })
  async function chart(session,shard){
    const user={session,profile:{id:'A',name:'Tester'}}
    const board=mountBoard(user,shard,'conflicts',()=>{})
    try{
      return await executeTool({user,shard,active:()=>true},'market_chart',{resource:'H'})
    }finally{
      board.destroy()
      clearAccount()
    }
  }
  const first=await chart(1,'shard1')
  assert.equal(first.bars[0].close,11)
  assert.deepEqual(await chart(2,'shard1'),first)
  assert.equal(calls.filter(k=>k==='price').length,1)
  await assert.rejects(chart(3,'shard2'),e=>e==='limited')
})
