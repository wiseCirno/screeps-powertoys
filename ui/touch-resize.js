// Keep touch resizing independent of mouse hit testing and scrollbars.
// screen coordinates stay stable as the window's top/left edge moves.
export function resizeEdge(x,y,width,height){
  const edge=15,corner=30
  if(Math.min(x,y,width-x,height-y)>edge)return ''
  return (y<corner?'n':y>height-corner?'s':'')+(x<corner?'w':x>width-corner?'e':'')
}

export function installTouchResize(invoke,desktop,onMaximize){
  let maximized=false
  const check=()=>desktop.isMaximized().then(value=>{maximized=value;onMaximize?.(value)}).catch(()=>{})
  window.addEventListener('resize',check)
  check()
  let drag,raf=0,pending=false
  const find=e=>drag&&Array.from(e.changedTouches).find(t=>t.identifier===drag.id)
  function begin(e){
    if(e.touches.length!==1){cancel();return}
    if(maximized)return
    const t=e.touches[0]
    const edge=resizeEdge(t.clientX,t.clientY,innerWidth,innerHeight)
    if(!edge)return
    // Chromium can retarget a contact in the gutter to a nearby sidebar button.
    const hit=document.elementFromPoint(t.clientX,t.clientY)
    if(hit?.closest('button,a,input,textarea,select,[role=combobox],.frame')&&!hit.matches('.resizeTop'))return
    // Do not swallow a normal tap or reserve a permanent invisible overlay.
    drag={edge,id:t.identifier,x:t.screenX,y:t.screenY,first:true}
    document.addEventListener('touchmove',move,{passive:false})
  }
  async function flush(){
    raf=0
    if(!drag?.delta||pending)return
    const current=drag
    const {edge,first,delta}=current
    current.first=false
    current.delta=null
    pending=true
    try{await invoke('touch_resize',{edge,first,delta})}
    catch{if(drag===current)drag=null}
    finally{
      pending=false
      if(drag?.delta&&!raf)raf=requestAnimationFrame(flush)
    }
  }
  function move(e){
    if(e.touches.length!==1){drag=null;return}
    const t=find(e)
    if(!t)return
    if(e.cancelable)e.preventDefault()
    drag.delta=[t.screenX-drag.x,t.screenY-drag.y]
    if(!raf&&!pending)raf=requestAnimationFrame(flush)
  }
  function cancel(){
    drag=null;cancelAnimationFrame(raf);raf=0
    document.removeEventListener('touchmove',move)
  }
  function finish(e){
    if(e.type==='touchcancel')return cancel()
    if(find(e))drag.id=null
    if(drag?.id==null)document.removeEventListener('touchmove',move)
  }
  document.addEventListener('touchstart',begin,{passive:true})
  document.addEventListener('touchend',finish)
  document.addEventListener('touchcancel',finish)
  return ()=>{
    cancel()
    window.removeEventListener('resize',check)
    document.removeEventListener('touchstart',begin)
    document.removeEventListener('touchend',finish)
    document.removeEventListener('touchcancel',finish)
  }
}
