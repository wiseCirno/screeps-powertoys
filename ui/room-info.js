// Map stats usually include sign.username. Room streams use sign.user instead.
export function signInfo(sign,users){
  if(typeof sign?.text!=='string'||!sign.text.trim())return
  const username=sign.username||users?.[sign.user]?.username
  const at=new Date(sign.datetime??NaN).getTime()
  return {text:sign.text,username,at:Number.isFinite(at)?at:undefined,tick:sign.time}
}

export function powerState(value){
  if(value===true||value===1)return true
  if(value===false||value===0)return false
}

export function remaining(end,tick){
  if(Number.isFinite(end)&&tick>0)return Math.max(0,end-tick)
}

export function objectsAt(objects,[x,y],unit){
  // The rendered creep can still be travelling between two logical tiles.
  const moving=unit&&objects.find(o=>o._id===unit)
  const matches=objects.filter(o=>o!==moving&&o.x===x&&o.y===y)
  const priority=o=>o.type==='rampart'?3:o.type==='road'?2:['creep','powerCreep'].includes(o.type)?1:0
  matches.sort((a,b)=>priority(a)-priority(b))
  return moving?[moving,...matches]:matches
}

export const partColors={
  tough:'#fff',move:'#a9b9c7',work:'#ffe56b',carry:'#858585',attack:'#fa4145',
  ranged_attack:'#6799ff',heal:'#65fd71',claim:'#b99cfb'
}

// Logical tile ranges, including diagonals. Boosts change power, never reach.
export function attackRanges(unit){
  if(unit?.type!=='creep'||unit.spawning)return []
  const parts=new Set(bodyParts(unit.body).filter(p=>p.hits>0).map(p=>p.type))
  const ranges=[]
  if(parts.has('ranged_attack'))ranges.push({type:'ranged_attack',radius:3})
  if(parts.has('attack'))ranges.push({type:'attack',radius:1})
  else if(parts.has('work'))ranges.push({type:'work',radius:1})
  return ranges
}

export function bodyParts(body){
  return Object.values(body||{}).filter(p=>p?.type).map(p=>({
    type:p.type,boost:p.boost,hits:Number.isFinite(p.hits)?Math.max(0,Math.min(100,p.hits)):100
  }))
}

// Use the map's own CSS pixels, including when the app uses text zoom.
export function floatingPosition(point,area,box){
  const axis=(pos,size,length)=>{
    const candidate=pos+16+length<=size-8?pos+16:pos-16-length
    return Math.max(8,Math.min(size-length-8,candidate))
  }
  return [axis(point.x,area.w,box.w),axis(point.y,area.h,box.h)]
}
