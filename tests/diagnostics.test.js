import test from 'node:test'
import assert from 'node:assert/strict'
import {metrics,monitor,mapDraw,mcpCall,logDays} from '../ui/diagnostics.js'

test('diagnostics samples contain only bounded counters and timings',()=>{
  const v=metrics()
  assert.deepEqual(logDays,[1,3,7,14,30])
  assert.deepEqual(v.sample(120,500,400,1),[120,500,400,100,0,0,0,0,0,0,0,0])
  v.draw(2.5);v.draw(6);v.task(58);v.task(112);v.error(new Error('private'))
  v.mcp(true);v.mcp(false)
  assert.deepEqual(v.sample(15000,1600,900,1.25),[15000,1600,900,125,2,425,600,2,170,1,2,1])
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
    ['diagnostics_sample',800,600,100,1,300,300,0,0,1,1,1],
    ['diagnostics_sample',800,600,100,0,0,0,0,0,0,0,0]
  ])
})
