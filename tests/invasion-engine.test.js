import assert from 'node:assert/strict'
import test from 'node:test'
import {createInvasion} from '../ui/invasion-engine.js'
import {centerExit,entrances,expandSquad,squadPreset} from '../ui/invasion-config.js'
import {sampleFrame} from '../ui/live-data.js'
import {demo} from '../ui/sample.js'

const terrain='0'.repeat(2500),entry={x:0,y:25}
const unit=(...parts)=>({name:'Raider',body:parts.map(part=>typeof part==='string'?{type:part}:part)})
const raider=unit('move','attack')
const spawn={type:'spawn',x:8,y:25,hits:60}
const raid=(objects,units=[raider],overrides={})=>createInvasion({terrain,entry,objects,units,...overrides})
const attackers=frame=>frame.objects.filter(o=>o.user==='sim-attacker')
test('the room preview rejects an impossible attacker even when given an expanded body',()=>{
  assert.throws(()=>raid([spawn],[unit(...Array(22).fill('claim'),'move')]),/13250.*12900/)
})

function run(sim,limit=100){
  let frame=sim.snapshot()
  while(frame.status==='running'&&frame.tick<limit)frame=sim.step()
  return frame
}

test('raid is replayable, snapshots are independent and structures under ramparts are shielded',()=>{
  const objects=[{...spawn,x:1},{type:'rampart',x:1,y:25,hits:5000}]
  const sim=raid(objects,[raider],{rampartHits:30})
  const before=sim.snapshot(),first=sim.step()
  assert.equal(before.objects[1].hits,30)
  assert.equal(objects[1].hits,5000)
  assert.equal(first.breaches,1)
  assert.equal(first.objects[0].hits,60)
  assert.deepEqual(attackers(first)[0].actionLog.attack,{x:1,y:25})
  first.objects[0].hits=1
  const end=run(sim)
  assert.equal(end.tick,3)
  assert.equal(end.status,'won')
  assert.equal(end.targetsLeft,0)
  assert.equal(end.damage,90)
  assert.equal(end.destroyed,2)
  assert.deepEqual(end,sim.step())
  assert.deepEqual(end,run(raid(objects,[raider],{rampartHits:30})))
})

test('attackers skirt expensive walls, or dismantle a cheaper breach if the exit is sealed',()=>{
  const walls=Array.from({length:50},(_,y)=>({type:'constructedWall',x:4,y,hits:y===25?400:50000}))
  const breaker=unit({type:'work',boost:'XZH2O'},'move')
  const detour=run(raid([spawn,...walls.filter(o=>o.y!==25)],[breaker]))
  assert.equal(detour.status,'won')
  assert.equal(detour.breaches,0)
  const siege=run(raid([spawn,...walls],[breaker]))
  assert.equal(siege.status,'won')
  assert.equal(siege.breaches,1)
  assert.equal(siege.damage,460)
  assert.ok(siege.tick>=detour.tick+2)
  assert.ok(!siege.objects.some(o=>o.type==='constructedWall'&&o.y===25))
})

test('ranged fire reaches three tiles, respects boost type and combines with melee',()=>{
  const ranged=unit({type:'ranged_attack',boost:'XKHO2'},{type:'attack',boost:'XUH2O'},'move')
  const sim=raid([{...spawn,x:3,hits:500}],[ranged])
  const first=sim.step()
  assert.equal(first.damage,40)
  assert.deepEqual(attackers(first)[0].actionLog.rangedAttack,{x:3,y:25})
  assert.equal(raid([{...spawn,x:1,hits:500}],[ranged]).step().damage,160)
  assert.equal(raid([{...spawn,x:3}],[unit({type:'ranged_attack',boost:'XUH2O'})]).step().damage,10)
})

test('towers fall off with distance and consume only available energy, TOUGH applies in body order',()=>{
  const tower={type:'tower',x:20,y:25,hits:2000,store:{energy:10}}
  const armor={type:'tough',boost:'XGHO2'}
  const sim=raid([tower],[unit(armor,'attack','move')])
  const first=sim.step()
  assert.equal(first.towerEnergy,10)
  assert.deepEqual(first.objects[0].actionLog.attack,entry)
  assert.equal(first.objects[0].store.energy,0)
  assert.equal(tower.store.energy,10)
  assert.deepEqual(attackers(first)[0].body.map(o=>o.hits),[55,100,100])
  assert.equal(attackers(sim.step())[0].hits,255)
  const reversed=raid([tower],[unit('attack',armor,'move')]).step()
  assert.deepEqual(attackers(reversed)[0].body.map(o=>o.hits),[0,85,100])
  const killed=raid([{...tower,x:4}]).step()
  assert.equal(killed.status,'lost')
  assert.equal(killed.alive,0)
  assert.equal(attackers(killed).length,0)
})

test('squad enters one at a time and a nearby boosted medic heals the frontline',()=>{
  const tower={type:'tower',x:33,y:25,hits:2000,store:{energy:20}}
  const soldier=unit('tough','tough','tough','attack','move','move','move','move')
  const healer=unit({type:'heal',boost:'XLHO2'},'move')
  const sim=raid([tower],[soldier,healer])
  assert.equal(sim.snapshot().pending,1)
  const first=sim.step()
  assert.deepEqual(attackers(first).map(o=>o.x),[1,0])
  assert.equal(first.pending,0)
  const [fighter,medic]=attackers(sim.step())
  assert.equal(fighter.hits,800-300+48)
  const {x,y}=attackers(first)[0]
  assert.deepEqual(medic.actionLog.heal,{x,y})
})

test('a guard on the entrance does not overlap a raider or permanently stall the queue',()=>{
  const guard={...entry,type:'creep',body:[{type:'attack',hits:100}],hits:100}
  const sim=raid([spawn,guard],[raider,raider])
  const start=sim.snapshot()
  assert.equal(start.pending,1)
  assert.equal(attackers(start)[0].x,0)
  assert.notEqual(attackers(start)[0].y,entry.y)
  assert.equal(attackers(sim.step())[0].hits,170)
  const end=run(sim)
  assert.equal(end.status,'won')
  assert.equal(end.pending,0)
})

test('swamps delay normal movement, roads and boosted MOVE reduce fatigue',()=>{
  const path='1'.repeat(1250)+'0'+'2'.repeat(49)+'1'.repeat(1200)
  const move=unit('attack',{type:'move',boost:'XZHO2'})
  const road={type:'road',x:1,y:25,hits:300}
  assert.equal(attackers(raid([spawn],[raider],{terrain:path}).step())[0].fatigue,8)
  assert.equal(attackers(raid([spawn],[move],{terrain:path}).step())[0].fatigue,2)
  assert.equal(attackers(raid([spawn,road],[raider],{terrain:path}).step())[0].fatigue,0)
  assert.throws(()=>raid([spawn],[raider],{terrain:path,entry:{x:0,y:1}}),RangeError)
})

test('impenetrable terrain times out, without crossing it or mutating an earlier frame',()=>{
  const blocked=Array.from({length:50},()=>'001'+'0'.repeat(47)).join('')
  const sim=raid([spawn],[raider],{terrain:blocked})
  const first=sim.snapshot(),end=run(sim,1500)
  assert.equal(end.status,'timeout')
  assert.equal(end.tick,1500)
  assert.equal(end.damage,0)
  assert.ok(attackers(end)[0].x<2)
  assert.equal(first.tick,0)
})

test('medic yields in a narrow passage and a ranger clears a worker blocking the dismantler',()=>{
  const tunnel='1'.repeat(1250)+'0'.repeat(50)+'1'.repeat(1200)
  const guard={x:5,y:25,type:'creep',body:[{type:'work',hits:100}],hits:100}
  const units=[unit('heal','move'),unit('work','move'),unit('ranged_attack','move')]
  const sim=raid([guard,spawn],units,{terrain:tunnel})
  let frame=sim.snapshot()
  for(let i=0;i<50&&frame.status==='running';i++){
    frame=sim.step()
    const creeps=frame.objects.filter(o=>o.type==='creep')
    assert.equal(new Set(creeps.map(c=>c.x)).size,creeps.length)
    assert.ok(creeps.every(c=>c.y===25))
  }
  assert.equal(frame.status,'won')
  assert.equal(frame.damage,60)
})

test('demo preset siege can end in either outcome without changing the room',()=>{
  const room=demo('overview','shard0').rooms[0]
  const objects=Object.values(sampleFrame(room,100,'demo',{}).objects)
  const settings={entry:centerExit(entrances(room.terrain),'N'),terrain:room.terrain,rampartHits:100000}
  const simulate=key=>run(raid(objects,expandSquad(squadPreset(key)),settings),1500)
  const initial=structuredClone(objects)
  assert.equal(simulate('simScout').status,'lost')
  const elite=simulate('simElite')
  assert.equal(elite.status,'won')
  assert.ok(elite.breaches>0&&elite.towerEnergy>0)
  assert.deepEqual(objects,initial)
})
