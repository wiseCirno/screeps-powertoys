import test from 'node:test'
import assert from 'node:assert/strict'
import {invasionUnits,invasionOptions,templates,exitOffsets} from '../ui/mcp-invasion.js'
import {expandSquad,squadPreset} from '../ui/invasion-config.js'
import {attackRanges} from '../ui/room-info.js'
import tools from '../ui/mcp-tools.json' with {type:'json'}

test('MCP squad templates round-trip to the same ordered, boosted bodies as the simulator',()=>{
  const schema=tools.find(t=>t.name==='simulate_invasion').inputSchema
  assert.deepEqual([...schema.properties.preset.enum].sort(),Object.keys(templates).sort())
  for(const [preset,squad] of Object.entries(templates)){
    assert.deepEqual(invasionUnits({squad}),invasionUnits({preset}))
  }
  assert.deepEqual(invasionUnits({}),expandSquad(squadPreset('simQuad')))
  assert.equal(templates.quad[0],'2*tough:XGHO2 18*ranged_attack:XKHO2 9*move:XZHO2 8*tough:XGHO2 1*move:XZHO2 12*heal:XLHO2')
  const [spec]=squadPreset('simQuad')
  spec.tough.count=5
  spec.move.count=11
  const [{body}]=expandSquad([spec])
  assert.equal(body.filter(p=>p.type==='tough').length,5)
  assert.equal(body.filter(p=>p.type==='move').length,11)
})

test('custom squads keep damage order, per-part boosts and entry order',()=>{
  const [front,back]=invasionUnits({squad:['TOUGH:GO 2*attack:XUH2O tough:XGHO2 move','move heal:LO']})
  assert.deepEqual(front.body.map(p=>p.boost),['GO','XUH2O','XUH2O','XGHO2',undefined])
  assert.equal(back.name,'Creep 2')
  for(const squad of [[],null,{},[1],['attack'],['51*move attack'],['move heal'],['attack:LO move'],
    ['move 0*work'],['move constructor'],['attack move:bad'],Array(37).fill('move attack')]){
    assert.throws(()=>invasionUnits({squad}))
  }
  assert.throws(()=>invasionOptions({squad:['move attack'],preset:'quad'}))
  assert.throws(()=>invasionOptions({offset:2}))
  const tiles=Array(2500).fill('1')
  for(const i of [0,18,21*50+49,2453,1200])tiles[i]='0'
  assert.deepEqual(exitOffsets(tiles.join('')),{N:[18],E:[21],S:[3],W:[24]})
})

test('MCP keeps orders, body limits and route coordinates separate for each group',()=>{
  const a=invasionOptions({groups:[{mission:'controller',route:[[4,15],[6,20]]},{preset:'mass'}]})
  assert.deepEqual(a.groups.map(g=>g.units.length),[4,36])
  assert.deepEqual(a.groups.map(g=>g.mission),['controller','base'])
  assert.equal(a.groups[0].units[0].body.filter(p=>p.type==='claim').length,20)
  assert.equal(a.groups[1].route.length,0)
  assert.equal(invasionOptions({groups:[{squad:Array(36).fill('move attack')},{squad:['move claim'],mission:'controller'}]}).groups[1].units.length,1)
  for(const args of [{groups:[]},{groups:Array(7).fill({})},{groups:[{}],side:'N'},
    {groups:[{mission:'controller',preset:'quad'}]},{groups:[{squad:['move claim'],mission:'base'}]},
    {groups:[{route:[[40,0]]}]},{groups:[{route:[[2.5,5]]}]},{groups:[{route:Array(25).fill([1,3])}]},
    {groups:[{mission:'controller',squad:['claim:XGHO2 move']}]}
  ])assert.throws(()=>invasionOptions(args))
})

test('MCP sums all groups of parts for each creep before admitting it',()=>{
  const exact='10*claim 3*move 11*claim 3*move:XZHO2'
  assert.equal(invasionUnits({squad:[exact,exact]}).length,2)
  assert.throws(()=>invasionUnits({squad:['10*tough:XGHO2 30*claim 10*move:XZHO2']}),/18600.*12900/)
  assert.throws(()=>invasionOptions({groups:[{preset:'quad'},
    {mission:'controller',squad:[exact,exact+' tough']}]}),/Creep 2.*12910.*12900/)
  assert.throws(()=>invasionUnits({squad:['20*claim 4*heal 1*move']}),/13050.*12900/)
})

test('attack range uses live body parts and distinguishes dismantling from melee',()=>{
  const unit={type:'creep',body:{0:{type:'attack',hits:1},1:{type:'ranged_attack',boost:'XKHO2'},2:{type:'work'}}}
  assert.deepEqual(attackRanges(unit),[{type:'ranged_attack',radius:3},{type:'attack',radius:1}])
  unit.body[0].hits=unit.body[1].hits=0
  assert.deepEqual(attackRanges(unit),[{type:'work',radius:1}])
  assert.deepEqual(attackRanges({...unit,spawning:true}),[])
  assert.deepEqual(attackRanges({type:'creep',body:[{type:'heal'}]}),[])
  assert.deepEqual(attackRanges({type:'tower'}),[])
  assert.deepEqual(attackRanges(null),[])
})
