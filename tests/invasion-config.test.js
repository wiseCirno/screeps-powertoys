import test from 'node:test'
import assert from 'node:assert/strict'
import {expandSquad,validCreep,squadPreset,presets,entrances,centerExit,rampartOverride,simulationFrame,
  maxSpawnEnergy,partCosts,spawnCost} from '../ui/invasion-config.js'

test('all raid presets expand to legal, independent units with ordered boosts',()=>{
  for(const key of Object.keys(presets)){
    const squad=squadPreset(key)
    const units=expandSquad(squad)
    assert.equal(units.length,presets[key].length)
    for(const [i,unit] of units.entries()){
      assert.ok(unit.body.length<=50&&unit.body.some(p=>p.type==='move'))
      const energy=unit.body.reduce((sum,p)=>sum+partCosts[p.type],0)
      assert.equal(energy,spawnCost(squad[i]))
      assert.ok(energy<=12900)
    }
  }
  const elite=expandSquad(squadPreset('simElite'))
  assert.deepEqual(elite[0].body[0],{type:'tough',boost:'XGHO2'})
  assert.deepEqual(elite[1].body.at(-1),{type:'heal',boost:'XLHO2'})
  assert.notEqual(elite[1].body,elite[3].body)
})

test('spawn energy is a per-creep cap, separate from size and boost costs',()=>{
  assert.equal(maxSpawnEnergy,12900)
  const [spec]=squadPreset('simClaim')
  assert.deepEqual([spec.tough.count,spec.claim.count,spec.move.count],[20,20,10])
  assert.equal(spawnCost(spec),12700)
  spec.tough.count=10
  spec.claim.count=30
  assert.equal(spawnCost(spec),18600)
  assert.equal(validCreep(spec),false)
  assert.equal(expandSquad([spec]),null)
  spec.claim.count=21
  spec.move.count=6
  spec.tough.count=0
  assert.equal(spawnCost(spec),12900)
  assert.equal(expandSquad([spec,spec]).length,2)
  spec.tough.count=1
  assert.equal(spawnCost(spec),12910)
  assert.equal(validCreep(spec),false)
})

test('invalid boosts, missing movement, invalid counts and teams without damage are blocked',()=>{
  const [spec]=squadPreset('simScout')
  for(const count of [0,-1,39,1.1,NaN])assert.equal(validCreep({...spec,move:{count,boost:'none'}}),false)
  assert.equal(expandSquad([{...spec,attack:{count:12,boost:'XLHO2'}}]),null)
  assert.equal(expandSquad([squadPreset('simElite')[1]]),null)
  assert.equal(expandSquad(Array(37).fill(spec)),null)
  assert.equal(expandSquad(Array(36).fill(spec)).length,36)
  assert.equal(expandSquad([]),null)
})

test('entry choices exclude walls, corners and interior tiles, including disjoint strips',()=>{
  const tiles=Array(2500).fill('1')
  for(const n of [0,2,4,9,49,154,200,349,2455])tiles[n]='0'
  tiles[7]='3'
  tiles[8]='2'
  const exits=entrances(tiles.join(''))
  assert.deepEqual(exits.map(e=>e.side),['N','N','N','N','E','S','W'])
  assert.deepEqual(centerExit(exits,'N'),{side:'N',x:8,y:0})
  assert.equal(centerExit([],'S'),undefined)
})

test('rampart input distinguishes no override, zero and out-of-range values',()=>{
  assert.equal(rampartOverride(''),undefined)
  assert.equal(rampartOverride('0'),0)
  assert.equal(rampartOverride('300000000'),300000000)
  for(const value of ['-1','1e2','10.4','300000001'])assert.ok(Number.isNaN(rampartOverride(value)))
})

test('the simulation gives its attackers a separate badge without modifying the source users',()=>{
  const users={a:{username:'Defender'}}
  const frame=simulationFrame({tick:23,objects:[{_id:'a1',x:4,y:8}]},users)
  assert.equal(frame.objects.a1.x,4)
  assert.equal(frame.tick,23)
  assert.ok(frame.users['sim-attacker'].badge)
  assert.deepEqual(users,{a:{username:'Defender'}})
})
