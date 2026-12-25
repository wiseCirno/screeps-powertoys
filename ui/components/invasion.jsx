import {useEffect,useMemo,useRef,useState} from 'react'
import {Play,Pause,RefreshCw,RotateCcw,StepForward,Plus,Copy,Trash2,Pencil,ShieldCheck,PanelRight,X,Route,Undo2,Check} from 'lucide-react'
import {Button} from './ui/button'
import {Input} from './ui/input'
import {Dialog,DialogContent,DialogDescription,DialogTitle} from './ui/dialog'
import {Skeleton} from './ui/skeleton'
import {IconButton,Picker,ValueSlider} from './controls.jsx'
import {RoomViewport,useMapRoom,useRoomArt} from './room-viewer.jsx'
import {ObjectDetails} from './object-details.jsx'
import {useLive} from '../use-live.js'
import {withSampleSites} from '../room-actions.js'
import {roomTerrain,desc,request} from '../app.js'
import {advanceRoom,liveObjects,visibleObjects,sampleFrame} from '../live-data.js'
import {createInvasion} from '../invasion-engine.js'
import {boosts,partTypes,presets,partCount,partCosts,spawnCost,maxSpawnEnergy,bodyGroups,validCreep,squadPreset,expandSquad,entrances,
  centerExit,maxSquad,maxGroups,maxRoute,groupIssue,validRoute,rampartOverride,simulationFrame} from '../invasion-config.js'
import {partColors,objectsAt} from '../room-info.js'
import {num} from '../common.js'
import {t} from '../i18n.js'
import './invasion.css'

const options=keys=>Object.fromEntries(keys.map(key=>[key,t(key)]))
const coords=o=>o.x+', '+o.y
const nameOf=i=>'Creep '+(i+1)
const tileStyle=o=>({left:(o.x+.5)*2+'%',top:(o.y+.5)*2+'%'})
const colors=['#71c7ff','#ffbe76','#81dfb6','#d4a4ff','#ff95ae','#ecdb72']
const letter=i=>String.fromCharCode(65+i)
const code=mission=>mission==='controller'?'simController':'simBase'
const groupPreset=preset=>({preset,squad:squadPreset(preset),route:[],mission:preset==='simClaim'?'controller':'base'})

function EditUnit({index,spec,save,close}){
  const [draft,set]=useState(spec)
  const count=partCount(draft),energy=spawnCost(draft),valid=validCreep(draft)
  function change(type,patch){set({...draft,[type]:{...draft[type],...patch}})}
  return <Dialog open onOpenChange={v=>{if(!v)close()}}>
    <DialogContent className="roomDialog unitEditor">
      <DialogTitle>{nameOf(index)} · {t('parts')}</DialogTitle>
      <DialogDescription>{t('simMoveHint')}</DialogDescription>
      <form onSubmit={e=>{e.preventDefault();if(valid)save(draft)}}>
        {partTypes.map(type=><div key={type}>
          <label htmlFor={'sim-'+type}><i style={{background:partColors[type]}}/>{type.toUpperCase()}
            <small aria-hidden="true">{partCosts[type]}</small>
          </label>
          <Input id={'sim-'+type} type="number" min="0" max="50" value={draft[type].count||''} placeholder="0"
            onChange={e=>change(type,{count:Number(e.target.value)})}/>
          <Picker disabled={!boosts[type].length} name={type+' · '+t('roomBoost')} menuClass="mapMenu" items={{none:t('none'),...options(boosts[type])}}
            value={draft[type].boost} onChange={boost=>change(type,{boost})}/>
        </div>)}
        <section className="simBudget" role="status" aria-atomic="true">
          <span data-error={count>50||!draft.move.count}>{t('parts')} <b>{count} / 50</b></span>
          <span data-error={energy>maxSpawnEnergy}>{t('energy')} · RCL 8 <b>{num(energy)} / {num(maxSpawnEnergy)}</b></span>
          {energy>maxSpawnEnergy&&<span data-error="true">{t('simOverBudget')}</span>}
        </section>
        <div className="placementActions">
          <Button type="button" variant="ghost" onClick={close}>{t('roomCancel')}</Button>
          <Button type="submit" disabled={!valid}>{t('apply')}</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
}

function Squad({squad,preset,update}){
  const [editor,edit]=useState(null)
  function modify(next){update(next,'simCustom');edit(null)}
  const full=squad.length>=maxSquad
  return <section className="simSquad">
    <div className="simField"><b>{t('simStrength')}</b>
      <Picker name={t('simStrength')} menuClass="mapMenu" value={preset}
        items={options([...Object.keys(presets),...(preset==='simCustom'?[preset]:[])])}
        onChange={key=>{if(key!=='simCustom')update(squadPreset(key),key)}}/>
    </div>
    <div className="simField"><b>{t('simAttackers')} · {squad.length} / {maxSquad}</b>
      <IconButton icon={Plus} label={t('simAdd')} title={t('simAdd')} disabled={full}
        onClick={()=>edit({index:squad.length,spec:squadPreset('simScout')[0]})}/>
    </div>
    {squad.map((spec,i)=><div className="simUnit" key={i}>
      <Button variant="ghost" aria-label={t('parts')+' · '+nameOf(i)} onClick={()=>edit({index:i,spec})}>
        <span>{nameOf(i)} <small>{partCount(spec)}</small>
          <span className="simParts">{bodyGroups(spec).map(({type,count,boost},index)=>{
            return <i key={index} title={type+' × '+count+(boost==='none'?'':' · '+boost)}
              style={{width:count*2+'%',background:partColors[type]}} data-boost={boost!=='none'}/>
          })}</span>
        </span>
        <Pencil/>
      </Button>
      <IconButton icon={Copy} label={t('simCopy')+' '+nameOf(i)} title={t('simCopy')} disabled={full}
        onClick={()=>modify([...squad,spec])}/>
      <IconButton icon={Trash2} label={t('simRemove')+' '+nameOf(i)} title={t('simRemove')} disabled={squad.length===1}
        onClick={()=>modify(squad.filter((_,j)=>i!==j))}/>
    </div>)}
    {editor&&<EditUnit {...editor} close={()=>edit(null)} save={spec=>{
      const next=[...squad]
      next[editor.index]=spec
      modify(next)
    }}/>}
  </section>
}

function CombatReport({state,frame,team,index,hp}){
  const {squad,mission,entry,route}=team
  const group=state.groups?.[index]
  if(!group)return null
  const target=group.target&&frame.objects[group.target._id]
  const cover=target&&state.objects.find(o=>o.type==='rampart'&&o.x===target.x&&o.y===target.y)
  return <>
    <div className="simDetails">
      {state.branch&&<div>{t('simScript')} · {state.branch}</div>}
      {state.spawned!=null&&<div>{t('simSpawned')} · {state.spawned}</div>}
      <div>{t(code(mission))} · {group.alive} / {group.total}</div>
      <div>{letter(index)} · {t('simDamage')} · {num(group.damage)}</div>
      {!!route.length&&<div>{t('simRoute')} · {group.waypoint} / {route.length}</div>}
      {mission==='controller'&&<div>{t('simBlocked')} · {state.upgradeBlocked} T · {group.controllerAttacks}×</div>}
      {target&&<div>{t('simAim')} · {t(target.type==='controller'?'controller':'build_'+target.type)} ({coords(target)}) {target.hits!=null&&' · '+num(target.hits)+' HP'}</div>}
      {cover&&<div>{t('build_rampart')} · {num(cover.hits)} HP</div>}
      <div>{t('simDestroyed')} · {state.destroyed}</div>
      <div>{t('simEnergy')} · {num(state.towerEnergy)}</div>
    </div>
    <section className="simRoster">
      <div className="simField"><b>{t('simAttackers')} {letter(index)}</b><span>{t(team.preset)}</span></div>
      {squad.map((spec,i)=>{
        const creep=frame.objects['sim-unit-'+(group.start+i)]
        const pending=i>=squad.length-group.pending
        const hits=creep?.hits||0
        return <div className="simHealth" key={i} data-down={!pending&&!hits}>
          <div>{nameOf(i)}<span>{pending?t('simPending'):num(hits)+' / '+num(partCount(spec)*100)+' HP'}</span></div>
          <div><i style={{width:hits/partCount(spec)+'%'}}/></div>
        </div>
      })}
    </section>
    <div className="simDetails">
      <div>{t('simEntry')} · {t('sim'+entry.side)} ({coords(entry)})</div>
      <div>{t('simRamparts')} · {hp?num(Number(hp)):t('simOriginal')}</div>
    </div>
  </>
}

function Battlefield({room,frame,player,exits,teams,index,select,locked,running,state,drawing,addPoint}){
  const [selected,inspect]=useState(null)
  const objects=visibleObjects(frame)
  const target=selected&&objects.find(o=>o._id===selected)
  useEffect(()=>{if(drawing)inspect(null)},[drawing])
  function tap(point,unit){
    if(drawing){addPoint(point);return}
    const exit=!locked&&exits.find(o=>o.x===point[0]&&o.y===point[1])
    if(exit){select(exit);inspect(null)}
    else inspect(objectsAt(objects,point,unit)[0]?._id||null)
  }
  return <div className="roomDetail battlefield">
    <RoomViewport {...{room,frame,player}} frozen={!running} onTile={tap}
      selection={target&&{id:selected,point:[target.x,target.y]}}>
      {!locked&&exits.map(e=><i key={coords(e)} className="simExit" data-side={e.side} style={tileStyle(e)}/>)}
      {teams.map(({entry,route},i)=>{
        const progress=state.groups?.[i]?.waypoint||0,goal=state.groups?.[i]?.target
        return <div className="simPath" key={i} data-active={i===index} style={{'--team':colors[i]}}>
          <i className="simEntry" style={tileStyle(entry)} data-side={entry.side}/>
          {route.length>0&&(!locked||i===index)&&<>
            <svg viewBox="0 0 50 50" aria-hidden="true">
              <polyline points={[[entry.x,entry.y],...route].map(([x,y])=>(x+.5)+','+(y+.5)).join(' ')}/>
            </svg>
            {route.map(([x,y],n)=><i key={n} className="simWaypoint" style={tileStyle({x,y})} data-passed={n<progress}>{n+1}</i>)}
          </>}
          {locked&&goal&&goal.type!=='waypoint'&&<div className="simObjective" style={tileStyle(goal)}/>}
        </div>
      })}
    </RoomViewport>
    {target&&<aside className="objectPane" aria-label={t('details')} key={selected}>
      <IconButton icon={X} label={t('close')} onClick={()=>inspect(null)}/>
      <ObjectDetails objects={objectsAt(objects,[target.x,target.y],selected)} users={frame.users} tick={frame.tick}/>
    </aside>}
  </div>
}

function sampleWorker(){
  const worker=new Worker('/sample-processor.js')
  return {
    invoke:(op,input)=>new Promise((resolve,reject)=>{
      worker.onmessage=e=>e.data?.objects?resolve(e.data):reject('simFailed')
      worker.onerror=()=>reject('simFailed')
      worker.postMessage(input)
    }),
    stop:()=>worker.terminate(),dispose:()=>worker.terminate()
  }
}

function nativeWorker(session){
  const id=crypto.getRandomValues(new Uint32Array(1))[0]
  const invoke=(op,input=null)=>request('simulate',{session,id,op,input})
  return {invoke,stop:()=>invoke('reset').catch(()=>{}),dispose:()=>invoke('close').catch(()=>{})}
}

function Battle({room,source,player,account,shard,paused,config,configure,refresh,nickname}){
  const {groups,hp,speed,collapsed=false}=config
  const exits=useMemo(()=>entrances(room.terrain),[room.terrain])
  const [index,activate]=useState(0),[editing,draw]=useState(false),[badTile,warn]=useState(false)
  const teams=useMemo(()=>{
    const sides=[...new Set(exits.map(e=>e.side))]
    return groups.map((g,i)=>{
      const here=g.room===room.name
      const entry=here&&exits.find(e=>e.x===g.entry?.x&&e.y===g.entry?.y)||centerExit(exits,sides[i%sides.length])
      return {...g,room:room.name,entry,route:here?g.route:[],units:expandSquad(g.squad)}
    })
  },[groups,room.name,exits])
  const team=teams[index],{entry,squad,preset,mission,route}=team
  const [result,show]=useState(null),[running,play]=useState(false)
  const [failure,fail]=useState(''),[loading,load]=useState(false)
  const locked=!!result||loading
  const drawing=editing&&!locked
  const engine=useRef(null),dispose=useRef(null)
  const [snapshot]=useState(()=>crypto.getRandomValues(new Uint32Array(1))[0])
  const units=useMemo(()=>teams.flatMap(g=>g.units||[]),[teams])
  const rampartHits=rampartOverride(hp)
  const objects=useMemo(()=>visibleObjects(source).filter(o=>o.type!=='flag').map(o=>
    o.type==='creep'?{...o,body:Object.values(o.body||{}).filter(Boolean)}:o),[source])
  const controller=objects.find(o=>o.type==='controller'),owner=controller?.user
  const controlOnly=teams.every(g=>g.mission==='controller')
  const own=!account.demo&&owner===player
  const scripted=own&&config.defense!=='simBasic'
  // Build only when the inputs change. The renderer and solver never mutate the source.
  const preview=useMemo(()=>{
    if(!entry)return
    const first=createInvasion({terrain:room.terrain,objects,entry,units,rampartHits}).snapshot()
    if(controlOnly)first.targetsLeft=1
    return first
  },[objects,entry,room.terrain,units,rampartHits,controlOnly])
  const state=result||preview
  const frame=useMemo(()=>state?simulationFrame({...state,gameTime:state.gameTime??source.tick,
    flags:state.flags??source.flags},source.users):source,[state,source])
  const finished=!!result&&(state.status!=='running'||!!failure)
  const set=patch=>configure({...config,...patch})
  const invalid=teams.map(g=>g.mission==='controller'&&!owner&&!controller?.reservation?'simNoController':
    groupIssue(g.units,g.mission))
  const bad=invalid.findIndex(Boolean)
  const issue=!entry?t('simNoExit'):bad>=0?letter(bad)+' · '+t(invalid[bad]):!preview.targetsLeft?t('simNoTarget'):
    Number.isNaN(rampartHits)?t('simHpRange'):''
  function change(patch){
    const {units,...current}=team
    set({groups:groups.map((g,i)=>i===index?{...current,...patch}:g)})
    warn(false)
  }
  function switchGroup(i){activate(i);draw(false);warn(false)}
  function addGroup(){
    const claim=!!(owner||controller?.reservation)&&!teams.some(g=>g.mission==='controller')
    set({groups:[...groups,groupPreset(claim?'simClaim':'simQuad')]})
    switchGroup(groups.length)
  }
  function removeGroup(){
    set({groups:teams.filter((_,i)=>i!==index).map(({units,...rest})=>rest)})
    switchGroup(Math.max(0,index-1))
  }
  function select(entry){change({entry})}
  function addPoint(point){
    if(!validRoute([point],room.terrain)){warn(true);return}
    if(route.length>=maxRoute)return
    change({route:[...route,point]})
    if(route.length+1===maxRoute)draw(false)
  }
  useEffect(()=>{
    if(!drawing)return
    const stop=e=>{if(e.key==='Escape'){draw(false);warn(false)}}
    window.addEventListener('keydown',stop)
    return ()=>window.removeEventListener('keydown',stop)
  },[drawing])
  function release(){
    const run=engine.current
    engine.current=null
    run?.stop?.()
  }
  useEffect(()=>()=>{engine.current=null;dispose.current?.()},[])
  function reset(){
    release();play(false);show(null);fail('');load(false)
  }
  async function advance(){
    const run=engine.current
    if(!run||run.busy)return
    run.busy=true
    try{
      const next=await run.step()
      if(engine.current!==run)return
      if(!next)throw 'simFailed'
      if(next.branch)run.branch=next.branch
      show({...next,branch:run.branch})
      if(next.status!=='running'){play(false);release()}
    }catch(error){
      if(engine.current!==run)return
      play(false);release()
      fail(['simFailed','simTimeout','simNoBranch'].includes(error)?t(error):desc(error))
    }finally{
      run.busy=false
      if(!engine.current||engine.current===run)load(false)
    }
  }
  function start(single){
    if(issue||finished||loading)return
    if(!engine.current){
      draw(false);warn(false)
      fail('')
      const worker=account.demo&&!window.__TAURI__?.core?.invoke?sampleWorker():nativeWorker(account.demo?0:account.session)
      const defender=owner||player
      dispose.current=worker.dispose
      const plans=teams.map(({entry,units,mission,route})=>({entry,units,mission,route}))
      let input={scripted,snapshot,shard,name:room.name,terrain:room.terrain,groups:plans,rampartHits,
        time:source.tick,objects:liveObjects(source),users:source.users,flags:source.flags,
        player:{id:defender,name:source.users[defender]?.username||account.profile.name}}
      engine.current={step(){
        const data=input;input=null
        return worker.invoke(data?'start':'tick',data)
      },stop:worker.stop}
      load(true)
    }
    if(!single)play(true)
    advance()
  }
  useEffect(()=>{
    if(!running||paused)return
    let timer
    function resume(){
      clearInterval(timer)
      if(!document.hidden)timer=setInterval(advance,1000/speed)
    }
    resume()
    document.addEventListener('visibilitychange',resume)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',resume)}
  },[running,speed,paused])
  const title=loading?t('loading'):failure?t('simFailed'):finished?t('sim_'+state.status):running?t('simRunning'):locked?t('streamPaused'):t('simReady')
  const label=running?t('simPause'):locked?t('simContinue'):t('simStart')
  const toggle=<IconButton icon={PanelRight} cls="simToggle" label={t('collapse')} title={t('collapse')}
    aria-expanded={!collapsed} aria-controls="simulation-panel" onClick={()=>set({collapsed:!collapsed})}/>
  const roomLabel=shard+' · '+room.name+(nickname?' · '+nickname:'')
  return <div className="simLayout" data-collapsed={collapsed}>
    <div className="simView">
      {entry?<Battlefield {...{room,frame,player,teams,index,exits,select,locked,running,state,drawing,addPoint}}/>:
        <p className="simNotice">{t('simNoExit')}</p>}
    </div>
    {toggle}
    <aside id="simulation-panel" className="simPanel" inert={collapsed} aria-label={t('invasion')}>
      <div className="simRoom">
        <b title={roomLabel}>{roomLabel}</b>
        <span title={t('simLocal')}><ShieldCheck size={14}/>{t('simLocal')}</span>
        <IconButton icon={RefreshCw} label={t('simReload')} title={t('simReload')} onClick={refresh}/>
      </div>
      <div className="simHeadline">
        <b role="status" data-outcome={state?.status}>{title}</b>
        <span>T {state?.tick||0} / 1500</span>
      </div>
      <div className="simControls">
        <Button className="simStart" disabled={!!issue||finished||loading} onClick={()=>running?play(false):start(false)}>
          {running?<Pause/>:<Play/>}{label}
        </Button>
        <IconButton icon={StepForward} label={t('nextTick')} title={t('nextTick')} disabled={!!issue||running||finished||loading} onClick={()=>start(true)}/>
        <IconButton icon={RotateCcw} label={t('simReset')} title={t('simReset')} disabled={!locked} onClick={reset}/>
        <div className="simSpeed" title={t('simSpeed')}>
          <ValueSlider label={t('simSpeed')} value={speed} text={speed+'×'} min={1} max={20} onChange={speed=>set({speed})}/>
          <b>{speed}×</b>
        </div>
      </div>
      <div className="simSettings" key={locked?'report':'setup'}>
      {failure&&<p role="alert">{failure}</p>}
      {state&&<section className="simStats">
        <div><span>{t('simSurvivors')}</span><b>{state.alive} / {state.total}</b></div>
        <div><span>{t('simTargets')}</span><b>{state.targetsLeft}</b></div>
        <div><span>{t('simDamage')}</span><b>{num(state.damage)}</b></div>
        <div><span>{t('simBreaches')}</span><b>{state.breaches}</b></div>
      </section>}
      {!locked&&<>
      <section className="simDefense">
        {own&&<div className="simField"><b>{t('simDefense')}</b>
          <Picker name={t('simDefense')} menuClass="mapMenu" value={scripted?'simScript':'simBasic'}
            items={options(['simScript','simBasic'])} onChange={defense=>{fail('');set({defense})}}/>
        </div>}
        <label className="simField"><b title={t('simEntryHint')}>{t('simRamparts')}</b>
          <Input aria-label={t('simRamparts')} inputMode="numeric" value={hp}
            placeholder={t('simOriginal')} maxLength={10} onChange={e=>set({hp:e.target.value.trim()})}/>
        </label>
      </section>
      </>}
      <div className="simGroups">
        <div className="simField"><b>{t('simGroups')} · {groups.length}</b>
          {!locked&&<div className="simSelectors">
            <IconButton icon={Trash2} label={t('simDeleteGroup')} title={t('simDeleteGroup')} disabled={groups.length===1} onClick={removeGroup}/>
            <IconButton icon={Plus} label={t('simNewGroup')} title={t('simNewGroup')} disabled={groups.length>=maxGroups} onClick={addGroup}/>
          </div>}
        </div>
        <div className="simTabs">{teams.map((g,i)=>
          <Button key={i} variant="ghost" aria-pressed={i===index} title={t(code(g.mission))} style={{'--team':colors[i]}}
            onClick={()=>switchGroup(i)}>{letter(i)} <small>{state?.groups?.[i]?.alive??g.squad.length}</small></Button>)}
        </div>
        {issue&&<p role="alert">{issue}</p>}
      </div>
      {locked?<CombatReport {...{state,frame,team,index,hp}}/>:<>
      <section className="simPlan" style={{'--team':colors[index]}}>
        <div className="simField"><b>{t('simMission')}</b>
          <Picker name={t('simMission')} menuClass="mapMenu" items={{base:t('simBase'),controller:t('simController')}} value={mission}
            onChange={value=>{
              if(value!==mission&&preset!=='simCustom'&&groupIssue(team.units,value)){
                const next=groupPreset(value==='controller'?'simClaim':'simQuad')
                change({...next,route})
              }else change({mission:value})
            }}/>
        </div>
        {entry&&<div className="simField">
          <b>{t('simEntry')}</b>
          <div className="simSelectors">
            <Picker name={t('simEntry')} menuClass="mapMenu" value={entry.side}
              items={Object.fromEntries(exits.map(e=>[e.side,t('sim'+e.side)]))}
              onChange={side=>select(centerExit(exits,side))}/>
            <Picker name={t('simTile')} menuClass="mapMenu" value={coords(entry)}
              items={Object.fromEntries(exits.filter(e=>e.side===entry.side).map(e=>[coords(e),coords(e)]))}
              onChange={v=>select(exits.find(e=>coords(e)===v))}/>
          </div>
        </div>}
        <div className="simField">
          <b>{t('simRoute')} · {route.length}</b>
          <div className="simSelectors">
            {!!route.length&&<IconButton icon={Undo2} label={t('simUndo')} title={t('simUndo')} onClick={()=>change({route:route.slice(0,-1)})}/>}
            {!!route.length&&<IconButton icon={Trash2} label={t('simErase')} title={t('simErase')} onClick={()=>change({route:[]})}/>}
            <Button className="simDraw" variant="ghost" aria-pressed={drawing} disabled={!drawing&&route.length>=maxRoute}
              onClick={()=>{draw(!drawing);warn(false)}}>{drawing?<Check/>:<Route/>}{t(drawing?'simDone':'simDraw')}</Button>
          </div>
        </div>
        {!!route.length&&<div className="simCoords">{route.map(([x,y],i)=>
          <Button variant="ghost" key={i} title={t('simDropPoint')+' · '+(i+1)}
            aria-label={t('simDropPoint')+' '+(i+1)+' ('+x+', '+y+')'}
            onClick={()=>change({route:route.filter((_,n)=>n!==i)})}>
            <b>{i+1}</b>{x},{y}<X/>
          </Button>)}</div>}
        {drawing&&<p role="status">{t(badTile?'simBadTile':'simRouteHint')}</p>}
      </section>
      <Squad key={index} {...{squad,preset}} update={(squad,preset)=>change({squad,preset,
        mission:preset==='simCustom'?mission:preset==='simClaim'?'controller':'base'})}/>
      </>}
      <p>{t(controlOnly?'simClaimWin':scripted?'simScriptModel':'simModel')}</p>
      </div>
    </aside>
  </div>
}

function SimulationSkeleton({collapsed=false}){
  return <div className="simLayout simPending" data-collapsed={collapsed}
    role="status" aria-busy="true" aria-label={t('loading')}>
    <div className="simView"><Skeleton className="simRoomPlaceholder"/></div>
    <div className="simPanel" aria-hidden="true">
      <div className="simRoom"><Skeleton/><Skeleton/></div>
      <div className="simControls"><Skeleton/><Skeleton/></div>
      <div className="simSettings">
        <section className="simStats">{[0,1,2,3].map(n=><Skeleton key={n}/>)}</section>
        {[0,1,2,3,4,5].map(n=><div className="simField" key={n}><Skeleton/><Skeleton/></div>)}
      </div>
    </div>
  </div>
}

// Subscribe just long enough to copy the initial full frame. No further game
// packets or intents are used during a run, on reset, or on speed changes.
function Snapshot({name,nickname,known,account,shard,paused,refresh,config,configure}){
  const room=useMapRoom(known,name,account.demo)
  const [cachedTerrain,land]=useState(null),[error,fail]=useState('')
  const terrain=account.demo?room.terrain:cachedTerrain
  const decorations=useRoomArt(room,shard,account,paused,terrain)
  const [snapshot,receive]=useState(null)
  const player=account.profile.id
  const demo=useMemo(()=>account.demo&&room.buildings&&withSampleSites(
    sampleFrame(room,100,player,account.profile.badge),account,shard,name),[room,account,shard,name,player])
  const source=demo||snapshot
  const live=useLive(account,shard,name,paused||!!source||!!error,(packet,first)=>{
    if(!first)return
    const frame=advanceRoom(undefined,packet)
    if(frame){
      for(const [id,o] of Object.entries(frame.objects))if(o)o._id??=id
      receive(frame)
    }
    else fail(desc('incomplete'))
  })
  useEffect(()=>{
    if(terrain||account.demo||paused)return
    let active=true
    roomTerrain(account,shard,name).then(value=>{if(active)land(value)},e=>{if(active)fail(desc(e))})
    return ()=>{active=false}
  },[account,shard,name,terrain,paused])
  const issue=error||(!source&&['network','streamLimit','limited','denied'].includes(live.state)&&t(live.state))
  if(issue)return <div className="simNotice" role="alert">{issue}<Button variant="secondary" onClick={refresh}>{t('retry')}</Button></div>
  if(!source||!terrain)return <SimulationSkeleton collapsed={config.collapsed}/>
  return <Battle room={{name,terrain,decorations}} {...{source,player,account,shard,paused,config,configure,refresh,nickname}}/>
}

export function Invasion({name,nickname,known,account,shard,paused,pending}){
  const [version,retry]=useState(0)
  const [config,configure]=useState(()=>({groups:[groupPreset('simQuad')],hp:'',speed:5}))
  function refresh(){retry(n=>n+1)}
  return <div className="invasion">
    {name?<Snapshot key={[account.session,shard,name,version].join(':')} {...{name,nickname,known,account,shard,paused,refresh,config,configure}}/>:
      pending?<SimulationSkeleton collapsed={config.collapsed}/>:<div className="simNotice">{t('findRoom')}</div>}
  </div>
}
