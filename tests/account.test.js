import test from 'node:test'
import assert from 'node:assert/strict'
import {standings} from '../ui/account.js'
import {languages,messages} from '../ui/i18n.js'

test('official monthly ranks use the requested UTC month and start from 1',async()=>{
  const rows=[]
  const call=async(kind,arg)=>{
    if(kind==='seasons')return {seasons:[{_id:'2025-12'},{_id:'2026-02'},{_id:'all'}]}
    rows.push(arg)
    return {rank:arg.mode==='world'?0:7}
  }
  const result=await standings(call,'Example','2026-02')
  assert.equal(result.world,1)
  assert.equal(result.power,8)
  assert.deepEqual(rows,['world','power'].map(mode=>({mode,season:'2026-02',username:'Example'})))
})
test('one missing rank never turns into first place or hides the other rank',async()=>{
  const call=async(kind,arg)=>{
    if(kind==='seasons')return {seasons:[{_id:'2026-01'}]}
    if(arg.mode==='power')throw 'denied'
    return {rank:41}
  }
  const result=await standings(call,'Example')
  assert.equal(result.world,42)
  assert.equal(result.power,null)
  assert.equal((await standings(async kind=>kind==='seasons'?call(kind):{rank:null},'Example')).world,null)
})
test('eight locale dictionaries cover settings and navigation',()=>{
  assert.deepEqual(Object.keys(languages),['en','zh-CN','ru','ja','zh-TW','fr','ko','es'])
  for(const k of ['tray','notify','docs','defaultTheme','expansionRank','powerRank','credits']){
    assert.equal(messages[k].length,8)
    assert.ok(messages[k].every(label=>label.trim()&&label!=='Codex'))
  }
})
test('identity reads are shared across shard dashboards and refresh independently of financial statements',async()=>{
  const original={window:globalThis.window,document:globalThis.document,localStorage:globalThis.localStorage}
  let reads=0,wrong=false
  globalThis.document=Object.assign(new EventTarget(),{hidden:false,documentElement:{lang:'en'}})
  globalThis.localStorage={getItem:()=>null}
  globalThis.window={__TAURI__:{core:{invoke:async(cmd,{kind})=>{
    if(kind==='me')return {id:wrong?'other':'a',credits:123.45+(reads++)}
    if(kind==='seasons')return {seasons:[{_id:'2026-05'}]}
    if(kind==='rank')return {rank:0}
    if(kind==='time')return {time:1000}
    if(kind==='overview')return {shards:{}}
    throw 'network'
  }}}}
  const {mountBoard,clearAccount}=await import('../ui/app.js')
  const user={profile:{id:'a',name:'Example'},session:1}
  const flush=()=>new Promise(r=>setImmediate(r))
  let view,state
  try{
    view=mountBoard(user,'shard0','overview',s=>{state=s})
    await flush()
    assert.equal(state.profile.credits,123.45)
    assert.equal(state.ranks.world,1)
    view.destroy()
    view=mountBoard(user,'shard2','market',s=>{state=s})
    await flush()
    assert.equal(reads,1)
    assert.equal(state.profile.credits,123.45)
    view.refresh();await flush()
    assert.equal(state.profile.credits,124.45)
    wrong=true
    view.refresh();await flush()
    assert.equal(state.profile.credits,124.45)
  }finally{
    view?.destroy();clearAccount()
    Object.assign(globalThis,original)
  }
})
