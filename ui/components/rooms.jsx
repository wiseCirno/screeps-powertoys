import {useCallback,useEffect,useMemo,useState} from 'react'
import {Box,MapPin,Search,X} from 'lucide-react'
import {worldPages} from '../navigation.js'
import {Secondary,SectionLinks} from './secondary.jsx'
import {Button} from './ui/button'
import {Skeleton} from './ui/skeleton'
import {IconButton} from './controls.jsx'
import {RoomPlayback,useRoomSession,useMapRoom} from './room-viewer.jsx'
import {WorldMap} from './world-map.jsx'
import {worldIndex,locationOf,adjacentRooms} from '../world.js'
import {Resource} from './resource.jsx'
import {visibleObjects} from '../live-data.js'
import {num} from '../common.js'
import {roomDirectory,toolSnapshot,desc} from '../app.js'
import {t} from '../i18n.js'
import './rooms.css'

const label=o=>o.name||o.structureType||o.mineralType||o.type
function ObjectDetails({o,tick,users}){
  const fields=[]
  function add(k,v){if(v!=null)fields.push([k,v])}
  const resource=(type,amount)=>add(<Resource type={type}/>,amount)
  add('ID',o._id)
  add(t('roomOwner'),users?.[o.user]?.username||users?.[o.reservation?.user]?.username)
  if(o.level)add(o.type==='controller'?'RCL':'level',o.level)
  if(o.hitsMax)add('HP',num(o.hits)+' / '+num(o.hitsMax))
  if(o.progressTotal)add(o.type==='controller'?t('progress'):'progress',num(o.progress)+' / '+num(o.progressTotal))
  if(o.energyCapacity&&!o.store)resource('energy',num(o.energy)+' / '+num(o.energyCapacity))
  if(o.mineralType)resource(o.mineralType,o.mineralAmount==null?'—':num(o.mineralAmount))
  if(o.depositType)add('depositType',<Resource type={o.depositType}/>)
  if(o.type==='energy'||o.type==='resource'){
    const type=o.resourceType||'energy',amount=o[type]??o.amount
    if(amount!=null)resource(type,num(amount))
  }
  for(const k of ['density','cooldown','fatigue','isPublic','spawning','ticksToLive']){
    if(typeof o[k]==='number'||typeof o[k]==='boolean')add(k,String(o[k]))
  }
  for(const k of ['cooldownTime','decayTime','endTime','deathTime','nextRegenerationTime','safeMode']){
    if(tick&&o[k]>tick)add(k,num(o[k]-tick)+' ticks')
  }
  if(o.store){
    const amounts=Object.entries(o.store).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1])
    const used=amounts.reduce((s,[,n])=>s+n,0)
    if(o.storeCapacity)add(t('roomStore'),num(used)+' / '+num(o.storeCapacity))
    for(const [key,n] of amounts){
      const capacity=o.storeCapacityResource?.[key]
      resource(key,num(n)+(capacity&&capacity!==o.storeCapacity?' / '+num(capacity):''))
    }
  }
  const parts=new Map(),boosts=new Set()
  for(const part of Object.values(o.body||{})){
    if(part?.boost)boosts.add(part.boost)
    const k=part?.boost||part?.type
    if(k)parts.set(k,(parts.get(k)||0)+1)
  }
  for(const [k,n] of parts)add(boosts.has(k)?<Resource type={k}/>:k,'× '+n)
  return <article className="objectStats">
    <h3><Box/>{o.type}<small>{o.x}, {o.y}</small></h3>
    {label(o)!==o.type&&!o.mineralType&&<b>{label(o)}</b>}
    <dl>{fields.map(([k,v],i)=><div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
  </article>
}

function RoomDetail({room,shard,account,paused,neighbors,onOpen,tick}){
  const session=useRoomSession(room,shard,account,paused,{archiveTick:tick})
  const [frame,show]=useState(null),[selected,select]=useState(null)
  const objects=useMemo(()=>frame?visibleObjects(frame):[],[frame])
  const target=selected&&objects.find(o=>o._id===selected)
  function hit([x,y],unit){
    const onTile=objects.filter(o=>o.x===x&&o.y===y)
    const main=onTile.find(o=>!['rampart','road'].includes(o.type))||onTile[0]
    select(unit||main?._id||null)
  }
  if(tick&&(!session.frames.length||!session.room.terrain)){
    const error=session.live.terrainError||session.live.archiveError
    const unavailable=['unavailable','incomplete'].includes(session.live.archiveError)&&!session.live.terrainError
    return <div className="replayStatus">
      <b>{t('replay')} · {room.name} · T {tick}</b>
      <p role="status">{unavailable?t('replayUnavailable'):error?desc(error):t('loading')+'…'}</p>
      <div>{error&&<Button variant="secondary" onClick={session.live.retry}>{t('retry')}</Button>}
        <Button variant="ghost" onClick={()=>onOpen(room.name)}>{t('goLive')}</Button></div>
    </div>
  }
  return <div className="roomDetail">
    <RoomPlayback {...session} onTile={hit} selection={target&&{point:[target.x,target.y],id:target._id}}
      neighbors={neighbors} onOpen={onOpen} onFrame={show}/>
    {target&&<aside className="objectPane" aria-label={t('details')} key={target._id}>
      <IconButton icon={X} label={t('close')} onClick={()=>select(null)}/>
      <ObjectDetails o={target} users={frame.users} tick={frame.tick}/>
    </aside>}
  </div>
}
const empty=[]
export default function Rooms({account,shard,paused,onBack,page,go,current,tick,children}){
  const map=page==='roomsWorld'
  const [data,store]=useState(()=>roomDirectory(account,shard).overview)
  const [ownership,owners]=useState(()=>roomDirectory(account,shard).map),[error,fail]=useState('')
  const open=useCallback(room=>go({room}),[go])
  const [query,filter]=useState(''),[attempt,retry]=useState(0)
  useEffect(()=>{
    if(!map)return
    let active=true
    fail('')
    // The overview and rankings share the same map scan, including in-flight reads.
    for(const [page,accept] of [['overview',store],['conflicts',owners]]){
      toolSnapshot(account,shard,page,attempt>0).then(result=>{if(active)accept(result)},e=>{if(active)fail(desc(e))})
    }
    return ()=>{active=false}
  },[account,shard,attempt,map])
  const rooms=useMemo(()=>{
    const result=new Map((data?.rooms||empty).map(room=>[room.name,room]))
    const self=ownership?.owners?.find(o=>o.self)
    for(const [name,level] of self?.rooms||empty)if(!result.has(name))result.set(name,{name,level,home:true})
    for(const name of self?.reserved||empty)if(!result.has(name))result.set(name,{name,level:0,home:false})
    return Array.from(result.values()).sort((a,b)=>Number(b.home)-Number(a.home))
  },[data,ownership])
  const world=useMemo(()=>worldIndex(ownership,rooms,account.profile),[ownership,rooms,account.profile])
  const known=rooms.find(r=>r.name===current)
  const room=useMapRoom(known,current,account.demo)
  const term=query.trim().toUpperCase()
  const shown=rooms.filter(r=>r.name.includes(term))
  const pos=locationOf(term)
  const allow=pos&&pos.x>=-world.width/2&&pos.x<world.width/2&&pos.y>=-world.height/2&&pos.y<world.height/2
  const rail=<>
    <SectionLinks pages={worldPages} active={map&&current?null:page} select={go}/>
    {map&&<>
      <form className="prefSearch" onSubmit={e=>{e.preventDefault();if(allow||shown.length)open(allow?term:shown[0].name)}}>
        <Search size={16}/><input aria-label={t('findRoom')} value={query} placeholder={t('findRoom')} onChange={e=>filter(e.target.value)}/>
      </form>
      <div className="roomRail">
        {allow&&!shown.length&&<Button variant="ghost" onClick={()=>open(term)}><MapPin/>{term}</Button>}
        {['homes','mines'].map(key=>{
          const group=shown.filter(r=>r.home===(key==='homes'))
          if(!group.length)return null
          return <div key={key}><h3>{t(key)}<small>{group.length}</small></h3>
            {group.map(r=><Button variant="ghost" key={r.name} aria-current={r.name===current||undefined} onClick={()=>open(r.name)}>
              <MapPin/><b>{r.name}</b>{r.level>0&&<small>RCL {r.level}</small>}
            </Button>)}
          </div>
        })}
        {data&&!shown.length&&!allow&&<p>{t(term?'empty':'emptyShard')}</p>}
        {error&&<p role="alert">{error} <button onClick={()=>retry(n=>n+1)}>{t('retry')}</button></p>}
      </div>
    </>}
  </>
  return <Secondary kind="roomsPage" paused={paused} sidebar={rail} onBack={onBack}>
    {data||rooms.length||error?<WorldMap key={'world-'+(rooms[0]?.name||shard)} world={world} rooms={rooms} account={account} shard={shard}
      hidden={!map||!!current||paused} onOpen={open}/>:map&&<Skeleton className="roomPending"/>}
    {children}
    {map&&current&&<RoomDetail key={current+':'+(tick||'live')} tick={tick} room={room} account={account} shard={shard} paused={paused}
      neighbors={adjacentRooms(current,world)} onOpen={open}/>}
  </Secondary>
}
