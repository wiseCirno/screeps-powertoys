import {useEffect,useState} from 'react'
import {request,save,stored} from './app.js'
import {installTouchResize} from './touch-resize.js'

const rails='.rail,.sectionRail,.accountMenu'
const hoverZone=rails+',.sidebarToggle'
const openDelay=150,closeDelay=180
const inside=(node,selector)=>node?.closest?.(selector)

export function useSidebar(desktop,available){
  const [maximized,maximize]=useState(false)
  const [collapsed,collapse]=useState(()=>stored('small')==='1')
  const [peek,show]=useState(false)
  useEffect(()=>{
    if(desktop)return installTouchResize(request,desktop,maximize)
  },[desktop])
  function toggle(){
    save('small',collapsed?'0':'1')
    show(false)
    collapse(!collapsed)
  }
  useEffect(()=>{
    if(!available||!collapsed)return
    let opening,closing,edge=false,visible=false
    function cancelOpen(){clearTimeout(opening);opening=null}
    function open(){
      clearTimeout(closing)
      if(visible||opening)return
      opening=setTimeout(()=>{opening=null;visible=true;show(true)},openDelay)
    }
    function close(){
      cancelOpen();clearTimeout(closing)
      edge=visible=false
      show(false)
    }
    // Allow travel across the few pixels between the caption button and rail.
    function defer(){
      if(edge)return
      cancelOpen()
      if(!visible)return
      clearTimeout(closing)
      closing=setTimeout(()=>{
        if(!edge&&!document.querySelector('.accountMenu[data-state=open]')&&
          !(document.documentElement.dataset.keyboard&&inside(document.activeElement,rails)))close()
      },closeDelay)
    }
    function over(e){
      if(e.pointerType!=='mouse'||e.buttons)return
      if(inside(e.target,hoverZone))open()
    }
    function out(e){
      if(!e.relatedTarget){edge=false;defer();return}
      if(inside(e.target,hoverZone)&&!inside(e.relatedTarget,hoverZone))defer()
    }
    // No invisible hit target over the map or over the window resize border.
    function move(e){
      if(e.pointerType!=='mouse'||e.buttons)return
      const next=e.clientX<=1
      if(next===edge)return
      edge=next
      if(edge)open()
      else if(!inside(e.target,hoverZone))defer()
    }
    function focus(e){
      if(!inside(e.target,hoverZone))close()
    }
    function escape(e){
      if(e.key==='Escape'&&!e.defaultPrevented&&!document.querySelector('[role=dialog],[role=menu],[role=listbox]'))close()
    }
    window.addEventListener('pointerover',over)
    window.addEventListener('pointerout',out)
    window.addEventListener('pointerdown',cancelOpen,true)
    if(maximized)window.addEventListener('pointermove',move)
    window.addEventListener('blur',close)
    window.addEventListener('keydown',escape)
    window.addEventListener('focusin',focus)
    return ()=>{
      close()
      window.removeEventListener('pointerover',over)
      window.removeEventListener('pointerout',out)
      window.removeEventListener('pointerdown',cancelOpen,true)
      window.removeEventListener('pointermove',move)
      window.removeEventListener('blur',close)
      window.removeEventListener('keydown',escape)
      window.removeEventListener('focusin',focus)
    }
  },[available,collapsed,maximized])
  return {maximized,collapsed,peek,toggle:available?toggle:null}
}
