import {useEffect,useState} from 'react'
import {request,shareScope} from '../app.js'
import {t} from '../i18n.js'
import {Button} from './ui/button'
import {Dialog,DialogContent,DialogTitle,DialogDescription,DialogFooter} from './ui/dialog'
import {Review} from './terminal.jsx'
import {mcpCall} from '../diagnostics.js'
import {executeTool} from '../mcp-live.js'

export default function McpBridge({user,shard}){
  const [review,set]=useState(null)
  useEffect(()=>{
    let mounted=true,current,release
    const call=(action,data)=>request('mcp_control',{action,data,session:user.session,shard})
    const active=()=>mounted&&!!current
    function stop(){
      current=null
      release?.(false)
      release=null
      shareScope(null)
    }
    async function attach(){
      stop()
      const info=await call('status')
      if(!mounted||!info.enabled||info.shard!==shard)return
      shareScope(user,shard)
      if(!info.live)return
      const channel=new window.__TAURI__.core.Channel()
      current=channel
      channel.onmessage=async({id,params,shard:target})=>{
        const valid=()=>active()&&current===channel&&shard===target
        if(!valid())return
        const approve=data=>new Promise(resolve=>{
          if(!valid()||release||document.querySelector('[role=dialog]')){resolve(false);return}
          const timer=setTimeout(()=>settle(false),45000)
          function settle(ok){
            clearTimeout(timer)
            release=null
            if(mounted)set(null)
            resolve(ok)
          }
          release=settle
          set({...data,settle})
          const appWindow=window.__TAURI__.window.getCurrentWindow()
          appWindow.show().then(()=>appWindow.unminimize?.()).catch(()=>{})
        })
        const verify=()=>call('verify',{id})
        let reply
        try{
          const result=await executeTool({id,user,shard,approve,verify,active:valid},params.name,params.arguments||{})
          reply={id,result:{shard,...result}}
        }catch(e){
          let error=typeof e==='string'?e:'Desktop operation failed'
          if(e==='limited'&&valid()){
            const seconds=await request('rate_remaining',{session:user.session}).catch(()=>0)
            if(seconds>0)error='limited. Screeps API cooldown up to '+(seconds+1)+'s. Wait before another read.'
          }
          reply={id,error}
        }
        if(valid()){
          try{await call('answer',reply);mcpCall(!reply.error)}
          catch{mcpCall(false)}
        }
      }
      await request('mcp_listen',{session:user.session,shard,channel})
    }
    const connect=()=>attach().catch(()=>{if(mounted)stop()})
    connect()
    window.addEventListener('mcpChanged',connect)
    return ()=>{
      mounted=false
      if(current)call('disconnect').catch(()=>{})
      stop()
      window.removeEventListener('mcpChanged',connect)
    }
  },[user,shard])
  if(!review)return null
  const close=()=>review.settle(false)
  const accept=()=>review.settle(true)
  if(review.ticket)return <Review agent ticket={review.ticket} shard={shard} submit={accept} close={close}/>
  return <Dialog open onOpenChange={open=>{if(!open)close()}}>
    <DialogContent aria-modal="true" showCloseButton={false}>
      <DialogTitle>MCP · {t('send')} → {review.peer}</DialogTitle>
      <DialogDescription>{t('mcpConfirm')}</DialogDescription>
      <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'45vh',overflow:'auto'}}>{review.text}</pre>
      <DialogFooter><Button variant="ghost" onClick={close}>{t('back')}</Button>
        <Button onClick={accept}>{t('send')}</Button></DialogFooter>
    </DialogContent>
  </Dialog>
}
