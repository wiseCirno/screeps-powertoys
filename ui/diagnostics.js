// Aggregate numeric measurements only. Never retain errors, event contents,
// usernames, room names, URLs, tool arguments or return values.
export const logDays=[1,3,7,14,30]
export function metrics(){
  let draws=0,total=0,peak=0,tasks=0,blocked=0,errors=0,calls=0,failed=0
  return {
    draw(ms){draws++;total+=ms;peak=Math.max(peak,ms)},
    task(ms){tasks++;blocked+=ms},
    error(){errors++},
    mcp(ok){calls++;if(!ok)failed++},
    sample(ms,w,h,dpr){
      return [ms,w,h,dpr*100,draws,draws?total/draws*100:0,peak*100,tasks,blocked,errors,calls,failed]
        .map(n=>Math.round(Math.max(0,Math.min(n,0xffffffff))))
    }
  }
}
let batch,stop
export const mapDraw=ms=>batch?.draw(ms)
export const mcpCall=ok=>batch?.mcp(ok)
export function monitor(enabled,invoke){
  if(!enabled){stop?.();return}
  if(stop)return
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
  const timer=setInterval(()=>{if(!document.hidden)flush()},15000)
  window.addEventListener('error',error)
  window.addEventListener('unhandledrejection',error)
  document.addEventListener('visibilitychange',visibility)
  stop=()=>{
    clearInterval(timer)
    observer?.disconnect()
    window.removeEventListener('error',error)
    window.removeEventListener('unhandledrejection',error)
    document.removeEventListener('visibilitychange',visibility)
    batch=stop=null
  }
}
