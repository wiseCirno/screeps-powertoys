import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Box,Check,Eye,Flag,Undo2,X} from 'lucide-react'
import {Button} from './ui/button'
import {Input} from './ui/input'
import {Dialog,DialogContent,DialogDescription,DialogTitle} from './ui/dialog'
import {IconButton} from './controls.jsx'
import {t} from '../i18n.js'
import {request,desc} from '../app.js'
import {visibleObjects} from '../live-data.js'
import {availability,flagColors,placementError,draftCapacity,siteDraft,sendSites,sampleName,structures} from '../room-actions.js'
import './room-tools.css'

const tools=[['view',Eye,'roomView'],['flag',Flag,'roomFlag'],['construct',Box,'roomConstruct']]
const label=kind=>t(kind==='flag'?'roomFlag':'build_'+kind)
const shapes=(()=>{
  const yellow='#ffe56b',grey='#9aa0a6'
  const square=(x,y,w,h,fill)=><rect x={x} y={y} width={w} height={h} rx="1" fill={fill}/>
  const circle=(r,fill,stroke='none',width=1.5)=><circle cx="12" cy="12" r={r} fill={fill} stroke={stroke} strokeWidth={width}/>
  return {
    extension:<>{circle(8,'#292929','#88c68e')}{circle(5,yellow)}</>,
    road:<path d="M4 20 20 4" stroke={grey} strokeWidth="4" strokeLinecap="round"/>,
    constructedWall:<>{circle(8,'#111',grey)}<path d="M8 10h8m-8 4h8" stroke={grey}/></>,
    rampart:circle(9,'#365840','#7fbd8a'),
    tower:<>{square(6,6,12,15,grey)}{square(10,2,4,9,'#d0d0d0')}{circle(6,'#222','#ddd')}{circle(3.5,yellow)}</>,
    container:<>{square(6,4,12,16,'#151515')}{square(8,10,8,8,yellow)}</>,
    storage:<>{square(5,2,14,20,'#b5b5b5')}{square(7,4,10,16,'#171717')}{square(8,11,8,8,yellow)}</>,
    link:<path d="M12 3 19 12 12 21 5 12Z" stroke="#ddd" strokeWidth="2" fill={yellow}/>,
    extractor:<>{circle(6,'none',grey)}<circle cx="12" cy="12" r="10" fill="none" stroke="#82b789" strokeWidth="3" strokeDasharray="11 4.71"/></>,
    lab:<>{circle(8,'#ddd','#111')}{square(5,17,14,4,yellow)}</>,
    terminal:<><path d="M12 1 23 12 12 23 1 12Z" fill="#222" stroke="#ddd"/>{square(6,6,12,12,'#888')}{square(9,9,6,6,'white')}</>,
    factory:<>{circle(9,'#474445','#aaa',3)}<path d="M6 9 12 5 18 9V15L12 19 6 15Z" fill="#d17668"/>{circle(3,'#ddd')}</>,
    spawn:<>{circle(9,'#151515','#ddd',2)}{circle(5,yellow)}</>,
    observer:<>{circle(8,'#202020','#aaa',2)}<circle cx="15" cy="11" r="3.5" fill="#ddd"/></>,
    powerSpawn:<>{circle(9,'#141414','#e34d4d',2)}{circle(6,yellow,'#fff')}</>,
    nuker:<path d="M12 2 21 21H3Z" fill="#555" stroke="#bbb" strokeWidth="2"/>
  }
})()
function Structure({kind}){
  return <svg aria-hidden="true" viewBox="0 0 24 24">{shapes[kind]}</svg>
}

function FlagPreview({color,secondary}){
  return <svg viewBox="0 0 40 40" aria-hidden="true">
    <path d="M8 8 15 35" stroke="black" strokeWidth="4" strokeLinecap="round"/>
    <path d="M8 8 15 35" stroke="white" strokeWidth="2" strokeLinecap="round"/>
    <path d="M8 8Q14 1 21 6T36 7L28 22Q22 24 16 21L12 23Z" stroke="#111" strokeWidth="1.5" fill={flagColors[color-1]}/>
    <path d="M9.5 12Q15 7 21 12L28 21Q22 23 16 20L12.5 21.5Z" fill={flagColors[secondary-1]}/>
  </svg>
}
function Swatches({title,value,change,disabled}){
  return <fieldset className="flagColors" disabled={disabled}>
    <legend>{title}</legend>
    {flagColors.map((color,i)=><button type="button" key={i} aria-label={title+' '+(i+1)}
      aria-pressed={value===i+1} onClick={()=>change(i+1)} style={{background:color}}/>)}
  </fieldset>
}
function Placement({kind,point,room,shard,account,simulate,problem,close,success}){
  const flag=kind==='flag',named=flag||kind==='spawn'
  const [x,y]=point
  const [name,rename]=useState(''),[primary,first]=useState(10),[secondary,second]=useState(10)
  const [error,fail]=useState(''),[busy,wait]=useState(false)
  const typed=useRef(false),lock=useRef(false)
  useEffect(()=>{
    if(!named)return
    if(account.demo){rename(sampleName(account,shard,kind));return}
    let active=true
    request('read',{session:account.session,shard,kind:flag?'flagName':'spawnName',arg:null})
      .then(data=>{if(active&&!typed.current&&typeof data.name==='string')rename(data.name)}).catch(()=>{})
    return ()=>{active=false}
  },[account,shard,kind,named,flag])
  const notice=problem||error
  const disabled=busy||!!problem||error==='txUnknown'||named&&!name.trim()
  async function submit(e){
    e.preventDefault()
    if(lock.current||disabled)return
    lock.current=true;wait(true);fail('')
    const input={kind,x,y}
    if(named)input.name=name.trim()
    if(flag)Object.assign(input,{color:primary,secondaryColor:secondary})
    try{
      if(account.demo)simulate(input)
      else await request('room_place',{session:account.session,shard,name:room.name,input})
      success()
    }catch(e){
      fail(['roomNameTaken','roomLimit','roomSpot','denied','limited'].includes(e)?e:'txUnknown')
    }finally{lock.current=false;wait(false)}
  }
  return <Dialog open onOpenChange={open=>{if(!open&&!lock.current)close()}}>
    <DialogContent className="roomDialog" showCloseButton={!busy}>
      <DialogTitle>{flag?t('roomFlag'):t('roomSite')}</DialogTitle>
      <DialogDescription>{account.demo?t('demo'):account.profile.name} · {shard} · {room.name} · ({x}, {y})</DialogDescription>
      <form onSubmit={submit}>
        {!flag&&<div className="siteChoice"><Structure kind={kind}/><b>{label(kind)}</b></div>}
        {named&&<label>{t('roomNameLabel')}<Input autoFocus required disabled={busy} maxLength={flag?60:50} value={name}
          onChange={e=>{typed.current=true;rename(e.target.value);if(error==='roomNameTaken')fail('')}}/></label>}
        {flag&&<div className="flagEditor">
          <Swatches title={t('flagPrimary')} value={primary} change={first} disabled={busy}/>
          <Swatches title={t('flagSecondary')} value={secondary} change={second} disabled={busy}/>
          <FlagPreview color={primary} secondary={secondary}/>
        </div>}
        {notice&&<p role="alert">{['denied','limited'].includes(notice)?desc(notice):t(notice)}</p>}
        <div className="placementActions">
          <Button type="button" variant="ghost" disabled={busy} onClick={close}>{t('roomCancel')}</Button>
          <Button type="submit" disabled={disabled}>{busy?t('loading'):t(flag?'roomFlag':'roomSite')}</Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
}

export function useRoomTools({account,shard,room,frame,simulate,enabled,hidden,onTile}){
  const [tool,choose]=useState('view'),[kind,pick]=useState(''),[point,place]=useState(null),[notice,report]=useState('')
  const [{points,error},plan]=useState({points:[]})
  const [progress,show]=useState(null)
  const run=useRef(null)
  const objects=useMemo(()=>enabled&&frame&&tool!=='view'?visibleObjects(frame):[],[enabled,frame,tool])
  const available=useMemo(()=>availability(objects,account.profile.id),[objects,account])
  const drawing=enabled&&kind!=='spawn'&&structures[kind]?.at(-1)>1
  const check=tile=>placementError(kind,tile,room.terrain,objects,available)
  const capacity=draftCapacity(kind,available,objects,account.profile.id)
  const invalid=drawing&&(points.length>capacity?'roomLimit':points.map(check).find(Boolean))
  const busy=!!progress
  function reset(next='view'){
    run.current?.abort();run.current=null
    choose(next);place(null);pick(next==='flag'?'flag':'');report('')
    plan({points:[]});show(null)
    if(next!=='view')onTile(null)
  }
  useLayoutEffect(()=>{
    if(!enabled)reset()
    // Never carry a queue across rooms, replay mode or a disconnected session.
    return ()=>run.current?.abort()
  },[enabled])
  useEffect(()=>{
    if(!notice||notice==='txUnknown')return
    const timer=setTimeout(()=>report(''),3600)
    return ()=>clearTimeout(timer)
  },[notice])
  useEffect(()=>{
    if(tool==='view'||point)return
    function escape(e){if(e.key==='Escape')reset()}
    window.addEventListener('keydown',escape)
    return ()=>window.removeEventListener('keydown',escape)
  },[tool,point])
  function mark(from,to){
    if(!drawing||run.current)return
    report('')
    plan(old=>siteDraft(old.points,from,to,capacity,check))
  }
  function tap(tile,unit){
    if(!enabled||tool==='view'){onTile(tile,unit);return}
    if(!kind||run.current)return
    if(drawing){mark(tile);return}
    const issue=check(tile)
    report(issue||'')
    if(!issue)place(tile)
  }
  async function submit(){
    if(run.current||!drawing||!points.length||invalid)return
    const controller=run.current=new AbortController()
    const all=points.length
    report('')
    show({all,done:0})
    await sendSites(kind,points,controller.signal,
      input=>account.demo?simulate(input):request('room_place',{session:account.session,shard,name:room.name,input}),
      (done,error)=>{
        plan({points:points.slice(done),error})
        show({all,done})
        if(!error&&done===all)report(account.demo?'txSimulated':'roomPlaced')
      })
    if(controller.signal.aborted)return
    run.current=null
    show(null)
  }
  const issue=error||invalid||notice
  const toolbar=!hidden&&<>
    {enabled&&tool==='construct'&&!kind&&<section className="buildList">
      <header><Box size={16}/><b>{t('roomConstruct')}</b><IconButton icon={X} label={t('close')} onClick={()=>reset()}/></header>
      <div>{Object.keys(structures).map(key=><button key={key} type="button" data-kind={key}
        disabled={!available[key]} onClick={()=>pick(key)}>
        <Structure kind={key}/><b>{label(key)}</b>
        <span>{available[key]===Infinity?<Check size={14} aria-label={t('roomAvailable')}/>:t('roomAvailable')+' '+available[key]}</span>
        <small>{t('usage_'+key)}</small>
      </button>)}</div>
    </section>}
    <div className="roomDock">
      {enabled&&(kind||notice)&&!point&&<div className="toolHint" role="status">
        {drawing?<div className="siteDraft">
          <div><Structure kind={kind}/><b>{label(kind)}</b><span>{shard} · {room.name}</span></div>
          {issue?<p>{['denied','limited'].includes(issue)?desc(issue):t(issue)}</p>:!busy&&<p>{t('siteHint')}</p>}
          <div>
            <IconButton icon={X} label={t('roomCancel')} title={t('roomCancel')} onClick={()=>reset()}/>
            <IconButton icon={Undo2} disabled={busy||!points.length} label={t('siteUndo')} title={t('siteUndo')}
              onClick={()=>plan({points:points.slice(0,-1)})}/>
            <Button className="siteSubmit" disabled={busy||!points.length||!!invalid||error==='txUnknown'} onClick={submit}>
              <Check/>{busy?progress.done+' / '+progress.all:t('roomSite')+' · '+points.length}
            </Button>
          </div>
        </div>:notice?t(notice):<>{kind==='flag'?<Flag/>:<Structure kind={kind}/>}<b>{label(kind)}</b> · {t('roomPick')}</>}
      </div>}
      <div className="roomCapsule" role="group" aria-label={t('room')} aria-busy={!enabled}>
        {tools.map(([id,Icon,title])=><IconButton key={id} icon={Icon} label={t(title)} aria-pressed={tool===id}
          disabled={busy||!enabled&&id!=='view'} data-hint={t(title)} data-tool={id}
          onClick={()=>reset(tool===id&&(id==='flag'||!kind)?'view':id)}/>)}
      </div>
    </div>
    {enabled&&point&&<Placement {...{kind,point,room,shard,account,simulate}}
      problem={check(point)}
      close={()=>place(null)} success={()=>{reset();report(account.demo?'txSimulated':'roomPlaced')}}/>}
  </>
  return {tap,toolbar,placing:enabled&&!!kind,point,stroke:drawing&&!busy?mark:null,draft:drawing?points:null}
}
