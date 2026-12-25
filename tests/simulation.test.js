import {test} from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {bundle} from '../scripts/bundle-simulation.mjs'
import {expandSquad,squadPreset} from '../ui/invasion-config.js'
import {battalions} from '../simulation/groups.js'

// Controlled fixtures only. The native application runs player code in a
// dedicated process without the browser, Node or a bridge to the gateway.
const source=await bundle()
function fixture(main){
  const name='E12N21',player={id:'alice',name:'Alice'}
  const objects=[
    {_id:'ctl',type:'controller',level:8,x:32,y:37,safeModeAvailable:2},
    {_id:'sp',type:'spawn',name:'Home',x:20,y:20,store:{energy:300},storeCapacityResource:{energy:300},hits:5000,hitsMax:5000},
    {_id:'tower',type:'tower',x:20,y:21,store:{energy:1000},storeCapacityResource:{energy:1000},hits:3000,hitsMax:3000},
    {_id:'rd',type:'road',x:21,y:20,hits:5000,hitsMax:5000,nextDecayTime:1}
  ].map(o=>({...o,room:name,user:player.id}))
  return {name,objects,player,terrain:'0'.repeat(2500),entry:{x:23,y:0},time:51,shard:'shard2',
    flags:[{name:'Gate',color:1,secondaryColor:1,x:12,y:44}],
    modules:{main,boot:'module.exports=()=>Memory.t++'},memory:{t:1,private:'private-test-marker'},
    units:expandSquad(squadPreset('simElite'))}
}
function instance(){
  const ctx=vm.createContext({})
  vm.runInContext(source,ctx)
  return async(input=null)=>JSON.parse(await ctx.dispatch(JSON.stringify(input)))
}
const object=(frame,id)=>frame.objects.find(o=>o._id===id)

test('the simulation rejects unaffordable attackers before any enter the room',()=>{
  const input=fixture('')
  input.units[1].body=[...Array(22).fill({type:'claim'}),{type:'move'}]
  assert.throws(()=>battalions(input),/Creep 2.*13250.*12900/)
})

test('multiple groups follow separate routes, block upgrades and form a full six by six assault',async()=>{
  const tick=instance()
  const input=fixture('module.exports.loop=()=>{}')
  const [controller,spawn]=input.objects
  Object.assign(controller,{x:9,y:22,downgradeTime:200000})
  Object.assign(spawn,{x:38,y:24})
  input.objects=[controller,spawn,{...spawn,_id:'barrier',type:'rampart',hits:20000000,hitsMax:100000000,nextDecayTime:1234}]
  input.groups=[
    {entry:{x:10,y:0},mission:'controller',route:[[7,7],[4,16]],units:expandSquad(squadPreset('simClaim'))},
    {entry:{x:38,y:49},mission:'base',units:expandSquad(squadPreset('simMass'))}
  ]
  let frame,formed=false
  for(let i=0;i<85;i++){
    frame=await tick(i?null:input)
    const units=frame.objects.filter(o=>o.user==='sim-attacker'&&o.type==='creep')
    assert.equal(new Set(units.map(c=>c.y*50+c.x)).size,units.length)
    if(!i){
      assert.equal(units.length,2)
      assert.equal(object(frame,'sim-unit-0').ageTime,input.time+600)
      assert.equal(object(frame,'sim-unit-4').ageTime,input.time+1500)
    }
    if(frame.groups[0].waypoint<2)assert.equal(frame.controllerAttacks,0)
    const army=units.filter(c=>c.name.startsWith('B'))
    const span=key=>Math.max(...army.map(c=>c[key]))-Math.min(...army.map(c=>c[key]))
    if(army.length===36&&span('x')===5&&span('y')===5)formed=true
  }
  assert.ok(formed)
  assert.equal(frame.groups[0].controllerAttacks,1)
  assert.equal(frame.groups[0].waypoint,2)
  assert.equal(frame.groups[1].controllerAttacks,0)
  assert.ok(frame.upgradeBlocked>900&&object(frame,'ctl').upgradeBlocked>frame.gameTime)
  assert.ok(frame.groups[1].damage>0)
  assert.equal(frame.status,'running')
})

test('controller-only mission uses processor cooldown, honors safe mode, then succeeds',async()=>{
  const input=fixture('module.exports.loop=()=>{}')
  input.objects=[{...input.objects[0],x:23,y:2,safeMode:56}]
  input.analysis={mission:'controller'}
  const tick=instance()
  let frame=await tick(input)
  for(let i=0;i<4;i++)frame=await tick()
  assert.equal(frame.controllerAttacks,0)
  assert.equal(frame.status,'running')
  for(let i=0;i<10&&frame.status==='running';i++)frame=await tick()
  assert.equal(frame.status,'won')
  assert.equal(frame.controllerAttacks,1)
  assert.ok(frame.upgradeBlocked>0)
})

test('headless groups share an entry without overlapping or losing pending units',async()=>{
  const input=fixture('module.exports.loop=()=>{}')
  input.analysis={groups:[{preset:'quad',route:[[23,5]]},{preset:'claim'}]}
  input.entries=[input.entry,input.entry]
  const tick=instance()
  const first=await tick(input)
  assert.deepEqual(first.groups.map(g=>g.pending),[3,3])
  assert.equal(first.pending,6)
  for(let i=0;i<10;i++){
    const frame=await tick()
    assert.equal(frame.alive,8)
    if(i===9)assert.equal(frame.pending,0)
  }
})

test('headless analysis counts actual tower and spawn actions and excludes private state',async()=>{
  const tick=instance()
  const input=fixture(`module.exports.loop=()=>{
    if(Game.time===51)Game.spawns.Home.spawnCreep([MOVE],'Scout')
    Game.getObjectById('tower').attack(Game.rooms.E12N21.find(FIND_HOSTILE_CREEPS)[0])
  }`)
  input.analysis={squad:['25*attack 25*move','25*heal 25*move']}
  let frame=await tick(input)
  assert.equal(frame.total,2)
  assert.equal(frame.pending,1)
  assert.equal(frame.towerShots,1)
  assert.equal(frame.spawned,1)
  for(let i=0;i<5;i++)frame=await tick()
  assert.equal(frame.spawnCompletions,1)
  assert.equal(frame.towerReserve,940)
  assert.equal(frame.towerShots,6)
  assert.deepEqual(frame.objects,[])
  assert.ok(!JSON.stringify(frame).match(/Scout|private-test-marker|Gate|Alice/))
})

test('a script spawns a defender, remembers it, moves it and controls tower fire',async()=>{
  const tick=instance()
  const input=fixture(`
    const next=require('boot')
    module.exports.loop=()=>{
      if(Game.time!==50+next()||Game.shard.name!=='shard2'||!Game.flags.Gate)throw Error('bad tick')
      if(Game.time===51){
        if(Game.spawns.Home.spawnCreep([MOVE],'Scout',{directions:[TOP],memory:{ready:true}})!==OK)throw Error('cannot spawn')
      }
      if(Game.time===52)Game.getObjectById('tower').attack(Game.rooms.E12N21.find(FIND_HOSTILE_CREEPS)[0])
      const s=Game.creeps.Scout
      if(s&&!s.spawning&&s.memory.ready)s.move(LEFT)
    }`)
  input.units=expandSquad(squadPreset('simScout'))
  const first=await tick(input)
  assert.equal(first.spawned,1)
  assert.equal(first.damage,0,'natural decay is not siege damage')
  assert.equal(object(first,'sp').spawning.name,'Scout')
  assert.equal(object(first,'tower').store.energy,1000)
  const second=await tick()
  assert.equal(object(second,'tower').store.energy,990)
  assert.ok(object(second,'sim-unit-0').hits<object(first,'sim-unit-0').hits)
  let frame=second
  for(let i=0;i<6;i++)frame=await tick()
  const scout=frame.objects.find(o=>o.name==='Scout')
  assert.ok(!scout.spawning&&scout.x<20&&scout.y===19)
  assert.equal(frame.gameTime,59)
  assert.equal(input.memory.t,1)
  assert.ok(!JSON.stringify(frame).includes('private-test-marker'))
})

test('pathfinder, resource transfer, construction and activation of safe mode use room intents',async()=>{
  const tick=instance()
  const input=fixture(`module.exports.loop=()=>{
    const room=Game.rooms.E12N21
    const path=PathFinder.search(new RoomPosition(10,10,room.name),{pos:new RoomPosition(16,16,room.name),range:1})
    if(path.incomplete||path.path.length!==5)throw Error('path')
    if(Game.time===51){
      room.controller.activateSafeMode()
      Game.creeps.Hauler.transfer(Game.getObjectById('tower'),RESOURCE_ENERGY)
      room.createConstructionSite(25,25,STRUCTURE_ROAD)
    }
  }`)
  object(input,'tower').store.energy=500
  input.objects.push({_id:'hauler',type:'creep',name:'Hauler',room:input.name,user:input.player.id,x:21,y:21,
    ageTime:1551,body:[{type:'carry',hits:100},{type:'move',hits:100}],store:{energy:40},storeCapacity:50,
    fatigue:0,hits:200,hitsMax:200,actionLog:{}})
  const frame=await tick(input)
  assert.equal(object(frame,'tower').store.energy,540)
  assert.ok(object(frame,'ctl').safeMode>frame.gameTime)
  assert.ok(frame.objects.some(o=>o.type==='constructionSite'&&o.structureType==='road'))
})

test('a rejected script cannot silently activate basic defense or return private exception text',async()=>{
  const tick=instance()
  const error=await tick(fixture("module.exports.loop=()=>{throw Error(Memory.private)}"))
  assert.deepEqual(Object.keys(error),['frames'])
  assert.ok(!JSON.stringify(error).includes('private-test-marker'))
  const fresh=await instance()(fixture(`module.exports.loop=()=>{
    if(typeof process!=='undefined'||typeof fetch!=='undefined'||typeof __TAURI__!=='undefined') throw Error()
    try{require('node:fs')}catch{return}
    throw Error()
  }`))
  assert.equal(fresh.tick,1)
  assert.equal(fresh.towerEnergy,0)
})
