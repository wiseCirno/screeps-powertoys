import {useEffect,useRef,useState} from 'react'
import {Link2,Unlink2,ArrowRight,ArrowDownLeft,ArrowUpRight,Box,CheckCircle2,LoaderCircle,RefreshCw,Send,FilePlus2,FileMinus2,TriangleAlert} from 'lucide-react'
import {request,terminalRead,changedTerminals,desc,fetchBook,forgetBook,holdMarket} from '../app.js'
import {num,stamp} from '../common.js'
import {resourceName} from '../resources.js'
import {freight} from '../logic.js'
import {t} from '../i18n.js'
import {useLive} from '../use-live.js'
import {routeQuery,routeResult,resources,applyFill,discover,draft,quantityLimit,listingFee,isDeal,isListing,isBuy,matchingOrders,sampleBook,sampleHomes,samplePeers,samplePreview} from '../trading.js'
import {Resource} from './resource.jsx'
import {Secondary} from './secondary.jsx'
import {PlayerSearch} from './player-search.jsx'
import {Slider} from 'radix-ui'
import {Button} from './ui/button'
import {Card} from './ui/card'
import {Input} from './ui/input'
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogTitle} from './ui/dialog'
import {Picker,IconButton} from './controls.jsx'
import {Segment} from './navigation-controls.jsx'
import './terminal.css'

const ops={buyNow:ArrowDownLeft,sellNow:ArrowUpRight,bidOrder:FilePlus2,askOrder:FileMinus2}
const money=v=>num(v,3)+' Cr'
const message=err=>String(err).startsWith('tx')?t(err):desc(err)
const options=(list,label)=>Object.fromEntries(list.map(row=>[row.room,label(row)]))
const assets=Object.fromEntries(resources.map(r=>[r,<Resource type={r}/>]))
const none={list:[]}
function useScan(account,shard,player,revision,preferred=''){
  const [scan,set]=useState(none)
  const key=JSON.stringify([shard,player,revision.id])
  const last=useRef({id:revision.id,player})
  useEffect(()=>{
    if(player==='')return
    let active=true
    const force=revision.force&&revision.id!==last.current.id
    const first=last.current.player===player?preferred:''
    last.current={id:revision.id,player}
    const read=(kind,arg=null)=>terminalRead(account,shard,kind,arg,force,()=>active)
    let tick
    const show=data=>{if(active)set({key,list:[],...data,tick})}
    async function start(){
      if(account.demo){
        show({list:player?samplePeers:sampleHomes,name:player||account.profile.name,at:Date.now()})
        return
      }
      show({busy:true})
      const {id,name}=player?await read('findPlayer',player):account.profile
      if(!active)return
      let clock
      const report=state=>{
        if(!active)return
        if(!player&&!clock&&state.list.some(row=>row.ready>0)){
          clock=read('time').then(data=>{tick=data.time}).catch(()=>{})
        }
        show({...state,busy:true,name})
      }
      const results=await discover(read,shard,id,()=>active,report,first)
      await clock
      if(!active)return
      show({...results,name,done:true})
    }
    start().catch(error=>{
      if(!active)return
      active=false
      set(prev=>prev.key===key?{...prev,busy:false,error}:{key,list:[],error})
    })
    return ()=>{active=false}
  },[account,shard,player,key])
  return scan.key===key?scan:none
}

function Cooldown({account,shard,tick,ready}){
  const [now,setNow]=useState(tick)
  useEffect(()=>{
    if(!(ready>now))return
    let active=true
    // Verify elapsed game ticks before dismissing a cooldown. Do not poll idle terminals.
    const timer=setTimeout(async()=>{
      try{
        const data=await terminalRead(account,shard,'time',null)
        if(active&&data.time>now)setNow(data.time)
      }catch{} // the final trade check still requires a fresh server tick
    },Math.max(8000,Math.min(60000,(ready-now)*3500)))
    return ()=>{active=false;clearTimeout(timer)}
  },[account,shard,ready,now])
  return ready>now?<small>{t('txCooling')} · {ready-now} tick</small>:null
}

function ScanStatus({scan}){
  const {error,busy,count,total,list,missed}=scan
  if(!error&&!busy&&!missed&&(!scan.at&&!scan.done||list.length))return null
  return <small role="status">{error?message(error):busy?t('loading')+' '+(count?count+' / '+total:'…'):
    (scan.done||scan.at)&&!list.length?t('txNoRooms'):null}{missed>0&&' · '+t('skipped')+' '+missed}</small>
}

export function Review({ticket,demo,shard,submit,close,pending,agent=false}){
  const [left,setLeft]=useState(45)
  useEffect(()=>{
    const timer=setInterval(()=>setLeft(Math.max(0,Math.ceil((ticket.expires-Date.now())/1000))),250)
    return ()=>clearInterval(timer)
  },[ticket])
  const q=ticket.quote,buy=isBuy(q.op),list=isListing(q.op)
  const deposited=q.op==='transfer',out=deposited||!buy
  const energy=q.energy-q.fee-(out&&q.resource==='energy'?q.amount:0)
  return <Dialog open onOpenChange={open=>{if(!open&&!pending)close()}}>
    <DialogContent aria-modal="true" className="txDialog" showCloseButton={false}>
      <DialogTitle>{agent&&"MCP · "}{t(q.op)} · {shard}</DialogTitle>
      <DialogDescription>{agent?t('mcpConfirm'):demo?t('txSample'):t('txPermission')}</DialogDescription>
      <div className="txRoute">
        <span>{buy&&!list?q.destination:q.home}</span>
        {!list&&<><ArrowRight size={16}/><span>{deposited?q.recipient+' · ':''}{buy?q.home:q.destination}</span></>}
      </div>
      <dl className="txSummary">
        <dt><Resource type={q.resource}/></dt><dd>× {num(q.amount)}</dd>
        {q.order&&<><dt>{t('txOrderId')}</dt><dd>{q.order}</dd></>}
        {!deposited&&<><dt>{t(list?'txLimitPrice':'price')}</dt><dd>{money(q.price)}</dd>
          <dt>{t('txGross')}</dt><dd>{money(q.gross)}</dd></>}
        {list?<><dt>{t('txCharge')} · 5%</dt><dd>{num(q.commission,5)} Cr</dd></>:
          <><dt>{t('freight')}</dt><dd>{num(q.fee)} {t('energy')}</dd>
          <dt>{t('energy')} · {q.home}</dt><dd>{num(q.energy)} → {num(energy+(buy&&q.resource==='energy'?q.amount:0))}</dd></>}
        {q.resource!=='energy'&&<><dt>{q.home} · {q.resource}</dt><dd>{num(q.stock)}{!list&&' → '+num(q.stock+(buy?q.amount:-q.amount))}</dd></>}
        {deposited?<><dt>{q.destination} · {q.resource}</dt><dd>{num(q.incoming)} → {num(q.incoming+q.amount)}</dd>
          <dt>{t('txFree')} · {q.destination}</dt><dd>{num(q.available)}</dd></>:
          <><dt>{t('credits')}</dt><dd>{money(q.credits)} → {money(q.credits+(list?-q.commission:buy?-q.gross:q.gross))}</dd></>}
      </dl>
      {list&&<p>{t('txListingHint')}</p>}
      <DialogFooter>
        <Button variant="ghost" onClick={close} disabled={pending}>{t('back')}</Button>
        <Button disabled={pending||!left} onClick={submit}>{pending?<><LoaderCircle className="animate-spin"/>{t('txWaiting')}</>:
          !left?t('txExpired'):(demo?t('txSimulate'):t(deposited?'txConfirm':'txPlace'))+' · '+left+'s'}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}

function Quantity({value,change,limit}){
  const current=Math.min(limit,Number(value)||0)
  return <div className="txAmount">
    <Slider.Root aria-label={t('quantity')} value={[current]} onValueChange={([n])=>change(String(n))}
      className="txRange" min={0} max={limit||1} step={1} disabled={!limit}>
      <Slider.Track><Slider.Range/></Slider.Track>
      <Slider.Thumb aria-label={t('quantity')} aria-valuetext={num(current)}/>
    </Slider.Root>
    <div className="txSteps">
      {[.25,.5,.75,1].map(n=><Button key={n} disabled={!limit} variant="ghost" size="xs"
        onClick={()=>change(String(Math.max(1,Math.floor(n*limit))))}>{Math.round(n*100)}%</Button>)}
      <span>{t('txLimit')} <b>{num(limit)}</b></span>
    </div>
  </div>
}

// Subscribe only for this probe. Do not resend on reconnect or consume
// console output that belongs to another request.
function RouteProbe({account,shard,query,done,paused}){
  const sent=useRef(false)
  const finish=result=>done(current=>current?.query===query?result:current)
  const {state}=useLive(account,shard,null,false,packet=>{
    if((packet.shard??packet.messages?.shard??shard)!==shard)return
    const results=packet.messages?.results
    for(const line of Array.isArray(results)?results:[results]){
      const result=routeResult(query,line)
      if(result){finish(result);break}
    }
  })
  useEffect(()=>{
    const timer=setTimeout(()=>finish({error:'txCheckFailed'}),20000)
    return ()=>clearTimeout(timer)
  },[done,query])
  useEffect(()=>{
    if(['denied','limited','network','streamLimit'].includes(state))finish({error:state})
    if(paused||document.hidden||state!=='streamLive'||sent.current)return
    sent.current=true
    request('console_run',{session:account.session,shard,expression:query.expression})
      .catch(error=>finish({error}))
  },[state,query,account,shard,done,paused])
  return null
}

function Depth({book,selected,onChoose,refresh,op,home,quantity,account,shard,paused}){
  const qty=Number(quantity),listing=isListing(op),asks=op==='buyNow'||op==='askOrder'
  const [scan,setScan]=useState(null),[only,setOnly]=useState(false)
  const routes=scan?.routes
  const connected=routes&&book.rows.filter(o=>routes.get(o.room))
  const rows=only&&routes?connected:book.rows
  // Depth is keyed by terminal, operation, resource and refresh revision.
  // Debounce browsing and only recheck an order outside the bounded first batch.
  const checkable=!listing&&!!home&&book.rows.length>0
  useEffect(()=>{
    if(!checkable||paused||scan?.query||scan?.error)return
    const choice=book.rows.find(o=>o.id===selected)
    if(routes&&(!choice||routes.has(choice.room)))return
    const timer=setTimeout(()=>{
      const query=routeQuery(home,book.rows,selected,crypto.randomUUID().replaceAll('-',''))
      if(account.demo)setScan({tick:100,routes:new Map(query.rooms.map(room=>[room,room!=='W3S2']))})
      else setScan({query})
    },300)
    return ()=>clearTimeout(timer)
  },[checkable,paused,scan,book.rows,selected,home,account.demo])
  const quoteFee=o=>home&&Number.isSafeInteger(qty)&&qty>0&&o.amount>=qty?
    num(freight({home,other:o.room,amount:qty,pays:true})):'—'
  return <Card className={'txBook'+(listing?' txPriceBook':'')}>
    <div className="title"><h2>{t(asks?'txAsks':'txBids')} · {num(book.rows.length)}</h2>
      {book.at&&<small>{stamp(book.at,true)}</small>}
      <IconButton icon={RefreshCw} label={t('refresh')} disabled={book.busy} onClick={refresh}/>
    </div>
    {checkable&&<div className="txRoutes">
      {scan?.query&&<RouteProbe account={account} shard={shard} query={scan.query} done={setScan} paused={paused}/>}
      {!routes&&!scan?.error&&<span role="status"><LoaderCircle size={14} className="animate-spin"/>{t('txCheck')}</span>}
      {routes&&<><Button size="sm" variant="ghost" aria-pressed={only} onClick={()=>{
        if(!only&&selected&&!connected.some(o=>o.id===selected))onChoose(null)
        setOnly(!only)
      }}>
        {t('txReachable')} · {connected.length}</Button><small>T {scan.tick}</small></>}
      <p>{t('txCheckHint')}</p>
      {scan?.error&&<p role="alert">{message(scan.error)}</p>}
    </div>}
    {book.warning&&<p role="alert">{message(book.warning)}</p>}
    {book.error?<p role="alert">{message(book.error)}</p>:book.busy?<p>{t('loading')}…</p>:!rows.length?<p>{t('empty')}</p>:
      <><div className="txDepth"><span>{t('room')}</span><span>{t('price')} · Cr</span><span>{t('quantity')}</span>{!listing&&<span>{t('freight')}</span>}</div>
        <div className="txRows">{rows.map(o=><button className="txDepth" key={o.id} aria-pressed={selected===o.id} onClick={()=>onChoose(o)}>
          <span className="txDestination">{routes?.has(o.room)&&(routes.get(o.room)?
            <Link2 aria-label={t('txReachable')}/>:<Unlink2 aria-label={t('txPath')}/>)}{o.room}</span><b>{num(o.price,3)}</b><span>{num(o.amount)}</span>{!listing&&<span>{quoteFee(o)}</span>}
        </button>)}</div></>}
  </Card>
}

export default function Terminal({account,shard,asset,paused,onBack}){
  const trading=!!onBack
  const [op,mode]=useState(trading?'buyNow':'transfer')
  const [resource,select]=useState(resources.includes(asset)?asset:'energy')
  const [quantity,amount]=useState(''),[price,setPrice]=useState('')
  const [home,setHome]=useState(''),[to,setTo]=useState(''),[by,lookup]=useState('room')
  const [player,find]=useState(''),[chosen,choose]=useState('')
  const [revision,refresh]=useState({id:0}),[search,scan]=useState({id:0})
  const [book,load]=useState({rows:[]}),[selected,order]=useState(''),[reload,update]=useState(0)
  const [ticket,review]=useState(null),[pending,wait]=useState(false)
  const [error,fail]=useState(''),[receipt,finish]=useState(null)
  const lock=useRef(false)
  const mine=useScan(account,shard,null,revision,home)
  const byName=by==='player'&&op==='transfer'
  const peers=useScan(account,shard,byName?player:'',search,chosen)
  const depot=mine.list.find(r=>r.room===home)||mine.list[0]
  const peer=peers.list.find(r=>r.room===chosen)||peers.list[0]
  const deal=isDeal(op),listing=isListing(op)
  const lastReload=useRef(reload)
  const bookKey=JSON.stringify([resource,reload])
  const asks=op==='buyNow'||op==='askOrder'
  const depth=book.key===bookKey?{...book,rows:(asks?book.asks:book.bids)||[]}:{busy:true,rows:[]}
  const picked=depth.rows.find(o=>o.id===selected)
  const selecting=(mine.busy&&home&&!mine.list.some(d=>d.room===home))||
    (byName&&peers.busy&&chosen&&!peers.list.some(d=>d.room===chosen))
  const destination=byName?peer?.room:to
  const limit=quantityLimit({op,depot,resource,order:picked,destination,peer:byName?peer:null})
  const over=depot&&Number(quantity)>limit
  const input=!selecting&&!over&&draft({op,home:depot?.room,resource,quantity,price,order:picked,
    destination,owner:byName?peer?.owner:null})
  function changeQuantity(value){
    if(/^\d{0,16}$/.test(value)){amount(value.replace(/^0+(?=\d)/,''));fail('')}
  }
  const stock=depot?.store[resource]||0
  const reset=()=>{order('');setPrice('');amount('');fail('')}
  const syncStock=(force=false)=>{
    if(depot)setHome(depot.room)
    if(byName&&peer)choose(peer.room)
    refresh(({id})=>({id:id+1,force}));scan(({id})=>({id:id+1,force}))
    order('');fail('')
  }
  const sync=()=>{syncStock(true);update(n=>n+1)}
  useEffect(()=>trading&&!account.demo?holdMarket():undefined,[trading,account])
  useEffect(()=>{
    if(!trading)return
    let live=true
    const force=lastReload.current!==reload
    lastReload.current=reload
    async function readBook(){
      const {data,at,warning}=account.demo?{at:Date.now()}:await fetchBook(account,shard,resource,force)
      const side=op=>account.demo?sampleBook(op):matchingOrders(data,resource,op,account.profile.id)
      if(live)load({key:bookKey,asks:side('buyNow'),bids:side('sellNow'),at,warning})
    }
    readBook().catch(error=>{if(live)load({key:bookKey,rows:[],error})})
    return ()=>{live=false}
  },[account,shard,bookKey])
  async function preview(){
    if(!input||lock.current)return
    lock.current=true;wait(true);fail('')
    try{
      const data=account.demo?samplePreview(input,picked,byName?peers.name:''):
        await request('trade_preview',{session:account.session,shard,input})
      review({...data,expires:Date.now()+45000})
    }catch(e){fail(message(e))}
    finally{wait(false);lock.current=false}
  }
  async function submit(){
    if(!ticket||lock.current||Date.now()>=ticket.expires)return
    lock.current=true;wait(true)
    try{
      const result=account.demo?{status:'txSimulated'}:await request('trade_submit',{session:account.session,shard,id:ticket.id})
      finish({...result,quote:ticket.quote,at:Date.now()})
      if(result.code===-2)return // Preserve the draft for a different terminal or order.
      amount('')
      if(!account.demo){
        changedTerminals(account,shard,ticket.quote)
        syncStock()
        if(trading){
          forgetBook(account,shard,resource)
          if(deal&&result.status==='txConfirmed')load(prev=>applyFill(prev,ticket.quote.order,result.filled))
        }
      }
    }catch(e){fail(message(e))}
    finally{review(null);wait(false);lock.current=false}
  }
  const content=<section className="workspace txPage" data-refreshing={!!(mine.busy||peers.busy||trading&&depth.busy)}>
    <div className="intro"><h1>{trading?t('txTrade'):t('transfer')}</h1>
      <div className="toolbar"><small>{shard} · {account.profile.name}</small>
        <Button variant="secondary" size="sm" onClick={sync} disabled={pending||mine.busy}><RefreshCw/>{t('refresh')}</Button>
      </div>
    </div>
    {receipt&&<div role="status" className="txReceipt">
      {['txSimulated','txConfirmed'].includes(receipt.status)?<CheckCircle2/>:<TriangleAlert/>}
      <div><b>{t(receipt.status)}</b>{receipt.code<0&&' · '+(receipt.code===-2?t('txPath'):receipt.code===-99?t('txChanged'):receipt.code)}
        <p>{stamp(receipt.at)} · {t(receipt.quote.op)} · {receipt.quote.home} {receipt.quote.destination&&' / '+receipt.quote.destination}
          {' · '}{receipt.quote.resource} × {num(receipt.quote.amount)}
          {receipt.filled!=null&&' · '+(typeof receipt.filled==='number'?t(receipt.quote.op==='transfer'?'txFilled':'txExecuted')+' '+num(receipt.filled):receipt.filled)}
          {receipt.tick&&' · T '+receipt.tick}</p>
        {receipt.code===-2&&<p>{t('txReroute')}</p>}
        {receipt.code===-2&&receipt.alternatives?.length>0&&<p>{t('txReachable')} · {receipt.alternatives.join(' · ')}</p>}
      </div>
    </div>}
    <div className="txLayout" inert={pending||!!ticket} aria-busy={pending}>
      <Card className="txCompose">
        {trading&&<div className="txLine"><h2>{t(op)}</h2><Resource type={resource}/></div>}
        <div className="txLine"><b>{t('txHome')}</b><ScanStatus scan={mine}/></div>
        {depot&&<>
          <Picker name={t('txHome')} value={depot.room} onChange={v=>{setHome(v);fail('')}} items={options(mine.list,h=>h.room+'  ·  '+num(h.store[resource]||0)+' '+resourceName(resource))}/>
          {depot.ready>mine.tick&&<Cooldown key={depot.room+mine.tick} account={account} shard={shard} tick={mine.tick} ready={depot.ready}/>}
          <div className="txMeters"><span>{t('energy')} <b>{num(depot.store.energy||0)}</b></span><span>{t('txFree')} <b>{num(depot.free)}</b></span></div>
        </>}
        {op==='transfer'&&<><div className="txLine"><b>{t('txReceiver')}</b>
          <Segment title="txReceiver" value={by} options={{room:'room',player:'player'}} change={v=>{lookup(v);fail('')}}/>
        </div>
        {byName?<><PlayerSearch account={account} shard={shard} busy={peers.busy} onEdit={()=>find('')}
          onPick={name=>{choose('');find(name);scan(({id})=>({id:id+1}));fail('')}}/><ScanStatus scan={peers}/>
        {peer&&<Picker name={t('txReceiver')} value={peer.room} onChange={v=>{choose(v);fail('')}}
          items={options(peers.list,h=>h.room+' · '+peers.name+' · '+t('txFree')+' '+num(h.free))}/>}</>:
        <Input placeholder="E5S6" aria-label={t('txReceiver')} maxLength={8} value={to} onChange={e=>{setTo(e.target.value.toUpperCase().trim());fail('')}}/>}</>}
        <div className="txFields">
          <div><b>{t('resource')}</b><Picker name={t('resource')} items={assets} value={resource} onChange={r=>{select(r);reset()}}/></div>
          <label><b>{t(trading?'txOrderQty':'quantity')}</b><Input inputMode="numeric" aria-invalid={!!over} placeholder="0" value={quantity} maxLength={16} onChange={e=>changeQuantity(e.target.value)}/></label>
        </div>
        <Quantity value={quantity} change={changeQuantity} limit={limit}/>
        {over&&<p role="alert">{t('txStock')} {t('txLimit')} · {num(limit)}</p>}
        {listing&&<><label><b>{t('txLimitPrice')} · Cr</b><Input inputMode="decimal" placeholder="0.000" value={price} onChange={e=>{setPrice(e.target.value.replace(',','.'));fail('')}}/></label>
          <p>{t('txReference')}</p><p>{t('txCharge')} · 5%　{input?num(listingFee(input.amount,input.price),3)+' Cr':'—'}</p></>}
        {deal&&<p>{!picked?t('txSelect'):input?
          picked.room+' · '+money(picked.price)+' × '+num(input.amount)+' = '+money(input.amount*picked.price):
          picked.room+' · '+money(picked.price)+' · '+t('quantity')+' ≤ '+num(picked.amount)}</p>}
        {op==='transfer'&&depot&&depot.room===(byName?peer?.room:to)&&<p role="alert">{t('txSame')}</p>}
        {error&&<p role="alert">{error}</p>}
        <Button className="txAction" disabled={!input||pending} onClick={preview}>
          {pending?<LoaderCircle className="animate-spin"/>:op==='transfer'?<Send/>:isBuy(op)?<ArrowDownLeft/>:<ArrowUpRight/>}
          {t(trading?'txOrderReview':'txReview')}
        </Button>
        <p>{t(account.demo?'txSample':'txPermission')}</p>
      </Card>
      <div className="txAside">
        {trading&&<Depth key={JSON.stringify([account.session,shard,op,depot?.room,bookKey,receipt?.at])} account={account} shard={shard} op={op} home={depot?.room} paused={paused||mine.busy} quantity={quantity} book={depth} selected={selected} onChoose={o=>{
          if(listing)setPrice(String(o.price))
          order(o?.id||'');fail('')
        }} refresh={()=>{order('');update(n=>n+1)}}/>}
        {depot&&<Card className="txStock"><div className="title"><Box size={17}/><h2>{depot.room} · Terminal</h2>
          {(depot.at||mine.at)&&<small>{stamp(depot.at||mine.at,true)}</small>}</div>
          <div className="txLine"><Resource type={resource}/><strong>{num(stock)}</strong></div>
          <progress value={depot.capacity-depot.free} max={depot.capacity} aria-label={t('txFree')}/>
          <p>{num(depot.capacity-depot.free)} / {num(depot.capacity)}</p>
          <div className="txRows">{Object.entries(depot.store).filter(([r,n])=>resources.includes(r)&&n>0).sort((a,b)=>b[1]-a[1]).map(([r,n])=>
            <button className="txLine" key={r} aria-pressed={resource===r} onClick={()=>{select(r);reset()}}><Resource type={r}/><b>{num(n)}</b></button>)}</div>
        </Card>}
      </div>
    </div>
    {ticket&&<Review ticket={ticket} demo={account.demo} shard={shard} close={()=>review(null)} pending={pending} submit={submit}/>}
  </section>
  if(!trading)return content
  const sidebar=<div className="txMenu">
    <h2>{t('quotes')}</h2>
    {Object.entries(ops).map(([key,Icon])=><Button key={key} variant="ghost"
      aria-current={op===key?'page':undefined} onClick={()=>{if(op!==key){mode(key);reset()}}}>
      <Icon/>{t(key)}
    </Button>)}
    <div className="txTop">
      <Resource type={resource}/>
      {['bids','asks'].map(key=><div key={key}>
        <span>{t(key==='bids'?'bid':'ask')}</span>
        <b>{!depth.busy&&book[key]?.length?money(book[key][0].price):'—'}</b>
      </div>)}
    </div>
  </div>
  return <Secondary kind="tradeDesk" sidebar={sidebar} onBack={onBack} paused={paused}>
    <div className="canvas">{content}</div>
  </Secondary>
}
