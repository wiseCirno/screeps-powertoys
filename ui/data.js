import {eachLimit} from './reads.js'
import {powerState,signInfo} from './room-info.js'
import {cutoff} from './archive.js'
import {series,combine,roomSnapshot,coordinates,battleRows,rank,normalize,statement,expand,recipes} from './logic.js'
const bin=10800000

export async function overview(call,terrain={},map=id=>scanMap(call,id),progress=()=>{},preview=()=>{}){
  const [profile,index]=await Promise.all([call('me'),call('overview')])
  const account={...profile,badge:profile.badge??null}
  const homes=[...new Set(index.shards?.[call.shard]?.rooms||[])]
  const results=[],skipped=[]
  let discoveryFailed=false,completed=0,total=homes.length,failure,closed=false
  const snapshot=tick=>{
    const rooms=results.filter(Boolean)
    return {at:Date.now(),tick,account,rooms,history:rooms.length?combine(rooms):[],
      skipped:[...skipped],discoveryFailed}
  }
  async function collect(names,home,offset){
    await eachLimit(names,3,async(name,i)=>{
      try{
        const {objects}=await call('objects',name)
        const live=roomSnapshot(objects,account.id,home)
        const history=series((await call('history',name)).stats)
        results[offset+i]={name,home,history,...live,terrain:terrain[name]}
      }catch(e){
        if(e==='cancelled'||e==='limited'||e==='denied'&&home)throw e
        if(home)failure??=e
        skipped.push(name)
      }
      if(closed)return
      progress(++completed,total)
      if(completed===1||completed%4===0||completed===total)preview(snapshot())
    },()=>!closed)
  }
  // A large shard scan must not block the first owned rooms.
  progress(0,total)
  try{
    const [,remote]=await Promise.all([
      collect(homes,true,0),
      homes.length?Promise.resolve().then(()=>map(account.id)).then(scan=>{
        discoveryFailed=!scan.ownersAvailable
        return [...new Set(scan.reservations)].filter(name=>!homes.includes(name))
      },error=>{
        if(error==='cancelled')throw error
        discoveryFailed=true
        return []
      }):[]
    ])
    total+=remote.length
    if(remote.length)progress(completed,total)
    await collect(remote,false,homes.length)
    if(failure)throw failure
    const {time:tick}=await call('time')
    return snapshot(tick)
  }finally{closed=true}
}

// Read ownership and PvP from the same map batches. Keep only compact results.
export async function scanMap(call,user,progress=()=>{}){
  const {width,height}=await call('world')
  const all=coordinates(width,height)
  const rows=[],reservations=[],players=new Map(),mine=new Set(),badges=Object.create(null)
  const roomInfo={},strongholds={}
  let tick=0,ownersAvailable=false
  const start=Date.now()
  for(let i=0;i<all.length;i+=2500){
    const rooms=all.slice(i,i+2500)
    const group=await call('map',rooms)
    for(const p of Object.values(group.users||{}))if(p?.username&&p.badge)badges[p.username]=p.badge
    rows.push(...battleRows(group,rooms,user))
    for(const name of rooms){
      const stat=group.stats[name],own=stat.own
      const sign=signInfo(stat.sign,group.users)
      const power=powerState(stat.isPowerEnabled??own?.isPowerEnabled)
      if(sign||power!=null)roomInfo[name]={sign,power}
      if(!own?.user||!Number.isInteger(own.level)||own.level<0||own.level>8)continue
      const username=group.users[own.user]?.username
      if(own.level>0&&(String(own.user)==='2'||username==='Invader'))strongholds[name]=own.level
      if(['2','3'].includes(String(own.user))||['Invader','Source Keeper'].includes(username))continue
      const self=!!user&&own.user===user
      if(self){
        ownersAvailable=true
        mine.add(name)
        if(!own.level)reservations.push(name)
      }
      if(!players.has(own.user))players.set(own.user,{id:own.user,name:username||'—',self,rooms:[],reserved:[]})
      const player=players.get(own.user)
      if(own.level)player.rooms.push([name,own.level])
      else player.reserved.push(name)
    }
    tick=group.gameTime
    progress(Math.min(all.length,i+2500),all.length)
  }
  if(Math.floor(start/bin)!==Math.floor(Date.now()/bin))throw 'incomplete'
  for(const row of rows)row.territory=mine.has(row.room)
  const owners=rankOwners([...players.values()])
  return {width,height,tick,scanned:all.length,at:Date.now(),rows:rank(rows),reservations,ownersAvailable,owners,badges,badgeVersion:1,roomInfo,strongholds}
}

export function rankOwners(players){
  players.sort((a,b)=>b.rooms.length-a.rooms.length||a.name.localeCompare(b.name))
  let rank=0
  return players.map((p,i)=>{
    if(!i||players[i-1].rooms.length!==p.rooms.length)rank=i+1
    return {...p,rank:p.rooms.length?rank:null}
  })
}

export const involvedRooms=rows=>rows.filter(row=>row.territory||row.parts.some(part=>part.self))

// Scores use contributor damage. The replay tick, when available, belongs to the room.
export function myActivity(rows){
  const byPlayer=new Map()
  for(const {room,parts,last} of rows){
    for(const part of parts){
      // Older snapshots lack user IDs. Do not combine unidentified players into one entry.
      const key=part.id??(part.self?'self':part.name&&part.name!=='—'?'name:'+part.name:null)
      if(key==null||!Number.isFinite(part.damage)||part.damage<=0)continue
      if(!byPlayer.has(key))byPlayer.set(key,{key,name:part.name||'—',self:false,damage:0,rooms:[]})
      const player=byPlayer.get(key)
      if(part.name&&part.name!=='—')player.name=part.name
      player.self||=!!part.self
      player.damage+=part.damage
      player.rooms.push({room,damage:part.damage,last})
    }
  }
  const players=[...byPlayer.values()].sort((a,b)=>b.damage-a.damage||a.name.localeCompare(b.name))
  for(const [i,player] of players.entries()){
    player.rank=players[i-1]?.damage===player.damage?players[i-1].rank:i+1
    player.rooms.sort((a,b)=>b.damage-a.damage||String(a.room).localeCompare(String(b.room)))
  }
  const me=players.find(p=>p.self)
  return {involved:involvedRooms(rows),damage:me?.damage||0,rank:me?.rank??null,players}
}

export function sharedMap(){
  let current,work
  const listeners=new Set()
  return async function get(call,id,progress,force=false,ttl=3600000){
    if(!work&&!force&&current&&Date.now()-current.at<ttl)return current
    if(progress)listeners.add(progress)
    try{
      work??=battles(call,null,()=>scanMap(call,id,(n,total)=>{for(const fn of listeners)fn(n,total)}))
        .then(scan=>current=scan).finally(()=>{work=null})
      return await work
    }finally{listeners.delete(progress)}
  }
}

export async function battles(call,progress,map=()=>scanMap(call,null,progress)){
  const scan=await map()
  if(scan.total!=null)return scan
  const {tick,rows:ranked}=scan
  const log=(await call('recent').catch(()=>null))?.pvp?.[call.shard]
  const latest=new Map((log?.rooms||[]).map(r=>[r._id,r.lastPvpTime]))
  const rows=ranked.map(row=>({...row,last:latest.get(row.room)||null}))
  return {...scan,tick:Math.max(tick,log?.time||0),
    rows,total:rows.reduce((v,r)=>v+r.damage,0)}
}

// Pages are account-wide. Price history, freight and the report are shard-specific.
export async function market(call,db,progress,priceTTL=3600000,ledgerDays=0,quotes=[]){
  const shard=call.shard
  // A sale on the first report day can depend on purchases from the preceding week.
  const since=cutoff(ledgerDays===-1?-1:(ledgerDays||30)+7,Date.now())
  if(!db.w)db.w=(await call('world')).width
  const known=Object.values(db.rows).reduce((n,row)=>Math.max(row.at,n),0)
  for(let i=0;i<4;i++){
    const n=i===0?0:db.page||1
    const {list,page,hasMore}=await call('ledger',n)
    if(page!==n||!Array.isArray(list))throw 'incomplete'
    const overlap=list.some(row=>Object.hasOwn(db.rows,row._id))||known&&Date.parse(list.at(-1)?.date)<=known
    for(const item of list){
      if(item._id&&Number.isFinite(Date.parse(item.date))&&Number.isFinite(item.change))
        db.rows[item._id]=normalize(item)
    }
    progress(Object.keys(db.rows).length)
    if(!list.length||!hasMore||Date.parse(list.at(-1).date)<since){
      db.complete=true
      break
    }
    if(n===0){
      if(overlap&&db.complete)break
      if(!overlap&&known){db.complete=false;db.page=1}
    }else db.page=n+1
  }
  const needs=new Set(['energy'])
  for(const r of Object.values(db.rows)){
    if(r.shard===shard&&r.kind==='market.sell'&&Object.hasOwn(recipes,r.type)){
      for(const input of Object.keys(expand(r.type,1)))needs.add(input)
    }
  }
  // Copy only the inputs needed for cost estimates into the ledger archive.
  for(const row of quotes){
    if(!needs.has(row.type)||!row.history?.length||!(row.historyAt>(db.prices[row.type]?.at||0)))continue
    const recent=Object.fromEntries(row.history.filter(p=>p.price>0&&p.volume>0).map(p=>[p.date,p.price]))
    if(Object.keys(recent).length)db.prices[row.type]={at:row.historyAt,days:{...db.prices[row.type]?.days,...recent}}
  }
  let missing=false
  for(const type of needs){
    if(db.prices[type]?.at&&Date.now()-db.prices[type].at<priceTTL)continue
    try{
      const {stats}=await call('price',type)
      const days=db.prices[type]?.days||{}
      for(const d of stats)if(d.volume>0&&d.avgPrice>0)days[d.date]=d.avgPrice
      db.prices[type]={at:Date.now(),days}
    }catch(e){
      if(e==='cancelled')throw e
      missing=true
      if(e==='limited')break
    }
  }
  db.at=Date.now()
  db.missing=missing
  return ledgerView(db,shard,ledgerDays)
}

export function ledgerView(db,shard,ledgerDays){
  return {at:db.at,rows:statement(db,shard,Date.now(),ledgerDays),partial:!db.complete,missing:db.missing}
}
