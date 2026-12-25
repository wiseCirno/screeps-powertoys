// Build limits indexed by controller level. Sites count towards the same limit.
export const structures={
  extension:[0,0,5,10,20,30,40,50,60],
  road:[2500,2500,2500,2500,2500,2500,2500,2500,2500],
  constructedWall:[0,0,2500,2500,2500,2500,2500,2500,2500],
  rampart:[0,0,2500,2500,2500,2500,2500,2500,2500],
  tower:[0,0,0,1,1,2,2,3,6],
  container:[5,5,5,5,5,5,5,5,5],
  storage:[0,0,0,0,1,1,1,1,1],
  link:[0,0,0,0,0,2,3,4,6],
  extractor:[0,0,0,0,0,0,1,1,1],
  lab:[0,0,0,0,0,0,3,6,10],
  terminal:[0,0,0,0,0,0,1,1,1],
  factory:[0,0,0,0,0,0,0,1,1],
  spawn:[0,1,1,1,1,1,1,2,3],
  observer:[0,0,0,0,0,0,0,0,1],
  powerSpawn:[0,0,0,0,0,0,0,0,1],
  nuker:[0,0,0,0,0,0,0,0,1]
}
export const flagColors=['#f44336','#9c27b0','#2196f3','#00bcd4','#4caf50','#ffeb3b','#ff9800','#795548','#9e9e9e','#fff']

export function roomFlags(data){
  if(typeof data!=='string'||!data)return []
  const flags=[]
  for(const row of data.split('|')){
    const [label,...values]=row.split('~')
    if(!label||values.length!==4||!values.every(s=>/^\d{1,2}$/.test(s)))continue
    const [color,secondaryColor,x,y]=values.map(Number)
    if(!flagColors[color-1]||!flagColors[secondaryColor-1]||x>49||y>49)continue
    const name=label.replaceAll('$VLINE$','|').replaceAll('$TILDE$','~')
    flags.push({_id:'flag:'+name,type:'flag',name,x,y,color,secondaryColor})
  }
  return flags
}

export function availability(objects,player){
  const ctrl=objects.find(o=>o.type==='controller')
  const owner=ctrl?.user||ctrl?.reservation?.user
  const blocked=owner&&owner!==player
  const level=ctrl?.user?ctrl.level:0
  const counts={}
  for(const o of objects){
    const key=o.type==='constructionSite'?o.structureType:o.type
    if(Object.hasOwn(structures,key))counts[key]=(counts[key]||0)+1
  }
  return Object.fromEntries(Object.entries(structures).map(([type,limits])=>{
    const limit=blocked?0:limits[level]||0
    const left=Math.max(0,limit-(counts[type]||0))
    return [type,left&&limit===2500?Infinity:left]
  }))
}

export function placementError(kind,[x,y],terrain,objects,available){
  if(![x,y].every(n=>Number.isInteger(n)&&n>=0&&n<50))return 'roomSpot'
  if(kind==='flag')return
  if(!Object.hasOwn(structures,kind)||!available[kind])return 'roomLimit'
  if(!terrain||x===0||y===0||x===49||y===49)return 'roomSpot'
  const tile=objects.filter(o=>o.x===x&&o.y===y).map(o=>o.type)
  if(tile.includes(kind)||tile.includes('constructionSite'))return 'roomSpot'
  if(kind==='extractor')return tile.includes('mineral')?undefined:'roomSpot'
  if(tile.some(t=>['controller','source','mineral','portal','deposit','keeperLair','constructedWall','terminalNode'].includes(t)))return 'roomSpot'
  if(kind!=='road'&&(+terrain[y*50+x]&1))return 'roomSpot'
  if(kind!=='rampart'&&tile.some(t=>Object.hasOwn(structures,t)&&t!=='rampart'&&
      !(t==='road'&&kind==='container'||t==='container'&&kind==='road')))return 'roomSpot'
  if(kind==='constructedWall'&&tile.includes('rampart'))return 'roomSpot'
  if(kind==='road'||kind==='container')return
  for(let j=y-1;j<=y+1;j++)for(let i=x-1;i<=x+1;i++){
    if((i===0||i===49||j===0||j===49)&&!(+terrain[j*50+i]&1))return 'roomSpot'
  }
}

// This is the per-player ceiling. Only local sites are visible in this frame.
export function draftCapacity(kind,available,objects,player){
  const sites=objects.filter(o=>o.type==='constructionSite'&&o.user===player).length
  return Math.max(0,Math.min(100-sites,available[kind]||0))
}

// Fill skipped cells on a fast stroke. Tapping toggles a single tile,
// but painting across a selection twice never erases it.
export function siteDraft(points,from,to,capacity,check){
  const byTile=new Map(points.map(p=>[p[0]+50*p[1],p]))
  if(!to&&byTile.delete(from[0]+50*from[1]))return {points:[...byTile.values()]}
  const [x,y]=from,dx=to?to[0]-x:0,dy=to?to[1]-y:0
  const steps=Math.max(Math.abs(dx),Math.abs(dy))
  let error
  for(let i=0;i<=steps;i++){
    const p=steps?[Math.round(x+i*dx/steps),Math.round(y+i*dy/steps)]:from
    const id=p[0]+50*p[1]
    if(byTile.has(id))continue
    if(byTile.size>=capacity){error='roomLimit';break}
    const issue=check(p)
    if(issue)error=issue
    else byTile.set(id,p)
  }
  return {points:[...byTile.values()],error}
}

// Each intent goes through the regular placement gateway, one at a time.
// The first failed or unconfirmed intent ends the batch. Never retry here.
export async function sendSites(kind,points,signal,place,advance){
  for(const [i,[x,y]] of points.entries()){
    if(signal.aborted)return
    try{
      await place({kind,x,y})
    }catch(e){
      const error=['roomLimit','roomSpot','denied','limited'].includes(e)?e:'txUnknown'
      if(!signal.aborted)advance(i+(error==='txUnknown'?1:0),error)
      return
    }
    if(!signal.aborted)advance(i+1)
  }
}

export function removalAction(o,controller,player){
  if(!player||!o||!o._id)return
  if(o.type==='flag'&&o.name&&(!o.user||o.user===player))return 'roomRemoveFlag'
  const owned=controller?.user===player
  if(o.type==='constructionSite'&&Object.hasOwn(structures,o.structureType)&&(owned||o.user===player))return 'roomRemoveSite'
  if(owned&&Object.hasOwn(structures,o.type)&&!(o.type==='constructedWall'&&o.decayTime!=null))return 'roomDestroy'
}

// Freeze the identity selected in the inspector, not mutable values like HP.
export function removalTarget(o){
  const {type:kind,x,y}=o
  if(kind==='flag')return {kind,x,y,name:o.name}
  const result={kind,x,y,id:o._id}
  if(kind==='constructionSite')result.structureType=o.structureType
  return result
}
export function sameTarget(o,target){
  return !!o&&o.type===target.kind&&o.x===target.x&&o.y===target.y&&
    (o.type==='flag'?o.name===target.name:o._id===target.id&&
      (o.type!=='constructionSite'||o.structureType===target.structureType))
}

// Demo changes live only for the current demo login and never enter snapshots.
const constructionCost={
  extension:3000,road:300,constructedWall:1,rampart:1,tower:5000,container:5000,storage:30000,
  link:5000,extractor:5000,lab:50000,terminal:100000,factory:100000,spawn:15000,observer:8000,
  powerSpawn:100000,nuker:100000
}
const drafts=new WeakMap()
function sandbox(account,shard){
  if(!drafts.has(account))drafts.set(account,new Map())
  const shards=drafts.get(account)
  if(!shards.has(shard))shards.set(shard,{added:[],removed:new Map(),next:0})
  return shards.get(shard)
}
export function sampleName(account,shard,kind){
  const prefix=kind==='flag'?'Flag':'Spawn',all=sandbox(account,shard).added
  let i=1
  while(all.some(o=>o.name===prefix+i))i++
  return prefix+i
}
export function placeSample(account,shard,room,input,terrain){
  const state=sandbox(account,shard),all=state.added
  const {kind,x,y,name,color,secondaryColor}=input
  if(name&&all.some(o=>o.name===name&&(o.type==='flag')===(kind==='flag')))throw 'roomNameTaken'
  const object={_id:'demo-placement-'+state.next++,room,x,y,user:account.profile.id,name}
  if(kind==='flag')Object.assign(object,{type:'flag',color,secondaryColor})
  else{
    const tile=Number(terrain?.[y*50+x])
    const factor=kind!=='road'?1:tile&1?150:tile&2?5:1
    Object.assign(object,{type:'constructionSite',structureType:kind,progress:0,progressTotal:constructionCost[kind]*factor})
  }
  all.push(object)
  return object
}
export function withSampleSites(frame,account,shard,name){
  const {added,removed}=sandbox(account,shard)
  for(const id of removed.get(name)||[])delete frame.objects[id]
  for(const o of added)if(o.room===name)frame.objects[o._id]=o
  return frame
}
export function removeSample(account,shard,room,o){
  const {added,removed}=sandbox(account,shard)
  const i=added.findIndex(item=>item.room===room&&item._id===o._id)
  if(i>=0)added.splice(i,1)
  else{
    if(!removed.has(room))removed.set(room,new Set())
    removed.get(room).add(o._id)
  }
}
