import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {useMapRendering} from '../map-rendering.js'
import {LocateFixed,Minus,Plus,RefreshCw,Layers} from 'lucide-react'
import {IconButton,Picker} from './controls.jsx'
import {t} from '../i18n.js'
import {createTiles,paintWorld,worldGrid,releaseSectors} from '../world-tiles.js'
import {mapDraw} from '../diagnostics.js'
import {worldRead} from '../app.js'
import {num} from '../common.js'
import {useLive} from '../use-live.js'
import {nodeStatus} from '../world-layers.js'
import {mapOptions} from '../map-cache.js'
import {detailTiles,focusRoom,limitView,pickRoom,worldLevel} from '../world.js'
import {bindCamera} from '../map-camera.js'
import {worldPreferences} from '../world-preferences.js'
import {floatingPosition} from '../room-info.js'
import {PlayerLabel,PowerLabel,RoomSign} from './room-labels.jsx'

function Readout({world,shard,cursor,mode,value,tip}){
  const status=mode==='nodes'&&nodeStatus(value)
  const cell=world.cells.get(cursor),{sign,power}=world.roomInfo[cursor]||{}
  const player=cell&&<PlayerLabel name={cell.owner} badge={cell.badge}/>
  return <div className="worldReadout" ref={tip} role="tooltip">
    <div className="tipHeading"><b>{t('room')} {cursor}</b>{cell?.level>0&&<strong>RCL {cell.level}</strong>}<small>{shard}</small></div>
    <div><span>{t('roomOwner')}</span> {cell?.level?player:t('roomNone')}</div>
    {cell?.level===0&&<div><span>{t('roomReservation')}</span> {player}</div>}
    <div className="tipDivider"><span>{t('roomPower')}</span> <PowerLabel enabled={power}/></div>
    {mode==='minerals'&&value&&<>
      <div className="tipDivider"><span>{t('mineral')}</span> {t('mineral'+value.type)}</div>
      <div><span>{t('mapDensity')}</span> <b data-density={value.density}>{t('density'+value.density)}</b></div>
    </>}
    {status&&<div className="tipDivider" data-status={status}>{t(status)}{value&&' · '+num(value.hits)+' / '+num(value.hitsMax)}{value?.tick!=null&&' · T '+value.tick}</div>}
    <RoomSign sign={sign} badge={world.badges[sign?.username]}/>
  </div>
}
export function WorldMap({world,rooms,shard,account,onOpen,hidden:covered,onRefresh,refreshing,revision}){
  const rendering=useMapRendering()
  const hidden=covered||!rendering
  const demo=account.demo
  const options=mapOptions()
  const sectors=useMemo(()=>new Map(),[account,shard,world.width,world.height,revision,options])
  // Ownership can finish after the first map packets. Repaint those packets
  // with the new colors even if the native socket omits unchanged frames.
  const packets=useMemo(()=>new Map(),[account,shard,hidden,revision])
  const completed=useRef(0)
  const prefs=useMemo(()=>worldPreferences(account,shard),[account,shard])
  const [initial]=useState(()=>prefs.view())
  const canvas=useRef(null),camera=useRef(initial),controls=useRef({}),highlight=useRef(null)
  // A refreshed account, shard or unmounted map retires the whole cache.
  // Ordinary data updates reuse the same sectors and camera.
  useLayoutEffect(()=>{
    const surface=canvas.current
    return ()=>{
      surface.width=surface.height=0
      releaseSectors(sectors)
    }
  },[sectors])
  const [mode,choose]=useState('owners'),layer=useRef(mode)
  const [value,inspect]=useState(),[channels,subscribe]=useState([])
  const live=useLive(account,shard,null,hidden||!channels.length,packet=>controls.current.layout?.(packet),channels)
  const [cursor,point]=useState(null),[scale,zoom]=useState(63),[status,report]=useState('')
  const tip=useRef(null)
  useLayoutEffect(()=>{
    if(!tip.current)return
    const resize=new ResizeObserver(()=>controls.current.position?.())
    resize.observe(tip.current)
    controls.current.position?.()
    return ()=>resize.disconnect()
  },[cursor,mode,value,hidden])
  const first=rooms[0]?.name
  useLayoutEffect(()=>{
    if(hidden){
      subscribe([])
      // Keep the camera and packed sector cache, release GPU-backed rasters.
      canvas.current.width=canvas.current.height=0
      releaseSectors(sectors)
      return
    }
    point(null);report('');highlight.current.hidden=true
    const force=revision>completed.current
    if(force)report('loading')
    const surface=canvas.current
    const background=getComputedStyle(surface).getPropertyValue('--map-bg').trim()
    let hover=null,raf,timer,size,view,grid,gestures,pointer,tipSize,saveTimer
    const saveView=()=>{if(view)prefs.saveView(view)}
    function position(measure=true){
      const el=tip.current
      if(!el||!pointer)return
      if(measure||!tipSize)tipSize={w:el.offsetWidth,h:el.offsetHeight}
      const [x,y]=floatingPosition(pointer,size,tipSize)
      el.style.transform='translate3d('+x+'px,'+y+'px,0)'
    }
    const paint=()=>{
      if(!raf)raf=requestAnimationFrame(()=>{
        raf=0
        const start=performance.now()
        paintWorld(surface,size,world,view,tiles,background,layer.current,grid)
        mapDraw(performance.now()-start)
        inspect(tiles.info(hover))
      })
    }
    const tiles=createTiles({sectors,shard,paint,refreshAll:force,report:state=>{
      if(force&&!state)completed.current=revision
      report(state)
    },demo:demo?new Map(rooms.map(r=>[r.name,r])):null,
      read:(kind,names,active)=>worldRead(account,shard,kind,names,active)})
    function sync(retry=false){
      if(!view||document.hidden)return
      tiles.update(view,size,world,retry,layer.current)
    }
    let streamTimer,restorePackets=true
    function syncRooms(){
      if(demo)return
      const names=detailTiles(view,size,world).map(r=>r.name).sort()
      const visible=new Set(names)
      for(const name of packets.keys())if(!visible.has(name))packets.delete(name)
      tiles.watch(names,world)
      if(restorePackets){
        restorePackets=false
        for(const [name,objects] of packets)tiles.layout(name,objects,world)
      }
      subscribe(last=>names.length===last.length&&names.every((name,i)=>name===last[i])?last:names)
    }
    function update(next){
      camera.current=view=limitView(next,size,world)
      clearTimeout(saveTimer)
      saveTimer=setTimeout(saveView,350)
      grid=worldGrid(size,view,rendering)
      if(hover)highlight.current.style.inset=grid.inset(hover)
      zoom(worldLevel(view.scale))
      paint()
      timer??=setTimeout(()=>{timer=null;sync()},40)
      clearTimeout(streamTimer)
      streamTimer=setTimeout(syncRooms,180)
    }
    function resize(){
      gestures?.stop()
      gestures?.clearHover()
      size={w:surface.clientWidth,h:surface.clientHeight}
      if(size.w&&size.h)update(camera.current||focusRoom(first,size,world))
    }
    const observer=new ResizeObserver(resize)
    observer.observe(surface);resize()
    gestures=bindCamera(surface,{
      size:()=>size,view:()=>view,limit:v=>limitView(v,size,world),update,
      reset:()=>focusRoom(first,size,world),wheelRate:Math.log(1.25)/100,
      tap(p){
        const name=pickRoom(view,p,size,world)
        if(name)onOpen(name)
      },
      highlight(p){
        pointer=p
        position(false)
        const next=p&&pickRoom(view,p,size,world)
        if(next!==hover){
          const tile=highlight.current
          tile.hidden=!next
          if(next)tile.style.inset=grid.inset(next)
          hover=next
          point(next);inspect(tiles.info(next))
        }
      }
    })
    controls.current={
      reset:gestures.home,scale:gestures.scale,position,
      refresh:sync,layout:packet=>{
        packets.set(packet.room,packet.objects)
        tiles.layout(packet.room,packet.objects,world)
      }
    }
    const refresh=()=>document.hidden?saveView():sync()
    window.addEventListener('pagehide',saveView)
    const resume=e=>{if(e.detail===account.session)sync(true)}
    window.addEventListener('screeps-resume',resume)
    document.addEventListener('visibilitychange',refresh)
    const poll=setInterval(()=>sync(),15000)
    return ()=>{
      clearTimeout(saveTimer);saveView()
      window.removeEventListener('pagehide',saveView)
      controls.current={}
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('screeps-resume',resume)
      clearInterval(poll);clearTimeout(streamTimer)
      gestures.dispose();observer.disconnect();tiles.dispose();clearTimeout(timer);cancelAnimationFrame(raf)
    }
  },[account,world,rooms,shard,demo,first,onOpen,hidden,sectors,rendering,revision,packets,prefs])
  useLayoutEffect(()=>{
    layer.current=mode
    inspect(undefined)
    controls.current.refresh?.()
  },[mode])
  const streamError=channels.length&&['denied','limited','streamLimit','network'].includes(live.state)
  const error=status&&status!=='loading'?status:streamError?'mapStreamError':''
  const busy=refreshing||revision>completed.current&&status==='loading'
  const hint=error||(busy?'loading':status)||(mode==='layout'&&scale<45?'zoomForLayout':'mapHint')
  return <div className="worldPane" hidden={hidden}>
    <canvas className="worldSurface" ref={canvas} tabIndex={0} aria-label={t('worldMap')}/>
    <i className="worldHighlight" ref={highlight} hidden aria-hidden="true"/>
    {cursor&&!hidden&&<Readout cursor={cursor} shard={shard} world={world} mode={mode} value={value} tip={tip}/>}
    <Picker cls="worldPicker" menuClass="mapMenu" icon={Layers} name={t('mapLayer')} value={mode} onChange={choose}
      items={{layout:t('roomNone'),owners:t('mapOwners'),minerals:t('mapMinerals'),nodes:t('mapNodes')}}/>
    <div className="worldHint" data-hint={hint}>{t(hint)}{error&&<IconButton icon={RefreshCw} label={t('retry')}
      onClick={()=>{controls.current.refresh(true);if(streamError)live.retry()}}/>}</div>
    <div className="worldControls">
      <IconButton icon={RefreshCw} label={t('forceMap')} title={t('forceMap')} disabled={busy} aria-busy={busy}
        onClick={()=>{onRefresh();if(channels.length)live.retry()}}/>
      <IconButton icon={LocateFixed} label={t('recenter')} onClick={()=>controls.current.reset()}/>
      <IconButton icon={Minus} label={t('zoomOut')} onClick={()=>controls.current.scale(.8)}/>
      <b>{scale}%</b>
      <IconButton icon={Plus} label={t('zoomIn')} onClick={()=>controls.current.scale(1.25)}/>
    </div>
  </div>
}
