import {useEffect,useState} from 'react'
import {Check,ChevronRight,Copy,Database,RefreshCw,Server,Terminal,ShieldCheck,Play,BookOpen} from 'lucide-react'
import {request,syncMcpOverview} from '../app.js'
import {readReference} from '../reference.js'
import {configuration,manualData,localArguments} from '../mcp-config.js'
import tools from '../mcp-tools.json'
import {t} from '../i18n.js'
import {Button} from './ui/button'
import {Input} from './ui/input'
import {Picker} from './controls.jsx'
import {Switch} from './ui/switch'
import {Segment} from './navigation-controls.jsx'
import './mcp.css'

function CopyButton({label,read,disabled,compact=false}){
  const [feedback,set]=useState('')
  useEffect(()=>{
    if(!feedback)return
    const timer=setTimeout(()=>set(''),2300)
    return ()=>clearTimeout(timer)
  },[feedback])
  return <Button variant="secondary" aria-label={t(feedback||label)} disabled={disabled} onClick={async()=>{
    try{await navigator.clipboard.writeText(await read());set('copied')}
    catch{set('mcpError')}
  }}>{feedback==='copied'?<Check/>:<Copy/>}{!compact&&t(feedback||label)}</Button>
}

const examples={room:'W1N1',home:'W1N1',destination:'E2N2',resource:'energy',query:'market',id:'Game.market.getAllOrders',amount:'100',price:'12.5',player:'Player',limit:'20',days:'7',offset:'0'}
const label=spec=>t(spec.name)
function Operation({spec,call,enabled}){
  const {required,properties}=spec.inputSchema
  const [values,set]=useState({}),[response,result]=useState(''),[running,wait]=useState(false)
  const read=spec.annotations.readOnlyHint
  async function run(e){
    e.preventDefault()
    if(running)return
    wait(true)
    try{
      const args={}
      for(const [key,property] of Object.entries(properties)){
        const v=values[key]?.trim()
        if(v)args[key]=property.type==='array'?(property.items.type==='string'?v.split(/\r?\n/):JSON.parse(v)):
          property.type==='string'?(key==='text'?values[key]:v):Number(v)
      }
      const reply=await call('preview',{name:spec.name,arguments:args})
      const output=reply.result.content[0].text
      result(reply.result.isError?output:JSON.stringify(JSON.parse(output),null,2))
    }catch{result(t('mcpError'))}
    finally{wait(false)}
  }
  return <details className="operation" data-write={!read}>
    <summary><span>{read?'READ':'WRITE'}</span><b>{spec.name}</b><small>{label(spec)}</small><ChevronRight size={16}/></summary>
    <div className="opContent"><p>{spec._meta.zh?(document.documentElement.lang==='zh-CN'?spec._meta.zh:spec.description):t(spec.name+'Help')}</p>
      {!read&&<p>{t('mcpConfirm')}</p>}
      <form onSubmit={run}>
        {Object.entries(properties).map(([key,p])=>{
          const change=v=>set(prev=>({...prev,[key]:v}))
          const value=values[key]||'',must=required.includes(key)
          return <label key={key}><code>{key}{must?' *':''} · {p.type}</code>
            {p.enum?<Picker name={key} items={Object.fromEntries(['',...p.enum].map(v=>[v||'default',v||'—']))} value={value||'default'} onChange={v=>change(v==='default'?'':v)}/>:
              p.type==='array'&&p.items.type!=='string'?<textarea rows={key==='groups'?5:2} required={must} value={value}
                placeholder={key==='groups'?'[{"preset":"claim","side":"E"},{"preset":"mass","side":"N"}]':'[[12,8],[17,15]]'}
                onChange={e=>change(e.target.value)}/>:
              p.type==='array'?<textarea rows={4} required={must} value={value} maxLength={p.maxItems*(p.items.maxLength+2)}
                placeholder={'25*attack 25*move\n25*heal 25*move'} onChange={e=>change(e.target.value)}/>:
              key==='text'?<textarea rows={4} required maxLength={p.maxLength} value={value} onChange={e=>change(e.target.value)}/>:
              <Input value={value} onChange={e=>change(e.target.value)} required={must} placeholder={examples[key]}
                type={p.type==='string'?'text':'number'} min={p.minimum} max={p.maximum} step={p.type==='number'?'0.001':undefined} maxLength={p.maxLength}/>}
          </label>
        })}
        <Button type="submit" disabled={!enabled||running||required.some(k=>!values[k]?.trim())}><Play/>{t(running?'loading':read?'mcpTry':'mcpReview')}</Button>
      </form>
      {response&&<pre>{response}</pre>}
    </div>
  </details>
}
function Harness({info,command,config}){
  const fields=[[t('mcpCommand'),command],...localArguments(info?.directory).map((value,i)=>[t('mcpArg')+' '+(i+1),value])]
  return <>
    <p>{t('mcpHarness')}</p>
    <div className="dshFields">
      {[[t('mcpName'),'screeps'],...fields].map(([name,value])=>
        <div key={name}><label>{name}</label><code>{value}</code><CopyButton label="copyCode" compact read={()=>value}/></div>)}
    </div>
    <details className="dshSource">
      <summary>Cordis · YAML · @deepseek-ai/dsh-mcp-client</summary>
      <pre>{config}</pre>
      <CopyButton label="copyCode" read={()=>config}/>
    </details>
  </>
}

export default function Mcp({user,shard,remembered}){
  const [info,set]=useState(null),[error,fail]=useState(''),[busy,wait]=useState(false)
  const [filter,search]=useState(''),[client,change]=useState('codex')
  const call=(action,data)=>request('mcp_control',{action,data,session:user.session,shard})
  const demo=user.demo||!user.session
  const active=!!info?.enabled&&remembered
  const snapshot=active?info.snapshot:null
  const here=active&&info.shard===shard
  const connected=!!(here&&info.live&&info.connected)
  const command=info?.path||'C:\\Apps\\Screeps PowerToys.exe'
  const config=configuration(client,command,info?.directory)
  useEffect(()=>{
    if(demo||busy)return
    let live=true
    const poll=()=>call('status').then(data=>{if(live)set(data)},()=>{if(live)fail('mcpError')})
    poll()
    const soon=setTimeout(poll,600)
    const timer=setInterval(()=>{if(!document.hidden)poll()},10000)
    return ()=>{live=false;clearTimeout(soon);clearInterval(timer)}
  },[demo,user,remembered,busy,shard])
  async function apply(action){
    if(busy)return
    wait(true);fail('')
    try{
      if(action!=='sync'){
        const updated=await call(action,action==='live'?!info.live:null)
        set(updated)
        window.dispatchEvent(new Event('mcpChanged'))
        if(action!=='enable')return
      }
      let cached
      const syncDocs=async()=>{
        const doc=await readReference(action==='sync',d=>{cached=d},false).catch(()=>cached)
        if(!doc||!await call('docs',manualData(doc)))throw Error()
      }
      const results=await Promise.allSettled([syncMcpOverview(user,shard,action==='sync'),syncDocs()])
      if(results.some(r=>r.status==='rejected'))fail('mcpError')
      set(await call('status'))
    }catch{fail('mcpError')}
    finally{wait(false)}
  }
  const date=at=>at?new Date(at).toLocaleString(document.documentElement.lang||'en'):'—'
  return <section className="mcpPage" data-refreshing={busy}>
    <header><h1>{t('mcp')}</h1><span className="mcpState" data-on={active}>{t(active?'mcpOn':'mcpOff')}</span>
      <Switch checked={active} disabled={demo||!remembered||!info||busy} aria-label={t('mcp')} onCheckedChange={on=>apply(on?'enable':'disable')}/>
    </header>
    <p>{t(demo||!remembered?'mcpRemember':'mcpHint')}</p>
    {error&&<p role="alert">{t(error)}</p>}
    <div className="mcpStats">
      <div><span><Database/>{t('overview')} · {info?.shard||shard}</span><strong>{snapshot?.roomCount??'—'}</strong><small>{date(snapshot?.overview)}</small></div>
      <div><span><BookOpen/>{t('docs')}</span><strong>{snapshot?.entries??'—'}</strong><small>{date(snapshot?.docs)}</small></div>
      <div><span><Server/>stdio · {t('mcpDesktop')}</span><strong>{t(connected?'mcpReady':here&&info.live?'mcpOffline':'mcpOff')}</strong>
        <small>{here?tools.filter(t=>t._meta.source!=='desktop'||connected).length:0} / {tools.length} · {t('mcpTools')}</small></div>
    </div>
    <div className="desktopAccess"><div><b>{t('mcpDesktop')}</b><p>{t('mcpLiveHint')}</p></div>
      <Switch checked={!!(here&&info.live)} disabled={!here||busy} aria-label={t('mcpDesktop')} onCheckedChange={()=>apply('live')}/></div>
    <div className="mcpSplit">
      <section><header><h2>{t('mcpTools')} · {tools.length}</h2>
        <Button variant="secondary" disabled={!active||busy||info?.shard!==shard} onClick={()=>apply('sync')}><RefreshCw className={busy?'animate-spin':''}/>{t('refresh')}</Button>
      </header>
      {active&&info?.shard!==shard&&<p>{t('mcpShard')}</p>}
      <Input type="search" aria-label={t('searchTools')} placeholder={t('searchTools')} value={filter} onChange={e=>search(e.target.value)}/>
      <div key={String(active)+connected+shard}>{['overview','rankings','docs','desktop','write'].map(group=>{
        const list=tools.filter(spec=>(spec.annotations.readOnlyHint?spec._meta.source:'write')===group&&
          [spec.name,label(spec),spec.description].join(' ').toLowerCase().includes(filter.trim().toLowerCase()))
        if(!list.length)return null
        return <section key={group}><h3>{t(({rankings:'rankTools',desktop:'mcpDesktop',write:'mcpWrite'})[group]||group)} · {list.length}</h3>
          {list.map(spec=><Operation key={spec.name} spec={spec} call={call} enabled={here&&(spec._meta.source!=='desktop'||connected)}/>)}</section>
      })}</div>
      <small><ShieldCheck size={14}/> {t('mcpPrivacy')}</small>
      </section>
      <section className="mcpSetup">
        <header><Terminal size={19}/><h2>{t('mcpSetup')}</h2><code>stdio</code></header>
        <p>{t('mcpStdio')}</p>
        <Segment title={t('mcpClient')} value={client} change={change} options={{codex:'Codex',deepseek:'DeepSeek Harness',generic:t('mcpGeneric')}}/>
        {client==='deepseek'?<Harness info={info} command={command} config={config}/>:<>
          <small>{client==='codex'?'~/.codex/config.toml':'mcpServers · JSON'}</small>
          <pre>{config}</pre>
          <CopyButton label="copyCode" read={()=>config}/>
        </>}
      </section>
    </div>
  </section>
}
