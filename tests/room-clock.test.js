import test from 'node:test'
import assert from 'node:assert/strict'
import {roomClock} from '../ui/room-clock.js'

// Model a fast (180 Hz) display, with timeouts between presentations.
function display(){
  const host=new EventTarget(),document=new EventTarget(),jobs=new Map(),draws=[]
  let focused=true,now=0,sequence=0
  document.hasFocus=()=>focused
  const schedule=(fn,delay)=>{
    jobs.set(++sequence,{fn,at:now+delay})
    return sequence
  }
  Object.assign(host,{document,performance:{now:()=>now},
    setTimeout:schedule,clearTimeout:id=>jobs.delete(id),
    requestAnimationFrame:fn=>schedule(fn,1000/180),cancelAnimationFrame:id=>jobs.delete(id)})
  const clock=roomClock(30,delta=>draws.push(delta),host)
  return {clock,draws,jobs,
    focus(value){focused=value;host.dispatchEvent(new Event(value?'focus':'blur'))},
    hide(value){document.hidden=value;document.dispatchEvent(new Event('visibilitychange'))},
    advance(ms){
      const end=now+ms
      while(jobs.size){
        const [id,{at,fn}]=[...jobs].sort((a,b)=>a[1].at-b[1].at)[0]
        if(at>end)break
        now=at;jobs.delete(id);fn()
      }
      now=end
    }}
}

test('paused rooms coalesce selection and texture updates, then stop completely',()=>{
  const {clock,draws,jobs,advance}=display()
  clock.update(true);clock.invalidate();clock.invalidate()
  advance(10000)
  assert.deepEqual(draws,[0])
  clock.invalidate();advance(500)
  assert.deepEqual(draws,[0,0])
  assert.equal(jobs.size,0)
})

test('live movement respects FPS, sleeps on stale data and resumes on a fresh tick',()=>{
  const {clock,draws,jobs,advance}=display()
  clock.update(false);advance(1000)
  assert.ok(draws.length>=29&&draws.length<=31)
  advance(3000)
  assert.equal(draws.at(-1),0)
  assert.equal(jobs.size,0)
  clock.update(false);advance(50)
  assert.ok(draws.at(-1)>0&&draws.at(-1)<40)
  clock.update(true);advance(100)
  assert.equal(jobs.size,0)
})

test('unfocused ticks draw once, hiding cancels work and disposal detaches listeners',()=>{
  const {clock,draws,jobs,advance,focus,hide}=display()
  clock.update(false);focus(false);advance(1000)
  clock.update(false);advance(1000)
  assert.deepEqual(draws,[0,0])
  focus(true);advance(100)
  assert.ok(draws.length>3)
  hide(true);clock.update(false);advance(1000)
  assert.equal(jobs.size,0)
  const count=draws.length
  hide(false);advance(100)
  assert.ok(draws.length>count)
  clock.dispose();focus(false);focus(true);hide(true);hide(false);clock.invalidate()
  assert.equal(jobs.size,0)
})
