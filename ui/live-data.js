import {roomFlags} from './room-actions.js'

// A room subscription starts with full objects. Following frames contain sparse
// object and array-index patches. Share unchanged branches across recent ticks.
const unsafe=new Set(['__proto__','constructor','prototype'])
export function patch(base,delta){
  if(!delta||typeof delta!=='object'||Array.isArray(delta))return delta
  const array=Array.isArray(base)
  // A repeated value or an empty patch needs no new history branch.
  // Keep the old array/object until the first effective change.
  let next=base&&typeof base==='object'?base:{}
  for(const [key,value] of Object.entries(delta)){
    if(unsafe.has(key)||array&&(!/^\d{1,5}$/.test(key)||Number(key)>next.length))continue
    const present=Object.hasOwn(next,key)
    const updated=value===null?null:patch(present?next[key]:undefined,value)
    if(value===null ? !present : present&&Object.is(next[key],updated))continue
    if(next===base)next=array?base.slice():{...base}
    if(value===null)delete next[key]
    else next[key]=updated
  }
  return next
}
export function advanceRoom(previous,packet){
  // The initial room snapshot can precede the first numbered tick.
  const tick=packet.gameTime??packet.tick??previous?.tick??0
  if(!packet.objects||typeof packet.objects!=='object'||!Number.isSafeInteger(tick))return previous
  if(previous&&tick<previous.tick)return previous
  const frame={tick,objects:patch(previous?.objects,packet.objects),users:patch(previous?.users,packet.users||{})}
  if('flags' in packet)frame.flags=roomFlags(packet.flags)
  else if(previous?.flags)frame.flags=previous.flags
  return frame
}
// Each archive starts with a full snapshot, followed by sparse patches. A
// missing patch invalidates all subsequent ticks, including the requested one.
export function replayFrames(chunk,room,tick){
  const base=tick-tick%100
  if(chunk?.room!==room||chunk.base!==base||!Number.isSafeInteger(tick)||tick<1)throw Error('incomplete')
  const frames=[]
  for(let n=base;n<base+100;n++){
    const objects=chunk.ticks?.[n]
    if(!objects||typeof objects!=='object'||Array.isArray(objects))break
    frames.push(advanceRoom(frames.at(-1),{tick:n,objects,users:n===base?chunk.users:undefined}))
  }
  if(!frames[tick-base])throw Error('incomplete')
  return frames
}
// Seconds per transition. Never queue a visual backlog on faster shards.
export const roomAnimationTime=(previous,tick,paused,interval=2.2)=>
  !paused&&previous!=null&&tick===previous+1?Math.max(.001,Math.min(1.9,interval*.9)):.001
export function liveObjects(frame){
  return Object.values(frame.objects).filter(o=>o&&o.type&&Number.isInteger(o.x)&&Number.isInteger(o.y)&&o.x>=0&&o.y>=0&&o.x<50&&o.y<50)
}
export function visibleObjects(frame){
  // The raw snapshot keeps incubating units for statistics and sparse updates.
  const all=liveObjects(frame)
  const incubating=new Set()
  const key=(o,name)=>[o.user,o.x,o.y,name].join(':')
  for(const o of all)if(o.type==='spawn'&&o.spawning?.name)incubating.add(key(o,o.spawning.name))
  return all.filter(o=>o.type!=='creep'||!(o.spawning||o.spawning==null&&incubating.has(key(o,o.name)))).concat(frame.flags||[])
}
export function consoleLines(packet,shard){
  const source=packet.shard??packet.messages?.shard
  if(source&&source!==shard)return []
  const rows=[]
  function push(kind,list){
    if(list==null)return
    for(const value of Array.isArray(list)?list:[list]){
      const line=typeof value==='string'?value:JSON.stringify(value)
      if(line)rows.push({kind,text:line.slice(0,16384),at:Date.now()})
    }
  }
  push('log',packet.messages?.log)
  push('result',packet.messages?.results)
  push('error',packet.error)
  return rows.slice(-500)
}
export const canEdit=keys=>keys.length>0&&keys.length<=80&&keys.join('.').length<=1024&&keys.every(k=>!unsafe.has(k)&&/^[a-z0-9_.-]+$/i.test(k))
export function parseEdit(text){
  if(text.length>1048576)throw Error()
  return JSON.parse(text,(k,v)=>{
    if(unsafe.has(k)||typeof v==='number'&&(!Number.isFinite(v)||Number.isInteger(v)&&!Number.isSafeInteger(v)))throw Error()
    return v
  })
}
export function sampleFrame(room,tick,player,badge){
  const objects={}
  room.buildings.forEach(([type,x,y,energy],i)=>{
    const _id='b'+i
    const shared=['road','source','mineral','constructedWall','container'].includes(type)
    const object={_id,type,x,y,room:room.name,user:shared?undefined:player}
    if(type==='controller'){
      Object.assign(object,{level:room.level||0,progress:room.progress,progressTotal:room.goal,isPowerEnabled:room.name==='E12N23'})
      if(room.home)Object.assign(object,{downgradeTime:tick+106255,safeModeAvailable:7,
        sign:{user:player,text:'Welcome to Sandbox!',datetime:Date.now()-86400000}})
      if(!room.home){delete object.user;object.reservation={user:player}}
    }else if(type==='source')Object.assign(object,{energy:3000,energyCapacity:3000})
    else if(type==='mineral')Object.assign(object,{mineralType:room.mineral||'H',mineralAmount:16000})
    else{
      const capacity=({extension:room.level===8?200:50,spawn:300,lab:2000,storage:1000000,terminal:300000,tower:1000,link:800,powerSpawn:5000})[type]||0
      const hp=type==='rampart'?room.shield||5000:5000
      Object.assign(object,{hits:hp,hitsMax:type==='rampart'?300000000:hp})
      if(capacity){
        const store=type==='terminal'?{energy:45000,oxidant:1500,battery:320}:type==='storage'?{energy:room.energy-45000}:{energy:energy??capacity}
        if(type==='lab'&&energy!==0)store.XUHO2=3000
        if(type==='powerSpawn')store.power=room.powerBuffer
        Object.assign(object,{store,storeCapacity:capacity})
        if(!['terminal','storage'].includes(type))object.storeCapacityResource={energy:capacity}
        if(type==='lab'||type==='powerSpawn'){
          const lab=type==='lab',extra=lab?3000:100
          object.storeCapacityResource[lab?'XUHO2':'power']=extra
          object.storeCapacity+=extra
        }
      }
    }
    objects[_id]=object
  })
  const path=room.patrol||[],count=Math.min(room.creeps??0,path.length)
  for(let i=0;i<count;i++){
    const [x,y]=path[(tick+Math.floor(path.length*i/count))%path.length]
    const _id='unit'+i
    objects[_id]={_id,type:'creep',x,y,name:'Worker '+i,user:player,room:room.name,hits:300,hitsMax:300,
      body:['work','carry','move'].map(type=>({type,hits:100})),store:{energy:30},storeCapacity:50,
      fatigue:0,ageTime:tick+1500-(tick%1500),actionLog:{}}
    if(i===0)Object.assign(objects[_id],{
      body:Array.from({length:50},(_,j)=>({type:j<10?'carry':j<33?'work':'move',hits:j<2?0:100,
        boost:j>=10&&j<18?'XUHO2':undefined})),
      hits:4800,hitsMax:5000,storeCapacity:400,store:{energy:132}
    })
  }
  return {tick,objects,users:{[player]:{username:'Sandbox',_id:player,badge}}}
}

// Narrow a change to an existing leaf when possible. A moving creep may have
// updated _move by the time a user finishes editing a different field.
export function memoryChange(keys,before,value){
  while(before&&value&&typeof before==='object'&&typeof value==='object'&&Array.isArray(before)===Array.isArray(value)){
    const names=Object.keys(before)
    if(names.length!==Object.keys(value).length||names.some(k=>!Object.hasOwn(value,k)))break
    const diff=names.filter(k=>JSON.stringify(before[k])!==JSON.stringify(value[k]))
    if(diff.length!==1||!canEdit([...keys,diff[0]]))break
    const key=diff[0]
    keys=[...keys,key];before=before[key];value=value[key]
  }
  return {keys,before,value}
}
