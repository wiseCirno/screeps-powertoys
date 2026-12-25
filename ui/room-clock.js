// The host renders the board. Pixi's default app, pointer and shared tickers
// otherwise keep scheduling separate callbacks at the monitor refresh rate.
// A paused frame, or a room on a second monitor, only needs a paint per change.
export function roomClock(fps,paint,host=window){
  const {document}=host
  let timer,raf,last,next,until=0,dirty=false,stopped=false
  const period=1000/fps
  const animated=()=>!document.hidden&&document.hasFocus()&&host.performance.now()<until
  function cancel(){
    host.clearTimeout(timer)
    host.cancelAnimationFrame(raf)
    timer=raf=undefined
  }
  function request(){
    timer=undefined
    raf=host.requestAnimationFrame(frame)
  }
  function frame(){
    raf=undefined
    if(stopped||document.hidden)return
    const now=host.performance.now()
    const moving=animated()
    const delta=last==null?period:Math.max(1,now-last)
    last=moving?now:undefined
    dirty=false
    paint(moving?Math.min(delta,250):0)
    if(moving&&!stopped&&raf==null){
      // Aim just before the next presentation without polling every vsync.
      next=Math.max(now,(next??now)+period)
      timer=host.setTimeout(request,Math.max(0,next-host.performance.now()-5))
    }else next=undefined
  }
  function invalidate(){
    if(stopped)return
    dirty=true
    if(!document.hidden&&raf==null&&timer==null)request()
  }
  function visibility(){
    cancel()
    last=next=undefined
    if(!document.hidden&&(dirty||until))invalidate()
  }
  host.addEventListener('blur',visibility)
  host.addEventListener('focus',visibility)
  document.addEventListener('visibilitychange',visibility)
  return {
    invalidate,
    update(paused){
      // Finish the longest movement, then sleep if the stream stalls.
      until=paused?0:host.performance.now()+2200
      invalidate()
    },
    dispose(){
      stopped=true
      cancel()
      host.removeEventListener('blur',visibility)
      host.removeEventListener('focus',visibility)
      document.removeEventListener('visibilitychange',visibility)
    }
  }
}
