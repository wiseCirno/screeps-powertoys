import {diagnosticView,monitor} from './diagnostics.js'
import {useSidebar} from './use-sidebar.js'
import {Secondary,SectionLinks} from './components/secondary.jsx'
import {useUpdates} from './use-updates.js'
import {Logotype} from './components/logotype.jsx'
import appIcon from '../src-tauri/icons/128x128.png'
import {AccountMenu} from './components/account-menu.jsx'
import {manualData} from './mcp-config.js'
import {initialHistory,travel,pages,marketPages,worldPages,shortcut} from './navigation.js'
import {lazy,startTransition,Suspense,memo,useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {SquareTerminal,LayoutDashboard,ChartCandlestick,PanelLeft,Globe2,
  Download,X,Eye,EyeOff,ArrowUpRight,ArrowRight,LoaderCircle,ChevronLeft,
  BookOpen,Server,PackageOpen,MessageSquareText,ChevronRight,KeyRound,Settings2,Orbit,ShieldCheck,AlertCircle} from 'lucide-react'
import {Button} from './components/ui/button'
import {Checkbox} from './components/ui/checkbox'
import {Label} from './components/ui/label'
import {Input} from './components/ui/input'
import {Picker,IconButton} from './components/controls.jsx'
import {ExternalLinkGuard} from './components/external-link-guard.jsx'
import {Settings,tokenURL} from './preferences.jsx'
import {Board} from './components/boards.jsx'
import {stopMarket,shardNames,forgetViews,clearAccount,request,desc,stored,save} from './app.js'
import {languages,t,setLocale} from './i18n.js'
import {modes,defaults,colors,paint,palettes} from './theme.js'
import {MapRendering,renderModes} from './map-rendering.js'
import '@fontsource-variable/dm-sans'
import './app.css'
import './board.css'
import './live.css'

const desktop=window.__TAURI__?.window.getCurrentWindow()
const system=matchMedia('(prefers-color-scheme: dark)')
const shardsDefault=['shard0','shard1','shard2','shard3']
const Rooms=lazy(()=>import('./components/rooms.jsx'))
const ConsolePanel=lazy(()=>import('./components/console.jsx'))
const Chat=lazy(()=>import('./components/chat.jsx'))
const Reference=lazy(()=>import('./components/reference.jsx'))
const McpBridge=lazy(()=>import('./components/mcp-bridge.jsx'))
const Mcp=lazy(()=>import('./components/mcp.jsx'))
const Terminal=lazy(()=>import('./components/terminal.jsx'))
const routes={roomsWorld:Globe2,console:SquareTerminal,terminal:PackageOpen,mcp:Server,overview:LayoutDashboard,quotes:ChartCandlestick,chat:MessageSquareText,docs:BookOpen}
const motion='animate-in fade-in slide-in-from-bottom-1 duration-200'
const preset=()=>{
  try{
    const p=JSON.parse(stored('style2'))
    if(p?.palette==='Atlas')p.palette='Mint'
    if(p?.palette==='Codex')p.palette='Default'
    if(p&&modes.includes(p.mode)&&Object.hasOwn(palettes,p.palette)){
      if(!renderModes.includes(p.mapRendering))p.mapRendering=defaults.mapRendering
      return p
    }
  }catch{}
  return {...defaults,mode:modes.includes(stored('theme'))?stored('theme'):'system',
    scale:Number(stored('scale')||100),custom:stored('font')?{dark:{font:stored('font')},light:{font:stored('font')}}:{}}
}
function Caption({glyph,label,onClick,close}){
  return <Button variant="ghost" className={close?'closeWindow':''} aria-label={label} title={label} onClick={onClick}>
    <svg viewBox="0 0 12 12" aria-hidden="true"><path d={glyph}/></svg>
  </Button>
}
function Frame({lang,setLang,scale,account,sidebar,disabled,release,history,go}){
  const {maximized,collapsed,peek,toggle}=sidebar
  return <div className="frame" style={{zoom:100/scale}} data-tauri-drag-region>
    {desktop&&<div className="resizeTop" aria-hidden="true"/>}
    {toggle&&<IconButton icon={PanelLeft} cls="sidebarToggle" aria-expanded={!collapsed||peek} label={t('collapse')} onClick={toggle}/>}
    {toggle&&<div className="frameHistory">
      <IconButton icon={ChevronLeft} label={t('navBack')} title={t('navBack')} disabled={!history.index} onClick={()=>go(-1)}/>
      <IconButton icon={ChevronRight} label={t('navForward')} title={t('navForward')} disabled={history.index===history.entries.length-1} onClick={()=>go(1)}/>
    </div>}
    <div className="brand" data-tauri-drag-region><Logotype/></div>
    {release&&<a className="updatePill" href={release.url} target="_blank" rel="noreferrer" aria-label={t('newVersion')+' v'+release.version}>
      <Download size={13}/>v{release.version}
    </a>}
    <div className="grip" data-tauri-drag-region/>
    {!account&&<Picker name={t('language')} disabled={disabled} value={lang} items={languages} onChange={setLang} icon={Globe2} cls="language"/>}
    {desktop&&<div className="windowTools">
      <Caption glyph="M1 6.5h10" label={t('minimize')} onClick={()=>desktop.minimize()}/>
      <Caption glyph={maximized?'M3.5 3.5v-2h7v7h-2 M1.5 3.5h7v7h-7Z':'M1.5 1.5h9v9h-9Z'}
        label={t(maximized?'restoreWindow':'maximize')} onClick={()=>desktop.toggleMaximize()}/>
      <Caption close glyph="M1 1l10 10M11 1L1 11" label={t('close')} onClick={()=>desktop.close()}/>
    </div>}
  </div>
}

const Field=memo(function Field(){
  const tiles=[]
  for(let d=0;d<=28;d++)for(let x=0;x<=14;x++){
    const y=d-x
    if(y<0||y>14)continue
    const dist=Math.hypot(x-7,y-7),a=x-7,b=y-7
    const peak=Math.max(0,1-Math.hypot(a+1,b)/5)
    const tall=peak>.2&&(a*a+b*b)%3!==0
    const h=Math.round(4+Math.max(0,8-dist)*1.8+(tall?92*peak:8*peak))
    const main=dist<1.5||dist===3||dist===5
    tiles.push(<g key={x+'-'+y} transform={'translate('+(360+(x-y)*22)+' '+(377+(x+y-14)*11-h)+')'}
       className={main?'beacon':tall?'spire':'stone'} style={{'--lag':-(x+y)*.32+'s'}}>
      <path d={'M-21 0 0 10.5 21 0v'+h+'L0 '+(10.5+h)+' -21 '+h+'Z'}/>
      <path d={'M0 10.5 21 0v'+h+'L0 '+(10.5+h)+'Z'} opacity=".72" className="side"/>
      <path d="M-21 0 0 -10.5 21 0 0 10.5Z" className="cap"/>
    </g>)
  }
  return <div className="land" aria-hidden="true">
    <div className="survey"><Orbit size={15}/> POWERTOYS　/　WORLD</div>
    <svg viewBox="0 0 720 700" className="terrainArt">
      <g className="orbits">{[150,250,350].map(n=><ellipse key={n} cx="360" cy="380" rx={n} ry={n*.5}/>)}
        <path d="M12 202 708 550M12 550 708 202"/></g>
      {tiles}
      <path className="signal" d="M360 265 V152 h21"/>
      <circle fill="var(--accent)" cx="360" cy="152" r="4"/><text x="390" y="156">E0 S0</text>
      <g className="pluses"><path d="M108 185h16m-8-8v16M594 522h16m-8-8v16M596 185h16m-8-8v16M108 522h16m-8-8v16"/></g>
    </svg>
    <span className="legendArt">W0 N0　/　E0 S0</span>
  </div>
})
function Connect({begin,wait,error,previous,onRestore,onForget,showDemo,onSettings}){
  const field=useRef(null)
  const [show,toggle]=useState(false)
  const [remember,setRemember]=useState(stored('remember')!=='off')
  function submit(e){
    e.preventDefault()
    const token=field.current.value.trim()
    field.current.value=''
    begin({token,remember})
  }
  return <div className="connectPane">
    <Field/>
    <div className="authPanel"><form className={'gate '+motion} onSubmit={submit}>
      <img className="markTile" src={appIcon} alt="Screeps PowerToys"/>
      <h1>{t('tag')}</h1><p>{t('guide')}</p>
      <div className="tokenLine">
        <Label htmlFor="token">{t('token')}</Label>
        <a href={tokenURL} target="_blank" rel="noreferrer" className="textLink">{t('getToken')}<ArrowUpRight size={14}/></a>
      </div>
      <div className="password">
        <KeyRound size={16}/>
        <Input type={show?'text':'password'} id="token" ref={field} required disabled={wait} autoCapitalize="off" autoComplete="off" maxLength={2048} spellCheck={false} placeholder={t("pasteToken")}/>
        <IconButton label={t(show?'hide':'show')} icon={show?EyeOff:Eye} onClick={()=>toggle(!show)}/>
      </div>
      <Label className="remember"><Checkbox checked={remember} onCheckedChange={setRemember} disabled={wait}/>{t('remember')}</Label>
      {error&&<div className="authError" role="alert">{previous&&t('restoreFailed')} {desc(error)}</div>}
      {previous&&!wait&&<div className="retry"><Button type="button" variant="outline" onClick={onRestore}>{t('retry')}</Button><Button type="button" variant="ghost" onClick={onForget}>{t('forget')}</Button></div>}
      <Button type="submit" className="cta" disabled={wait}>{wait?<><LoaderCircle className="animate-spin"/>{t(wait==='restore'?'restoring':'loading')}</>:<>{t('connect')}<ArrowRight/></>}</Button>
      <Button type="button" className="loginSettings" variant="ghost" disabled={wait} onClick={onSettings}><Settings2/>{t('settings')}</Button>
      {showDemo&&<Button type="button" className="sample" variant="ghost" disabled={wait} onClick={()=>begin({demo:true})}>{t('preview')}<ChevronRight/></Button>}
    </form><span className="notice"><ShieldCheck size={14}/> {t('notice')} · v{__VERSION__}</span></div>
  </div>
}
function Side({user,badge,page,go,onLogout,quickLimit}){
  function item(key,Icon){
    const label=t(key==='console'?'devTools':key)
    return <Button variant="ghost" className="navItem" key={key} aria-label={label}
      aria-current={page===key?'page':undefined} onClick={()=>go(key)}>
      <Icon size={18}/><span>{label}</span>
    </Button>
  }
  return <aside className="rail">
    <div className="navGroup">{pages.map(k=>item(k,routes[k]))}</div>
    <AccountMenu quickLimit={quickLimit} user={user} badge={badge} go={go} onLogout={onLogout}/>
  </aside>
}
function PowerToys(){
  const [lang,languageChange]=useState(Object.hasOwn(languages,stored('language'))?stored('language'):'en')
  const [theme,changeTheme]=useState(preset)
  const [dark,setDark]=useState(system.matches)
  const [user,setUser]=useState(null),[remembered,updateRemember]=useState(false)
  const [badge,showBadge]=useState(null)
  const [shards,setShards]=useState(shardsDefault),[shard,setShard]=useState('shard0')
  const [history,setHistory]=useState(initialHistory)
  const {entries,index,returning}=history
  const {page,tool,settings,asset,room,tick,tab}=entries[index]
  const updates=useUpdates(!!desktop)
  const beforeLeave=useRef(null)
  const go=useCallback(to=>{
    const next=travel(history,to)
    if(next===history)return
    // Keep the current page visible until a lazy tool (including its CSS) is ready.
    const apply=()=>startTransition(()=>setHistory(next))
    if(beforeLeave.current&&next.entries[next.index].tool!=='console')return beforeLeave.current(apply)
    apply()
  },[history])
  const secondary=!!(tool||settings)
  const sidebar=useSidebar(desktop,!!(user||settings))
  const marketPage=tool==='trade'?'quotes':tool
  const back=()=>go('back')
  function boardView(key,paused){
    return <div key={key+lang+shard} className="boardScroll" data-ui-scroll-container="">
      <div className={'canvas '+motion}>
        <Board go={go} trade={asset=>go({asset})} showBadge={showBadge} account={user} page={key} shard={shard} paused={paused}/>
      </div>
    </div>
  }
  const [busy,waiting]=useState(desktop?'restore':false),[error,fail]=useState(''),[previous,retry]=useState(false)
  const [failedURL,linkError]=useState('')
  const [options,setOptions]=useState(()=>({quickLimit:stored('quickLimit')==='on',showDemo:stored('debug')==='on',startMinimized:stored('startMinimized')==='on',tray:stored('tray')==='on',notify:stored('notify')!=='off',showSender:stored('showSender')==='on',showPreview:stored('showPreview')==='on'}))
  useEffect(()=>{
    diagnosticView({signedIn:!!user,page,tool,settings,room,tick,mode:theme.mapRendering})
  },[user,page,tool,settings,room,tick,theme.mapRendering])
  const [trayError,setTrayError]=useState(false)
  useEffect(()=>{
    if(!user?.session||!remembered)return
    const update=({detail})=>request('mcp_control',{action:'docs',session:user.session,shard,data:manualData(detail)}).catch(()=>{})
    window.addEventListener('referenceUpdated',update)
    return ()=>window.removeEventListener('referenceUpdated',update)
  },[user,shard,remembered])
  function changeOption(key,value){
    // Keep the original demo preference separate from native diagnostics.
    save(key==='showDemo'?'debug':key,value?'on':'off')
    setOptions(o=>({...o,[key]:value}))
    if(key==='showDemo'&&!value&&user?.demo)forget()
  }
  const surface=useRef(null)
  useLayoutEffect(()=>{if(surface.current)surface.current.scrollTop=0},[user,page,shard])
  const langChanged=v=>{save('language',v);languageChange(v)}
  const setRemember=v=>{save('remember',v?'on':'off');updateRemember(v)}
  const values=colors(theme,dark)
  setLocale(lang)
  useLayoutEffect(()=>{paint(theme,values);save('style2',JSON.stringify(theme))},[theme,dark])
  useEffect(()=>{
    const listener=e=>setDark(e.matches)
    system.addEventListener('change',listener)
    if(desktop)requestAnimationFrame(()=>{
      request('show_main',{minimized:stored('startMinimized')==='on'}).catch(()=>desktop.show())
    })
    return ()=>system.removeEventListener('change',listener)
  },[])
  useEffect(()=>{
    if(!desktop)return
    let live=true
    request('desktop_options',{minimize:options.tray,session:options.notify?(user?.session??null):null,
      showSender:options.showSender,showPreview:options.showPreview,
      open:t('openApp'),quit:t('quit'),alert:t('messageAlert')}).then(()=>{
      if(live)setTrayError(false)
    },()=>{if(live)setTrayError(true)})
    return ()=>{live=false}
  },[user,lang,options])
  useEffect(()=>{
    function pointer(){delete document.documentElement.dataset.keyboard}
    const blocked=()=>busy||document.querySelector('[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"]')
    function mouseHistory(e){
      if(e.button!==3&&e.button!==4)return
      // Consume the whole gesture, including auxclick on links. Only navigate once.
      e.preventDefault()
      e.stopPropagation()
      if(e.type==='mouseup'&&!blocked())go(e.button===3?-1:1)
    }
    // Handle history before a focused map or chart consumes the arrow keys.
    function historyKey(e){
      const alt=e.altKey&&!e.ctrlKey&&!e.shiftKey&&!e.metaKey
      const back=e.key==='BrowserBack'||(alt&&e.key==='ArrowLeft')
      const forward=e.key==='BrowserForward'||(alt&&e.key==='ArrowRight')
      if(!back&&!forward)return
      e.preventDefault()
      e.stopPropagation()
      if(!blocked()&&!e.repeat)go(back?-1:1)
    }
    function onShortcut(e){
      if(e.key==='Tab'||e.key.startsWith('Arrow'))document.documentElement.dataset.keyboard='true'
      if(!user&&e.key==='Escape'&&settings){go('back');return}
      if(!e.ctrlKey||e.altKey||e.metaKey||!user&&(busy||e.key!==','))return
      if(blocked())return
      const next=shortcut(e.key)
      if(next){e.preventDefault();go(next)}
    }
    window.addEventListener('keydown',historyKey,true)
    window.addEventListener('keydown',onShortcut)
    window.addEventListener('pointerdown',pointer,true)
    const buttons=['mousedown','mouseup','auxclick']
    for(const name of buttons)window.addEventListener(name,mouseHistory,true)
    return ()=>{
      window.removeEventListener('keydown',historyKey,true)
      window.removeEventListener('keydown',onShortcut)
      window.removeEventListener('pointerdown',pointer,true)
      for(const name of buttons)window.removeEventListener(name,mouseHistory,true)
    }
  },[user,settings,busy,go])
  async function begin({demo,token,remember,restore=false}){
    if(demo&&!options.showDemo)return
    fail('');waiting(restore?'restore':'login')
    try{
      const account=demo?{demo:true,profile:{name:'Sandbox',id:'sample',badge:{type:5,param:12,color1:'#303b46',color2:'#a3ecd9',color3:'#ca7554'}}}:restore?
        await request('restore'):await request('login',{token,remember})
      if(!account){retry(false);return}
      if(!demo){
        if(!restore)account.initialProfile={at:Date.now(),profile:account.profile}
        setRemember(account.remember);retry(false)
      }
      const valid=demo?[]:await shardNames(account)
      const list=valid.length?valid:shardsDefault
      const choice=stored('workspace.'+account.profile.id)
      const previous=stored('shard.'+account.profile.id)
      account.first=account.first||(list.includes(previous)?previous:list[0])
      showBadge(account.profile.badge)
      setShards(list);setShard(list.includes(choice)?choice:account.first);setHistory(initialHistory);setUser(account)
    }catch(err){fail(String(err));if(restore)retry(true)}
    finally{waiting(false)}
  }
  useEffect(()=>{
    if(!desktop)return
    let active=true
    request('diagnostics',{action:'status'}).then(data=>{if(active)monitor(data.enabled,request,data.debug)}).catch(()=>{})
    begin({restore:true})
    return ()=>{active=false;monitor(false)}
  },[])
  async function forget(){
    if(!user?.demo){await request('logout');updateRemember(false)}
    await forgetViews(user).catch(()=>fail('cacheError'))
    clearAccount();setUser(null);fail('');if(!user?.demo)retry(false);setHistory(initialHistory);linkError('')
  }
  function change(s){
    stopMarket();save('workspace.'+user.profile.id,s)
    const next=s==='auto'?user.first:s
    if(next!==shard){
      setShard(next)
      // Drop room visits from the old shard while keeping the open settings page.
      const base={...entries[index],room:undefined,tick:undefined,settings:null}
      setHistory({entries:[base,{...base,settings}],index:1,returning:false})
    }
  }
  const onFailure=useCallback(url=>linkError(url),[])
  return <>
    <ExternalLinkGuard onFailure={onFailure}/>
    <Frame release={updates.release} lang={lang} setLang={langChanged} scale={theme.scale} account={user} sidebar={sidebar} disabled={!!busy} history={history} go={go}/>
    {failedURL&&<div className="linkError" role="alert"><AlertCircle size={16}/><span>{t('browser')}<br/><code>{failedURL}</code></span><IconButton icon={X} label={t('close')} onClick={()=>linkError('')}/></div>}
    {user?.session&&remembered&&<Suspense fallback={null}><McpBridge key={user.session+shard} user={user} shard={shard}/></Suspense>}
    <MapRendering.Provider value={settings?null:theme.mapRendering}>
    <Suspense fallback={null}><div className="deck" data-collapsed={sidebar.collapsed||undefined} data-peek={sidebar.peek||undefined} data-return={returning||undefined}>
      {!user?<div className="loginShell" inert={!!settings}><Connect showDemo={options.showDemo} onSettings={()=>go('settings')} begin={begin} wait={busy} error={error} previous={previous} onRestore={()=>begin({restore:true})} onForget={()=>forget().catch(err=>fail(String(err)))}/></div>:
      <div className="shell dashboard" inert={secondary}>
        <Side quickLimit={options.quickLimit} user={user} badge={badge} page={page} go={go} onLogout={forget}/>
        <main ref={surface} className="surface" data-ui-scroll-container="">
          <div key={page+shard} className={'canvas '+motion}>
            {page==='terminal'?<Terminal key={user.session+shard} account={user} shard={shard}/>:
              page==='mcp'?<Mcp user={user} shard={shard} remembered={remembered}/>:
              <Board go={go} trade={asset=>go({asset})} showBadge={showBadge} key={lang} account={user} page={page} shard={shard} paused={secondary}/>}
          </div>
        </main>
      </div>}
      {worldPages.includes(tool)&&<Rooms key={user.session+shard} account={user} shard={shard} paused={!!settings}
        onBack={back} page={tool} go={go} current={room} tick={tick}>
        {['conflicts','territories'].includes(tool)&&boardView(tool,!!settings)}
      </Rooms>}
      {marketPages.includes(marketPage)&&<Secondary kind="marketPage" onBack={back} paused={!!settings||tool==='trade'}
        sidebar={<SectionLinks pages={marketPages} active={marketPage} select={go}/>}>
        {boardView(marketPage,!!settings||tool==='trade')}
      </Secondary>}
      {tool==='trade'&&<Terminal key={user.session+shard} account={user} shard={shard} asset={asset} paused={!!settings} onBack={back}/>}
      {tool==='console'&&<ConsolePanel beforeLeave={beforeLeave} key={user.session+shard} account={user} shard={shard} paused={!!settings} onBack={back} tab={tab} go={go}/>}
      {tool==='docs'&&<Reference paused={!!settings} onBack={back}/>}
      {tool==='chat'&&<Chat account={user} shard={shard} paused={!!settings} onBack={back}/>}
      {settings&&<Settings key={shard} active={settings} select={key=>go({settings:key})} onBack={back} badge={badge}
        theme={theme} values={values} change={changeTheme} options={options} changeOption={changeOption}
        trayError={trayError} account={user} shards={shards} setShard={change} shard={shard}
        lang={lang} setLang={langChanged} onLogout={forget} remembered={remembered}
        updates={updates} setRemembered={setRemember} connecting={!!busy}/>}
    </div></Suspense>
    </MapRendering.Provider>
  </>
}
const root=createRoot(document.getElementById('root'))
root.render(<PowerToys/>)
if(import.meta.hot)import.meta.hot.dispose(()=>root.unmount())
