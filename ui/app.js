import {t} from './i18n.js'
import {scanActivity} from './activity.js'
import {standings,currentSeason} from './account.js'
import {num} from './common.js'
import {createReads,eachLimit} from './reads.js'
import {Snapshots,lifetime} from './snapshots.js'
import {terrainFor} from './room-grid.js'
import {terrainCache} from './map-terrain.js'
import {mapEpoch} from './map-cache.js'
import {cacheRoomObjects} from './map-layout.js'
import {roomSnapshot} from './logic.js'
import {overview,market,ledgerView,sharedMap} from './data.js'
import {createBookCache,createFeed,retainQuotes,mergeDetail} from './market-feed.js'
import {quoteIndex} from './quotes.js'
import {archive,compact,snapshotStore,readQuotes,writeQuotes,trimQuote,historyOptions} from './archive.js'
import {demo} from './sample.js'

const invoke=window.__TAURI__?.core?.invoke
export const stored=key=>localStorage.getItem('atlas.'+key)
export const save=(key,value)=>localStorage.setItem('atlas.'+key,value)
let auth,feed,sharing
const reads=createReads(async(account,shard,kind,arg)=>{
  const epoch=kind==='objects'?mapEpoch(shard):null
  const data=await request('read',{session:account.session,shard,kind,arg})
  if(kind!=='objects')return data
  if(data.objects?.length&&epoch===mapEpoch(shard))cacheRoomObjects(shard,arg,data.objects)
  return {...data,receivedAt:Date.now()}
})
export function worldRead(account,shard,kind,rooms,active){
  return reads.read(account,shard,kind,rooms,{priority:0,active,generation:kind.startsWith('map')?mapEpoch(shard):0})
}
export function terminalRead(account,shard,kind,arg,force=false,active){
  return reads.read(account,shard,kind,arg,{force,priority:kind==='objects'?2:3,active})
}
export async function roomTerrain(account,shard,name,force=false){
  const found=force?new Map():await terrainCache.read(shard,[name])
  await terrainCache.fill(shard,[name],found,async()=>{
    const response=await reads.read(account,shard,'terrain',name,{priority:3,generation:mapEpoch(shard)})
    const raw=terrainFor(response?.terrain,name)
    if(!raw)throw 'incomplete'
    return new Map([[name,raw]])
  })
  if(!found.has(name))throw 'incomplete'
  return found.get(name)
}
export function changedTerminals(account,shard,quote){
  for(const room of [quote.home,quote.destination]){
    if(room)reads.invalidate(account,shard,'objects',room)
  }
  reads.invalidate(account,shard,'time')
}
const cache=new Snapshots(),db=new Map()
export function retention(user){return lifetime(stored('minutes.'+user.profile.id))}
function policy(user,force=false){
  const minutes=retention(user)
  return {minutes,force,persist:!!minutes&&!user.demo&&stored('remember')==='on'}
}
export async function configureCache(user,minutes){
  if(!minutes){reads.clear(user);stopMarket();await cache.forget(user.profile.id+'.')}
  save('minutes.'+user.profile.id,String(minutes))
}
export async function forgetViews(user){
  stopMarket()
  if(user&&!user.demo){reads.clear(user);await cache.forget(user.profile.id+'.')}
}
export function firstOwnedShard(names,overview){
  return names.find(s=>overview?.shards?.[s]?.rooms?.length>0)??names[0]
}
export async function shardNames(account){
  const key=account.profile.id+'.shards'
  const data=await cache.read(key,policy(account),async()=>{
    const result=await request('read',{session:account.session,kind:'shards',shard:'shard0',arg:null})
    const names=(result?.shards||[]).map(s=>s.name).filter(n=>/^shard\d+$/.test(n)).sort()
    if(!names.length)throw 'incomplete'
    const rooms=await request('read',{session:account.session,kind:'overview',shard:names[0],arg:null}).catch(()=>null)
    if(rooms)account.initialOverview={at:Date.now(),rooms}
    return {at:Date.now(),names,first:rooms?firstOwnedShard(names,rooms):null,badge:account.profile.badge}
  }).catch(()=>cache.slot(key).data)
  account.first=data?.first
  // Older snapshots contain only shard names. Reuse existing room data offline.
  if(!account.first&&data?.names&&policy(account).persist){
    for(const name of data.names){
      const saved=await snapshotStore(account.profile.id+'.'+name+'.overview','get').catch(()=>null)
      if(saved?.rooms?.some(r=>r.home)){account.first=name;break}
    }
  }
  account.profile.badge??=data?.badge
  if(!account.profile.badge&&account.session&&data?.names?.length){
    // Credential Manager stores identity only. Prefer the last verified view.
    const shard=data.first||account.first||stored('shard.'+account.profile.id)||data.names[0]
    const cached=policy(account).persist?await snapshotStore(account.profile.id+'.'+shard+'.overview','get').catch(()=>null):null
    account.profile.badge=cached?.account?.badge
    if(!account.profile.badge){
      const profile=await request('read',{session:account.session,kind:'me',shard,arg:null}).catch(()=>null)
      if(profile?.id===account.profile.id&&profile.badge){
        account.profile.badge=profile.badge
        account.initialProfile={at:Date.now(),profile}
      }
    }
  }
  return data?.names||[]
}
// A shard lookup may hit its quota before the sidebar mounts.
let pendingLimit
export const hadLimit=session=>pendingLimit?.session===session&&pendingLimit.until>Date.now()
export function quotaRestored(session){
  if(pendingLimit?.session===session)pendingLimit=null
  if(session!==auth?.session)return
  for(const [key,slot] of cache.slots)if(key.startsWith(auth.profile.id+'.')&&slot.error==='limited')slot.retry=0
  feed?.resumeAfterLimit()
  window.dispatchEvent(new CustomEvent('screeps-resume',{detail:session}))
}
export function rateNotice(session){
  if(session==null)return
  pendingLimit={session,until:Date.now()+60000}
  if(window.dispatchEvent)window.dispatchEvent(new CustomEvent('screeps-limit',{detail:session}))
}
export async function request(cmd,args){
  if(!invoke)throw 'unavailable'
  try{return await invoke(cmd,args)}catch(error){
    if(error==='limited'&&cmd!=='check_update')rateNotice(args?.session)
    throw error
  }
}
export const desc=err=>t(['invalid','denied','network','limited','incomplete','unavailable','cacheError','vault','browser'].includes(String(err))?String(err):'unavailable')
function gateway(account,s,force=false){
  const call=async(kind,arg=null)=>{
    if(auth!==account)throw 'cancelled'
    if(kind==='me')return cache.read(account.profile.id+'.profile',policy(account,force),async()=>{
      if(!force&&account.initialProfile&&Date.now()-account.initialProfile.at<60000){
        const {profile,at}=account.initialProfile
        delete account.initialProfile
        return {...profile,at}
      }
      delete account.initialProfile
      const profile=await invoke('read',{session:account.session,shard:s,kind,arg})
      if(auth!==account||profile.id!==account.profile.id)throw 'cancelled'
      return {...profile,at:Date.now()}
    })
    if(kind==='overview'&&account.initialOverview){
      const initial=account.initialOverview
      delete account.initialOverview
      if(Date.now()-initial.at<60000)return initial.rooms
    }
    const priority=['map','activity','terrain','price','recent'].includes(kind)?0:1
    const response=await reads.read(account,s,kind,arg,{force:force&&kind!=='world',priority})
    if(auth!==account)throw 'cancelled'
    return response
  }
  call.shard=s
  return call
}
export function clearAccount(){
  if(auth)reads.clear(auth)
  auth=null;sharing=null;pendingLimit=null
  stopMarket()
  cache.slots.clear();db.clear()
}
const preferences=key=>historyOptions(JSON.parse(stored(key)||'{}'))
// Keep the old view onscreen while refreshing snapshots that lack map details.
const currentMap=data=>!data.owners||!!(data.roomInfo&&data.badges)
const currentOverview=data=>!data.account||Object.hasOwn(data.account,'badge')&&data.rooms.every(r=>r.powerStock!=null)
export async function saveOptions(user,s,opt){
  if(user.demo)return
  const key=user.profile.id+'.'+s
  const prev=preferences(key)
  if(opt.quotes!==prev.quotes){
    stopMarket()
    const data=cache.slot(key+'.quotes').data||await readQuotes(key,prev.quotes)||
      await snapshotStore(key+'.quotes','get')
    if(!opt.quotes||data)await writeQuotes(key,data,opt.quotes)
    await cache.drop(key+'.quotes')
  }
  if(opt.ledger!==prev.ledger){
    const prior=db.get(key)||await archive(key,'get')
    if(!opt.ledger)await archive(key,'delete')
    else if(prior){
      const next=compact(prior,s,Date.now(),opt.ledger)
      if(opt.ledger===-1||prev.ledger!==-1&&prev.ledger<opt.ledger){
        next.complete=false;next.page=1;next.at=0
      }
      await archive(key,'put',next)
    }
    db.delete(key)
    await cache.drop(key+'.market')
  }
  save(key,JSON.stringify(opt))
}

function viewOptions(user,shard,section,force,loaded){
  const key=user.profile.id+'.'+shard
  const config={...policy(user,force),loaded}
  const opt=preferences(key)
  if(user.demo)return config
  if(section==='overview')config.valid=currentOverview
  if(section==='conflicts')config.valid=currentMap
  // Upgrades may still have a fresh page snapshot but no dedicated archive.
  const legacy=config.persist?()=>snapshotStore(key+'.'+section,'get'):()=>undefined
  if(section==='quotes'&&opt.quotes){
    config.persist=false
    config.restore=async()=>{
      const saved=await readQuotes(key,opt.quotes)
      if(saved)return saved
      const old=await legacy()
      if(!old||auth!==user)return
      const data={...old,rows:old.rows.map(row=>trimQuote(row,opt.quotes))}
      if(data.rows.length){
        await writeQuotes(key,data,opt.quotes)
        await snapshotStore(key+'.quotes','delete')
      }
      return data
    }
  }
  if(section==='market'&&opt.ledger){
    config.persist=false
    config.restore=async()=>{
      const prior=await archive(key,'get')
      if(auth!==user)throw 'cancelled'
      if(!prior)return legacy()
      const saved=compact(prior,shard,Date.now(),opt.ledger)
      db.set(key,saved)
      // Legacy ledgers have no last-sync time. Show them while revalidating.
      return ledgerView({...saved,at:saved.at||0},shard,opt.ledger)
    }
  }
  return config
}

export async function localActivity(user,shard,snapshot,keys){
  const columns={}
  await Promise.all(keys.map(async metric=>{
    const key=user.profile.id+'.'+shard+'.activity.'+metric
    const col=cache.slots.get(key)?.data||(policy(user).persist?await snapshotStore(key,'get').catch(()=>null):null)
    if(col?.source===snapshot.at&&col.values)columns[metric]=col.values
  }))
  return columns
}

// Shares the gateway rate limit with every view. Finish at most the current
// column after navigating away, so returning to rankings reuses the result.
export async function readActivity(user,shard,snapshot,metric,retry){
  const key=user.profile.id+'.'+shard+'.activity.'+metric
  const valid=column=>column.source===snapshot.at
  const result=await cache.read(key,{...policy(user,retry),valid},
    ()=>scanActivity(gateway(user,shard),snapshot,metric))
  if(!valid(result))throw cache.slot(key).error||'incomplete'
  return result.values
}

// Reuse the rankings snapshot. Typing never sends a partial player name.
export async function playerDirectory(user,shard){
  if(user.demo)return ['Meridian','Borealis',...demo('conflicts',shard).owners.map(p=>p.name)]
  const key=user.profile.id+'.'+shard+'.conflicts'
  const data=await cache.read(key,viewOptions(user,shard,'conflicts',false),
    record=>load(record,user,shard,'conflicts',false)).catch(()=>cache.slot(key).data)
  if(auth!==user)return []
  return [...(data?.owners||[]).map(p=>p.name),...Object.keys(data?.badges||{})]
}

export function mountBoard(user,shard,page,notify){
  if(feed&&feed.shard!==shard)stopMarket()
  auth=user
  const key=user.profile.id+'.'+shard
  const section=page==='territories'?'conflicts':page
  const view=key+'.'+section
  const profileKey=user.profile.id+'.profile',rankKey=()=>user.profile.id+'.ranks.'+currentSeason()
  const showAccount=user.session!=null&&!user.demo&&(page==='overview'||page==='market')
  let alive=true,last,stocks
  const display=()=>{
    if(!alive||auth!==user)return
    const slot=cache.slot(view)
    const next={
      profile:cache.slot(profileKey).data,ranks:cache.slot(rankKey()).data,
      homes:page==='quotes'?(cache.slot(key+'.overview').data||cache.slot(key+'.overview').preview)?.rooms||stocks:null,
      snapshot:slot.data||slot.preview,busy:!!slot.pending,progress:slot.progress,error:slot.error
    }
    if(!last||Object.keys(next).some(k=>next[k]!==last[k]))notify(last=next)
  }
  const sync=force=>{
    if(!alive||auth!==user)return
    const slot=cache.slot(view)
    if(showAccount){
      const call=gateway(user,shard,force)
      call('me').then(display,display)
      if(page==='overview')cache.read(rankKey(),{...policy(user,force),loaded:display},
        ()=>standings(call,user.profile.name)).then(display,display)
    }
    if(!slot.pending){
      const config=viewOptions(user,shard,section,force,display)
      cache.read(view,config,record=>load(record,user,shard,section,force)).then(display,display)
    }
    display()
  }
  // Poll cheap in-memory progress only. Avoid re-entering the cache/restore
  // pipeline on every paint or visibility event while all snapshots are fresh.
  const watched=()=>[view,...(showAccount?[profileKey]:[]),...(showAccount&&page==='overview'?[rankKey()]:[])]
  const onVisible=()=>{
    if(document.hidden||!alive||auth!==user)return
    const now=Date.now(),ttl=(retention(user)||60)*60000
    if(watched().some(k=>{
      const r=cache.slots.get(k)
      return !r||!r.pending&&!(r.retry>now)&&(!r.data||now-r.data.at>=ttl)
    }))sync(false)
    else display()
  }
  const timer=setInterval(onVisible,1500)
  document.addEventListener('visibilitychange',onVisible)
  sync(false)
  // Opening the market on a new shard needs inventory, not every room's
  // history, terrain, ranking and remote-mining scan.
  async function showStocks(){
    const slot=cache.slot(key+'.overview')
    if(slot.data||slot.pending||user.demo)return
    if(policy(user).persist){
      const saved=await snapshotStore(key+'.overview','get').catch(()=>null)
      if(saved?.rooms){
        stocks=saved.rooms;display()
        if(Date.now()-saved.at<(retention(user)||60)*60000)return
      }
    }
    const active=()=>alive&&auth===user&&!slot.pending&&!slot.data
    if(!active())return
    const call=(kind,arg)=>reads.read(user,shard,kind,arg,{priority:0,active})
    const homes=(await call('overview'))?.shards?.[shard]?.rooms||[]
    const rows=[]
    await eachLimit(homes,2,async name=>{
      const {objects}=await call('objects',name)
      const {stock}=roomSnapshot(objects,user.profile.id,true)
      rows.push({name,home:true,stock})
      if(active()&&(rows.length===1||rows.length%4===0||rows.length===homes.length)){
        stocks=[...rows];display()
      }
    },active)
  }
  if(page==='quotes')showStocks().catch(()=>{})
  return {
    refresh:()=>sync(true),
    destroy(){
      alive=false
      clearInterval(timer)
      document.removeEventListener('visibilitychange',onVisible)
    }
  }
}
async function load(record,account,s,page,force,mapRead){
  const call=gateway(account,s,force)
  const progress=(n,total)=>{record.progress=num(n)+(total?' / '+num(total):'')}
  const key=account.profile.id+'.'+s
  if(account.demo)return demo(page,s)
  const scan=async target=>{const data=await sharedMap()(call,account.profile.id,(done,total)=>{
    progress(done,total)
    target.progress=record.progress
  })
    if(sharing?.account===account&&sharing.shard===s)publishRankings(account,s,data).catch(()=>{})
    return data
  }
  if(page==='conflicts')return scan(record)
  if(page==='quotes'){
    const result={...retainQuotes(await quoteIndex(call),record.data),force}
    const days=preferences(key).quotes
    if(days&&auth===account&&cache.slots.get(key+'.quotes')===record){
      await writeQuotes(key,result,days).catch(()=>{record.error='cacheError'})
    }
    return result
  }
  if(page==='overview'){
    const map=()=>mapRead||cache.read(key+'.conflicts',{...policy(account,force),valid:currentMap},scan)
    const result=await overview(call,{},map,progress,partial=>{
      if(!record.data&&partial.rooms.length)record.preview={...partial,preview:true}
    })
    if(auth===account)publishOverview(account,s,result).catch(()=>{})
    return result
  }
  const days=preferences(key).ledger
  if(!db.has(key))db.set(key,{rows:{},prices:{}})
  const ledger=db.get(key)
  const quotes=cache.slots.get(key+'.quotes')?.data
  // Refreshing the ledger should not consume a fresh market history allowance.
  const result=await market(call,ledger,progress,(retention(account)||60)*60000,days,quotes?.rows)
  if(days&&auth===account&&db.get(key)===ledger&&days===preferences(key).ledger){
    await archive(key,'put',compact(ledger,s,Date.now(),days)).catch(()=>{record.error='cacheError'})
  }
  return result
}

function publishOverview(user,shard,{at,tick,account,rooms,discoveryFailed,skipped}){
  const data={shard,at,tick,account,partial:!!(discoveryFailed||skipped?.length),
    rooms:rooms.map(({terrain,buildings,construction,...room})=>room)}
  return request('mcp_control',{action:'overview',session:user.session,shard,data})
}
export function shareScope(account,shard){
  sharing=account?{account,shard}:null
}
export function roomDirectory(user,shard){
  if(user!==auth)return {}
  const key=user.profile.id+'.'+shard
  const home=cache.slots.get(key+'.overview')
  return {overview:home?.data||home?.preview,map:cache.slots.get(key+'.conflicts')?.data}
}
export async function toolSnapshot(user,shard,page,force=false,mapRead){
  if(auth!==user)throw 'cancelled'
  const key=user.profile.id+'.'+shard+'.'+page
  const data=await cache.read(key,viewOptions(user,shard,page,force),record=>load(record,user,shard,page,force,mapRead))
  if(!data||auth!==user)throw 'cancelled'
  return page==='quotes'?latestQuotes(user,shard,data):data
}
export async function toolRanks(user,shard){
  return cache.read(user.profile.id+'.ranks.'+currentSeason(),policy(user),()=>standings(gateway(user,shard),user.profile.name))
}
async function publishRankings(user,shard,snapshot){
  const {rankings}=await import('./mcp-data.js')
  return request('mcp_control',{action:'rankings',session:user.session,shard,data:rankings(snapshot,user.profile.id,shard)})
}
export async function syncMcpOverview(user,shard,force){
  const key=user.profile.id+'.'+shard+'.overview'
  const data=await cache.read(key,viewOptions(user,shard,'overview',force),record=>load(record,user,shard,'overview',force))
  if(!data||auth!==user||!await publishOverview(user,shard,data))throw 'cacheError'
  await syncMcpRankings(user,shard,false)
  return data
}
export async function syncMcpRankings(user,shard,force){
  const map=await toolSnapshot(user,shard,'conflicts',force)
  if(!await publishRankings(user,shard,map))throw 'cacheError'
  return map
}

const {fetchBook,forgetBook,latestQuotes}=createBookCache((account,shard,arg)=>
  reads.read(account,shard,'orderbook',arg,{priority:2}))
export {fetchBook,forgetBook}
export function holdMarket(){
  const current=feed
  current?.hold(true)
  return ()=>current?.hold(false)
}
export function stopMarket(){
  feed?.stop()
  feed=null
}
// Price reads by an MCP client and by the market sampler populate the same
// per-account instrument archive. Do not persist transient order IDs.
async function storeQuote(user,shard,slot,kind,type,data,time){
  const parent=user.profile.id+'.'+shard,key=parent+'.quotes'
  if(!slot?.data||auth!==user||cache.slots.get(key)!==slot)return
  const days=preferences(parent).quotes
  const row=slot.data.rows.find(r=>r.type===type)
  if(!row)return
  const changed=mergeDetail(row,kind,data,time,days)
  slot.data={...slot.data,rows:slot.data.rows.map(r=>r===row?changed:r)}
  if(days)await writeQuotes(parent,slot.data,days,changed).catch(()=>{slot.error='cacheError'})
  else if(policy(user).persist)await snapshotStore(key,'put',slot.data).catch(()=>{slot.error='cacheError'})
  return changed
}
export async function readChartPrice(user,shard,type,active){
  const slot=cache.slots.get(user.profile.id+'.'+shard+'.quotes')
  const data=await terminalRead(user,shard,'price',type,false,active)
  if(!active())throw 'cancelled'
  const changed=await storeQuote(user,shard,slot,'price',type,data,Date.now())
  if(!changed)throw 'cancelled'
  return changed
}
export function followMarket(user,shard,priority){
  if(user.demo||auth!==user)return
  const key=user.profile.id+'.'+shard+'.quotes'
  const slot=cache.slot(key)
  if(!slot.data)return
  if(!feed||feed.slot!==slot){
    stopMarket()
    const quotaKey='quotas.'+user.profile.id
    const valid=()=>auth===user&&cache.slots.get(key)===slot
    const runner=createFeed({
      async read(kind,type,force){
        if(kind!=='orderbook')return gateway(user,shard,force)(kind,type)
        const book=await fetchBook(user,shard,type,force)
        if(book.warning)throw book.warning
        return book.data
      },
      get:()=>valid()&&{data:slot.data,busy:!!slot.pending,ttl:(retention(user)||60)*60000},
      due:JSON.parse(stored(quotaKey)||'{}'),
      saveDue:d=>save(quotaKey,JSON.stringify(d)),
      commit:(kind,type,data,time)=>storeQuote(user,shard,slot,kind,type,data,time)
    })
    feed={...runner,slot,shard}
  }
  feed.prioritize(priority)
  return feed
}
