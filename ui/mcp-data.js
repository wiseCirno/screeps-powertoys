import {myActivity} from './data.js'
import {topResources,localDay} from './logic.js'
import {studies,priceSeries} from './indicators.js'

export function rankings(snapshot,id,shard){
  const players=new Map(),rooms=[],battles=[]
  const {at,tick,total,rows,owners}=snapshot
  for(const p of owners){
    players.set(p.name,{name:p.name,self:p.self,rank:p.rank,rooms:p.rooms.length,reserved:p.reserved.length})
    for(const [room,level] of p.rooms)rooms.push({player:p.name,room,level})
    for(const room of p.reserved)rooms.push({player:p.name,room,level:0})
  }
  for(const p of myActivity(rows).players){
    players.set(p.name,{...players.get(p.name),name:p.name,self:p.self,pvpRank:p.rank,combatRooms:p.rooms.length,
      topRoom:p.rooms[0]?.room,damage:p.damage,share:total?p.damage/total:0})
    for(const room of p.rooms)battles.push({player:p.name,...room})
  }
  for(const {room,rank,damage,last} of rows)battles.push({room,rank,damage,last})
  return {at,tick,shard,account:{id},players:[...players.values()],rooms,battles}
}

export function paginate(rows,{offset=0,limit=20}){
  return {offset,total:rows.length,rows:rows.slice(offset,offset+limit)}
}
export function finance(snapshot,{days=7,resource,side,...page},summary,now=Date.now()){
  const from=new Date(now)
  from.setDate(from.getDate()-days+1)
  const start=localDay(from.getTime())
  const rows=snapshot.rows.filter(r=>r.day>=start&&(!resource||r.type===resource)&&(!side||r.side===side))
  const base={snapshotUnixMs:snapshot.at,partial:snapshot.partial,missingPrices:snapshot.missing,from:start}
  if(!summary)return {...base,...paginate(rows,page)}
  const daily=new Map()
  for(const r of rows){
    if(r.side==='other')continue
    const d=daily.get(r.day)||{day:r.day,sales:0,purchases:0,cashFlow:0,freightEnergy:0,estimatedProfit:0,unpricedSales:0}
    if(r.side==='sell'){
      d.sales+=r.change
      if(Number.isFinite(r.profit))d.estimatedProfit+=r.profit
      else d.unpricedSales++
    }else d.purchases-=r.change
    d.cashFlow+=r.change
    d.freightEnergy+=r.fee||0
    daily.set(r.day,d)
  }
  return {...base,daily:[...daily.values()],topSellers:topResources(rows,'profit')}
}
export function chart(row,{frame='daily',overlay='MA',indicator='MACD',limit=30}){
  const bars=priceSeries(row,frame)
  const {upper,lower,histogram}=studies(bars,overlay,indicator==='BOLL%B'?'BOLL %B':indicator)
  const lines=series=>series.map(({name,values})=>({name,values:values.slice(-limit)}))
  return {resource:row.type,frame,indicator,overlay,source:['dayK','intraday'].includes(frame)?'local midpoint samples':'daily averages',
    historyAt:row.historyAt,bookAt:row.bookAt,bars:bars.slice(-limit),upper:lines(upper),lower:lines(lower),histogram:histogram?.slice(-limit)}
}

export async function marketChart(row,args,load,now=Date.now()){
  if(['dayK','intraday'].includes(args.frame)||row.history?.length&&now-row.historyAt<3600000)
    return chart(row,args)
  let updated
  try{updated=await load()}
  catch(error){
    if(!['limited','network'].includes(error)||!row.history?.length||!row.historyAt)throw error
    return {...chart(row,args),stale:true,warning:error}
  }
  return chart(updated,args)
}
