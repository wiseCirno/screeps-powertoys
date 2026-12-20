import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {TimerReset,ArrowUpRight} from 'lucide-react'
import {Dialog,DialogContent,DialogTitle} from './ui/dialog'
import {Button} from './ui/button'
import {request,desc,quotaRestored,hadLimit} from '../app.js'
import {t} from '../i18n.js'

export function RateNotice({session,automatic}){
  const frame=useRef(null),prompted=useRef(false),generation=useRef(0)
  const [hidden,hide]=useState(document.hidden)
  useEffect(()=>{
    const visibility=()=>hide(document.hidden)
    document.addEventListener('visibilitychange',visibility)
    return ()=>document.removeEventListener('visibilitychange',visibility)
  },[])
  const [until,setUntil]=useState(0),[open,show]=useState(false)
  const [url,setUrl]=useState(''),[error,report]=useState('')
  useEffect(()=>{
    let active=true,timer
    function notice(e){
      if(e.detail!==session)return
      setUntil(Date.now()+60000)
      clearTimeout(timer)
      const current=generation.current
      timer=setTimeout(()=>request('rate_remaining',{session}).then(seconds=>{
        if(active&&current===generation.current&&seconds>0)setUntil(Date.now()+seconds*1000)
      }).catch(()=>{}),100)
    }
    window.addEventListener('screeps-limit',notice)
    if(hadLimit(session))notice({detail:session})
    return ()=>{active=false;clearTimeout(timer);window.removeEventListener('screeps-limit',notice)}
  },[session])
  useEffect(()=>{
    if(!until)return
    const timer=setTimeout(()=>setUntil(0),Math.max(until-Date.now(),0))
    return ()=>clearTimeout(timer)
  },[until])
  useEffect(()=>{
    if(!until){prompted.current=false;return}
    if(!automatic||prompted.current||open||hidden)return
    // A burst of failed reads, or dismissing this prompt, must not reopen it.
    const timer=setTimeout(()=>{
      if(!prompted.current&&!document.hidden&&!document.querySelector('[role="dialog"]'))launch()
    },250)
    return ()=>clearTimeout(timer)
  },[until,automatic,open,hidden])
  useLayoutEffect(()=>{
    if(!open||!url)return
    function receive(e){
      if(e.origin!=='https://screeps.com'||!frame.current||e.source!==frame.current.contentWindow||e.data!=='screepsTokenSuccess')return
      if(prompted.current==='pending')return
      prompted.current='pending'
      generation.current++
      request('rate_success',{session}).then(()=>{
        setUntil(0);show(false);setUrl('');quotaRestored(session)
      },err=>{prompted.current=true;report(desc(err))})
    }
    window.addEventListener('message',receive)
    return ()=>window.removeEventListener('message',receive)
  },[open,url,session])
  async function launch(){
    prompted.current=true
    report('');show(true)
    try{
      const path=await request('rate_window',{session})
      if(!/^https:\/\/screeps\.com\/a\/#!\/account\/auth-tokens\/noratelimit\?token=[0-9a-f]{8}$/i.test(path))throw 'invalid'
      setUrl(path)
    }catch(err){report(desc(err))}
  }
  if(!until&&!open)return null
  return <Dialog open={open} onOpenChange={v=>{show(v);if(!v)setUrl('')}}>
    <Button variant="ghost" className="limitHint" aria-label={t('liftLimit')} onClick={launch}>
      <TimerReset/><span>{t('liftLimit')}</span>
    </Button>
    <DialogContent className="limitDialog" aria-describedby={undefined}>
      <DialogTitle>{t('liftLimit')}</DialogTitle>
      <p>{t('limitHelp')}</p>
      {error&&<p role="alert">{error}</p>}
      {url&&<iframe title={t('liftLimit')} src={url} ref={frame} referrerPolicy="no-referrer" sandbox="allow-scripts allow-same-origin allow-forms"/>}
      <a href="https://screeps.com/a/#!/account/auth-tokens" target="_blank" rel="noreferrer">Screeps · Auth Tokens <ArrowUpRight size={14}/></a>
    </DialogContent>
  </Dialog>
}
