// A room is one map unit. At 100% the entire room and all four navigation
// strips fit on the shorter axis. The longer axis remains available for pans.
// Round the displayed crop up, never allocate for the entire zoomed world.
export const roomResolution=(width,dpr)=>Math.max(1024,Math.min(2304,Math.ceil(width*dpr/128)*128))
export const roomCenter=()=>({x:.5,y:.5,scale:1})
export function roomViewport(width,height){
  const side=Math.min(width,height)
  const unit=Math.max(1,Math.min(side/1.28,side-80))
  return {w:width/unit,h:height/unit,unit}
}
export function limitRoom({x,y,scale},size){
  scale=Math.min(5,Math.max(.4,scale))
  // Permit open space beyond the edges, but keep some map within reach.
  const edge=(n,span)=>{
    const visible=span/scale
    const min=Math.min(.5,visible*.25)-visible/2
    return Math.max(min,Math.min(1-min,n))
  }
  return {x:edge(x,size.w),y:edge(y,size.h),scale}
}
export function roomLayout({x,y,scale},{unit,w,h}){
  const side=scale*unit
  const left=w*unit/2-x*side,top=h*unit/2-y*side
  const span=Math.min(side,Math.max(w,h)*unit)
  const offset=start=>Math.max(0,Math.min(side-span,-start))
  return {side,left,top,span,dx:offset(left),dy:offset(top)}
}
// Texture coordinates are fractions of the room. Reuse the padded texture
// across pans and small scale changes. Only reframe for coverage or detail.
export function roomCrop({side,span,dx,dy},previous){
  const visible=span/side,left=dx/side,top=dy/side
  const covers=(start,origin)=>start>=origin-1e-7&&start+visible<=origin+previous.width+1e-7
  // Bound the extra area carried across zoom steps. An oversized crop
  // allocates a larger color buffer and matching multisample attachments.
  if(previous&&previous.width<=visible*1.28&&covers(left,previous.x)&&covers(top,previous.y))return previous
  const width=Math.min(1,visible*1.2)
  const origin=start=>Math.max(0,Math.min(1-width,start-(width-visible)/2))
  return {x:origin(left),y:origin(top),width}
}
export function project(view,p,size){
  return {x:view.x+(p.x-size.w/2)/view.scale,y:view.y+(p.y-size.h/2)/view.scale}
}
export function zoomAround(view,p,factor,size,limit){
  const scale=limit({...view,scale:view.scale*factor}).scale
  const delta=1/view.scale-1/scale
  return limit({x:view.x+(p.x-size.w/2)*delta,y:view.y+(p.y-size.h/2)*delta,scale})
}
// Interpolate the visible span so the point under the cursor stays fixed
// throughout the transition, including when a second scroll retargets it.
export function interpolate(a,b,t){
  if(t>=1)return b
  const k=1-(1-t)**3
  const blend=(x,y)=>x+(y-x)*k
  return {x:blend(a.x,b.x),y:blend(a.y,b.y),scale:1/blend(1/a.scale,1/b.scale)}
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const middle=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
const reduced=()=>document.documentElement.dataset.motion==='off'||matchMedia('(prefers-reduced-motion: reduce)').matches

export function bindCamera(surface,{size,view,limit,update,reset,tap,highlight,stroke,step=1,wheelRate=.002}){
  const pointers=new Map()
  let bounds,press,brush,raf,target,origin,cursor=null,started,lastPaint,blockClick=false
  function hover(p){
    cursor=p
    highlight?.(p)
  }
  const center=()=>({x:size().w/2,y:size().h/2})
  function locate(e){
    const r=bounds??surface.getBoundingClientRect()
    return {x:(e.clientX-r.left)*size().w/r.width,y:(e.clientY-r.top)*size().h/r.height}
  }
  function stop(){
    bounds=null
    cancelAnimationFrame(raf)
    raf=target=lastPaint=null
  }
  function frame(now){
    // Continuous trackpad events may retarget the zoom before every paint.
    // Still advance each frame, without resetting to a zero-length step.
    const t=Math.max(0,(now-started)/210)
    lastPaint=now
    update(interpolate(origin,target,t))
    highlight?.(cursor)
    if(t<1)raf=requestAnimationFrame(frame)
    else raf=target=lastPaint=null
  }
  function animate(next,p){
    if(reduced()){stop();update(next);hover(p);return}
    origin=view()
    cursor=p
    target=next
    started=lastPaint??performance.now()
    if(raf==null)raf=requestAnimationFrame(frame)
  }
  function scale(factor,p=center()){
    if(view())animate(zoomAround(target||view(),p,factor,size(),limit),p)
  }
  function wheel(e){
    e.preventDefault()
    if(!view()||pointers.size)return
    const dy=Math.max(-240,Math.min(240,e.deltaY*(e.deltaMode?18:1)))
    scale(Math.exp(-dy*wheelRate),locate(e))
  }
  function down(e){
    const button=e.target.closest('button')
    const middleButton=e.button===1&&e.pointerType==='mouse'
    if((e.button!==0&&!middleButton)||!view()||(button&&!button.classList.contains('neighbor')))return
    // Suppress Windows autoscroll and never turn a middle-button pan into a tap.
    if(middleButton)e.preventDefault()
    stop()
    bounds=surface.getBoundingClientRect()
    const capture=button||surface
    capture.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,locate(e))
    blockClick=middleButton||pointers.size>1
    press=blockClick?null:{x:e.clientX,y:e.clientY,button}
    // Only primary drags on a paintable cell draw. Middle-button pans,
    // navigation buttons and two-finger gestures still use the camera.
    brush=press&&!button?stroke?.(locate(e)):null
  }
  function pan(v,dx,dy){
    update(limit({...v,x:v.x-dx/v.scale,y:v.y-dy/v.scale}))
  }
  function move(e){
    const old=pointers.get(e.pointerId)
    if(!view()||(!old&&!highlight))return
    const p=locate(e)
    if(!old)return hover(e.pointerType==='touch'?null:p)
    if(press&&dist(press,{x:e.clientX,y:e.clientY})<5)return
    press=null
    hover(null)
    pointers.set(e.pointerId,p)
    if(brush)brush(p)
    else if(pointers.size===1)pan(view(),p.x-old.x,p.y-old.y)
    else{
      const other=[...pointers.values()].find(a=>a!==p)
      const a=middle(other,old),b=middle(other,p)
      const ratio=dist(other,p)/Math.max(1e-6,dist(other,old))
      pan(zoomAround(view(),a,ratio,size(),limit),b.x-a.x,b.y-a.y)
    }
  }
  function end(e){
    if(!pointers.delete(e.pointerId))return
    const clicked=e.type==='pointerup'&&press&&dist(press,{x:e.clientX,y:e.clientY})<5
    blockClick=!clicked
    const onButton=press?.button
    if(brush&&!clicked&&e.type==='pointerup')brush(locate(e))
    brush=null
    press=null
    if(!pointers.size)bounds=null
    if(clicked&&!onButton)tap(locate(e))
    if(!pointers.size&&e.type==='pointerup'&&e.pointerType==='mouse'&&view()){
      const p=locate(e)
      hover(p.x>=0&&p.x<size().w&&p.y>=0&&p.y<size().h?p:null)
    }
  }
  // Keep native button activation (including keyboard and touch). Only
  // suppress clicks synthesized at the end of a pan or pinch.
  function guardClick(e){
    if(blockClick&&e.detail>0){e.preventDefault();e.stopPropagation()}
  }
  function home(){animate(reset(),null)}
  function keyboard(e){
    if(e.target!==surface||!view())return
    const offsets={ArrowUp:[0,1],ArrowDown:[0,-1],ArrowLeft:[1,0],ArrowRight:[-1,0]}
    const pair=offsets[e.key]
    if(pair){
      stop()
      pan(view(),pair[0]*step*view().scale,pair[1]*step*view().scale)
    }else if(e.key==='Enter'){
      if(target){update(target);stop()}
      tap(center())
    }else if(e.key==='Home')home()
    else if(['+','=','-'].includes(e.key))scale(e.key==='-' ? .8 : 1.25)
    else return
    highlight?.(center());e.stopPropagation();e.preventDefault()
  }
  function preventMiddle(e){if(e.button===1)e.preventDefault()}
  const events={pointerdown:down,pointermove:move,pointerup:end,pointercancel:end,lostpointercapture:end,pointerleave:()=>hover(null),
    contextmenu:e=>e.preventDefault(),mousedown:preventMiddle,auxclick:preventMiddle,wheel,keydown:keyboard}
  surface.addEventListener('click',guardClick,true)
  for(const [key,f] of Object.entries(events))surface.addEventListener(key,f,{passive:false})
  return {scale,stop,home,clearHover:()=>hover(null),dispose(){
    stop()
    surface.removeEventListener('click',guardClick,true)
    for(const [key,f] of Object.entries(events))surface.removeEventListener(key,f)
  }}
}
