// Aggregate numeric measurements only. Never retain errors, event contents,
// usernames, room names, URLs, tool arguments or return values.
export const logDays=[1,3,7,14,30]
export function metrics(){
  let draws=0,total=0,peak=0,tasks=0,blocked=0,errors=0,calls=0,failed=0
  let frames=0,buffer=0
  return {
    draw(ms){draws++;total+=ms;peak=Math.max(peak,ms)},
    room(size){frames++;buffer=Math.max(buffer,size)},
    task(ms){tasks++;blocked+=ms},
    error(){errors++},
    mcp(ok){calls++;if(!ok)failed++},
    sample(ms,w,h,dpr){
      return [ms,w,h,dpr*100,draws,draws?total/draws*100:0,peak*100,tasks,blocked,errors,calls,failed,frames,buffer]
        .map(n=>Math.round(Math.max(0,Math.min(n,0xffffffff))))
    }
  }
}
export function logSettings(level,days){
  return {enabled:level!=='off',debug:level==='debug',days}
}
export function logLevel(config){
  return !config?.enabled?'off':config.debug?'debug':'standard'
}

// Read counters only on debug view reports. Keep no reference to an
// unmounted renderer, and never pass texture contents or keys to the host.
const graphicsSources=new Set()
export function trackGraphics(read){
  graphicsSources.add(read)
  return ()=>graphicsSources.delete(read)
}
export function graphicsStats(){
  const counts=[0,0,0,0,0,0]
  for(const read of graphicsSources)read(counts)
  return counts.map(value=>Math.min(0xffffffff,Math.max(0,Math.round(value)||0)))
}
let batch,stop,sendView
let context={view:'login',mode:'standard'}
export function diagnosticView({signedIn,page,tool,settings,room,tick,mode}){
  const view=settings?'settings':!signedIn?'login':tool==='roomsWorld'&&room?(tick!=null?'replay':'room'):tool||page
  if(context.view===view&&context.mode===mode)return
  context={view,mode}
  sendView?.()
}
export const mapDraw=ms=>batch?.draw(ms)
export const roomDraw=size=>batch?.room(size)
export const mcpCall=ok=>batch?.mcp(ok)
export function monitor(enabled,invoke,debug=false){
  if(!enabled){stop?.();return}
  if(stop&&debug===!!sendView)return
  stop?.()
  function view(){
    const {memory}=performance
    const stats=[+document.hasFocus(),+document.hidden,document.querySelectorAll('canvas').length,
      Math.round((memory?.usedJSHeapSize||0)/1024),Math.round((memory?.totalJSHeapSize||0)/1024),
      Math.min(0xffffffff,Math.round(performance.now()))]
    invoke('diagnostics_view',{...context,stats,graphics:graphicsStats()}).catch(()=>{})
  }
  if(debug){
    sendView=view
    view()
    window.addEventListener('focus',view)
    window.addEventListener('blur',view)
  }
  let started=performance.now()
  batch=metrics()
  function flush(){
    const now=performance.now()
    const samples=batch.sample(now-started,innerWidth,innerHeight,devicePixelRatio)
    batch=metrics()
    started=now
    invoke('diagnostics_sample',{metrics:samples}).catch(()=>{})
  }
  function visibility(){
    sendView?.()
    if(document.hidden)flush()
    else started=performance.now()
  }
  const error=()=>batch?.error()
  let observer
  if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
    observer=new PerformanceObserver(list=>{
      for(const task of list.getEntries())batch?.task(task.duration)
    })
    observer.observe({type:'longtask'})
  }
  const timer=setInterval(()=>{if(!document.hidden){flush();sendView?.()}},15000)
  window.addEventListener('error',error)
  window.addEventListener('unhandledrejection',error)
  document.addEventListener('visibilitychange',visibility)
  stop=()=>{
    clearInterval(timer)
    observer?.disconnect()
    window.removeEventListener('error',error)
    window.removeEventListener('unhandledrejection',error)
    document.removeEventListener('visibilitychange',visibility)
    window.removeEventListener('focus',view)
    window.removeEventListener('blur',view)
    batch=stop=sendView=null
  }
}
