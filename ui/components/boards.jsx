import {useEffect,useMemo,useLayoutEffect,useRef,useState,lazy,Suspense} from 'react'
import {Wallet,Ticket,Grid2X2,KeyRound,Trophy,Zap,Clock3,ChevronLeft,ChevronRight,CalendarDays,RefreshCw} from 'lucide-react'
import {Card} from './ui/card'
import {Skeleton} from './ui/skeleton'
import {Table,TableHeader,TableBody,TableHead,TableRow} from './ui/table'
import {Segment,PageBar} from './navigation-controls.jsx'
import {Popover,PopoverContent,PopoverTrigger} from './ui/popover'
import {Button} from './ui/button'
import {Input} from './ui/input'
import {Quotes} from './quotes.jsx'
import {PlayerDamage} from './player-damage.jsx'
import {Territories,Personal} from './territories.jsx'
import {sampleProfile,sampleRanks} from '../sample.js'
import {myActivity} from '../data.js'
import {RoomMap} from './room-viewer.jsx'
import {Picker} from './controls.jsx'
import {mountBoard,stored,desc} from '../app.js'
import {t} from '../i18n.js'
import {num,stamp} from '../common.js'
import {mount as overview} from '../overview.js'
import {mount as conflicts} from '../conflicts.js'
import {mount as market} from '../market.js'

const CalendarPanel=lazy(()=>import('./calendar-panel.jsx'))
const indicators={energyHarvested:'harvest',energyConstruction:'repair',energyCreeps:'spawn',energyControl:'upgrade'}
const income={sell:'sell',buy:'buy',net:'net',margin:'margin'}
function Search({name,api}){
  return <Input type="search" id="search" placeholder={t(name)} aria-label={t(name)} onInput={()=>api.current.search()}/>
}
function Titles({title,children}){
  return <div className="title"><h2>{t(title)}</h2>{children}</div>
}
function Metrics({ledger=false,pending=false}){
  return <div id={ledger?'metrics':'totals'} className={ledger?'':'tiles'}>
    {Object.entries(ledger?income:indicators).map(([name,key])=>
      <Card key={name} className={ledger?'':'tile'} id={(ledger?'metric-':'tile-')+name}>
        {pending&&<><div className="tileTitle">{t(key)}</div>
          <Skeleton className="skValue"/><div className="skTail"><Skeleton/><Skeleton/></div></>}
      </Card>)}
  </div>
}
function Rows({n=4}){
  return <div className="skRows">{Array.from({length:n},(_,i)=><div key={i}>
    <Skeleton/><Skeleton/><Skeleton/><Skeleton/>
  </div>)}</div>
}
function Bars(){
  return <div className="skBars">{[48,62,45,76,58,80,65,85,72,89,64,78,61,70,52,67].map((h,i)=>
    <Skeleton key={i} style={{height:h+'%'}}/>)}</div>
}
function Pending({page}){
  // Cached views are usually restored before a placeholder is needed.
  const [visible,show]=useState(false)
  useEffect(()=>{
    const timer=setTimeout(()=>show(true),120)
    return ()=>clearTimeout(timer)
  },[])
  if(!visible)return null
  if(page==='quotes')return <div className="placeholders">
    <Card><Titles title="quotes"/><Rows n={1}/><Bars/></Card>
    <Card><Titles title="recommend"/><Rows n={2}/></Card>
    <Card><Titles title="marketWatch"/><Rows n={10}/></Card></div>
  if(page==='conflicts'||page==='territories')return <div className="battleLayout placeholders" aria-hidden="true">
    <Card><Titles title={page==='territories'?'ownership':'playerDamage'}><Skeleton className="skControl"/></Titles><Rows n={12}/></Card>
    <div className="atlas"><Card><Titles title={page==='territories'?'distribution':'heat'}/><Skeleton className="skMap"/><Rows n={2}/></Card>
      <Card><Rows n={3}/></Card></div>
  </div>
  const ledger=page==='market'
  return <div className="placeholders" aria-hidden="true">
    {ledger&&<div className="skFilters"><Skeleton/><Skeleton/><Skeleton/></div>}
    <Metrics ledger={ledger} pending/>
    {!ledger&&<div className="readings">{Array.from({length:4},(_,i)=><div key={i}><Skeleton className="skValue"/></div>)}</div>}
    <div className={ledger?'panels':'splitPanels'}>
      <Card><Titles title={ledger?'daily':'balance'}><Skeleton className="skControl"/></Titles>
        <div className="skTail"><Skeleton/><Skeleton/></div><Bars/><Skeleton className="skNote"/></Card>
      <Card><Titles title={ledger?'top':'room'}><Skeleton className="skControl"/></Titles>
        {ledger?<Rows n={3}/>:<><div className="skPreview"><Skeleton className="skMap"/><Rows n={4}/></div><Skeleton className="skNote"/></>}
      </Card>
    </div>
    <Card><Titles title={ledger?'performance':'rooms'}><Skeleton className="skControl"/></Titles><Rows n={5}/></Card>
    {ledger?<Card><Titles title="orders"/><Rows n={6}/></Card>:<Card><Rows n={1}/></Card>}
  </div>
}

// React owns the cards and controls. Chart/table renderers only fill their dedicated empty hosts.
function useView(mount,{shard,snapshot,room},setDate,setSide,setPage){
  const api=useRef(null)
  useLayoutEffect(()=>{
    const view=mount(shard,setDate,setSide,setPage)
    api.current=view
    return ()=>{view.destroy?.();api.current=null}
  },[mount,shard,setDate,setSide,setPage])
  useLayoutEffect(()=>{api.current.render(snapshot,room)},[shard,snapshot,room])
  return api
}
function Overview(props){
  const [mapRoom,setMapRoom]=useState(null)
  const api=useView(overview,props,setMapRoom)
  const visible=mapRoom
  const all=props.snapshot.rooms.length,homes=props.snapshot.rooms.filter(r=>r.home).length
  const filters={all:t('all')+' · '+all,home:t('homes')+' · '+homes,mine:t('mines')+' · '+(all-homes)}
  return <>
    <Metrics/>
    <div id="powerStats" className="readings"/>
    <div className="splitPanels">
      <Card className="trends">
        <div className="title"><h2 id="chartTitle"/>
          <Segment title="balance" options={{energy:'energy',creeps:'parts',control:'growth',power:'powerTab'}} change={k=>api.current.setKind(k)}/>
        </div>
        <div id="legend"/>
        <div id="plot" tabIndex={0} role="group" aria-label={t('details')}><div id="tooltip" hidden/></div>
        <p className="fine" id="chartNote"/>
      </Card>
      <Card className="preview">
        <Titles title="room"><div className="cycle">
          <Button variant="ghost" aria-label={t('before')} onClick={()=>api.current.cycle(-1)}><ChevronLeft/></Button>
          <button type="button" id="previewName"/>
          <Button variant="ghost" aria-label={t('after')} onClick={()=>api.current.cycle(1)}><ChevronRight/></Button>
        </div></Titles>
        <div id="mapwrap">{visible&&<RoomMap key={props.shard+visible.name} account={props.account} paused={props.paused} room={visible} shard={props.shard}/>}</div>
        <div id="roomFoot"/>
      </Card>
    </div>
    <Card className="record">
      <Titles title="rooms"><Segment title="rooms" options={filters} change={k=>api.current.setFilter(k)}/></Titles>
      <Table><TableHeader id="columns"/><TableBody id="rooms"/></Table>
      <p className="fine" id="roomNote"/>
    </Card>
    <div id="account" className="readings"/>
  </>
}
function Conflicts(props){
  const [view,setView]=useState('player')
  const personal=useMemo(()=>myActivity(props.snapshot.rows),[props.snapshot])
  return <>
    <Personal badge={props.snapshot.badges?.[props.account.profile.name]||props.account.profile.badge} name={props.account.profile.name} stats={[
      ['damageRank',personal.rank?'#'+num(personal.rank):'—'],['myDamage',num(personal.damage)],['involved',personal.involved.length]
    ]}>
      <Segment title="conflicts" cls="switch" options={{player:'byPlayer',room:'byRoom'}} value={view} change={setView}/>
    </Personal>
    <div hidden={view!=='room'}><RoomDamage {...props}/></div>
    {view==='player'&&<PlayerDamage players={personal.players} snapshot={props.snapshot}/>}
  </>
}

function RoomDamage(props){
  const [pagination,setPage]=useState({})
  const api=useView(conflicts,props,null,null,setPage)
  return <>
    <div className="battleLayout">
      <Card className="record board">
        <Titles title="ranking"><span id="matches"/>
          <Segment title="players" options={{all:'all',multiple:'multi',mine:'myActivity'}} change={k=>api.current.setSource(k)}/>
          <Search name="find" api={api}/>
        </Titles>
        <Table><TableHeader><TableRow>
          {['#','room','players','damage','recent'].map(k=><TableHead key={k}>{t(k)}{k==='damage'?' ↓':''}</TableHead>)}
        </TableRow></TableHeader><TableBody id="ranking"/></Table>
        <PageBar {...pagination} change={n=>api.current.go(n)}/>
      </Card>
      <div className="atlas">
        <Card><Titles title="heat"><small id="dimensions"/></Titles>
          <div className="matrix"><canvas id="heat" width="732" height="732" aria-label={t('heat')}/></div>
          <div className="scale"><span>{t('low')}</span><i/><i/><i/><i/><i/><span>{t('high')}</span><span id="scanned"/></div>
          <div id="focus"/>
        </Card>
        <div id="battleTotals"/>
      </div>
    </div>
    <p className="fine">{t('battleNote')} {t('activityNote')}</p>
  </>
}

function DayPicker({date,move}){
  const [open,toggle]=useState(false)
  return <div className="date">
    <Button id="prev" size="icon-sm" variant="ghost" aria-label={t('before')}><ChevronLeft/></Button>
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild><Button variant="ghost" aria-label={t('date')}><CalendarDays/>{date.value}</Button></PopoverTrigger>
      <PopoverContent className="calendarMenu" align="start" collisionPadding={12}>
        <Suspense fallback={<Skeleton className="w-64 h-72"/>}>
          <CalendarPanel date={date} pick={d=>{move(d);toggle(false)}}/>
        </Suspense>
      </PopoverContent>
    </Popover>
    <Button id="next" size="icon-sm" variant="ghost" aria-label={t('after')}><ChevronRight/></Button>
  </div>
}
function Market(props){
  const [date,setDate]=useState({period:'1'})
  const [side,setSide]=useState('all'),[rank,setRank]=useState('profit')
  const [pagination,setPage]=useState({})
  const api=useView(market,props,setDate,setSide,setPage)
  return <>
    <div className="controls">
      <Segment cls="switch" title="date" options={{1:'1d',7:'7d',30:'30d'}} value={date.period} change={n=>api.current.setPeriod(n)}/>
      <DayPicker date={date} move={d=>api.current.move(d)}/>
      <Button variant="outline" id="today">{t('today')}</Button><span className="key" id="scope"/>
    </div>
    <Metrics ledger/>
    <div className="panels">
      <Card><Titles title="daily"><div className="key"><span className="gain">● {t('sell')}</span><span className="spend">● {t('buy')}</span></div></Titles><div id="chart"/><div className="hint" id="caption"/></Card>
      <Card><Titles title="top">
        <Picker cls="rankingBy" name={t('top')} items={{profit:t('profit'),change:t('sell'),qty:t('qty')}} value={rank} onChange={v=>{setRank(v);api.current.setRanking(v)}}/>
      </Titles><div id="leaders"/></Card>
    </div>
    <Card id="daily" hidden><h2>{t('history')}</h2><div id="dailyRows" className="scroll"/></Card>
    <Card><Titles title="performance">
      <Segment cls="switch" title="performance" options={{all:'all',product:'product',raw:'raw'}} change={k=>api.current.setCategory(k)}/>
    </Titles><div id="products" className="scroll"/><p className="hint">{t('method')}</p></Card>
    <Card><Titles title="orders"><span id="count" className="count"/>
      <div className="tools">
        <Picker name={t('direction')} items={{all:t('all'),buy:t('buy'),sell:t('sell'),other:t('other')}} value={side} onChange={v=>{setSide(v);api.current.setDirection(v)}}/>
        <Search name="filter" api={api}/>
      </div></Titles>
      <div id="trades" className="scroll"/>
      <PageBar {...pagination} change={n=>api.current.go(n)}/>
    </Card>
  </>
}
const views={overview:Overview,market:Market,conflicts:Conflicts,quotes:Quotes,territories:Territories}

function Holdings({profile:p,ranks,finance}){
  const rank=key=>ranks?.[key]?'#'+num(ranks[key]):'—'
  const rows=[
    [Wallet,t('credits'),num(p?.credits,3)+' Cr'],
    [Ticket,t('cpuUnlock'),num(p?.cpuUnlock)],
    [Grid2X2,t('pixels'),num(p?.pixel)],
    [KeyRound,t('accessKeys'),p?.unlimitedKeys?'∞ · '+num(p?.accessKey):num(p?.accessKey)],
    [Trophy,t('expansionRank'),rank('world')],
    [Zap,t('powerRank'),rank('power')]
  ]
  return <section className={'holdings'+(finance?' funds':'')} aria-label={t('account')}>
    {rows.slice(0,finance?1:6).map(([Icon,label,value])=><div key={label}>
      <span><Icon size={14}/>{label}</span>
      <strong>{value}</strong>
    </div>)}
  </section>
}

export function Board({account,page,shard,showBadge,paused,trade,go}){
  const controller=useRef(null)
  const [{snapshot,homes,busy,progress,error,profile,ranks},setStatus]=useState({busy:true})
  const [scope,select]=useState('all')
  useLayoutEffect(()=>{
    if(paused)return
    const active=mountBoard(account,shard,page,setStatus)
    controller.current=active
    return ()=>active.destroy()
  },[account,shard,page,paused])
  useLayoutEffect(()=>{
    const badge=snapshot?.account?.badge||snapshot?.badges?.[account.profile.name]
    if(badge)showBadge(badge)
  },[snapshot,account,showBadge])
  const Page=views[page]
  const rooms=page==='overview'?snapshot?.rooms:null
  const room=rooms?.some(r=>r.name===scope)?scope:''
  const options=rooms?.length?Object.fromEntries([
    ['all',t('allRooms')+' · '+rooms.length],
    ...rooms.map(r=>[r.name,r.name+(r.home?'':' · '+t('mines'))])
  ]):null
  // The board includes React views and tables built with DOM helpers.
  function openRoom(event){
    const button=event.target.closest('button[data-open-room]')
    if(button)go({room:button.dataset.openRoom,tick:button.dataset.tick?Number(button.dataset.tick):undefined})
  }
  function mapMenu(event){
    if(event.target.closest('.roomPreview,.matrix canvas'))event.preventDefault()
  }
  return <div className={'workspace '+page} onClick={openRoom} onContextMenu={mapMenu} data-rising={stored('rising')||'green'} data-refreshing={!!busy}>
    <div className="intro"><h1>{t(page==='quotes'?'marketPrices':page==='market'?'personalData':page)}</h1>
      <div className="toolbar">
        <small className="activeShard">{shard}</small><span className="boardStatus" role="status">{busy?t('loading')+'… '+(progress||''):
          snapshot?(snapshot.tick?'T '+num(snapshot.tick)+'  ·  ':'')+stamp(snapshot.at,true):''}</span>
        {options&&<Picker cls="roomsPicker" name={t('room')} value={room||'all'} items={options} onChange={select}/>}
        {(page==='overview'||page==='conflicts')&&<span className="period"><Clock3 size={15}/>{t('lastDay')}</span>}
        <Button variant="outline" size="icon-sm" className={busy?'boardRefresh spinning':'boardRefresh'} disabled={busy}
          aria-label={t('refresh')} onClick={()=>controller.current.refresh()}><RefreshCw/></Button>
      </div>
    </div>
    {(page==='market'||page==='overview')&&<Holdings finance={page==='market'}
      profile={account.demo?sampleProfile:profile||snapshot?.account||account.profile}
      ranks={account.demo?sampleRanks:ranks}/>}
    {error&&<div className="boardMessage error" role="alert">{desc(error)}</div>}
    {(snapshot?.preview||snapshot?.discoveryFailed)&&<p className="boardWarning" role="status">
      {t(snapshot.preview?'partialRooms':'discoveryFailed')}
    </p>}
    <div aria-busy={busy}>
      {snapshot?(rooms?.length===0?<Card className="loading">{t('emptyShard')}</Card>:
        <Page trade={trade} paused={paused} homes={homes} busy={busy} account={account} shard={shard} room={room} snapshot={snapshot}/>):busy?<Pending page={page}/>:null}
    </div>
  </div>
}
