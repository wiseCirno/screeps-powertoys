import game from '@screeps/engine/dist/game/game.js'
import processRoom from '@screeps/engine/dist/processor.js'
import utils from '@screeps/engine/dist/utils.js'
import {constants as C,pathFinder,begin,commit} from './driver.js'
import {attacker,building,objectives} from './assault.js'
import {roomFlags} from '../ui/room-actions.js'
import {battalions} from './groups.js'

const noop=()=>{}
const quiet={log:noop,warn:noop,error:noop,addVisual:noop,getVisual:()=>'',clearVisual:noop,getVisualSize:()=>0}
Object.assign(globalThis,C,{global:globalThis,console:quiet})
const basic=`module.exports.loop=function(){
  for(const room of Object.values(Game.rooms)){
    const enemies=room.find(FIND_HOSTILE_CREEPS)
    for(const tower of room.find(FIND_MY_STRUCTURES,{filter:{structureType:STRUCTURE_TOWER}})){
      const first=tower.pos.findClosestByRange(enemies)
      if(first)tower.attack(first)
    }
    for(const guard of room.find(FIND_MY_CREEPS)){
      const enemy=guard.pos.findClosestByRange(enemies)
      if(!enemy)continue
      if(guard.getActiveBodyparts(ATTACK)&&guard.attack(enemy)===ERR_NOT_IN_RANGE)guard.moveTo(enemy)
      if(guard.getActiveBodyparts(RANGED_ATTACK)&&guard.rangedAttack(enemy)===ERR_NOT_IN_RANGE)guard.moveTo(enemy)
    }
  }
}`
function makeIntents(){
  const list=Object.create(null)
  return {list,set(id,key,value){(list[id]??={})[key]=value},
    remove(id,key){if(list[id])delete list[id][key]},
    pushByName(id,key,value,limit){
      const items=((list[id]??={})[key]??=[])
      if(limit&&items.length>=limit)return false
      items.push(value);return true
    },
    push(key,value){(list[key]??=[]).push(value)}
  }
}
function simulation(input){
  const {name,shard,player,terrain,rampartHits,analysis}=input
  const army=battalions(input)
  const uid=player.id,modules=input.modules||{main:basic}
  const time=input.time||1
  const objects=Object.create(null)
  const users={...input.users,[attacker]:{_id:attacker,username:'LocalOpponent'}}
  const user=users[uid]={...users[uid],_id:uid,username:player.name,cpu:player.cpu||100,
    gcl:player.gcl||0,power:player.power||0,money:player.money||0,resources:player.resources||{},rooms:[name]}
  for(const [i,o] of input.objects.entries()){
    if(o.type==='flag')continue
    if(o.type==='rampart'&&Number.isFinite(rampartHits)){
      if(!rampartHits)continue
      o.hits=rampartHits;o.hitsMax=Math.max(o.hitsMax||0,rampartHits)
    }
    o.room=name
    o._id??='object-'+i
    if(o.user&&!users[o.user])users[o.user]={_id:o.user,username:'Unknown'}
    if(o.type==='creep')o.body=Object.values(o.body||{}).filter(Boolean)
    if(o.type==='controller'&&o.user)o.downgradeTime??=time+C.CONTROLLER_DOWNGRADE[o.level]
    if(o.type==='tower')o.store??={energy:o.energy||0}
    objects[o._id]=o
  }
  const primary=Object.values(objects).some(o=>building(o)&&['tower','spawn'].includes(o.type))
  const terrainData=Uint8Array.from(terrain,Number)
  pathFinder.setTerrain(terrainData)
  const open=(start,step)=>Array.from({length:50},(_,i)=>terrainData[start+i*step]).some(t=>!(t&1))
  const gridData={[utils.roomNameToXY(name).join(',')]:{t:open(0,1),b:open(2450,1),l:open(0,50),r:open(49,50)}}
  const flags=typeof input.flags==='string'?input.flags:(input.flags||[]).map(f=>[f.name.replaceAll('|','$VLINE$').replaceAll('~','$TILDE$'),f.color,f.secondaryColor,f.x,f.y].join('~')).join('|')
  const data={name,user,users,roomObjects:objects,time,rooms:{[name]:{_id:name,active:true}},
    cpu:500,cpuBucket:10000,userCodeTimestamp:1,roomEventLog:{},userPowerCreeps:{},
    flags:flags?[{_id:'flags',room:name,user:uid,data:flags}]:[],
    market:{orders:{all:{}},history:{},myOrders:[]},transactions:{incoming:[],outgoing:[]},
    staticTerrainData:{[name]:terrainData},accessibleRooms:JSON.stringify([name]),mapGrid:{gridData},size:input.size||202}
  const roomInfo={_id:name}
  const stats={tick:0,total:army.total,damage:0,breaches:0,destroyed:0,towerEnergy:0,spawned:0,actions:0,controllerAttacks:0}
  const counters={towerShots:0,creepAttacks:0,repairs:0,heals:0,spawnCompletions:0,defenderDeaths:0}
  const pressure=new Map()
  const initial=analysis&&new Map(input.objects.map((o,index)=>[o._id,index]))
  if(analysis&&!army.controlOnly&&!objectives(Object.values(objects),primary).length)throw Error('no objectives')
  let memory=JSON.stringify(input.memory||{}),segments={},local=''
  const interShard={getLocal:()=>local,setLocal:s=>{local=String(s)},getRemote:()=>null}
  function runScript(){
    const intents=makeIntents()
    let written
    const raw={get:()=>memory,set:s=>{written=String(s)},segments,setActiveSegments:noop,
      setPublicSegments:noop,setDefaultPublicSegment:noop,setActiveForeignSegment:noop}
    const now=Date.now()
    game.init(globalThis,modules,data,intents,raw,quiet,[],500,()=>Date.now()-now,undefined,undefined,()=>({}),noop)
    Game.shard={name:shard,type:'normal',ptr:false}
    globalThis.InterShardMemory=interShard
    game.run(uid)
    if(typeof globalThis.require.cache.main?.loop!=='function')throw Error('main')
    memory=written??(raw._parsed?JSON.stringify(raw._parsed):memory)
    segments=raw.segments
    return utils.storeIntents(uid,intents.list,data)[name]||{}
  }
  return async function tick(){
    army.enter(data)
    const before=Object.values(objects)
    const spawning=analysis&&before.filter(o=>o.type==='creep'&&o.user===uid&&o.spawning)
    const prior=before.filter(building).map(o=>[o._id,o.type,o.hits])
    const defense=runScript()
    stats.actions+=Object.keys(defense).length
    const intents=army.orders(data,before,objectives(before,primary))
    begin(data)
    await processRoom(name,{roomObjects:objects,users,gameTime:data.time,roomInfo,flags:data.flags,
      roomTerrain:{one:{terrain}},intents:{users:{[uid]:{objects:defense},[attacker]:{objects:intents}}}})
    commit()
    data.time++;stats.tick++
    const buildings=new Map(prior.map(([id,,hits])=>[id,hits]))
    const destroyed=new Set()
    for(const {event,objectId,data:detail} of JSON.parse(data.roomEventLog[name]||'[]')){
      if(analysis){
        const actor=objects[objectId]||before.find(o=>o._id===objectId)
        if(actor?.user===uid){
          if(event===C.EVENT_ATTACK&&detail.targetId.startsWith('sim-unit-')){
            if(actor.type==='tower')counters.towerShots++
            if(actor.type==='creep')counters.creepAttacks++
          }
          if(event===C.EVENT_REPAIR)counters.repairs++
          if(event===C.EVENT_HEAL)counters.heals++
          if(event===C.EVENT_OBJECT_DESTROYED&&actor.type==='creep')counters.defenderDeaths++
        }
      }
      if(event===C.EVENT_ATTACK_CONTROLLER&&army.byId.has(objectId)){
        army.byId.get(objectId).controllerAttacks++
        stats.controllerAttacks++
      }
      if(event===C.EVENT_OBJECT_DESTROYED)destroyed.add(objectId)
      if(event===C.EVENT_ATTACK&&buildings.has(detail.targetId)&&objectId.startsWith('sim-unit-')){
        const hp=buildings.get(detail.targetId)
        const amount=Math.min(hp,detail.damage)
        stats.damage+=amount
        const group=army.byId.get(objectId)
        if(group)group.damage+=amount
        if(analysis&&amount>0&&initial.has(detail.targetId)){
          const id=detail.targetId
          if(!pressure.has(id))pressure.set(id,{index:initial.get(id),first:stats.tick,damage:0})
          const site=pressure.get(id)
          site.damage+=amount
          site.last=stats.tick
        }
        buildings.set(detail.targetId,hp-amount)
      }
    }
    for(const [id,type] of prior){
      const o=objects[id]
      if(!o&&destroyed.has(id)){
        stats.destroyed++
        if(type==='rampart'||type==='constructedWall')stats.breaches++
      }else if(type==='tower'&&Object.values(o?.actionLog||{}).some(Boolean))stats.towerEnergy+=C.TOWER_ENERGY_COST
    }
    const live=Object.values(objects)
    stats.spawned+=live.filter(o=>o.type==='creep'&&o.user===uid&&o.spawning&&!before.includes(o)).length
    const groups=army.report(objects)
    const alive=groups.reduce((s,g)=>s+g.alive,0),pending=groups.reduce((s,g)=>s+g.pending,0)
    const ctl=live.find(o=>o.type==='controller')
    const upgradeBlocked=Math.max(0,(ctl?.upgradeBlocked||0)-data.time)
    const targetsLeft=army.controlOnly?Number(!stats.controllerAttacks):objectives(live,primary).length
    const defeated=army.controlOnly?!groups.some(g=>g.claimers):!alive
    const status=!targetsLeft?'won':defeated?'lost':stats.tick>=1500?'timeout':'running'
    if(analysis){
      counters.spawnCompletions+=spawning.filter(o=>objects[o._id]&&!o.spawning).length
      let towers=0,towerReserve=0,spawns=0,defenders=0,attackerHP=0,safeModeTicks=0
      for(const o of live){
        if(o.type==='creep'&&o.user===attacker)attackerHP+=o.hits
        if(o.user!==uid)continue
        if(o.type==='tower'){towers++;towerReserve+=o.store?.energy||0}
        if(o.type==='spawn')spawns++
        if(o.type==='creep'&&!o.spawning)defenders++
        if(o.type==='controller')safeModeTicks=Math.max(0,(o.safeMode||0)-data.time)
      }
      // A headless run does not need to serialize the room, flags or script data.
      const hotspots=status!=='running'||stats.tick===(analysis.ticks??1500)
        ?[...pressure.values()].sort((a,b)=>b.damage-a.damage).slice(0,5):undefined
      return {...stats,...counters,status,alive,pending,targetsLeft,towers,towerReserve,spawns,defenders,groups,upgradeBlocked,
        attackerHP,safeModeTicks,hotspots,objects:[]}
    }
    return {...stats,status,alive,pending,targetsLeft,gameTime:data.time,flags:roomFlags(data.flags.find(f=>f.user===uid)?.data),
      target:groups[0].target,groups,upgradeBlocked,objects:live}
  }
}
let step
globalThis.dispatch=async json=>{
  const input=JSON.parse(json)
  try{
    if(input)step=simulation(input)
    return JSON.stringify(await step())
  }catch(error){
    // Only numeric source locations. Never forward exception text, code or Memory.
    const frames=[...String(error?.stack).matchAll(/<anonymous>:(\d+):(\d+)/g)].slice(0,5).map(m=>[+m[1],+m[2]])
    return JSON.stringify({frames})
  }
}
