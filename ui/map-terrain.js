import {locationOf} from './world.js'
import {mapAge,mapEpoch} from './map-cache.js'

// Four 2-bit cells per byte, 625 bytes per room. One
// IndexedDB record per 10×10 sector keeps a wide pan to a handful of reads.
const quads=Array.from({length:256},(_,i)=>i.toString(4).padStart(4,'0'))
export function packTerrain(raw){
  if(typeof raw!=='string'||!/^[0-3]{2500}$/.test(raw))return
  const bytes=new Uint8Array(625)
  for(let i=0,j=0;i<2500;i+=4){
    bytes[j++]=((raw.charCodeAt(i)&3)<<6)|((raw.charCodeAt(i+1)&3)<<4)|
      ((raw.charCodeAt(i+2)&3)<<2)|(raw.charCodeAt(i+3)&3)
  }
  return bytes
}
function unpack(bytes){
  let s=''
  for(let i=0;i<bytes.length;i++)s+=quads[bytes[i]]
  return s
}
function sector(shard,name){
  const {x,y}=locationOf(name)
  return shard+':'+Math.floor(x/10)+','+Math.floor(y/10)
}

let db
async function storage(key,changes){
  if(typeof indexedDB==='undefined')return
  db??=new Promise((resolve,reject)=>{
    const open=indexedDB.open('atlas-terrain-v1',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('sectors')
    open.onsuccess=()=>{
      open.result.onversionchange=()=>{open.result.close();db=null}
      resolve(open.result)
    }
    open.onerror=open.onblocked=()=>reject('cacheError')
  })
  const connection=await db
  return new Promise((resolve,reject)=>{
    const tx=connection.transaction('sectors',changes?'readwrite':'readonly')
    const store=tx.objectStore('sectors'),read=store.get(key)
    // Merge partial responses atomically, including a room opened separately.
    if(changes)read.onsuccess=()=>store.put({...read.result,...changes},key)
    tx.oncomplete=()=>resolve(read.result)
    tx.onabort=()=>reject('cacheError')
  })
}

// Keep the original terrain keys. Other layers use distinct namespaces in
// the same store and have independent timestamps for every room.
export function createSectorCache(kind,{store=storage,limit=160,encode=v=>v,decode=v=>v,clock=Date.now,namespace=kind}={}){
  const memory=new Map(),pending=new Map()
  const prefix=kind==='terrain'?'':namespace+':'
  function open(key){
    const cached=memory.get(key)
    if(cached)memory.delete(key)
    const entry=cached||Promise.resolve().then(()=>store(key)).catch(()=>null)
      .then(data=>data&&typeof data==='object'?data:{})
    memory.set(key,entry)
    if(memory.size>limit)memory.delete(memory.keys().next().value)
    return entry
  }
  async function readBlock(shard,names,packed=false){
    const groups=new Map(),values=new Map()
    const epoch=mapEpoch(shard),age=mapAge(kind),now=clock()
    let expires=Infinity
    for(const name of names){
      const key=prefix+sector(shard,name)
      if(!groups.has(key))groups.set(key,[])
      groups.get(key).push(name)
    }
    await Promise.all(Array.from(groups,async([key,list])=>{
      const block=await open(key)
      const migrated={}
      for(const name of list){
        let row=block[name]
        // Older installs stored just the 625 packed bytes. Start the first
        // retention period on upgrade, unless the user forced a refresh.
        if(kind==='terrain'&&!epoch&&row instanceof Uint8Array&&row.length===625){
          row=block[name]=migrated[name]={at:now,epoch,data:row}
        }
        if(row?.epoch!==epoch||!Number.isFinite(row.at)||row.at>now||now-row.at>=age)continue
        const value=decode(row.data,packed)
        if(value===undefined)continue
        expires=Math.min(expires,row.at+age)
        values.set(name,value)
      }
      if(Object.keys(migrated).length&&epoch===mapEpoch(shard))try{await store(key,migrated)}catch{}
    }))
    return epoch===mapEpoch(shard)?{values,expires}:{values:new Map(),expires:Infinity}
  }
  async function read(shard,names,packed=false){
    return (await readBlock(shard,names,packed)).values
  }
  async function save(shard,values,epoch=mapEpoch(shard),at=clock()){
    const byKey=new Map()
    for(const [name,raw] of values){
      const data=encode(raw)
      if(data===undefined||!locationOf(name))continue
      const key=prefix+sector(shard,name)
      if(!byKey.has(key))byKey.set(key,{})
      byKey.get(key)[name]={at,epoch,data}
    }
    await Promise.all(Array.from(byKey,async([key,changes])=>{
      const block=await open(key)
      if(epoch!==mapEpoch(shard))return
      for(const name in changes)if(block[name]?.epoch===epoch&&block[name].at>at)delete changes[name]
      if(!Object.keys(changes).length)return
      Object.assign(block,changes)
      try{await store(key,changes)}catch{} // Quota or disabled storage: retain the memory copy.
    }))
  }
  // Share in-flight rooms between the world map, previews and room browser.
  async function fill(shard,names,values,fetch){
    const missing=[],jobs=new Set(),shared=new Set()
    const epoch=mapEpoch(shard),key=shard+':'+epoch+':'
    for(const name of names){
      if(values.has(name))continue
      const job=pending.get(key+name)
      if(job)shared.add(job)
      else missing.push(name)
    }
    if(missing.length){
      const job=Promise.resolve().then(()=>fetch(missing)).then(async result=>{
        const accepted=new Map()
        for(const name of missing)if(result.has(name))accepted.set(name,result.get(name))
        await save(shard,accepted,epoch)
        return accepted
      }).finally(()=>{for(const name of missing)pending.delete(key+name)})
      for(const name of missing)pending.set(key+name,job)
      jobs.add(job)
    }
    // Opening a room can cancel an offscreen map batch that the room just
    // joined. Fall back to the caller's own endpoint for those rooms only.
    for(const job of shared)jobs.add(job.catch(()=>new Map()))
    for(const data of await Promise.all(jobs)){
      for(const name of names)if(data.has(name))values.set(name,data.get(name))
    }
    if(epoch!==mapEpoch(shard))throw 'cancelled'
    if(shared.size){
      const retry=names.filter(name=>!values.has(name)&&!missing.includes(name))
      if(retry.length)await fill(shard,retry,values,fetch)
    }
    return values
  }
  return {read,readBlock,save,fill}
}
export function createTerrainCache(store,limit){
  return createSectorCache('terrain',{store,limit,encode:packTerrain,
    decode:(data,packed)=>data instanceof Uint8Array&&data.length===625?(packed?data:unpack(data)):undefined})
}
export const terrainCache=createTerrainCache()
export const mineralCache=createSectorCache('minerals',{decode:value=>value===null||
  (/^[HOUKLZX]$/.test(value?.type)&&Number.isInteger(value.density)&&value.density>=1&&value.density<=4)?value:undefined})
