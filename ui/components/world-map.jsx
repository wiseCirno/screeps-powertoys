import {useContext,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {MapRendering} from '../map-rendering.js'
import {LocateFixed,Minus,Plus,RefreshCw,Layers} from 'lucide-react'
import {IconButton,Picker} from './controls.jsx'
import {t} from '../i18n.js'
import {createTiles,paintWorld} from '../world-tiles.js'
import {mapDraw} from '../diagnostics.js'
import {worldRead} from '../app.js'
import {num} from '../common.js'
import {useLive} from '../use-live.js'
import {nodeStatus} from '../world-layers.js'
import {detailTiles,focusRoom,limitView,pickRoom,worldLevel} from '../world.js'
import {bindCamera} from '../map-camera.js'

function Readout({cell,shard,cursor,mode,value}){
  const status=mode==='nodes'&&nodeStatus(value)
  return <div className="worldReadout">
    <span>{shard}</span><b>{cursor}</b>
    {cell&&<><span>{cell.owner}</span><b>{cell.level?'RCL '+cell.level:t('mines')}</b></>}
    {mode==='minerals'&&value&&<b>{value.type} · {t('mapDensity')} {value.density}</b>}
    {status&&<span data-status={status}>{t(status)}{value&&' · '+num(value.hits)+' / '+num(value.hitsMax)}{value?.tick!=null&&' · T '+value.tick}</span>}
  </div>
}
export function WorldMap({world,rooms,shard,account,onOpen,hidden}){
  const rendering=useContext(MapRendering)
  const demo=account.demo
  // Preserve static terrain on return from a room, but never across logins, shards or world snapshots.
  const sectors=useMemo(()=>new Map(),[account,shard,world])
  const canvas=useRef(null),camera=useRef(null),controls=useRef({})
  const [mode,choose]=useState('owners'),layer=useRef(mode)
  const [value,inspect]=useState(),[channels,subscribe]=useState([])
  const live=useLive(account,shard,null,hidden||!channels.length,packet=>controls.current.layout?.(packet),channels)
  const [cursor,point]=useState(null),[scale,zoom]=useState(63),[status,report]=useState('')
  const first=rooms[0]?.name
  useLayoutEffect(()=>{
    if(hidden){subscribe([]);return}
    point(null);report('')
    const surface=canvas.current
    let hover=null,raf,timer,size,view,gestures
    const paint=()=>{
      if(!raf)raf=requestAnimationFrame(()=>{
        raf=0
        const start=performance.now()
        paintWorld(surface,size,world,view,tiles,hover,layer.current,rendering)
        mapDraw(performance.now()-start)
        inspect(tiles.info(hover))
      })
    }
    const tiles=createTiles({sectors,paint,report,demo:demo?new Map(rooms.map(r=>[r.name,r])):null,
      read:(kind,names,active)=>worldRead(account,shard,kind,names,active)})
    function sync(retry=false){
      if(!view||document.hidden)return
      tiles.update(view,size,world,retry,layer.current)
    }
    let streamTimer
    function syncRooms(){
      if(demo)return
      const names=detailTiles(view,size,world).map(r=>r.name).sort()
      subscribe(last=>names.length===last.length&&names.every((name,i)=>name===last[i])?last:names)
    }
    function update(next){
      camera.current=view=limitView(next,size,world)
      zoom(worldLevel(view.scale))
      paint()
      timer??=setTimeout(()=>{timer=null;sync()},90)
      clearTimeout(streamTimer)
      streamTimer=setTimeout(syncRooms,180)
    }
    function resize(){
      gestures?.stop()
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
        const next=p&&pickRoom(view,p,size,world)
        if(next!==hover){
          hover=next
          point(next);inspect(tiles.info(next));paint()
        }
      }
    })
    controls.current={
      reset:gestures.home,scale:gestures.scale,
      refresh:sync,layout:packet=>tiles.layout(packet.room,packet.objects,world)
    }
    const refresh=()=>sync()
    const resume=e=>{if(e.detail===account.session)sync(true)}
    window.addEventListener('screeps-resume',resume)
    document.addEventListener('visibilitychange',refresh)
    const poll=setInterval(()=>{if(layer.current==='nodes')sync()},15000)
    return ()=>{
      controls.current={}
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('screeps-resume',resume)
      clearInterval(poll);clearTimeout(streamTimer)
      gestures.dispose();observer.disconnect();tiles.dispose();clearTimeout(timer);cancelAnimationFrame(raf)
    }
  },[account,world,rooms,shard,demo,first,onOpen,hidden,sectors,rendering])
  useLayoutEffect(()=>{
    layer.current=mode
    inspect(undefined)
    controls.current.refresh?.()
  },[mode])
  const streamError=channels.length&&['denied','limited','streamLimit','network'].includes(live.state)
  const error=status&&status!=='loading'?status:streamError?'mapStreamError':''
  const hint=error||status||(mode==='layout'&&scale<45?'zoomForLayout':'mapHint')
  return <div className="worldPane" hidden={hidden}>
    <canvas className="worldSurface" ref={canvas} tabIndex={0} aria-label={t('worldMap')}/>
    {cursor&&<Readout cursor={cursor} shard={shard} cell={world.cells.get(cursor)} mode={mode} value={value}/>}
    <Picker cls="worldPicker" icon={Layers} name={t('mapLayer')} value={mode} onChange={choose}
      items={{owners:t('mapOwners'),minerals:t('mapMinerals'),nodes:t('mapNodes'),layout:t('mapLayout')}}/>
    <div className="worldHint" data-hint={hint}>{t(hint)}{error&&<IconButton icon={RefreshCw} label={t('retry')}
      onClick={()=>{controls.current.refresh(true);if(streamError)live.retry()}}/>}</div>
    <div className="worldControls">
      <IconButton icon={LocateFixed} label={t('recenter')} onClick={()=>controls.current.reset()}/>
      <IconButton icon={Minus} label={t('zoomOut')} onClick={()=>controls.current.scale(.8)}/>
      <b>{scale}%</b>
      <IconButton icon={Plus} label={t('zoomIn')} onClick={()=>controls.current.scale(1.25)}/>
    </div>
  </div>
}
