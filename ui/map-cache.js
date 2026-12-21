// Device preferences. Public map data is keyed by shard, never by camera
// position. Durations are in hours, with -1 denoting no automatic expiry.
export const mapDefaults={terrain:2160,minerals:-1,buildings:1,strongholds:24}
export const mapDurations=[1,6,12,24,72,168,720,2160,4320,-1]
const preferenceKey='atlas.mapCache'
const epochs=new Map()
function loadOptions(){
  try{
    const saved=JSON.parse(localStorage.getItem(preferenceKey))
    return Object.fromEntries(Object.entries(mapDefaults).map(([k,d])=>[k,mapDurations.includes(saved?.[k])?saved[k]:d]))
  }catch{return {...mapDefaults}}
}
let options=loadOptions()
export const mapOptions=()=>options
export function setMapOptions(next){
  localStorage.setItem(preferenceKey,JSON.stringify(next))
  options=loadOptions()
}
export function mapAge(kind){
  const hours=options[kind]
  return hours===-1?Infinity:hours*3600000
}

// A refresh invalidates the entire shard without reading hundreds of sectors.
// An older HTTP/readback job may finish later, but cannot repopulate it.
export function mapEpoch(shard){
  if(!epochs.has(shard)){
    let value=0
    try{value=Number(localStorage.getItem('atlas.mapEpoch.'+shard))||0}catch{}
    epochs.set(shard,value)
  }
  return epochs.get(shard)
}
export function refreshShard(shard){
  const next=Math.max(Date.now(),mapEpoch(shard)+1)
  epochs.set(shard,next)
  try{localStorage.setItem('atlas.mapEpoch.'+shard,String(next))}catch{}
  return next
}
