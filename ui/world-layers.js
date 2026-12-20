import {roomAt,locationOf} from './world.js'

// Matching ink for each mineral's ring and letter, then the darker center.
export const minerals={
  O:['#cccccc','#4d4d4d'],H:['#cccccc','#4d4d4d'],Z:['#f2d28b','#594d33'],
  L:['#89f4a5','#3f6147'],U:['#88d6f7','#1b617f'],K:['#9370ff','#331a80'],X:['#ff7a7a','#4f2626']
}

export function nodeStatus(node){
  if(node===null)return 'noNode'
  if(!node)return
  if(!node.active)return 'nodeRepair'
  return node.hits<node.hitsMax?'nodeDamage':'nodeActive'
}

// Undefined means no reading. null means the server explicitly reported no node.
export function mapValue(layer,stat){
  if(layer==='minerals'){
    const m=stat?.minerals0
    if(m==null)return null
    if(Object.hasOwn(minerals,m.type)&&Number.isInteger(m.density)&&m.density>=1&&m.density<=4)
      return {type:m.type,density:m.density}
  }else if(layer==='nodes'){
    const node=stat?.terminalNode
    if(node===null)return null
    if(node&&[true,false,0,1].includes(node.active)&&Number.isFinite(node.hits)&&Number.isFinite(node.hitsMax))
      return {active:!!node.active,hits:node.hits,hitsMax:node.hitsMax}
  }
}

// Only confirmed, active pairs get a link. Each sector draws its own half.
export function connections(x,y,lookup){
  if(!lookup(x,y)?.active)return []
  return [[1,0],[0,1],[-1,0],[0,-1]].filter(([dx,dy])=>lookup(x+dx,y+dy)?.active)
}

const markers={r:'#515153',w:'#09090a',pb:'#fff',m:'#b2acae',p:'#0ef',k:'#a63827',c:'#95969b',s:'#fff06b',2:'#ff982b',3:'#ff982b'}
const buildings={road:'r',constructedWall:'w',mineral:'m',source:'s',controller:'c'}
export function layoutPixels(data,colors,draw){
  const pixel=(color,x,y)=>{
    if(Number.isInteger(x)&&x>=0&&x<50&&Number.isInteger(y)&&y>=0&&y<50)draw(color,x,y)
  }
  if(Array.isArray(data)){
    for(const [kind,x,y] of data)pixel(markers[buildings[kind]]||'#65ff9c',x,y)
    return
  }
  // roomMap2 groups coordinates by object type or player ID. Draw roads first.
  const keys=Object.keys(data)
  if(data.r)keys.unshift(...keys.splice(keys.indexOf('r'),1))
  for(const key of keys){
    if(!Array.isArray(data[key]))continue
    const color=colors.get(key)
    const fill=Object.hasOwn(markers,key)?markers[key]:/^#[\da-f]{6}$/i.test(color)?color:'#ff7161'
    for(const pos of data[key])if(Array.isArray(pos))pixel(fill,pos[0],pos[1])
  }
}

// Local tour only. No generated values are used for a connected account.
export function exampleStat(name,room){
  const {x,y}=locationOf(name)
  const seed=Math.abs((Math.imul(x,73856093)^Math.imul(y,19349663))%997)
  const highway=(x<0?-x-1:x)%10===0||(y<0?-y-1:y)%10===0
  return {
    minerals0:highway?null:{type:room?.mineral||'HOUKLZX'[seed%7],density:1+seed%4},
    terminalNode:seed%37===0?null:{active:seed%23!==0,hits:seed%23===0?250000:seed%11===0?1550000:2000000,hitsMax:2000000}
  }
}

export function layerData(layer,names,response){
  const result=new Map()
  if(layer==='terrain'){
    if(!Array.isArray(response?.rooms))throw 'incomplete'
    for(const row of response.rooms){
      if(typeof row?.terrain==='string'&&/^[0-3]{2500}$/.test(row.terrain))result.set(row.room,row.terrain)
    }
    if(response.rooms.length&&!result.size)throw 'incomplete'
  }else{
    if(!response?.stats)throw 'incomplete'
    for(const name of names){
      const stat=response.stats[name]
      if(!stat)continue
      const value=mapValue(layer,stat)
      if(layer==='nodes'&&value&&Number.isSafeInteger(response.gameTime))value.tick=response.gameTime
      if(value!==undefined)result.set(name,value)
    }
    if(!result.size)throw 'incomplete'
  }
  return result
}

export function sectorValues({x,y},batch){
  const values=[]
  for(let j=y;j<y+10;j++)for(let i=x;i<x+10;i++)values.push(batch.get(roomAt(i,j)))
  return values
}
