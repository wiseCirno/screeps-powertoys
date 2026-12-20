import {lazy,memo,Suspense,useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Secondary} from './secondary.jsx'
import ScriptEditor from './script.jsx'
import {Braces,FileCode2,ChevronDown,ChevronRight,ChevronsDown,CornerDownLeft,History,ListRestart,Play,RefreshCw,Search,SquareTerminal,Trash2,X} from 'lucide-react'
import {Button} from './ui/button'
import {Input} from './ui/input'
import {IconButton} from './controls.jsx'
import {Segment} from './navigation-controls.jsx'
import {request,desc} from '../app.js'
import {useLive} from '../use-live.js'
import {canEdit,memoryChange,consoleLines,parseEdit} from '../live-data.js'
import {t} from '../i18n.js'
import {MemoryForm} from './memory-form.jsx'
import './console.css'
const Script=memo(ScriptEditor)
const MemoryJson=lazy(()=>import('./memory-json.jsx'))

const group=v=>v!==null&&typeof v==='object'
const xyz=(root,keys)=>keys.reduce((v,key)=>v[key],root)
const summary=v=>group(v)?Array.isArray(v)?'['+v.length+']':'{'+Object.keys(v).length+'}':JSON.stringify(v).slice(0,64)
const label=keys=>keys.reduce((s,k)=>s+(/^[A-Za-z_$][\w$]*$/.test(k)?'.'+k:'['+JSON.stringify(k)+']'),'Memory')
function Branches({data,path,choose,selected}){
  const [count,more]=useState(80)
  const list=Object.keys(data)
  return <>
    {list.slice(0,count).map(key=><Branch key={key} path={[...path,key]} value={data[key]} choose={choose} selected={selected}/>)}
    {count<list.length&&<Button variant="ghost" className="treeMore" onClick={()=>more(n=>n+80)}><ChevronsDown/>{t('moreKeys')} · {list.length-count}</Button>}
  </>
}
function Branch({path,value,choose,selected}){
  const [open,toggle]=useState(false)
  const parent=group(value),active=selected===JSON.stringify(path)
  return <>
    <button className="treeEntry" aria-current={active||undefined} aria-expanded={parent?open:undefined}
      onClick={()=>{choose(path);if(parent)toggle(!open)}}>
      {parent?open?<ChevronDown/>:<ChevronRight/>:<i/>}
      <b>{path.at(-1)||'""'}</b><span>{summary(value)}</span>
    </button>
    {parent&&open&&<div className="treeChildren"><Branches data={value} path={path} choose={choose} selected={selected}/></div>}
  </>
}
const Memory=memo(function Memory({account,shard,hidden,rail}){
  const [data,load]=useState(null),[path,select]=useState([]),[filter,search]=useState('')
  const [text,write]=useState(''),[confirm,review]=useState(false),[error,report]=useState('')
  const [busy,wait]=useState(false),[sent,note]=useState(''),[stamp,marked]=useState(0)
  const demo=account.demo
  const [mode,setMode]=useState('form'),[generation,reset]=useState(0)
  const [errors,record]=useState(new Set())
  const invalid=useCallback((id,bad)=>record(old=>{
    const next=new Set(old)
    if(bad)next.add(id)
    else next.delete(id)
    return next
  }),[])
  function edit(v){write(v);report('');note('')}
  function resetEditor(){reset(n=>n+1);record(new Set())}
  const running=useRef(false)
  function choose(keys){
    if(running.current)return
    const source=JSON.stringify(xyz(data,keys),null,2)
    select(keys);edit(source);review(false);resetEditor()
    try{parseEdit(source)}catch{setMode('json')}
  }
  async function refresh(){
    if(running.current)return
    running.current=true;wait(true);report('');review(false)
    try{
      load(demo?(data||{rooms:{E11N22:{level:8,resources:{energy:150000,oxidant:1500},enabled:true}},creeps:{'Worker.1':{role:'builder',working:true,homeRoom:'E11N22',target:[22,16],_move:{room:'E11N22',time:100}}},stats:{tick:100}}):
        await request('memory_read',{session:account.session,shard}))
      marked(Date.now());select([]);write('');note('')
    }catch(error){report(desc(error))}
    finally{running.current=false;wait(false)}
  }
  useEffect(()=>{refresh()},[])
  const matches=useMemo(()=>{
    const term=filter.trim().toLowerCase()
    if(!term||!data)return null
    const result=[]
    function visit(value,prefix){
      for(const key of Object.keys(value)){
        if(result.length>=120)return
        const keys=[...prefix,key]
        if(keys.join('.').toLowerCase().includes(term))result.push(keys)
        if(group(value[key]))visit(value[key],keys)
      }
    }
    visit(data,[])
    return result
  },[filter,data])
  const original=path.length?xyz(data,path):undefined
  const writable=canEdit(path)
  const preview=useMemo(()=>{
    try{return parseEdit(text)}catch{return undefined}
  },[text])
  const valid=preview!==undefined&&!errors.size
  const changed=writable&&valid&&JSON.stringify(preview)!==JSON.stringify(original)
  const delta=changed?memoryChange(path,original,preview):null
  async function submit(){
    if(!confirm||running.current||!changed||!delta)return
    running.current=true;wait(true);report('');note('')
    try{
      if(!demo)await request('memory_edit',{session:account.session,shard,...delta})
      const next=structuredClone(data)
      xyz(next,path.slice(0,-1))[path.at(-1)]=preview
      load(next);resetEditor();note(label(delta.keys));write(JSON.stringify(preview,null,2))
    }catch(e){report(e==='staleMemory'?t('staleMemory'):desc(e))}
    finally{running.current=false;wait(false);review(false)}
  }
  return <section className="memoryPane" hidden={hidden}>
    <div className="toolLine">
      <label className="consoleFind"><Search/><Input value={filter} placeholder={t('findKey')} aria-label={t('findKey')} onChange={e=>search(e.target.value)}/></label>
      <span>{shard}{stamp?' · '+new Date(stamp).toLocaleTimeString():''}</span>
      <IconButton label={t('refresh')} disabled={busy} icon={RefreshCw} onClick={refresh}/>
    </div>
    {error&&<p role="alert">{error}</p>}
    {sent&&<p role="status">{sent} · {t(demo?'demo':'memoryQueued')}</p>}
    <div className="memoryBody">
      {createPortal(
      <div hidden={hidden} className="treeScroll">
        {data?matches?matches.length?matches.map(p=><button key={JSON.stringify(p)} className="treeEntry match" onClick={()=>choose(p)}>{label(p)}</button>):'—':
          <Branches key={stamp} data={data} path={[]} choose={choose} selected={JSON.stringify(path)}/>:busy?t('loading'):'—'}
      </div>,rail)}
      {!path.length?<div className="consoleEmpty"><Braces/>{t('pickKey')}</div>:
        <div className="branchEditor">
          <div className="memHead">
            <b>{label(confirm?delta.keys:path)}</b>
            {!confirm&&<Segment title="Memory" options={{form:'memoryForm',json:'JSON'}} value={mode} change={id=>{if(valid)setMode(id)}}/>}
          </div>
          {confirm?<Suspense fallback={<span>{t('loading')}</span>}>
            <MemoryJson initial={JSON.stringify(delta.before,null,2)} readOnly/>
            <strong>{shard} · {t('confirmEdit')}</strong>
            <MemoryJson initial={JSON.stringify(delta.value,null,2)} readOnly/>
          </Suspense>:mode==='form'&&preview!==undefined?
            <MemoryForm key={generation} name={path.at(-1)} value={preview} onChange={v=>edit(JSON.stringify(v,null,2))} disabled={!writable||busy} invalid={invalid}/>:
            <Suspense fallback={<span>{t('loading')}</span>}><MemoryJson key={generation} initial={text} readOnly={!writable||busy} onChange={edit}/></Suspense>}
          <div className="toolLine">
            <span className={!valid?'badEdit':''}>{!writable?t('keyReadOnly'):!valid?t('jsonInvalid'):!demo&&delta?.keys.some(k=>k.includes('.'))?'POST user/console':mode==='form'?t('memoryForm'):'JSON'}</span>
            {confirm?<Button variant="ghost" disabled={busy} onClick={()=>review(false)}>{t('back')}</Button>:
              <IconButton label={t('undoEdit')} icon={ListRestart} disabled={busy} onClick={()=>choose(path)}/>}
            <Button disabled={!changed||busy} onClick={confirm?submit:()=>review(true)}>{t(confirm?'apply':'reviewEdit')}</Button>
          </div>
        </div>}
    </div>
  </section>
})

export default function ConsolePanel({account,shard,paused,onBack,beforeLeave,tab,go}){
  const [rail,setRail]=useState(null)
  const [visited,visit]=useState({})
  const [filter,show]=useState('all'),[query,search]=useState('')
  const [rows,save]=useState(()=>account.demo?consoleLines({messages:{log:['[Sandbox] '+shard+' · E11N22 · RCL 8','[CPU] 18.4 / 80'],results:['100']}},shard):[])
  const [cmd,type]=useState(''),[busy,wait]=useState(false),[error,report]=useState('')
  const [seen,recall]=useState([]),[selected,index]=useState(-1),[follow,scroll]=useState(true)
  const list=useRef(null),input=useRef(null),pending=useRef(false),draft=useRef('')
  function append(batch){if(batch.length)save(lines=>[...lines,...batch].slice(-500))}
  const {state,retry}=useLive(account,shard,null,paused,p=>append(consoleLines(p,shard)))
  const revealScript=useCallback(()=>go({tab:'script'}),[go])
  useEffect(()=>{
    if(tab!=='logs')visit(old=>old[tab]?old:{...old,[tab]:true})
  },[tab])
  const online=state==='streamLive'||state==='demo'
  const filtered=rows.filter(row=>(filter==='all'||row.kind==='error')&&row.text.toLowerCase().includes(query.trim().toLowerCase()))
  useEffect(()=>{
    const log=list.current
    if(tab==='logs'&&follow&&log)log.scrollTop=log.scrollHeight
  },[rows,tab,follow,filter,query])
  async function run(){
    if(pending.current||!cmd.trim()||!online||paused)return
    pending.current=true;wait(true);report('')
    const expression=cmd.trim()
    try{
      if(account.demo){
        const result=new Map([['Game.time',100],['Game.shard.name',shard],['Object.keys(Game.rooms)',['E11N22']]]).get(expression)
        append([{kind:'command',text:expression,at:Date.now()},{kind:'result',text:JSON.stringify(result)??t('demoCommand'),at:Date.now()}])
      }else{
        await request('console_run',{session:account.session,shard,expression})
        append([{kind:'command',text:expression,at:Date.now()}])
      }
      recall(old=>[expression,...old.filter(s=>s!==expression)].slice(0,50));index(-1)
      type('');show('all');search('');scroll(true)
    }catch(e){report(desc(e))}
    finally{pending.current=false;wait(false);input.current?.focus()}
  }
  function key(e){
    if(e.nativeEvent.isComposing)return
    if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();run();return}
    if((e.key==='ArrowUp'||e.key==='ArrowDown')&&!e.shiftKey&&(!cmd.includes('\n')||e.altKey)){
      const i=Math.min(seen.length-1,Math.max(-1,selected+(e.key==='ArrowUp'?1:-1)))
      if(i===selected)return
      e.preventDefault()
      if(selected===-1)draft.current=cmd
      index(i);type(i===-1?draft.current:seen[i])
    }
  }
  const sidebar=<>
    <nav className="devNav" aria-label={t('devTools')}>
      {[[FileCode2,'script','script'],[SquareTerminal,'logs','console'],[Braces,'memory','Memory']].map(([Icon,id,key])=>
        <Button key={id} variant="ghost" aria-current={tab===id?'page':undefined}
          onClick={()=>go({tab:id})}>
          <Icon/>{t(key)}
        </Button>)}
    </nav>
    <div className="devRail" ref={setRail}>
      {tab==='logs'&&<>
        <div className="devConnection">
          <b>{shard}</b><span className="streamTag" data-state={state}>{t(state)}</span>
          {!online&&state!=='linking'&&<IconButton label={t('retry')} icon={RefreshCw} onClick={retry}/>}
        </div>
        {seen.length>0&&<div className="treeScroll">
          <p>{t('historyCount')}</p>
          {seen.map(line=><button className="devFile" key={line} disabled={busy} onClick={()=>{
            type(line);index(-1);input.current?.focus()
          }}><History/><span>{line}</span></button>)}
        </div>}
      </>}
    </div>
  </>
  return <Secondary kind="devPage" sidebar={sidebar} paused={paused} onBack={onBack}>
    <div className="consoleView">
    {rail&&visited.script&&<Script account={account} hidden={tab!=='script'} rail={rail} beforeLeave={beforeLeave} reveal={revealScript}/>}
    <section className="logsPane" hidden={tab!=='logs'}>
      <div className="toolLine">
        <label className="consoleFind"><Search/><Input value={query} placeholder={t('findLog')} aria-label={t('findLog')} onChange={e=>search(e.target.value)}/>{query&&<IconButton label={t('clearSearch')} icon={X} onClick={()=>search('')}/>}</label>
        <Segment title="logs" options={{all:'all',errors:'onlyErrors'}} value={filter} change={show}/>
        <IconButton label={t('clearLog')} icon={Trash2} onClick={()=>save([])}/>
      </div>
      <div className="logScroll" ref={list} onScroll={e=>{const l=e.currentTarget;scroll(l.scrollHeight-l.scrollTop-l.clientHeight<24)}}>
        {!filtered.length?<div className="consoleEmpty"><SquareTerminal/>{t(query||filter!=='all'?'noLogs':'waitLogs')}</div>:
          filtered.map(({text,kind,at},i)=><div className={'logLine '+kind} key={at+'-'+i}>
            <time>{new Date(at).toLocaleTimeString([],{hour12:false})}</time><span>{({command:'›',error:'!',result:'‹',log:'·'})[kind]}</span><pre>{text}</pre>
          </div>)}
      </div>
      {!follow&&<Button variant="ghost" className="toLatest" onClick={()=>scroll(true)}><ChevronsDown/>{t('latestLog')}</Button>}
      {error&&<p role="alert">{error}</p>}
      <div className="cmdBox">
        <textarea ref={input} value={cmd} placeholder="Game.time" aria-label={t('console')} spellCheck={false} readOnly={busy} maxLength={65536}
          onKeyDown={key} onChange={e=>{type(e.target.value);index(-1)}}/>
        <div className="toolLine">
          <span>{account.demo?t('demoCommand'):t('cmdHelp')}</span>
          <IconButton icon={History} label={t('previousCmd')} disabled={!seen.length||busy} onClick={()=>{const i=(selected+1)%seen.length;index(i);type(seen[i]);input.current.focus()}}/>
          <Button disabled={busy||!online||!cmd.trim()} onClick={run}><Play/>{t('cmdRun')} <kbd>Ctrl <CornerDownLeft/></kbd></Button>
        </div>
      </div>
    </section>
    {rail&&visited.memory&&<Memory account={account} shard={shard} hidden={tab!=='memory'} rail={rail}/>}
    </div>
  </Secondary>
}
