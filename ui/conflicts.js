import {addBadge} from './badge.js'
import {point,world,nearest,unit} from './world.js'
import {involvedRooms} from './data.js'
import {$,put,num,stamp,roomButton} from './common.js'
import {t} from './i18n.js'
export function mount(_shard,_date,_side,setPage){
const colors=['#653327','#89402e','#bd5130','#ec7138','#ffb45d']
const size=12
let data,results=[],page=0,focus,spots,lookup,mode='all',involved
function replay(parent,r,detail=false){
 if(!Number.isSafeInteger(r.last)||r.last<=0){
   if(!detail)parent.textContent='—'
   return
 }
 // The elapsed time is relative to the snapshot. Link to the original event tick.
 const elapsed=data.tick-r.last
 const label=detail?t('replay')+' · T '+num(r.last):elapsed>0?num(elapsed)+' '+t('ago'):t('interval')
 const a=roomButton(parent,r.room,r.last,label,'replay')
 a.setAttribute('aria-label',a.getAttribute('aria-label')+', '+label)
}
function drawMap(){
 const c=$('heat'),ctx=world(c,data)
 lookup=new Map()
 for(const r of results){
   const [x,y]=point(r.room,data)
   lookup.set(x+','+y,r)
   const i=Math.min(4,Math.max(0,Math.floor(Math.log10(r.damage))-2))
   ctx.fillStyle=colors[i]
   const b=i>=3?2:0
   ctx.fillRect(x*unit-b,y*unit-b,unit+2*b,unit+2*b)
 }
 ctx.strokeStyle='#65f2d4';ctx.lineWidth=2
 for(const r of involved){
   if(!lookup.has(point(r.room,data).join(',')))continue
   const [x,y]=point(r.room,data)
   ctx.strokeRect(x*unit-4,y*unit-4,unit+8,unit+8)
 }
 spots=ctx.getImageData(0,0,c.width,c.height)
}
function show(r){
 focus=r
 const canvas=$('heat'),ctx=canvas.getContext('2d')
 ctx.putImageData(spots,0,0)
 const target=$('focus')
 target.replaceChildren()
 for(const tr of $('ranking').children)tr.classList.toggle('selected',tr.dataset.room===r?.room&&!!r)
 if(!r){put(target,'p',t('empty'),'fine');return}
 const [x,y]=point(r.room,data).map(v=>v*6+3)
 ctx.strokeStyle='white';ctx.lineWidth=2
 ctx.strokeRect(x-11,y-11,22,22)
 ctx.beginPath()
 for(const s of [-1,1]){
   ctx.moveTo(x+s*14,y);ctx.lineTo(x+s*26,y)
   ctx.moveTo(x,y+s*14);ctx.lineTo(x,y+s*26)
 }
 ctx.stroke()
 const head=put(target,'div',null,'title')
 put(head,'small','#'+String(r.rank).padStart(2,'0'));roomButton(head,r.room)
 put(head,'strong',num(r.damage))
 replay(target,r,true)
 for(const player of r.parts){
   const info=put(target,'div',null,'contributor')
   addBadge(put(info,'span',player.name+(player.self?' · '+t('you'):'')),data.badges?.[player.name]);put(info,'span',num(player.damage))
 }
}
function rows(){
 const list=$('ranking')
 list.replaceChildren()
 const first=page*size,chunk=results.slice(first,first+size)
 for(const r of chunk){
   const tr=put(list,'tr')
   tr.dataset.room=r.room
   put(tr,'td',String(r.rank).padStart(2,'0'),'position')
   roomButton(put(tr,'td'),r.room)
   const user=put(tr,'td')
   const pick=put(user,'button',r.parts[0].name,'player')
   addBadge(pick,data.badges?.[r.parts[0].name])
   pick.setAttribute('aria-label',t('details')+' · '+r.room+' · '+r.parts[0].name)
   if(r.parts.length>1)put(pick,'span','+'+(r.parts.length-1))
   const dmg=put(tr,'td')
   put(dmg,'b',num(r.damage))
   const bar=put(dmg,'div',null,'intensity')
   const width=100*r.damage/data.rows[0].damage
   put(bar,'i').style.width=width+'%'
   replay(put(tr,'td'),r)
   tr.onclick=e=>{
     if(e.target.closest('button[data-open-room]'))return
     show(r)
     if(matchMedia('(max-width:940px)').matches)$('focus').scrollIntoView({block:'nearest'})
   }
   pick.onfocus=()=>show(r)
 }
 if(!chunk.length)put(put(list,'tr'),'td',data.rows.length?t('empty'):t('empty'),'nothing').colSpan=5
 $('matches').textContent=num(results.length)
 setPage({index:page,count:results.length,size})
 show(chunk.find(r=>r.room===focus?.room)||chunk[0])
}
function filter(){
 const q=$('search').value.trim().toLowerCase()
 results=(mode==='mine'?involved:data.rows).filter(r=>(mode!=='multiple'||r.parts.length>1)&&
   (r.room.toLowerCase().includes(q)||r.parts.some(p=>p.name.toLowerCase().includes(q))))
 page=Math.min(page,Math.max(0,Math.ceil(results.length/size)-1))
 drawMap();rows()
}
function render(s){
 data=s
 involved=involvedRooms(s.rows)
 $('dimensions').textContent=s.width+' × '+s.height
 $('scanned').textContent=t('scanned')+' '+num(s.scanned)
 const root=$('battleTotals')
 root.replaceChildren()
 for(const [label,value] of [[t('hot'),num(s.rows.length)],[t('damage'),num(s.total)],[t('peak'),num(s.rows[0]?.damage||0)]]){
   const line=put(root,'div',null,'contributor')
   put(line,'span',label);put(line,'strong',value)
 }
 filter()
}
$('heat').onclick=e=>{
 const r=nearest(e,lookup,data)
 if(!r)return
 focus=r;page=Math.floor(results.indexOf(r)/size);rows()
}
return {render,go(n){page=n;rows()},search(){page=0;filter()},setSource(s){mode=s;page=0;filter()}}
}
