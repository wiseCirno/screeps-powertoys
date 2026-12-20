import {trimQuote} from './archive.js'
import {orderBook,marketHistory} from './quotes.js'

export const minute=60000
const day=1440*minute
const streams={orderbook:'bookAt',price:'historyAt'}

// Full order IDs stay in memory, scoped to a signed-in account and shard.
// No cached row authorizes a deal. Both native checks always request the live book.
export function createBookCache(read,clock=Date.now){
  const accounts=new WeakMap()
  const forgetBook=(account,shard,type)=>accounts.get(account)?.delete(shard+'.'+type)
  function fetchBook(account,shard,type,force=false){
    if(!accounts.has(account))accounts.set(account,new Map())
    const map=accounts.get(account),key=shard+'.'+type,old=map.get(key)
    if(old?.pending)return old.pending
    if(!force&&old&&clock()-old.at<30000)return Promise.resolve(old)
    const pending=Promise.resolve().then(()=>read(account,shard,type)).then(data=>{
      const book={data,at:clock()}
      if(map.get(key)?.pending===pending)map.set(key,book)
      return book
    },error=>{
      if(map.get(key)?.pending===pending){
        if(old)map.set(key,old)
        else map.delete(key)
      }
      if(old&&clock()-old.at<60*minute&&['limited','network'].includes(error))return {...old,warning:error}
      throw error
    })
    map.set(key,{pending})
    return pending
  }
  // MCP and the trading desk can read depth before the background feed runs.
  // Reuse the newer snapshot without persisting order IDs or adding extra samples.
  function latestQuotes(account,shard,index){
    const books=accounts.get(account)
    if(!books)return index
    const now=clock()
    return {...index,rows:index.rows.map(row=>{
      const book=books.get(shard+'.'+row.type)
      if(!Array.isArray(book?.data?.list)||book.at<=(row.bookAt||0)||now-book.at>=60*minute)return row
      const list=book.data.list.filter(o=>o.active!==false&&(!o.user||o.user!==account.profile?.id))
      return mergeDetail(row,'orderbook',{list},book.at,-1)
    })}
  }
  return {fetchBook,forgetBook,latestQuotes}
}

// Each resource can outlive a catalog refresh. Keep the queue across restarts
// by deriving missing work from saved timestamps, not from page numbers.
export function retainQuotes(index,previous){
  const saved=new Map(previous?.rows.map(row=>[row.type,row])||[])
  return {...index,rows:index.rows.map(r=>{
    const old=saved.get(r.type)
    if(!old)return r
    return {...old,...r,
      bookAt:old.bookAt??(old.buyCount!=null?previous.at:0),
      historyAt:old.historyAt??(old.history?.length?previous.at:0)}
  })}
}
export function nextTask(snapshot,{ttl,priority=[],due={},blocked={},now=Date.now()}){
  let job=null
  for(const [kind,field] of Object.entries(streams)){
    for(const row of snapshot.rows){
      const present=kind==='orderbook'?row.buyCount!=null:row.history!=null
      const time=row[field]??(present?snapshot.at:0)
      const urgent=snapshot.force&&priority.includes(row.type)&&time<snapshot.at
      if(time&&!urgent&&now-time<ttl)continue
      const when=Math.max(now,due[kind]||0,blocked[kind+':'+row.type]||0)
      const position=priority.indexOf(row.type)
      // Empty books take precedence over periodic rescans, even across an hour boundary.
      const tier=!time?0:urgent?1:2
      // Once populated, refresh the oldest quotes first so the first page
      // cannot consume every quota window on a short cache lifetime.
      const score=tier===2?20000:tier*10000+(position<0?1000:position)
      if(!job||when<job.when||when===job.when&&(score<job.score||score===job.score&&time<job.time)){
        job={kind,type:row.type,when,score,time,force:!!urgent}
      }
    }
  }
  return job
}
export function nextAllowance(quota,now,burst,kind){
  const reset=(quota?.reset||0)*1000
  if(!Number.isFinite(quota?.remaining)||reset<=now||reset>now+day)return now+(burst?1600:75000)
  // Manual deals read the book for both preview and final validation.
  const reserve=kind==='orderbook'?12:3
  if(quota.remaining<=reserve)return reset+2000
  const delay=(reset-now)/(quota.remaining-reserve)
  return now+(burst&&quota.remaining>10?1600:Math.max(2000,Math.ceil(delay)))
}
export function mergeDetail(row,kind,data,now,daysToKeep=0){
  if(kind==='orderbook'){
    const book=orderBook(data.list)
    const samples=[...(row.samples||[])]
    if(book.bid!=null&&book.ask!=null){
      const value=(book.bid+book.ask)/2
      samples.push([now,value])
    }
    return trimQuote({...row,...book,bookAt:now,samples},daysToKeep,now)
  }
  const days=new Map((row.history||[]).map(p=>[p.date,p]))
  for(const p of marketHistory(data.stats).history)days.set(p.date,p)
  const history=trimQuote({history:[...days.values()].sort((a,b)=>a.date.localeCompare(b.date))},daysToKeep,now).history
  const summary=marketHistory(history.map(p=>({...p,avgPrice:p.price})))
  return {...row,...summary,history,historyAt:now}
}

export function createFeed({read,commit,get,clock=Date.now,schedule=setTimeout,unschedule=clearTimeout,due={},saveDue=()=>{}}){
  const blocked={},count={orderbook:0,price:0}
  let timer,active=false,dead=false,held=false
  const state={paused:false,priority:[],waiting:0,error:''}
  function wake(delay=0){
    unschedule(timer)
    if(!dead&&!active&&!held&&!state.paused)timer=schedule(run,delay)
  }
  async function run(){
    if(dead||active||held||state.paused)return
    const current=get()
    if(!current)return
    if(current.busy){wake(2000);return}
    const task=nextTask(current.data,{priority:state.priority,due,blocked,ttl:current.ttl,now:clock()})
    state.waiting=task?.when||0
    if(!task){state.error='';return}
    if(task.when>clock()){wake(task.when-clock()+5);return}
    active=true
    const {kind,type}=task
    try{
      const data=await read(kind,type,task.force)
      if(dead)return
      due[kind]=nextAllowance(data.quota,clock(),++count[kind]<8,kind)
      saveDue(due)
      await commit(kind,type,data,clock())
      state.error=''
    }catch(e){
      if(dead||e==='cancelled')return
      state.error=e?.message||String(e)
      const now=clock()
      if(e==='denied'){state.paused=true}
      else if(e==='limited'||e==='network'){
        due[kind]=now+minute
        if(e==='network')due.price=due.orderbook=now+minute
        saveDue(due)
      }else blocked[kind+':'+type]=now+5*minute
    }finally{active=false;wake(850)}
  }
  function resumeAfterLimit(){
    if(dead||state.error!=='limited')return
    due.price=due.orderbook=0
    saveDue(due)
    state.error=''
    wake(850)
  }
  return {state,resumeAfterLimit,hold(flag){held=flag;wake()},prioritize(types){state.priority=types;wake()},pause(flag){state.paused=flag;wake()},stop(){dead=true;unschedule(timer)}}
}
