import {useCallback,useEffect,useMemo,useState} from 'react'
import {MapPin,Search,Trash2,X,Pin,PinOff,Pencil} from 'lucide-react'
import {Input} from './ui/input'
import {Dialog,DialogContent,DialogTitle,DialogDescription} from './ui/dialog'
import {worldPreferences,roomGroups} from '../world-preferences.js'
import {Invasion} from './invasion.jsx'
import {worldPages} from '../navigation.js'
import {Secondary,SectionLinks} from './secondary.jsx'
import {Button} from './ui/button'
import {Skeleton} from './ui/skeleton'
import {IconButton} from './controls.jsx'
import {RoomPlayback,useRoomSession,useMapRoom} from './room-viewer.jsx'
import {WorldMap} from './world-map.jsx'
import {worldIndex,locationOf,adjacentRooms} from '../world.js'
import {ObjectDetails} from './object-details.jsx'
import {RemovalDialog} from './room-remove.jsx'
import {removalAction,removalTarget} from '../room-actions.js'
import {visibleObjects} from '../live-data.js'
import {objectsAt} from '../room-info.js'
import {roomDirectory,toolSnapshot,desc} from '../app.js'
import {refreshShard} from '../map-cache.js'
import {t} from '../i18n.js'
import './rooms.css'

function RoomDetail({room,shard,account,paused,neighbors,onOpen,tick}){
  const session=useRoomSession(room,shard,account,paused,{archiveTick:tick})
  const [{frame,editable},show]=useState({}),[selected,select]=useState(null)
  const [review,check]=useState(null)
  const objects=useMemo(()=>frame?visibleObjects(frame):[],[frame])
  const target=selected&&objects.find(o=>o._id===selected)
  const controller=objects.find(o=>o.type==='controller')
  const canEdit=editable&&!paused&&!tick
  function action(o){
    const key=removalAction(o,controller,account.profile.id)
    if(!key)return null
    return <Button type="button" variant="ghost" className="removeAction"
      onClick={()=>check({key,target:removalTarget(o),name:o.name})}>
      <Trash2/>{t(key)}{o.type!=='flag'&&' · '+t('build_'+(o.structureType||o.type))}
    </Button>
  }
  const closeReview=useCallback(()=>check(null),[])
  function hit(point,unit){
    select(point&&objectsAt(objects,point,unit)[0]?._id||null)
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
    <RoomPlayback {...session} account={account} shard={shard} onTile={hit} selection={target&&{point:[target.x,target.y],id:target._id}}
      neighbors={neighbors} onOpen={onOpen} onFrame={show}/>
    {target&&<aside className="objectPane" aria-label={t('details')} key={target._id}>
      <IconButton icon={X} label={t('close')} onClick={()=>select(null)}/>
      <ObjectDetails objects={objectsAt(objects,[target.x,target.y],target._id)} users={frame.users} tick={frame.tick}
        action={canEdit?action:null}/>
    </aside>}
    {review&&<RemovalDialog {...{review,account,shard,objects,controller,canEdit}}
      room={room.name} close={closeReview} simulate={session.simulateRemoval}/>}
  </div>
}
const empty=[]
function RoomList({groups,prefs,change,current,select}){
  const [edit,rename]=useState(null)
  return <>
    {Object.entries(groups).map(([key,group])=>group.length>0&&<div key={key}>
      <h3>{t(key)}<small>{group.length}</small></h3>
      {group.map(({name,level})=>{
        const {nickname,pinned}=prefs[name]||{}
        const Marker=pinned?Pin:MapPin
        const label=t(pinned?'roomUnpin':'roomPin')
        return <div className="roomRailRow" key={name}>
          <Button variant="ghost" aria-current={name===current||undefined} onClick={()=>select(name)} title={nickname||name}>
            <Marker/><span>{nickname&&<bdi>{nickname}</bdi>}<b>{name}</b></span>
            {level>0&&<small>RCL {level}</small>}
          </Button>
          <div className="roomRailActions">
            <IconButton icon={Pencil} title={t('roomNickname')} label={t('roomNickname')+' '+name} onClick={()=>rename({name,value:nickname||''})}/>
            <IconButton icon={pinned?PinOff:Pin} title={label} label={label+' '+name} onClick={()=>change(name,{pinned:!pinned})}/>
          </div>
        </div>
      })}
    </div>)}
    {edit&&<Dialog open onOpenChange={v=>{if(!v)rename(null)}}>
      <DialogContent className="nicknameDialog">
        <DialogTitle>{t('roomNickname')} · {edit.name}</DialogTitle>
        <DialogDescription>{t('nicknameHint')}</DialogDescription>
        <form onSubmit={e=>{e.preventDefault();change(edit.name,{nickname:edit.value.trim()});rename(null)}}>
          <Input maxLength={32} aria-label={t('roomNickname')} value={edit.value} placeholder={edit.name}
            onChange={e=>rename({...edit,value:e.target.value})}/>
          <div className="placementActions">
            <Button type="button" variant="ghost" onClick={()=>rename(null)}>{t('roomCancel')}</Button>
            <Button type="submit">{t('apply')}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>}
  </>
}
export default function Rooms({account,shard,paused,onBack,page,go,current,tick,children}){
  const map=page==='roomsWorld',simulation=page==='invasion',directory=map||simulation
  const storage=useMemo(()=>worldPreferences(account,shard),[account,shard])
  const [prefs,setPrefs]=useState(()=>storage.rooms())
  function change(name,patch){
    const next={...prefs,[name]:{...prefs[name],...patch}}
    if(!next[name].pinned&&!next[name].nickname)delete next[name]
    storage.saveRooms(next)
    setPrefs(next)
  }
  const [target,setTarget]=useState(current)
  useEffect(()=>{if(current)setTarget(current)},[current])
  const [data,store]=useState(()=>roomDirectory(account,shard).overview)
  const [ownership,owners]=useState(()=>roomDirectory(account,shard).map),[error,fail]=useState('')
  const open=useCallback(room=>go({room}),[go])
  const [query,filter]=useState(''),[attempt,retry]=useState(0)
  const [refreshing,setRefreshing]=useState(false)
  function refresh(){
    if(refreshing)return
    if(!account.demo)refreshShard(shard)
    setRefreshing(true)
    retry(n=>n+1)
  }
  useEffect(()=>{
    if(!directory)return
    let active=true
    fail('')
    // Share even a forced scan if ownership finishes before the overview
    // starts looking for reserved rooms. Never force again on tab changes.
    const scan=toolSnapshot(account,shard,'conflicts',refreshing)
    const overview=toolSnapshot(account,shard,'overview',refreshing,scan)
    const apply=(job,accept)=>job.then(result=>{if(active)accept(result)},e=>{if(active)fail(desc(e))})
    Promise.all([apply(scan,owners),apply(overview,store)]).then(()=>{if(active)setRefreshing(false)})
    return ()=>{active=false}
  },[account,shard,attempt,directory])
  const rooms=useMemo(()=>{
    const result=new Map((data?.rooms||empty).map(room=>[room.name,room]))
    const self=ownership?.owners?.find(o=>o.self)
    for(const [name,level] of self?.rooms||empty)if(!result.has(name))result.set(name,{name,level,home:true})
    for(const name of self?.reserved||empty)if(!result.has(name))result.set(name,{name,level:0,home:false})
    return Array.from(result.values()).sort((a,b)=>Number(b.home)-Number(a.home))
  },[data,ownership])
  const world=useMemo(()=>worldIndex(ownership,rooms,account.profile,data?.at),[ownership,rooms,account.profile,data?.at])
  const known=rooms.find(r=>r.name===current)
  const room=useMapRoom(known,current,account.demo)
  const term=query.trim().toUpperCase()
  const groups=roomGroups(rooms,prefs,term)
  const shown=Object.values(groups).flat()
  const selected=simulation?(target||rooms.find(r=>r.home)?.name||rooms[0]?.name):current
  const select=simulation?setTarget:open
  const pos=locationOf(term)
  const allow=pos&&pos.x>=-world.width/2&&pos.x<world.width/2&&pos.y>=-world.height/2&&pos.y<world.height/2
  const rail=<>
    <SectionLinks pages={worldPages} active={map&&current?null:page} select={go}/>
    {directory&&<>
      <form className="prefSearch" onSubmit={e=>{e.preventDefault();if(allow||shown.length)select(allow?term:shown[0].name)}}>
        <Search size={16}/><input aria-label={t('findRoom')} value={query} placeholder={t('findRoom')} onChange={e=>filter(e.target.value)}/>
      </form>
      <div className="roomRail">
        {allow&&!rooms.some(r=>r.name===term)&&<Button variant="ghost" onClick={()=>select(term)}><MapPin/>{term}</Button>}
        <RoomList {...{groups,prefs,change,select,current:selected}}/>
        {data&&!shown.length&&!allow&&<p>{t(term?'empty':'emptyShard')}</p>}
        {error&&<p role="alert">{error} <button onClick={refresh}>{t('retry')}</button></p>}
      </div>
    </>}
  </>
  return <Secondary kind="roomsPage" paused={paused} sidebar={rail} onBack={onBack}>
    {data||rooms.length||error?<WorldMap world={world} rooms={rooms} account={account} shard={shard}
      onRefresh={refresh} refreshing={refreshing} revision={attempt}
      hidden={!map||!!current||paused} onOpen={open}/>:map&&<Skeleton className="roomPending"/>}
    {simulation&&<Invasion pending={!data&&!error} name={selected} nickname={prefs[selected]?.nickname}
      known={rooms.find(r=>r.name===selected)} {...{account,shard,paused}}/>}
    {children}
    {map&&current&&<RoomDetail key={account.session+':'+shard+':'+current+':'+(tick||'live')} tick={tick} room={room} account={account} shard={shard} paused={paused}
      neighbors={adjacentRooms(current,world)} onOpen={open}/>}
  </Secondary>
}
