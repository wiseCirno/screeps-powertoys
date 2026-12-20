import {eachLimit} from './reads.js'
import {freight} from './logic.js'
import groups from './terminal-resources.json' with {type:'json'}

export const resources=groups.flat()
export const roomName=s=>/^[WE](0|[1-9]\d{0,2})[NS](0|[1-9]\d{0,2})$/.test(s)
export const isDeal=op=>op==='buyNow'||op==='sellNow'
export const isListing=op=>op==='bidOrder'||op==='askOrder'
export const isBuy=op=>op==='buyNow'||op==='bidOrder'
export function depot(room,data,id){
  const t=data?.objects?.find(o=>o.type==='terminal'),c=data?.objects?.find(o=>o.type==='controller')
  if(!t||t.off||c?.level<6||!c||t.user!==id||c.user!==id||!t.store)return null
  const used=Object.values(t.store).reduce((a,b)=>a+b,0)
  if(!Number.isSafeInteger(used)||!Number.isSafeInteger(t.storeCapacity)||t.storeCapacity<used)return null
  return {room,owner:id,at:data.receivedAt,store:t.store,free:t.storeCapacity-used,capacity:t.storeCapacity,ready:t.cooldownTime||0}
}
// Keep the first available terminal stable as later requests finish out of order.
export async function discover(read,shard,id,active,progress,preferred=''){
  const rooms=await read('playerRooms',id)
  if(!rooms.shards||typeof rooms.shards!=='object')throw 'incomplete'
  const names=[...new Set((rooms.shards[shard]||[]).filter(roomName))].sort()
  if(names.includes(preferred))names.unshift(...names.splice(names.indexOf(preferred),1))
  const list=[]
  let missed=0,count=0
  await eachLimit(names,3,async name=>{
    let row
    try{row=depot(name,await read('objects',name),id)}
    catch(e){
      if(!['unavailable','network','incomplete'].includes(e))throw e
      missed++
    }
    if(!active())return
    if(row)list.push(row)
    count++
    if(list.length===1&&row||count%4===0||count===names.length)
      progress({list:[...list],count,total:names.length,missed})
  },active)
  return {list,missed}
}

// Only reduce the selected order by the actual fill, never by the requested amount.
export function applyFill(book,id,filled){
  if(!id||!Number.isSafeInteger(filled)||filled<1)return book
  const reduce=rows=>rows.map(o=>o.id===id?{...o,amount:o.amount-filled}:o).filter(o=>o.amount>0)
  return {...book,bids:reduce(book.bids),asks:reduce(book.asks)}
}

export function matchingOrders(data,type,op,id){
  const side=op==='buyNow'?'sell':'buy'
  if(!Array.isArray(data?.list))throw 'incomplete'
  return data.list.filter(o=>o.type===side&&(o.resourceType===undefined||o.resourceType===type)&&o.active!==false&&(!o.user||o.user!==id)&&
    Number.isSafeInteger(o.amount)&&o.amount>0&&o.price>0&&roomName(o.roomName)&&/^[a-f0-9]{24}$/i.test(o._id||o.id))
    .map(o=>({id:o._id||o.id,room:o.roomName,amount:o.amount,price:o.price}))
    .sort((a,b)=>(side==='sell'?a.price-b.price:b.price-a.price)||b.amount-a.amount)
}

// One bounded, read-only console query per explicit check. Deduplicate
// destinations and include the current selection even on a very deep book.
export function routeQuery(home,rows,selected,nonce){
  if(!roomName(home)||!/^[a-f0-9]{32}$/.test(nonce))throw 'invalid'
  const rooms=[...new Set([rows.find(o=>o.id===selected)?.room,...rows.map(o=>o.room)].filter(roomName))].slice(0,88)
  if(!rooms.length)throw 'invalid'
  const tag='SPT'+nonce+':'
  const expression=JSON.stringify(tag)+'+Game.time+":"+'+JSON.stringify(rooms.join(' '))+
    '.split(" ").map(r=>+Game.map.hasTerminalConnection('+JSON.stringify(home)+',r)).join("")'
  return {rooms,expression,tag}
}

export function routeResult({rooms,tag},line){
  if(typeof line!=='string'||!line.startsWith(tag))return
  const match=/^([0-9]+):([01]+)$/.exec(line.slice(tag.length))
  if(!match||match[2].length!==rooms.length||!Number.isSafeInteger(+match[1]))return
  return {tick:+match[1],routes:new Map(rooms.map((name,i)=>[name,match[2][i]==='1']))}
}

// A full slider must leave enough energy for freight. Account for the
// outgoing payload too when sending or selling energy itself.
export function quantityLimit({op,depot,resource,order,destination,peer}){
  if(!depot)return 0
  const incoming=isBuy(op)
  let max=incoming?depot.free:depot.store[resource]||0
  if(isListing(op))return max
  if(isDeal(op)&&order)max=Math.min(max,order.amount)
  if(op==='transfer'&&peer)max=Math.min(max,peer.free)
  const target=op==='transfer'?destination:order?.room
  if(!roomName(target))return max
  const energy=depot.store.energy||0
  const cost=amount=>freight({home:depot.room,other:target,pays:true,amount})+
    (!incoming&&resource==='energy'?amount:0)
  if(cost(max)<=energy)return max
  let lo=0
  while(lo<max){
    const mid=Math.ceil((lo+max)/2)
    if(cost(mid)<=energy)lo=mid
    else max=mid-1
  }
  return lo
}

export function draft({op,home,resource,quantity,order,price,destination,owner}){
  const amount=Number(quantity)
  if(!roomName(home)||!resources.includes(resource)||!Number.isSafeInteger(amount)||!/^[1-9]\d*$/.test(quantity))return
  const base={op,home,resource,amount}
  if(op==='transfer'){
    if(!roomName(destination)||destination===home)return
    return {...base,destination,owner:owner||null}
  }
  if(isDeal(op)){
    if(!order||order.amount<amount)return
    return {...base,order:order.id,price:order.price}
  }
  if(isListing(op)&&/^(?:\d+|\d*\.\d{1,3})$/.test(price)&&Number(price)>0&&Number.isFinite(Number(price)))return {...base,price:Number(price)}
}

// The demo never has access to invoke, including in the desktop WebView.
export const sampleHomes=[
  {room:'E1S1',store:{energy:72960,power:800,ops:3745,GH2O:1200,oxidant:700,O:8000},free:212595,capacity:300000},
  {room:'E2S3',store:{energy:110472,L:7311,Z:4850,KH:800,metal:90},free:176477,capacity:300000}
]
export const samplePeers=['E5S6','E2S8'].map((room,i)=>({room,owner:'demo',free:108000+i*3450,store:{energy:36500}}))
export function sampleBook(op){
  return ['W3S2','E3S5','W12N3','E4N1'].map((room,i)=>({
    id:'demo-'+i,room,price:op==='buyNow'?86+i*1.2:83-i*1.3,amount:1500+i*725
  }))
}
export const listingFee=(amount,price)=>Math.ceil(Math.round(price*1000)*amount/20)/1000
export function samplePreview(input,order,name){
  const s=sampleHomes.find(h=>h.room===input.home)
  const {op,resource,amount,price}=input
  const destination=input.destination||order?.room||''
  const dest=samplePeers.find(h=>h.room===destination)
  const fee=destination?freight({home:s.room,other:destination,pays:true,amount}):0
  const energy=s.store.energy,stock=s.store[resource]||0,gross=amount*(price||0),credits=3150000
  const commission=isListing(op)?listingFee(amount,price):0
  if(!isListing(op)){
    if(!isBuy(op)&&stock<amount)throw 'txStock'
    if(energy<fee+(!isBuy(op)&&resource==='energy'?amount:0))throw 'txEnergy'
    if((isBuy(op)?s.free:dest?.free??108000)<amount)throw 'txFull'
  }
  if((op==='buyNow'?gross:commission)>credits)throw 'txCredits'
  return {quote:{...input,destination,fee,energy,stock,free:s.free,gross,commission,credits,
    recipient:op==='transfer'?name||'Meridian':'',incoming:dest?.store[resource]||0,available:dest?.free??108000}}
}
