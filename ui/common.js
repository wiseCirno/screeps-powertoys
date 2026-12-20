import {t} from './i18n.js'
export const $=id=>document.getElementById(id)
export const num=(n,d=0)=>n==null?'—':n.toLocaleString(document.documentElement.lang,{maximumFractionDigits:d})
export const stamp=(time,short=false)=>new Intl.DateTimeFormat(document.documentElement.lang,{hourCycle:'h23',
  ...(short?{}:{month:'2-digit',day:'2-digit'}),hour:'2-digit',minute:'2-digit'}).format(time)
export function put(parent,tag,value,cls){
  const n=document.createElement(tag)
  if(value!=null)n.textContent=value
  if(cls)n.className=cls
  parent.append(n)
  return n
}
export function roomButton(parent,name,tick,label=name,cls='roomRef'){
  const button=put(parent,'button',label,cls)
  button.type='button'
  button.dataset.openRoom=name
  if(tick)button.dataset.tick=tick
  button.setAttribute('aria-label',(tick?t('replay'):t('live'))+' '+name+(tick?' · Tick #'+tick:''))
  return button
}
