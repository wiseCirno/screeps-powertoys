import {useEffect,useRef,useState} from 'react'
import {Trash2} from 'lucide-react'
import {Button} from './ui/button'
import {Dialog,DialogContent,DialogDescription,DialogTitle} from './ui/dialog'
import {request,desc} from '../app.js'
import {removalAction,sameTarget} from '../room-actions.js'
import {t} from '../i18n.js'

export function RemovalDialog({review,account,shard,room,objects,controller,canEdit,close,simulate}){
  const {key,target,name}=review
  const destroy=key==='roomDestroy'
  const [armed,arm]=useState(false),[status,set]=useState(''),[error,fail]=useState('')
  const cancel=useRef(null),lock=useRef(false)
  const current=objects.find(o=>sameTarget(o,target))
  const present=!!current
  const valid=canEdit&&present&&removalAction(current,controller,account.profile.id)===key
  const busy=status==='sending',sent=status==='sent'
  const disabled=!valid||!!status||!!error
  useEffect(()=>{
    if(!armed)return
    const timer=setTimeout(()=>arm(false),4000)
    const reset=()=>arm(false)
    window.addEventListener('blur',reset)
    return ()=>{clearTimeout(timer);window.removeEventListener('blur',reset)}
  },[armed])
  // The game acknowledges an intent before processing it. Wait for the live
  // frame to show its effect, never retry a destructive request on timeout.
  useEffect(()=>{
    if(!status&&!valid){fail('roomChanged');return}
    if(!sent)return
    if(canEdit&&!present){close();return}
    const timer=setTimeout(()=>fail('txUnknown'),12000)
    return ()=>clearTimeout(timer)
  },[status,sent,valid,canEdit,present,close])
  async function submit(){
    if(disabled||lock.current)return
    if(destroy&&!armed){arm(true);return}
    arm(false)
    lock.current=true
    set('sending')
    try{
      if(account.demo){simulate(current);close();return}
      const input={...target,confirmed:true}
      if(destroy)input.confirmation=room
      await request('room_remove',{session:account.session,shard,name:room,input})
      set('sent')
    }catch(e){
      set('')
      fail(['roomChanged','roomHostile','denied','limited','incomplete','invalid'].includes(e)?e:'txUnknown')
    }finally{lock.current=false}
  }
  const issue=error||(!valid&&!status?'roomChanged':'')
  const structure=target.structureType||target.kind
  return <Dialog open onOpenChange={open=>{if(!open&&!lock.current)close()}}>
    <DialogContent className="roomDialog removalDialog" showCloseButton={!busy}
      onOpenAutoFocus={e=>{e.preventDefault();cancel.current?.focus()}}>
      <DialogTitle>{t(key)}</DialogTitle>
      <DialogDescription>{account.demo?t('demo'):account.profile.name} · {shard} · {room} · ({target.x}, {target.y})</DialogDescription>
      <div className="removeTarget"><Trash2 size={17}/>
        {structure!=='flag'&&<b>{t('build_'+structure)}</b>}
        {name&&<bdi>{name}</bdi>}
      </div>
      <p>{t(destroy?'roomDestroyWarning':'roomRemoveWarning')}</p>
      {issue?<p role="alert">{issue.startsWith('room')||issue==='txUnknown'?t(issue):desc(issue)}</p>:
        sent&&<p role="status">{t('roomAwaitRemoval')}</p>}
      <div className="placementActions">
        <Button type="button" ref={cancel} variant="ghost" disabled={busy} onClick={close}>
          {t(sent||issue?'close':'roomCancel')}
        </Button>
        <Button type="button" disabled={disabled} className="confirmRemoval" data-armed={armed}
          onBlur={()=>arm(false)} onKeyDown={e=>{if(e.repeat)e.preventDefault()}} onClick={submit}>
          {busy?t('loading'):t(armed?'roomConfirmAgain':key)}
        </Button>
      </div>
    </DialogContent>
  </Dialog>
}
