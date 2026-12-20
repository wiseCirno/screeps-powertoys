import {useEffect,useRef,useState} from 'react'
import {request,rateNotice} from './app.js'

let sequence=0
export function useLive(account,shard,name,paused,receive,rooms=null){
  // Keep one socket while the map pans. The native side only changes the
  // difference between the old and new room sets after authentication.
  const viewport=useRef(rooms),change=useRef(null)
  const map=rooms!==null
  useEffect(()=>{
    viewport.current=rooms
    if(rooms?.length)change.current?.(rooms)
  },[rooms])
  const latest=useRef()
  latest.current=receive
  const [state,status]=useState('linking'),[attempt,retry]=useState(0)
  const {demo,session}=account
  useEffect(()=>{
    if(state!=='limited')return
    const resume=e=>{if(session===e.detail)retry(i=>i+1)}
    window.addEventListener('screeps-resume',resume)
    return ()=>window.removeEventListener('screeps-resume',resume)
  },[state,session])
  useEffect(()=>{
    if(demo){status('demo');return}
    let timer,deadline,active=true,id,tries=0,channel
    function stop(){
      clearTimeout(timer);clearTimeout(deadline)
      if(channel)channel.onmessage=()=>{}
      if(id)request('live_close',{session,id}).catch(()=>{})
      change.current=null
      id=null
    }
    function connect(){
      if(!active||paused||document.hidden)return
      status('linking')
      const mine=id=++sequence
      function failed(error){
        if(!active||mine!==id)return
        stop()
        if(error==='limited')rateNotice(session)
        if(error==='network'&&tries<5){
          status('relink')
          timer=setTimeout(connect,2000*2**tries++)
        }else status(['denied','limited','streamLimit'].includes(error)?error:'network')
      }
      const Channel=window.__TAURI__?.core?.Channel
      if(!Channel)return failed('denied')
      channel=new Channel()
      let first=true
      channel.onmessage=packet=>{
        if(!active||mine!==id)return
        if(packet.error)return failed(packet.error)
        if(packet.state==='connected'){
          if(map){
            change.current=next=>request('live_rooms',{session,id:mine,rooms:next}).catch(failed)
            if(initial!==viewport.current&&viewport.current.length)change.current(viewport.current)
          }
          status(name?'linking':'streamLive')
          if(name)deadline=setTimeout(()=>failed('network'),20000)
        }
        if(packet.data){
          if(name){
            if(!packet.data.objects)return
            clearTimeout(deadline)
            deadline=setTimeout(()=>failed('network'),45000)
          }
          tries=0
          latest.current(packet.data,first)
          first=false
          status('streamLive')
        }
      }
      const initial=viewport.current
      request('live_open',{session,shard,name,rooms:initial,id,events:channel}).catch(failed)
    }
    function schedule(){
      stop()
      if(paused||document.hidden)status('streamPaused')
      else{status('linking');timer=setTimeout(connect,220)}
    }
    schedule()
    document.addEventListener('visibilitychange',schedule)
    return ()=>{active=false;stop();document.removeEventListener('visibilitychange',schedule)}
  },[session,shard,name,paused,demo,attempt,map])
  return {state,retry:()=>retry(i=>i+1)}
}
