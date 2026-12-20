import {Fragment,useContext,useImperativeHandle,useLayoutEffect,useMemo,useEffect,useRef,useState} from 'react'
import {MapRendering} from '../map-rendering.js'
import {Pause,Play,RefreshCw,History,Minus,Plus,Radio,StepBack,StepForward} from 'lucide-react'
import {Button} from './ui/button'
import {IconButton} from './controls.jsx'
import {locationOf} from '../world.js'
import {sampleTerrain} from '../world-tiles.js'
import {tileAt} from '../room-grid.js'
import {bindCamera,limitRoom,project,roomCenter,roomViewport,roomLayout} from '../map-camera.js'
import {Skeleton} from './ui/skeleton'
import {roomTerrain,desc,request} from '../app.js'
import {advanceRoom,liveObjects,sampleFrame,replayFrames} from '../live-data.js'
import {useLive} from '../use-live.js'
import {roomSnapshot} from '../logic.js'
import {num} from '../common.js'
import {t} from '../i18n.js'

function MapCanvas({room,frame,player,frozen=false,preview=false,active=true,viewer,camera,selection}){
  const rendering=useContext(MapRendering)
  const host=useRef(null),engine=useRef(null),latest=useRef()
  const [status,set]=useState('loading'),[attempt,retry]=useState(0)
  latest.current={frame,frozen,selection}
  const ready=!!(active&&frame&&room.terrain)
  useEffect(()=>{
    if(!ready){set('loading');return}
    let disposed=false
    const layer=document.createElement('div')
    layer.className='roomLayer'
    host.current.appendChild(layer)
    set('loading')
    import('../official-room.js').then(module=>disposed?null:module.startRoom(layer,room.terrain,player,rendering)).then(view=>{
      if(disposed)return view?.dispose()
      engine.current=view
      if(viewer)viewer.current=view
      if(camera?.current)view.camera(camera.current)
      view.draw(latest.current.frame,latest.current.frozen)
      view.select(latest.current.selection)
      set('ready')
    }).catch(()=>{if(!disposed)set('failed')})
    return ()=>{
      disposed=true
      if(viewer)viewer.current=null
      engine.current?.dispose()
      engine.current=null
      layer.remove()
    }
  },[room.terrain,player,ready,attempt,viewer,camera,rendering])
  useEffect(()=>{
    if(!ready||!engine.current)return
    try{engine.current.draw(frame,frozen)}catch{set('failed')}
  },[frame,frozen,ready])
  useEffect(()=>{engine.current?.select(selection)},[selection])
  const showing=ready&&status==='ready'
  return <div className="roomStage" ref={host} data-engine={ready?status:'loading'} aria-label={room.name} aria-busy={!showing}>
    {!showing&&<Skeleton className="roomSkeleton"/>}
    {ready&&status==='failed'&&!preview&&<button className="retryRoom" onClick={e=>{e.stopPropagation();retry(n=>n+1)}}><RefreshCw/>{t('retry')}</button>}
  </div>
}

function ReplayControls({frames,live,playback,setPlayback,archived}){
  const paused=playback&&!playback.playing
  const tick=frames.at(-1)?.tick
  const label=t(playback?'goLive':'replay')
  const status=archived?t('replay')+' · T '+playback.history[playback.index].tick:t(live.state)+(tick?' · T '+tick:'')
  const failed=live.terrainError||!['demo','streamLive','linking','streamPaused'].includes(live.state)
  return <>
    <IconButton cls="replayButton" icon={History} label={label} title={label+' · '+status}
      aria-pressed={!!playback} disabled={!playback&&frames.length<2}
      onClick={()=>setPlayback(playback?null:{history:frames,index:0,playing:true})}/>
    {playback&&<Timeline playback={playback} paused={paused} setPlayback={setPlayback}/>}
    {!playback&&failed&&<Button variant="secondary" size="sm" className="retryStream" onClick={live.retry}>
      <RefreshCw/>{live.terrainError?desc(live.terrainError):status} · {t('retry')}</Button>}
  </>
}

function Timeline({playback,paused,setPlayback}){
  const {index,history}=playback
  const end=history.length-1
  function seek(to){setPlayback({...playback,index:to,playing:false})}
  return <div className="playControls">
    <IconButton icon={paused?Play:Pause} label={t(paused?'playReplay':'holdTick')}
      onClick={()=>setPlayback({...playback,index:paused&&index===end?0:index,playing:paused})}/>
    <IconButton icon={StepBack} label={t('previousTick')} disabled={!index} onClick={()=>seek(index-1)}/>
    <b>T {history[index].tick}</b>
    <IconButton icon={StepForward} label={t('nextTick')} disabled={index===end} onClick={()=>seek(index+1)}/>
    <input type="range" aria-label={t('recentTicks')} min={0} max={end} value={index}
      onChange={e=>seek(Number(e.target.value))}/>
    <IconButton icon={Radio} label={t('goLive')} title={t('goLive')} onClick={()=>setPlayback(null)}/>
  </div>
}

// Updating the percentage during a gesture should only render the controls.
function RoomZoom({controls,display}){
  const [percent,zoom]=useState(100)
  useImperativeHandle(display,()=>zoom,[])
  return <div className="roomZoom">
    <IconButton icon={Plus} disabled={percent===500} label={t('zoomIn')} title={t('zoomIn')+' · '+percent+'%'} onClick={()=>controls.current.scale(1.25)}/>
    <IconButton icon={Minus} disabled={percent===40} label={t('zoomOut')} title={t('zoomOut')+' · '+percent+'%'} onClick={()=>controls.current.scale(.8)}/>
  </div>
}

export function RoomPlayback({room,frames,player,live,onTile,selection,onFrame,neighbors,onOpen,archiveTick}){
  const [playback,setPlayback]=useState(()=>archiveTick?
    {history:frames,index:frames.findIndex(f=>f.tick===archiveTick),playing:false}:null)
  const surface=useRef(null),plane=useRef(null),engine=useRef(null),camera=useRef(null)
  const controls=useRef(null),hit=useRef(onTile)
  hit.current=onTile
  const display=useRef(null),hoverTile=useRef(null)
  // Frame arrays are immutable. Keep this replay stable while the live window rolls.
  const frame=playback?playback.history[playback.index]:frames.at(-1)
  useEffect(()=>{onFrame?.(frame)},[frame,onFrame])
  useEffect(()=>{
    if(!playback?.playing)return
    const {index,history}=playback
    const timer=setTimeout(()=>setPlayback(index===history.length-1?
      {...playback,playing:false}:{...playback,index:index+1}),2200)
    return ()=>clearTimeout(timer)
  },[playback])
  useLayoutEffect(()=>{
    const host=surface.current,board=plane.current
    let size,view=roomCenter()
    function update(next){
      if(view.scale!==next.scale){
        board.style.setProperty('--pixel',1/next.scale+'px')
        display.current(Math.round(next.scale*100))
      }
      view=next
      const layout=camera.current=roomLayout(view,size)
      board.style.transform='translate3d('+layout.left+'px,'+layout.top+'px,0) scale('+view.scale+')'
      engine.current?.camera(layout)
    }
    const bounds={left:0,top:0,width:1,height:1}
    let highlighted=null
    const actions=bindCamera(host,{
      size:()=>size,view:()=>size&&view,limit:next=>limitRoom(next,size),reset:roomCenter,step:.06,
      update,
      highlight(p){
        const {x,y}=p?project(view,p,size):{}
        const point=p&&tileAt(bounds,x,y)
        const id=point?point[0]+50*point[1]:null
        if(id===highlighted)return
        highlighted=id
        const tile=hoverTile.current
        tile.hidden=!point
        if(point)tile.style.transform='translate('+point[0]*100+'%,'+point[1]*100+'%)'
      },
      tap(p){
        if(!hit.current||!engine.current)return
        const {x,y}=project(view,p,size)
        const point=tileAt(bounds,x,y)
        if(point)hit.current(point,engine.current.unitAt(x,y))
      }
    })
    // Avoid rounding the logical viewport to whole pixels. Even a subpixel
    // difference between input and paint coordinates is magnified at 500%.
    const observer=new ResizeObserver(([{contentRect:{width,height}}])=>{
      if(!width||!height)return
      actions.stop()
      actions.clearHover()
      size=roomViewport(width,height)
      board.style.width=size.unit+'px'
      update(limitRoom(view,size))
    })
    observer.observe(host)
    controls.current=actions
    return ()=>{observer.disconnect();actions.dispose()}
  },[])
  return <>
    <div className="roomWindow">
      <div className="roomNavigator" tabIndex={0} ref={surface} aria-label={room.name}>
        <div className="roomPlane" ref={plane}>
          <div className="mapSurface roomViewport">
            <MapCanvas room={room} frame={frame} frozen={!!playback&&!playback.playing} player={player}
              viewer={engine} camera={camera} selection={selection}/>
            <i ref={hoverTile} className="hoverTile" aria-hidden="true" hidden/>
          </div>
          {neighbors&&Object.entries(neighbors).map(([direction,name])=>
            <Button key={direction} variant="ghost" className={'neighbor '+direction}
              aria-label={name} onClick={()=>onOpen(name)}><i aria-hidden="true"/></Button>)}
        </div>
      </div>
    </div>
    <div className="roomTools">
      <ReplayControls frames={frames} live={live} playback={playback} archived={!!archiveTick}
        setPlayback={next=>archiveTick&&!next?onOpen(room.name):setPlayback(next)}/>
      <RoomZoom controls={controls} display={display}/>
    </div>
  </>
}

function RoomStats({room,frame,player}){
  const r=useMemo(()=>{
    if(frame){
      try{return {...room,...roomSnapshot(liveObjects(frame),player,room.home)}}catch{}
    }
    return room
  },[room,frame,player])
  const items=[
    ['controller',r.home?'RCL '+r.level:t('mines')],
    ...(r.goal?[['progress',num(r.progress/r.goal*100,1)+'%']]:[]),
    ['creeps',num(r.creeps)],['mineral',r.mineral],
    ...(r.home?[['shield',r.shield?num(r.shield/1e6,2)+' M':'—'],['stock',num(r.energy)]]:
      [['sites',num(r.sites)],['road',r.buildings.filter(o=>o[0]==='road').length]])
  ]
  return <dl id="roomStats">{items.map(([key,value])=><Fragment key={key}><dt>{t(key)}</dt><dd>{value}</dd></Fragment>)}</dl>
}

// The preview only needs the latest frame to merge incoming deltas.
export function useRoomSession(room,shard,account,paused,{keepHistory=true,archiveTick}={}){
  const [terrain,setTerrain]=useState(room.terrain),[terrainError,fail]=useState('')
  const [attempt,reload]=useState(0)
  useEffect(()=>{
    if(terrain||paused||account.demo)return
    let active=true
    const timer=setTimeout(()=>roomTerrain(account,shard,room.name,attempt>0)
      .then(raw=>{if(active)setTerrain(raw)})
      .catch(err=>{if(active)fail(err)}),120)
    return ()=>{active=false;clearTimeout(timer)}
  },[terrain,room.name,account,shard,paused,attempt])
  const [frames,store]=useState([])
  const player=account.profile.id
  const [archiveError,archiveFailed]=useState('')
  const live=useLive(account,shard,room.name,paused||!!archiveTick,(packet,first)=>{
    store(history=>{
      const prev=first?undefined:history.at(-1)
      const next=advanceRoom(prev,packet)
      if(!next||next===prev)return history
      return first||!keepHistory?[next]:[...history.slice(-59),next]
    })
  })
  useEffect(()=>{
    if(!archiveTick||paused||frames.length||archiveError)return
    let active=true
    async function load(){
      if(account.demo){
        const base=archiveTick-archiveTick%100
        return Array.from({length:100},(_,i)=>sampleFrame(room,base+i,player,account.profile.badge))
      }
      const chunk=await request('read',{session:account.session,kind:'replay',shard,arg:{room:room.name,tick:archiveTick}})
      return replayFrames(chunk,room.name,archiveTick)
    }
    load().then(data=>{if(active)store(data)},err=>{if(active)archiveFailed(err.message||err||'unavailable')})
    return ()=>{active=false}
  },[archiveTick,paused,frames.length,archiveError,account,shard,room,player])
  useEffect(()=>{
    if(!account.demo||paused||archiveTick)return
    let tick=100
    const sample=()=>{
      if(document.hidden)return
      const frame=sampleFrame(room,tick++,player,account.profile.badge)
      store(old=>keepHistory?[...old.slice(-59),frame]:[frame])
    }
    sample()
    const timer=setInterval(sample,2200)
    return ()=>clearInterval(timer)
  },[account.demo,player,room,paused,keepHistory,archiveTick])
  function retry(){
    if(terrainError){fail('');reload(i=>i+1)}
    if(archiveTick)archiveFailed('')
    else if(!['streamLive','demo'].includes(live.state))live.retry()
  }
  return {frames,player,room:terrain?{...room,terrain}:room,archiveTick,live:{...live,retry,terrainError,archiveError}}
}

export function useMapRoom(known,name,demo){
  return useMemo(()=>{
    if(known)return known
    const base={name,home:false}
    if(!demo||!name)return base
    return {...base,terrain:sampleTerrain(locationOf(name)),buildings:[],creeps:0}
  },[known,name,demo])
}

export function RoomMap({room:source,shard,account,paused}){
  const {room,frames,player,live}=useRoomSession(source,shard,account,paused,{keepHistory:false})
  return <>
    <div className="roomPreview">
      <MapCanvas room={room} frame={frames.at(-1)} player={player} preview active={!paused}/>
      <i className="mapState" data-state={live.state}>{t(live.state)}</i>
      <button type="button" data-open-room={room.name} aria-label={t('live')+' '+room.name}/>
    </div>
    <RoomStats room={source} frame={account.demo?null:frames.at(-1)} player={player}/>
  </>
}
