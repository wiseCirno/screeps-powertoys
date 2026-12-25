import {Fragment,useImperativeHandle,useLayoutEffect,useMemo,useEffect,useRef,useState} from 'react'
import {useMapRendering} from '../map-rendering.js'
import {Pause,Play,RefreshCw,History,Minus,Plus,Radio,StepBack,StepForward} from 'lucide-react'
import {Button} from './ui/button'
import {IconButton} from './controls.jsx'
import {locationOf} from '../world.js'
import {sampleTerrain} from '../world-tiles.js'
import {tileAt} from '../room-grid.js'
import {attackRanges,partColors} from '../room-info.js'
import {bindCamera,limitRoom,project,roomCenter,roomViewport,roomLayout} from '../map-camera.js'
import {Skeleton} from './ui/skeleton'
import {roomTerrain,desc,request,worldRead} from '../app.js'
import {roomDecorations} from '../decorations.js'
import {cacheRoomObjects} from '../map-layout.js'
import {mapEpoch} from '../map-cache.js'
import {withSampleSites,placeSample,removeSample} from '../room-actions.js'
import {useRoomTools} from './room-tools.jsx'
import {advanceRoom,liveObjects,sampleFrame,replayFrames} from '../live-data.js'
import {useLive} from '../use-live.js'
import {roomSnapshot} from '../logic.js'
import {num} from '../common.js'
import {t} from '../i18n.js'

function MapCanvas({room,frame,player,frozen=false,preview=false,active=true,viewer,camera,selection}){
  const rendering=useMapRendering()
  const host=useRef(null),engine=useRef(null),latest=useRef()
  const [status,set]=useState('loading'),[attempt,retry]=useState(0)
  latest.current={frame,frozen,selection,decorations:room.decorations}
  const ready=!!(rendering&&active&&frame&&room.terrain)
  useEffect(()=>{
    if(!ready){set('loading');return}
    const controller=new AbortController()
    const {signal}=controller
    const layer=document.createElement('div')
    layer.className='roomLayer'
    host.current.appendChild(layer)
    set('loading')
    import('../official-room.js').then(module=>signal.aborted?null:module.startRoom(layer,room.terrain,player,rendering,signal)).then(view=>{
      if(signal.aborted)return
      engine.current=view
      if(viewer)viewer.current=view
      if(camera?.current)view.camera(camera.current)
      view.draw(latest.current.frame,latest.current.frozen,latest.current.decorations)
      view.select(latest.current.selection)
      set('ready')
    }).catch(()=>{
      if(signal.aborted)return
      controller.abort()
      if(viewer)viewer.current=null
      engine.current=null
      set('failed')
    })
    return ()=>{
      controller.abort()
      if(viewer)viewer.current=null
      engine.current=null
      layer.remove()
    }
  },[room.terrain,player,ready,attempt,viewer,camera,rendering])
  useEffect(()=>{
    if(!ready||!engine.current)return
    try{engine.current.draw(frame,frozen,room.decorations)}catch{
      engine.current.dispose()
      engine.current=null
      if(viewer)viewer.current=null
      set('failed')
    }
  },[frame,frozen,ready,room.decorations,viewer])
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

export function RoomPlayback({account,shard,simulate,room,frames,player,live,onTile,selection,onFrame,neighbors,onOpen,archiveTick}){
  const visible=!!useMapRendering()
  const [playback,setPlayback]=useState(()=>archiveTick?
    {history:frames,index:frames.findIndex(f=>f.tick===archiveTick),playing:false}:null)
  // Frame arrays are immutable. Keep this replay stable while the live window rolls.
  const frame=playback?playback.history[playback.index]:frames.at(-1)
  const editable=!!(frame&&room.terrain&&!playback&&['streamLive','demo'].includes(live.state))
  const tools=useRoomTools({account,shard,room,frame,simulate,onTile,enabled:editable,hidden:!!playback})
  useLayoutEffect(()=>{onFrame?.({frame,editable})},[frame,editable,onFrame])
  useEffect(()=>{
    if(!visible||!playback?.playing)return
    const {index,history}=playback
    const timer=setTimeout(()=>setPlayback(index===history.length-1?
      {...playback,playing:false}:{...playback,index:index+1}),2200)
    return ()=>clearTimeout(timer)
  },[playback,visible])
  return <>
    <RoomViewport {...{room,frame,player,neighbors,onOpen,selection}} frozen={!!playback&&!playback.playing}
      onTile={tools.tap} placing={tools.placing} point={tools.point} stroke={tools.stroke} draft={tools.draft}
      controlsBar={<ReplayControls frames={frames} live={live} playback={playback} archived={!!archiveTick}
        setPlayback={next=>archiveTick&&!next?onOpen(room.name):setPlayback(next)}/>}/>
    {tools.toolbar}
  </>
}

// The viewport only knows about frames and input. Live editing stays in RoomPlayback.
export function RoomViewport({room,frame,player,neighbors,onOpen,selection,frozen,onTile,placing,point,stroke,draft,controlsBar,children}){
  const surface=useRef(null),plane=useRef(null),engine=useRef(null),camera=useRef(null)
  const controls=useRef(null),hit=useRef(onTile)
  const display=useRef(null),hoverTile=useRef(null)
  const paint=useRef(stroke)
  hit.current=onTile
  paint.current=stroke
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
    function cell(p){
      const {x,y}=project(view,p,size)
      return tileAt(bounds,x,y)
    }
    const actions=bindCamera(host,{
      stroke(p){
        if(!paint.current||!engine.current)return
        let from=cell(p)
        if(!from)return
        return next=>{
          const to=cell(next)
          if(to)paint.current?.(from||to,to)
          from=to
        }
      },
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
      <div className="roomNavigator" data-placing={placing} tabIndex={0} ref={surface} aria-label={room.name}>
        <div className="roomPlane" ref={plane}>
          <div className="mapSurface roomViewport">
            <MapCanvas room={room} frame={frame} frozen={frozen} player={player}
              viewer={engine} camera={camera} selection={selection}/>
            {selection&&attackRanges(frame?.objects?.[selection.id]).map(({type,radius})=>
              <i className="attackRange" key={type} data-part={type} aria-hidden="true"
                style={{color:partColors[type],left:(selection.point[0]-radius)*2+'%',top:(selection.point[1]-radius)*2+'%',
                  width:(2*radius+1)*2+'%',height:(2*radius+1)*2+'%'}}/>)}
            <i ref={hoverTile} className="hoverTile" aria-hidden="true" hidden/>
            {draft?.map(([x,y])=><i key={x+50*y} className="placementTile plannedSite" aria-hidden="true"
              style={{left:x*2+'%',top:y*2+'%'}}/>)}
            {point&&<i className="placementTile" aria-hidden="true"
              style={{left:point[0]*2+'%',top:point[1]*2+'%'}}/>}
          </div>
          {children}
          {neighbors&&Object.entries(neighbors).map(([direction,name])=>
            <Button key={direction} variant="ghost" className={'neighbor '+direction}
              aria-label={name} onClick={()=>onOpen(name)}><i aria-hidden="true"/></Button>)}
        </div>
      </div>
    </div>
    <div className="roomTools">
      {controlsBar}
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

export function useRoomArt(room,shard,account,paused,terrain,archiveTick){
  const [art,setArt]=useState(null)
  const loaded=art?.name===room.name&&art.account===account&&art.shard===shard
  useEffect(()=>{
    // The decorations endpoint describes the current room, not historical ticks.
    if(loaded||paused||account.demo||archiveTick||!terrain)return
    let active=true
    const read=(kind,arg)=>worldRead(account,shard,kind,arg,()=>active)
    const timer=setTimeout(()=>{
      roomDecorations(room.name,read,()=>active).catch(()=>[]).then(items=>{
        if(active)setArt({name:room.name,account,shard,items})
      })
    },250)
    return ()=>{active=false;clearTimeout(timer)}
  },[room.name,account,shard,paused,archiveTick,terrain,loaded])
  return loaded&&!archiveTick?art.items:undefined
}

// The preview only needs the latest frame to merge incoming deltas.
export function useRoomSession(room,shard,account,paused,{keepHistory=true,archiveTick}={}){
  const [terrain,setTerrain]=useState(account.demo?room.terrain:undefined),[terrainError,fail]=useState('')
  const terrainEpoch=useRef(mapEpoch(shard))
  const [attempt,reload]=useState(0)
  const decorations=useRoomArt(room,shard,account,paused,terrain,archiveTick)
  useEffect(()=>{
    if(paused||account.demo)return
    if(terrain&&terrainEpoch.current===mapEpoch(shard))return
    if(terrain){setTerrain(undefined);return}
    terrainEpoch.current=mapEpoch(shard)
    let active=true
    const timer=setTimeout(()=>roomTerrain(account,shard,room.name,attempt>0)
      .then(raw=>{if(active){setTerrain(raw);fail('')}})
      .catch(err=>{if(active)fail(err)}),120)
    return ()=>{active=false;clearTimeout(timer)}
  },[terrain,room.name,account,shard,paused,attempt])
  const [frames,store]=useState([])
  // Project the final typed frame once on leaving a live room or preview.
  const latestFrame=useRef()
  useEffect(()=>{latestFrame.current=frames.at(-1)},[frames])
  useEffect(()=>{
    if(account.demo||archiveTick||paused)return
    const epoch=mapEpoch(shard)
    return ()=>{
      if(epoch===mapEpoch(shard)&&latestFrame.current)
        cacheRoomObjects(shard,room.name,Object.values(latestFrame.current.objects))
    }
  },[account,archiveTick,shard,room.name,paused])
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
      const frame=withSampleSites(sampleFrame(room,tick++,player,account.profile.badge),account,shard,room.name)
      store(old=>keepHistory?[...old.slice(-59),frame]:[frame])
    }
    sample()
    const timer=setInterval(sample,2200)
    return ()=>clearInterval(timer)
  },[account,shard,player,room,paused,keepHistory,archiveTick])
  function simulate(input){
    const placed=placeSample(account,shard,room.name,input,terrain)
    store(old=>{
      const last=old.at(-1)
      if(!last)return old
      return [...old.slice(0,-1),{...last,objects:{...last.objects,[placed._id]:placed}}]
    })
  }
  function simulateRemoval(o){
    removeSample(account,shard,room.name,o)
    store(old=>{
      const last=old.at(-1)
      if(!last)return old
      const objects={...last.objects}
      delete objects[o._id]
      return [...old.slice(0,-1),{...last,objects}]
    })
  }
  function retry(){
    if(terrainError){fail('');reload(i=>i+1)}
    if(archiveTick)archiveFailed('')
    else if(!['streamLive','demo'].includes(live.state))live.retry()
  }
  return {frames,player,simulate,simulateRemoval,room:{...room,terrain,decorations},
    archiveTick,live:{...live,retry,terrainError,archiveError}}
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
  const preview=useRef(null)
  const [near,setNear]=useState(false)
  useEffect(()=>{
    const observer=new IntersectionObserver(entries=>setNear(entries.at(-1).isIntersecting),{rootMargin:'96px'})
    observer.observe(preview.current)
    return ()=>observer.disconnect()
  },[])
  const inactive=paused||!near
  const {room,frames,player,live}=useRoomSession(source,shard,account,inactive,{keepHistory:false})
  return <>
    <div className="roomPreview" ref={preview}>
      <MapCanvas room={room} frame={frames.at(-1)} player={player} preview active={!inactive}/>
      <i className="mapState" data-state={live.state}>{t(live.state)}</i>
      <button type="button" data-open-room={room.name} aria-label={t('live')+' '+room.name}/>
    </div>
    <RoomStats room={source} frame={account.demo?null:frames.at(-1)} player={player}/>
  </>
}
