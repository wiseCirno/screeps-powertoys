import {lazy,Suspense,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {FileCode2,GitBranch,ListRestart,RefreshCw} from 'lucide-react'
import {request,desc} from '../app.js'
import {t} from '../i18n.js'
import {IconButton,Picker} from './controls.jsx'
import {Button} from './ui/button'

const CodeEditor=lazy(()=>import('./memory-json.jsx'))

function sample(){
  return {
    default:{
      main:"const harvest = require('harvest')\n\nmodule.exports.loop = function () {\n  for (const creep of Object.values(Game.creeps)) {\n    harvest.run(creep)\n  }\n}\n",
      harvest:"exports.run = function (creep) {\n  const source = creep.pos.findClosestByRange(FIND_SOURCES_ACTIVE)\n  if (!source) return\n  if (creep.harvest(source) === ERR_NOT_IN_RANGE) {\n    creep.moveTo(source)\n  }\n}\n"
    },
    test:{main:'module.exports.loop = () => console.log(Game.time)\n'}
  }
}

export default function Script({account,hidden,rail,beforeLeave,reveal}){
  const {demo,session}=account
  const [sandbox]=useState(()=>demo?sample():null)
  const [branches,setBranches]=useState([]),[branch,setBranch]=useState('')
  const [modules,load]=useState({}),[file,select]=useState(''),[text,edit]=useState('')
  const [busy,wait]=useState(true),[error,report]=useState(''),[saved,note]=useState(false)
  const [confirm,review]=useState(false),[leave,ask]=useState(null),[version,reset]=useState(0)
  const pending=useRef(false)
  const dirty=!!file&&text!==modules[file]
  const locked=busy||!!leave||confirm
  useLayoutEffect(()=>{
    if(!dirty)return
    beforeLeave.current=proceed=>{
      if(busy)return
      reveal();review(false);ask(()=>proceed)
    }
    return ()=>{beforeLeave.current=null}
  },[dirty,busy,reveal,beforeLeave])

  function open(files,name){
    select(name);edit(files[name]??'');review(false);note(false);report('');reset(n=>n+1)
  }
  async function refresh(target){
    if(dirty||pending.current)return
    pending.current=true;wait(true);report('')
    try{
      const list=target?branches:demo?Object.keys(sandbox).map(branch=>({branch,activeWorld:branch==='default'})):
        await request('script_branches',{session})
      const next=target||list.find(b=>b.branch===branch)?.branch||list.find(b=>b.activeWorld)?.branch||list[0]?.branch
      const files=!next?{}:demo?sandbox[next]:await request('script_read',{session,branch:next})
      const first=Object.keys(files).find(k=>typeof files[k]==='string')
      const pick=branch===next&&typeof files[file]==='string'?file:typeof files.main==='string'?'main':first
      setBranches(list);setBranch(next||'');load(files);open(files,pick||'')
    }catch(e){report(desc(e))}
    finally{pending.current=false;wait(false)}
  }
  useEffect(()=>{refresh()},[])
  async function commit(){
    if(!confirm||!dirty||pending.current||hidden)return
    pending.current=true;wait(true);report('')
    try{
      if(!demo)await request('script_save',{session,branch,name:file,expected:modules[file],code:text})
      const files={...modules,[file]:text}
      if(demo)sandbox[branch]=files
      load(files);note(true)
    }catch(e){report(e==='staleScript'?t(e):desc(e))}
    finally{pending.current=false;wait(false);review(false)}
  }
  function shortcut(e){
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
      e.preventDefault()
      if(dirty&&!locked)review(true)
    }
  }
  return <section className="scriptPane" hidden={hidden} onKeyDownCapture={shortcut}>
    {createPortal(<div className="treeScroll" hidden={hidden}>
      {branch&&<Picker name={t('scriptBranch')} value={branch} icon={GitBranch} onChange={id=>refresh(id)}
        items={Object.fromEntries(branches.map(b=>[b.branch,b.branch+(b.activeWorld?' · '+t('activeCode'):'')]))} disabled={busy||dirty}/>}
      {Object.keys(modules).map(name=><button key={name} className="devFile" aria-current={name===file?'page':undefined}
        disabled={busy||dirty||typeof modules[name]!=='string'} onClick={()=>open(modules,name)}>
        <FileCode2/><span title={name}>{name}</span>{name===file&&dirty&&<i/>}
      </button>)}
    </div>,rail)}
    <div className="toolLine">
      <b>{file||t('script')}</b>
      {demo&&<small>{t('demo')}</small>}
      <IconButton icon={RefreshCw} label={t('refresh')} disabled={busy||dirty} onClick={()=>refresh()}/>
      {leave||confirm?<Button variant="ghost" disabled={busy} onClick={()=>{ask(null);review(false)}}>{t('back')}</Button>:
        <IconButton icon={ListRestart} label={t('undoEdit')} disabled={busy||!dirty} onClick={()=>open(modules,file)}/>}
      {!confirm&&!leave&&<Button disabled={busy||!dirty} onClick={()=>review(true)}>{t('reviewEdit')}</Button>}
    </div>
    {error&&<p role="alert">{error}</p>}
    {saved&&<p role="status">{t('saved')} · {branch} / {file}</p>}
    {(confirm||leave)&&<div className="scriptNotice">
      <span>{branch} / {file} · {t(leave?'scriptLeave':demo?'demo':'scriptWarn')}</span>
      {leave?<Button variant="destructive" onClick={()=>leave()}>{t('undoEdit')}</Button>:
        <Button disabled={busy||!dirty} onClick={commit}>{t('scriptCommit')}</Button>}
    </div>}
    {file?<Suspense fallback={<span>{t('loading')}</span>}>
      <CodeEditor key={version} script initial={text} readOnly={locked} onChange={v=>{edit(v);note(false);report('')}}/>
    </Suspense>:<div className="consoleEmpty"><FileCode2/>{t(busy?'loading':'empty')}</div>}
  </section>
}
