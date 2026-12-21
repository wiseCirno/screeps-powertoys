import {createSectorCache} from './map-terrain.js'
import {mapAge,mapEpoch} from './map-cache.js'
import {structures} from './room-actions.js'

// Only persist coordinates and marker classes, never names or player IDs.
// A room frame has types, unlike the map stream where an owner's buildings
// and moving units share one array.
const layers=['minerals','buildings','strongholds']
const point=n=>Number.isInteger(n)&&n>=0&&n<50
export function fixedObjects(objects){
  const result={minerals:{},buildings:{},strongholds:{}}
  for(const entry of objects){
    if(!entry)continue
    const {type,x,y,user}=entry
    if(!point(x)||!point(y))continue
    const mineral=type==='source'||type==='mineral'
    const npc=type==='keeperLair'||type==='invaderCore'
    if(!mineral&&!npc&&!Object.hasOwn(structures,type))continue
    const fort=npc||String(user)==='2'
    const group=mineral?result.minerals:fort?result.strongholds:result.buildings
    const key=type==='source'?'s':type==='mineral'?'m':type==='keeperLair'?'k':
      fort?'2':type==='road'?'r':type==='constructedWall'?'w':'b'
    group[key]??=[]
    group[key].push([x,y])
  }
  return result
}

// Highway m points can be temporary deposits. Never keep those indefinitely.
export function fixedMarkers(name,packet,fort){
  const result={minerals:{},buildings:{},strongholds:{}}
  const highway=/0[NS]|0$/.test(name)
  for(const [kind,keys] of [['minerals',highway?['s']:['m','s']],['buildings',['r','w']],['strongholds',fort?['k','2']:['k']]]){
    for(const key of keys){
      const list=packet[key]
      if(!Array.isArray(list))continue
      for(const pos of list){
        if(Array.isArray(pos)&&point(pos[0])&&point(pos[1]))(result[kind][key]??=[]).push([pos[0],pos[1]])
      }
    }
  }
  return result
}

const stores=Object.fromEntries(layers.map(kind=>[kind,createSectorCache(kind,{namespace:'points.'+kind,limit:48})]))

export async function cacheRoomObjects(shard,name,objects){
  const fixed=fixedObjects(objects)
  await Promise.all(layers.map(kind=>stores[kind].save(shard,[[name,fixed[kind]]])))
}

// Load a static preview while subscribing. A full live packet always wins,
// even when the sector read completes after the first tick.
export function layoutPreviews(shard,world,show){
  const epoch=mapEpoch(shard),active=new Map()
  const writes=Object.fromEntries(layers.map(k=>[k,new Map()]))
  let timer,closed=false
  function flush(){
    clearTimeout(timer);timer=null
    for(const key of layers){
      const rows=writes[key]
      if(!rows.size)continue
      writes[key]=new Map()
      stores[key].save(shard,rows,epoch)
    }
  }
  function save(name,row){
    if(!row.fixed||!row.loaded||closed)return
    for(const key of layers){
      if(row.known.has(key)||!Object.keys(row.fixed[key]).length)continue
      writes[key].set(name,row.fixed[key])
      row.known.add(key)
      timer??=setTimeout(flush,250)
    }
    row.fixed=null
  }
  return {
    async watch(names){
      const next=new Set(names)
      for(const name of active.keys())if(!next.has(name))active.delete(name)
      const batch=new Map()
      for(const name of names)if(!active.has(name)){
        const row={known:new Set()}
        active.set(name,row);batch.set(name,row)
      }
      if(!batch.size)return
      const list=[...batch.keys()]
      const results=await Promise.all(layers.map(key=>stores[key].read(shard,list)))
      if(closed||epoch!==mapEpoch(shard))return
      for(const [name,row] of batch){
        if(active.get(name)!==row)continue
        const data={}
        results.forEach((map,i)=>{
          if(!map.has(name))return
          row.known.add(layers[i])
          Object.assign(data,map.get(name))
        })
        row.loaded=true
        if(row.live){save(name,row);continue}
        if(data.b){
          data[world.cells.get(name)?.playerId||'unknown']=data.b
          delete data.b
        }
        if(Object.keys(data).length)show(name,data)
      }
    },
    packet(name,objects){
      const row=active.get(name)
      if(!row||row.live||closed)return
      row.live=true
      const fort=world.strongholds?.[name]&&Date.now()-world.at<mapAge('strongholds')
      row.fixed=fixedMarkers(name,objects,fort)
      save(name,row)
    },
    dispose(){closed=true;flush();active.clear()}
  }
}
