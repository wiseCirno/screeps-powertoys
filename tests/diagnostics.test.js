import test from 'node:test'
import assert from 'node:assert/strict'
import {metrics,monitor,mapDraw,mcpCall,logDays,logLevel,logSettings,diagnosticView,graphicsStats,trackGraphics} from '../ui/diagnostics.js'

test('diagnostics samples contain only bounded counters and timings',()=>{
  const v=metrics()
  assert.deepEqual(logDays,[1,3,7,14,30])
  assert.deepEqual(v.sample(120,500,400,1),[120,500,400,100,0,0,0,0,0,0,0,0,0,0])
  v.draw(2.5);v.draw(6);v.task(58);v.task(112);v.error(new Error('private'))
  v.mcp(true);v.mcp(false)
  v.room(1536);v.room(600)
  assert.deepEqual(v.sample(15000,1600,900,1.25),[15000,1600,900,125,2,425,600,2,170,1,2,1,2,1536])
  assert.equal(v.sample(Number.MAX_SAFE_INTEGER,0,0,1)[0],0xffffffff)
})

test('monitor starts once, flushes on hide, resets and detaches when disabled',t=>{
  const original={window:globalThis.window,document:globalThis.document,innerWidth:globalThis.innerWidth,
    innerHeight:globalThis.innerHeight,devicePixelRatio:globalThis.devicePixelRatio}
  Object.assign(globalThis,{window:new EventTarget(),document:new EventTarget(),innerWidth:800,innerHeight:600,devicePixelRatio:1})
  t.after(()=>{
    monitor(false)
    for(const [key,value] of Object.entries(original)){
      if(value===undefined)delete globalThis[key]
      else globalThis[key]=value
    }
  })
  const batches=[]
  const invoke=async(cmd,{metrics})=>batches.push([cmd,...metrics.slice(1)])
  function hide(){
    document.hidden=true
    document.dispatchEvent(new Event('visibilitychange'))
    document.hidden=false
    document.dispatchEvent(new Event('visibilitychange'))
  }
  monitor(false);mapDraw(15);hide()
  monitor(true,invoke);monitor(true,invoke)
  mapDraw(3);mcpCall(false);window.dispatchEvent(new Event('error'))
  hide();hide()
  monitor(false);mapDraw(5);mcpCall(true);hide()
  assert.deepEqual(batches,[
    ['diagnostics_sample',800,600,100,1,300,300,0,0,1,1,1,0,0],
    ['diagnostics_sample',800,600,100,0,0,0,0,0,0,0,0,0,0]
  ])
})

test('graphics counters aggregate only mounted surfaces and fit the native schema',()=>{
  const room=trackGraphics(v=>{v[0]++;v[1]+=1280**2})
  const world=trackGraphics(v=>{v[4]++;v[5]+=1e10})
  try{
    assert.deepEqual(graphicsStats(),[1,1280**2,0,0,1,0xffffffff])
    room()
    assert.deepEqual(graphicsStats(),[0,0,0,0,1,0xffffffff])
  }finally{room();world()}
  assert.deepEqual(graphicsStats(),[0,0,0,0,0,0])
})

test('legacy logging stays standard and detailed logging requires opt-in',()=>{
  assert.equal(logLevel({enabled:true,days:3}),'standard')
  assert.equal(logLevel({enabled:false,debug:true}),'off')
  for(const level of ['off','standard','debug']){
    assert.equal(logLevel(logSettings(level,14)),level)
    assert.equal(logSettings(level,14).days,14)
  }
})

test('debug view markers exclude account, room, asset and replay details and stop immediately',t=>{
  const globals={window:globalThis.window,document:globalThis.document}
  Object.assign(globalThis,{window:new EventTarget(),document:Object.assign(new EventTarget(),{
    hidden:false,hasFocus:()=>true,querySelectorAll:()=>[]
  })})
  t.after(()=>{
    monitor(false)
    for(const [key,value] of Object.entries(globals)){
      if(value===undefined)delete globalThis[key]
      else globalThis[key]=value
    }
  })
  const views=[]
  const send=async(cmd,arg)=>{if(cmd==='diagnostics_view')views.push(arg)}
  monitor(true,send)
  const ctx={signedIn:true,page:'overview',tool:'roomsWorld',room:'W22S99',mode:'quality'}
  diagnosticView(ctx)
  assert.equal(views.length,0)
  monitor(true,send,true)
  monitor(true,send,true)
  diagnosticView({...ctx,tick:12345678})
  diagnosticView({...ctx,settings:'private'})
  window.dispatchEvent(new Event('blur'))
  monitor(true,send,false)
  window.dispatchEvent(new Event('focus'))
  diagnosticView({...ctx,tool:'market'})
  assert.deepEqual(views.map(v=>v.view),['room','replay','settings','settings'])
  assert.ok(views.every(v=>v.mode==='quality'&&v.stats.length===6&&v.graphics.length===6))
  assert.doesNotMatch(JSON.stringify(views),/W22S99|private|12345678/)
})
