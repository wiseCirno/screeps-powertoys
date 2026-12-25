import {intervals,project} from './updates.js'
import {MarkGithubIcon} from '@primer/octicons-react'
import notices from '../THIRD_PARTY_NOTICES.txt?raw'
import {useState,useEffect} from 'react'
import {logDays,logLevel,logSettings,monitor} from './diagnostics.js'
import {FileText,FolderOpen,Bell,ChevronRight,CircleUserRound,Database,Map as MapIcon,Info,Search,Settings2,Sun,ArrowDown,ArrowUp,LoaderCircle,Check,RotateCcw,LogOut,ArrowUpRight,Palette} from 'lucide-react'
import {FontPicker} from './components/font-picker.jsx'
import {Picker,Row} from './components/controls.jsx'
import {Button} from './components/ui/button'
import {Input} from './components/ui/input'
import {Label} from './components/ui/label'
import {Switch} from './components/ui/switch'
import {Tabs,TabsList,TabsTrigger} from './components/ui/tabs'
import {Identity} from './components/account-menu.jsx'
import {Secondary} from './components/secondary.jsx'
import {filterSettings} from './navigation.js'
import {t,languages} from './i18n.js'
import {defaults,palettes,modes,validColor} from './theme.js'
import {renderModes} from './map-rendering.js'
import {mapDefaults,mapOptions,mapDurations,setMapOptions} from './map-cache.js'
import {historyOptions,retentionDays} from './archive.js'
import {lifetimes} from './snapshots.js'
import {retention,configureCache,forgetViews,saveOptions,stored,save,desc,request} from './app.js'

export const tokenURL='https://screeps.com/a/#!/account/auth-tokens'
function Color({name,value,onChange}){
  const [text,setText]=useState(value)
  useEffect(()=>setText(value),[value])
  return <div className="colorEntry">
    <Label className="swatch" style={{backgroundColor:value}}><Input type="color" aria-label={name} value={value} onChange={e=>onChange(e.target.value)}/></Label>
    <Input spellCheck={false} aria-label={name+' HEX'} maxLength={7} value={text} onFocus={e=>e.target.select()}
      onChange={e=>{const hex=e.target.value;setText(hex);if(validColor(hex))onChange(hex)}}
      onBlur={()=>setText(value)} onKeyDown={e=>{if(e.key==='Enter')e.target.blur()}}/>
  </div>
}
function Appearance({theme,values,change,lang}){
  const {mode}=values
  const patch=changes=>change({...theme,...changes})
  const tweak=(key,value)=>patch({custom:{...theme.custom,[mode]:{...theme.custom[mode],[key]:value}}})
  return <div className="prefs">
    <h1>{t('appearance')}</h1><p>{t('appearanceHint')}</p>
    <h2>{t('visual')}</h2>
    <Row name={t('mode')} hint={t('modeHint')}>
      <Tabs value={theme.mode} onValueChange={mode=>patch({mode})}>
        <TabsList className="modes" aria-label={t('mode')}>
          {modes.map(m=><TabsTrigger key={m} value={m} className="mode" aria-label={t(m)}>
            <span className={'mini '+m}><i/><i/><i/><i/></span>
            {theme.mode===m&&<span className="tick"><Check size={12}/></span>}
          </TabsTrigger>)}
        </TabsList>
      </Tabs>
    </Row>
    <Row name={t('palette')} hint={t('paletteHint')}>
      <Picker icon={Palette} name={t('palette')} cls="wide" items={Object.fromEntries(Object.keys(palettes).map(k=>[k,k==='Default'?t('defaultTheme'):k]))}
        value={theme.palette} onChange={palette=>patch({palette,custom:{}})}/>
    </Row>
    {['accent','bg','fg'].map(k=><Row key={k} name={t(k)} hint={t(k+'Hint')}>
      <Color name={t(k)} value={values[k]} onChange={v=>tweak(k,v)}/>
    </Row>)}
    <Row name={t('font')} hint={t('custom')}>
      <FontPicker lang={lang} value={values.font} onChange={font=>tweak('font',font)}/>
    </Row>
    <Row name={t('size')}><Picker name={t('size')} items={Object.fromEntries([85,90,100,110,115,125].map(n=>[n,n+'%']))} value={theme.scale} onChange={n=>patch({scale:Number(n)})}/></Row>
    <Row name={t('mapRendering')} hint={t('mapRenderingHint')}>
      <Picker name={t('mapRendering')} items={Object.fromEntries(renderModes.map(mode=>[mode,t('render_'+mode)]))}
        value={theme.mapRendering} onChange={mapRendering=>patch({mapRendering})}/>
    </Row>
    <Row name={t('motion')} hint={t('motionHint')}><Switch aria-label={t('motion')} checked={theme.motion} onCheckedChange={motion=>patch({motion})}/></Row>
    <Button variant="ghost" className="resetBtn" onClick={()=>change(defaults)}><RotateCcw/>{t('reset')}</Button>
  </div>
}
function Trend({redUp}){
  const up=<span key="up"><ArrowUp className={redUp?'':'positive'} aria-hidden="true"/>{t(redUp?'redGain':'greenGain')}</span>
  const down=<span key="down"><ArrowDown className={redUp?'positive':''} aria-hidden="true"/>{t(redUp?'greenLoss':'redLoss')}</span>
  return <span className="trendOption">{!redUp&&document.documentElement.lang.startsWith('zh')?[down,up]:[up,down]}</span>
}
function About({updates,lang}){
  const {hours,change,status,check}=updates
  const choices=Object.fromEntries(intervals.map(h=>[h,h===0?t('manualOnly'):
    new Intl.NumberFormat(lang,{style:'unit',unit:h<24?'hour':'day',unitDisplay:'long'}).format(h<24?h:h/24)]))
  return <>
    <h1>{t('about')}</h1>
    <Row name={'Screeps PowerToys · v'+__VERSION__} hint={<span role="status">{
      status?.release?<a className="textLink" href={status.release.url} target="_blank" rel="noreferrer">{t('newVersion')} v{status.release.version}<ArrowUpRight size={14}/></a>:
      status?.error?(status.error==='limited'?t('limited'):t('updateFailed')):
      status?.pending?t('checking'):status?t('currentVersion'):t('checkHint')
    }</span>}>
      <div className="aboutActions">
        <Button asChild variant="ghost" size="icon-sm"><a aria-label="GitHub" href={project} target="_blank" rel="noreferrer"><MarkGithubIcon size={18}/></a></Button>
        <Button variant="outline" size="sm" onClick={check} disabled={status?.pending}>
          {status?.pending&&<LoaderCircle size={14} className="animate-spin"/>}{t('checkUpdate')}
        </Button>
      </div>
    </Row>
    <Row name={t('autoCheck')} hint={t('updateHint')}>
      <Picker name={t('autoCheck')} items={choices} value={hours} onChange={change}/>
    </Row>
  </>
}

function NotificationTest({options}){
  const [status,set]=useState('')
  async function test(){
    set('pending')
    try{
      await request('test_notification',{showSender:options.showSender,showPreview:options.showPreview,
        alert:t('messageAlert'),sample:t('exampleMessage')})
      set('toastSent')
    }catch{set('toastFailed')}
  }
  return <Row name={t('toastExample')} hint={<span role="status">{status&&status!=='pending'?t(status):t('testHint')}</span>}>
    <Button variant="ghost" size="sm" onClick={test} disabled={status==='pending'}><Bell/>{t('testNotification')}</Button>
  </Row>
}

function Diagnostics({lang}){
  const [config,show]=useState(null),[busy,pending]=useState(false)
  const [error,fail]=useState(false),[confirm,ask]=useState(false),[cleared,setCleared]=useState(false)
  async function update(action,patch){
    pending(true);fail(false);ask(false);setCleared(false)
    try{
      const result=await request('diagnostics',{action,...patch})
      if(result){
        show(result)
        if(action==='clear'){monitor(false);setCleared(true)}
        monitor(result.enabled,request,result.debug)
      }
    }catch{fail(true)}finally{pending(false)}
  }
  useEffect(()=>{update('status')},[])
  const level=logLevel(config)
  const durations=Object.fromEntries(logDays.map(n=>[n,new Intl.NumberFormat(lang,{style:'unit',unit:'day',unitDisplay:'long'}).format(n)]))
  return <>
    <h1>{t('diagnostics')}</h1>
    <Row name={t('logLevel')} hint={<>{t('diagnosticsHint')}<br/>{t('debugLogsHint')}</>}>
      <Picker disabled={!config||busy} name={t('logLevel')} value={level}
        items={{off:t('logsOff'),standard:t('render_standard'),debug:t('debugMode')}}
        onChange={next=>update('set',logSettings(next,config.days))}/>
    </Row>
    <Row name={t('logRetention')} hint={t('logLimit')}>
      <Picker disabled={!config||busy} name={t('logRetention')} items={durations} value={config?.days??7}
        onChange={n=>update('set',logSettings(level,Number(n)))}/>
    </Row>
    <Row name={t('logFiles')} hint={t('localLogs')}>
      <Button variant="outline" size="sm" disabled={busy||!config} onClick={()=>update('open')}><FolderOpen/>{t('openLogs')}</Button>
    </Row>
    <Row name={t('clearLog')} hint={confirm?t('confirmClearLogs'):cleared?t('logsCleared'):null}>
      <div className="aboutActions">
        {confirm&&<Button variant="ghost" size="sm" onClick={()=>ask(false)}>{t('back')}</Button>}
        <Button disabled={busy||!config} variant="outline" size="sm" onClick={()=>confirm?update('clear'):ask(true)}>{t('clearLog')}</Button>
      </div>
    </Row>
    {(error||config?.error)&&<p role="alert" className="error">{t('logError')} <button disabled={busy} onClick={()=>update('status')}>{t('retry')}</button></p>}
  </>
}

const cacheFields={terrain:'cacheTerrain',minerals:'cacheMinerals',buildings:'cacheBuildings',strongholds:'cacheStrongholds'}
function MapCache({lang}){
  const [values,show]=useState(mapOptions)
  const [failed,fail]=useState(false)
  function update(next){
    try{setMapOptions(next);show(mapOptions());fail(false)}catch{fail(true)}
  }
  const times=Object.fromEntries(mapDurations.map(h=>{
    const unit=h<24?'hour':h<720?'day':'month'
    const count=h<24?h:h<720?h/24:h/720
    return [h,h===-1?t('forever'):new Intl.NumberFormat(lang,{style:'unit',unit,unitDisplay:'long'}).format(count)]
  }))
  return <>
    <h1>{t('mapCache')}</h1><p>{t('mapCacheHint')}</p>
    <h2>{t('mapLifetime')}</h2>
    {Object.entries(cacheFields).map(([key,field])=><Row name={t(field)} key={key}
      hint={key==='buildings'?t('cacheBuildingsHint'):null}>
      <Picker name={t(field)} items={times} value={values[key]} onChange={n=>update({...values,[key]:Number(n)})}/>
    </Row>)}
    <Row name={t('cacheCreeps')} hint={t('cacheLiveHint')}><span className="cacheTick">{t('everyTick')}</span></Row>
    <Button variant="ghost" className="resetBtn" onClick={()=>update(mapDefaults)}><RotateCcw/>{t('reset')}</Button>
    {failed&&<p className="error" role="alert">{t('cacheError')}</p>}
  </>
}

const groups=[
  {key:'account',icon:CircleUserRound,fields:['remember','getToken','signout']},
  {key:'general',icon:Settings2,fields:['language','marketColor','workspace','shard','startup','startMinimized','tray','quickLimit','liftLimit','showDemo','preview']},
  {key:'appearance',icon:Sun,fields:['mode','palette','font','size','mapRendering',...renderModes.map(mode=>'render_'+mode),'motion','accent','bg','fg','personalize']},
  {key:'notifications',icon:Bell,fields:['notify','sendKey','chat','showSender','showPreview','testNotification']},
  {key:'localHistory',icon:Database,fields:['cacheTime','ledgerRetention','quoteRetention','cache']},
  {key:'mapCache',icon:MapIcon,fields:['worldMap','mapMinerals','cacheCreeps','everyTick','forceMap',...Object.values(cacheFields)]},
  {key:'diagnostics',icon:FileText,fields:['logLevel','debugMode','debugLogsHint','logRetention','logFiles','clearLog','diagnosticsHint']},
  {key:'about',icon:Info,fields:['checkUpdate','autoCheck','licenses','GitHub']}
]
function PreferencesNav({active,select,account,badge}){
  const [query,setQuery]=useState('')
  const hits=filterSettings(account?groups:groups.filter(g=>!['account','localHistory'].includes(g.key)),query,t)
  const choose=key=>{select(key);setQuery('')}
  return <>
    <label className="prefSearch">
      <Search size={15}/>
      <input type="search" placeholder={t('searchSettings')} aria-label={t('searchSettings')}
        value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{
          if(e.key==='Escape')setQuery('')
          if(e.key==='Enter'&&!e.nativeEvent.isComposing&&hits.length)choose(hits[0].key)
        }}/>
    </label>
    <nav className="settingsNav" aria-label={t('settings')}>
      {!hits.length&&<p>{t('empty')}</p>}
      {hits.some(row=>row.key==='account')&&<>
        <p>{t('account')}</p>
        <Button variant="ghost" className="userInfo" aria-label={account.profile.name}
          aria-current={active==='account'?'page':undefined} onClick={()=>choose('account')}>
          <Identity user={account} badge={badge}/><ChevronRight size={15}/>
        </Button>
      </>}
      {hits.some(row=>row.key!=='account')&&<p>{t('settings')}</p>}
      {hits.filter(row=>row.key!=='account').map(({key,icon:Icon})=>
        <Button key={key} variant="ghost" className="navItem" aria-current={active===key?'page':undefined} onClick={()=>choose(key)}>
          <Icon size={17}/><span>{t(key)}</span>
        </Button>)}
    </nav>
  </>
}

function Startup({options,changeOption}){
  const [active,setActive]=useState(false),[busy,setBusy]=useState(true),[error,setError]=useState(false)
  async function apply(enabled){
    setBusy(true)
    try{
      setActive(await request('startup',{enabled}))
      setError(false)
    }catch{setError(true)}
    finally{setBusy(false)}
  }
  useEffect(()=>{if(window.__TAURI__)apply(null)},[])
  return <>
    <Row name={t('startup')}>
      <Switch checked={active} disabled={busy} aria-label={t('startup')} onCheckedChange={apply}/>
    </Row>
    {error&&<p className="error" role="alert">{t('startupError')}</p>}
    <Row name={t('startMinimized')}>
      <Switch checked={options.startMinimized} aria-label={t('startMinimized')} onCheckedChange={v=>changeOption('startMinimized',v)}/>
    </Row>
  </>
}

export function Settings({updates,active,select,onBack,theme,values,change,badge,options,changeOption,trayError,account,shards,setShard,shard,lang,setLang,onLogout,remembered,setRemembered,connecting}){
  const [workspace,choose]=useState(()=>account&&stored('workspace.'+account.profile.id)||'auto')
  const [sendKey,setKey]=useState(stored('sendKey')==='enter'?'enter':'ctrl')
  const [rising,setRising]=useState(stored('rising')||'green')
  const [minutes,setMinutes]=useState(()=>account?retention(account):60)
  const [history,changeHistory]=useState(()=>historyOptions(account?JSON.parse(stored(account.profile.id+'.'+shard)||'{}'):{}))
  const durations=Object.fromEntries(retentionDays.map(days=>[days,days===0?t('snapshotOnly'):days===-1?t('forever'):
    new Intl.NumberFormat(lang,{style:'unit',unit:'day',unitDisplay:'long'}).format(days)]))
  const [busy,setBusy]=useState(false),[msg,message]=useState('')
  async function run(fn,quiet=false){
    if(busy)return
    message('');setBusy(true)
    try{
      await fn()
      if(!quiet)message('saved')
    }catch(err){message(quiet?'cacheError':String(err))}finally{setBusy(false)}
  }
  const setLifetime=value=>run(async()=>{
    const next=Number(value)
    await configureCache(account,next)
    setMinutes(next)
  },true)
  const setRetention=(key,value)=>run(async()=>{
    const next={...history,[key]:Number(value)}
    await saveOptions(account,shard,next)
    changeHistory(next)
  },true)
  const sidebar=<PreferencesNav active={active} select={key=>{select(key);message('')}} account={account} badge={badge}/>
  return <Secondary kind="preferences" onBack={onBack} sidebar={sidebar}>
    <div className="preferencesScroll" key={active}>
      {active==='appearance'?<Appearance theme={theme} change={change} values={values} lang={lang}/>:<div className="prefs">
        {active==='general'&&<>
          <h1>{t('general')}</h1><p>{t('generalHint')}</p>
          <h2>{t('settings')}</h2>
          <Row name={t('language')}><Picker name={t('language')} value={lang} items={languages} onChange={setLang}/></Row>
          <Row name={t('marketColor')}><Picker name={t('marketColor')} value={rising} items={{green:<Trend redUp={false}/>,red:<Trend redUp/>}} onChange={value=>{setRising(value);save('rising',value)}}/></Row>
          {account&&<Row name={t('workspace')} hint={t('defaultShard')}>
            <Picker name={t('shard')} value={shards.includes(workspace)?workspace:'auto'}
              items={{auto:t('autoShard')+' · '+account.first,...Object.fromEntries(shards.map(k=>[k,k]))}}
              onChange={s=>{choose(s);setShard(s)}}/>
          </Row>}
          <Row name={t('quickLimit')} hint={t('quickLimitHelp')}>
            <Switch checked={options.quickLimit} aria-label={t('quickLimit')} onCheckedChange={v=>changeOption('quickLimit',v)}/>
          </Row>
          <Startup options={options} changeOption={changeOption}/>
          <Row name={t('tray')} hint={t('trayHint')}>
            <Switch checked={options.tray} aria-label={t('tray')} onCheckedChange={v=>changeOption('tray',v)}/>
          </Row>
          <Row name={t('showDemo')} hint={t('demoHint')}>
            <Switch checked={options.showDemo} aria-label={t('showDemo')} onCheckedChange={v=>changeOption('showDemo',v)}/>
          </Row>
          {trayError&&<p className="error" role="alert">{t('trayError')}</p>}
        </>}
        {active==='account'&&<>
          <h1>{t('account')}</h1>
          <Row name={account.profile.name} hint={account.demo?t('demo'):remembered?t('liveAccount'):t('localOnly')}>
            <Button disabled={busy||connecting} variant="outline" onClick={()=>run(onLogout)}><LogOut/>{t('signout')}</Button>
          </Row>
          {!account.demo&&<Row name={t('remember')} hint={t('rememberHint')}>
            <Switch checked={remembered} disabled={busy} aria-label={t('remember')} onCheckedChange={enabled=>run(async()=>{
              await request('remember_login',{session:account.session,enabled});setRemembered(enabled)
              if(!enabled)await forgetViews(account)
            })}/>
          </Row>}
          <div className="prefsActions">
            <a className="textLink" href={tokenURL} target="_blank" rel="noreferrer">{t('getToken')}<ArrowUpRight size={14}/></a>
          </div>
        </>}
        {active==='notifications'&&<>
          <h1>{t('notifications')}</h1>
          <Row name={t('notify')} hint={t('notifyHint')}>
            <Switch checked={options.notify} aria-label={t('notify')} onCheckedChange={v=>changeOption('notify',v)}/>
          </Row>
          {['showSender','showPreview'].map(key=><Row key={key} name={t(key)}>
            <Switch checked={options[key]} aria-label={t(key)} onCheckedChange={v=>changeOption(key,v)}/>
          </Row>)}
          <NotificationTest options={options}/>
          <Row name={t('sendKey')} hint={t('keyHint')}><Picker name={t('sendKey')} value={sendKey} items={{ctrl:'Ctrl + Enter',enter:'Enter'}} onChange={value=>{save('sendKey',value);setKey(value)}}/></Row>
        </>}
        {active==='localHistory'&&<>
          <h1>{t('localHistory')}</h1>
          <Row name={t('cacheTime')} hint={t('cacheHint')}><Picker disabled={busy} name={t('cacheTime')} value={String(minutes)} items={Object.fromEntries(lifetimes.map(n=>[n,n?new Intl.NumberFormat(lang,{style:'unit',unit:n<60?'minute':'hour',unitDisplay:'long'}).format(n<60?n:n/60):t('memoryOnly')]))} onChange={setLifetime}/></Row>
          {['ledger','quotes'].map(key=>{
            const name=t(key==='ledger'?'ledgerRetention':'quoteRetention')
            return <Row key={key} name={name} hint={t(key==='ledger'?'ledgerHint':'quoteHint')}>
              <Picker disabled={busy||account.demo} name={name} value={history[key]} items={durations}
                onChange={value=>setRetention(key,value)}/>
            </Row>
          })}
          <p className="historyHint">{shard} · {t('historyHint')}</p>
        </>}
        {active==='mapCache'&&<MapCache lang={lang}/>}
        {active==='diagnostics'&&<Diagnostics lang={lang}/>}
        {active==='about'&&<>
          <About updates={updates} lang={lang}/>
          <details className="notices"><summary>Screeps PowerToys {__VERSION__} · {t('licenses')}</summary><pre>{notices}</pre></details>
        </>}
        {msg&&<p role="status">{msg==='saved'?t(msg):desc(msg)}</p>}
      </div>}
    </div>
  </Secondary>
}
