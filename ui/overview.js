import {$,put,num,stamp,roomButton} from './common.js'
import {powerLevel} from './logic.js'
import {t} from './i18n.js'
export function mount(_shard,setMapRoom){
const hours=3600000
let data,scope='',kind='energy',filter='all',sort='energyHarvested',desc=true,selected=''
const muted='#888',aqua='#4bcbb2',orange='#ff8045',blue='#609fff',violet='#b497ff'
const labels={energyHarvested:t('harvest'),energyCreeps:t('spawn'),energyConstruction:t('repair'),energyControl:t('upgrade'),
  creepsProduced:t('made'),creepsLost:t('lost'),powerProcessed:t('power'),pvpDamage:t('damage'),expense:t('expense')}
const colors={energyHarvested:aqua,energyConstruction:orange,energyCreeps:blue,energyControl:violet,expense:orange,creepsProduced:blue,creepsLost:orange,powerProcessed:'#e76464'}
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0)
const history=()=>scope?data.rooms.find(r=>r.name===scope).history:data.history
function svg(parent,tag,attrs,text){
 const el=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v)
 if(text!=null)el.textContent=text
 parent.append(el)
 return el
}
function drawCurve(root,points,key,base,fill,stroke){
 const path=points.slice(0,-1).map(([x,y],i)=>(i?'L':'M')+x+' '+y).join(' ')
 const color=colors[key]
 const gradient=svg(root,'linearGradient',{id:fill,x1:0,y1:0,x2:0,y2:1})
 for(const [offset,opacity] of [[0,.22],[1,.01]])svg(gradient,'stop',{offset,'stop-color':color,'stop-opacity':opacity})
 svg(root,'path',{d:path+' L'+points.at(-2)[0]+' '+base+' L'+points[0][0]+' '+base+' Z',fill:'url(#'+fill+')'})
 svg(root,'path',{d:path,fill:'none',stroke:color,'stroke-width':stroke,'stroke-linejoin':'round','stroke-linecap':'round'})
 svg(root,'path',{d:'M'+points.at(-2).join(' ')+' L'+points.at(-1).join(' '),fill:'none',stroke:color,'stroke-width':stroke,'stroke-dasharray':base<50?'2 2':'5 5',opacity:.8})
}
function cards(){
 const list=history()
 for(const key of ['energyHarvested','energyConstruction','energyCreeps','energyControl']){
   const tile=$('tile-'+key)
   tile.replaceChildren()
   const caption=put(tile,'div',labels[key],'tileTitle')
   const icon=svg(caption,'svg',{viewBox:'0 0 20 20',fill:'none',stroke:'currentColor','stroke-width':1.45,'stroke-linejoin':'round','stroke-linecap':'round','aria-hidden':true})
   svg(icon,'path',{d:({energyHarvested:'M11 2 3 11h6l-1 7 9-10h-7z',energyConstruction:'M12 2a5 5 0 0 0-5 6L2 14l4 4 6-6a5 5 0 0 0 6-6l-4 3-3-3 3-4z',energyCreeps:'M10 2 18 6v8l-8 4-8-4V6zM2 6l8 4 8-4m-8 4v8',energyControl:'M3 16V9m7 7V5m7 11V2'})[key]})
   put(tile,'strong',num(sum(list,key)))
   const row=put(tile,'div',null,'tileTail')
   const cur=put(row,'span',t('interval')+' ')
   put(cur,'b',num(list.at(-1)[key]))
   const points=list.map(r=>r[key]),min=Math.min(...points),range=Math.max(1,Math.max(...points)-min)
   const graph=svg(row,'svg',{viewBox:'0 0 112 32','aria-hidden':true})
   drawCurve(graph,points.map((v,i)=>[i*110/7+1,27-(v-min)/range*23]),key,32,'gradient-'+key,1.6)
 }
}

function trend(){
 if(!data)return
 const area=$('plot'),tip=$('tooltip'),legend=$('legend')
 const list=history().map(r=>({...r,expense:r.energyConstruction+r.energyCreeps+r.energyControl}))
 const [title,keys]={
    energy:[t('balance'),['energyHarvested','expense']],
    creeps:[t('parts'),['creepsProduced','creepsLost']],
    control:[t('upgrade'),['energyControl']],
    power:[t('power'),['powerProcessed']]
 }[kind]
 $('chartTitle').textContent=title
 $('chartNote').textContent=t(kind==='energy'?'chartNote':'periodNote')
 legend.replaceChildren()
 for(const key of keys){
   const item=put(legend,'span',labels[key]);item.style.setProperty('--curve',colors[key])
   put(item,'b',num(sum(list,key)))
 }
 area.replaceChildren(tip);tip.hidden=true
 const w=Math.max(area.clientWidth,240),h=area.clientHeight||230
 const root=svg(area,'svg',{width:w,height:h,viewBox:'0 0 '+w+' '+h,'aria-hidden':'true'})
 const peak=Math.max(1,...list.flatMap(r=>keys.map(k=>r[k])))
 const unit=Math.max(4,10**Math.floor(Math.log10(peak))/4)
 const ceiling=4*Math.ceil((Math.ceil(peak/unit)*unit)/4)
 const left=w<440?45:54,bottom=h-32,right=w-19,top=14
 const x=i=>left+(right-left)*i/7,y=n=>bottom-(bottom-top)*n/ceiling
 for(let i=0;i<=4;i++){
   const v=ceiling*i/4
   svg(root,'line',{x1:left,x2:right,y1:y(v),y2:y(v),stroke:'var(--line)','stroke-dasharray':i?'3 4':'none'})
   svg(root,'text',{x:left-9,y:y(v)+4,'text-anchor':'end',fill:muted},v>=1000?num(v/1000,2)+'k':num(v,1))
 }
 list.forEach(({end},i)=>{
   if(w>440||i===7||i%2===0&&i<6)svg(root,'text',{x:x(i),y:h-6,'text-anchor':'middle',fill:i===7?'var(--text)':muted},i===7?t('interval'):stamp(end,true))
 })
 for(const key of keys){
   const points=list.map((r,i)=>[x(i),y(r[key])])
   drawCurve(root,points,key,bottom,'graph-'+key,2)
   for(const [cx,cy] of points)svg(root,'circle',{cx,cy,r:2.9,fill:'var(--card)',stroke:colors[key],'stroke-width':1.7})
 }
 const rule=svg(root,'line',{y1:top,y2:bottom,stroke:'#999','stroke-dasharray':'3 3',opacity:0})
 const dots=keys.map(key=>svg(root,'circle',{r:4,stroke:'var(--card)','stroke-width':1.6,fill:colors[key],opacity:0}))
 let idx=7,pinned=null
 function highlight(i){
   i=Math.min(7,Math.max(0,i))
   if(!tip.hidden&&idx===i)return
   idx=i
   const row=list[idx]
   for(const attr of ['x1','x2'])rule.setAttribute(attr,x(idx))
   rule.setAttribute('opacity',1)
   tip.hidden=false
   tip.replaceChildren()
   put(tip,'small',stamp(row.end-3*hours)+' – '+stamp(Math.min(row.end,data.at),true))
   for(const key of keys){
     const text=put(tip,'div',labels[key])
     put(text,'b',num(row[key])).style.color=colors[key]
   }
   const ys=keys.map(key=>y(row[key]))
   dots.forEach((dot,k)=>{
     dot.setAttribute('cx',x(idx));dot.setAttribute('cy',ys[k]);dot.setAttribute('opacity',1)
   })
   const dx=x(idx)+tip.offsetWidth+10<=w?10:-tip.offsetWidth-10
   tip.style.left=Math.max(0,Math.min(w-tip.offsetWidth,x(idx)+dx))+'px'
   tip.style.top=Math.max(0,Math.min(h-tip.offsetHeight,Math.min(...ys)-tip.offsetHeight-8))+'px'
 }
 function hide(){
   tip.hidden=true;rule.setAttribute('opacity',0)
   for(const dot of dots)dot.setAttribute('opacity',0)
 }
 function point(e){
   const rect=area.getBoundingClientRect()
   const cursor=(e.clientX-rect.left)*w/rect.width
   return Math.max(0,Math.min(7,Math.round((cursor-left)*7/(right-left))))
 }
 function pin(i){highlight(i);pinned=idx}
 area.onpointermove=e=>{if(e.pointerType!=='touch')highlight(point(e))}
 area.onpointerleave=area.onpointercancel=()=>pinned==null?hide():highlight(pinned)
 area.onpointerdown=e=>{if(e.button===0)pin(point(e))}
 area.onblur=()=>{pinned=null;hide()}
 area.onfocus=()=>{if(area.matches(':focus-visible'))highlight(idx)}
 area.onkeydown=e=>{
   if(e.key==='Escape'){pinned=null;hide()}
   if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();pin(idx+(e.key==='ArrowRight'?1:-1))}
 }
}
function preview(name){
 const r=data.rooms.find(o=>o.name===name)||data.rooms[0]
 selected=r.name
 $('previewName').textContent=selected
 $('previewName').dataset.openRoom=selected
 setMapRoom(r)
 const foot=$('roomFoot')
 foot.replaceChildren()
 for(const [label,tint] of [[t('source'),'#ffe27b'],[t('road'),'#999'],[t('swamp'),'#737c3c'],[t('wall'),'#58bd74']])
   put(foot,'span',label).style.setProperty('--curve',tint)
 for(const row of $('rooms').children)row.classList.toggle('selected',row.dataset.name===selected)
}
function cycle(delta){
 const i=data.rooms.findIndex(r=>r.name===selected)
 preview(data.rooms[(i+delta+data.rooms.length)%data.rooms.length].name)
}
const fields=[['name',t('room')],['level','RCL'],['energyHarvested',t('harvest')],['energyConstruction',t('repair')],['energyCreeps',t('spawn')],['energyControl',t('growth')],['creepsProduced',t('made')],['creepsLost',t('lost')],['powerProcessed',t('power')],['energy',t('stock')],['creeps',t('creeps')]]
function table(){
 const head=$('columns'),body=$('rooms')
 head.replaceChildren();body.replaceChildren()
 const tr=put(head,'tr')
 for(const [k,label] of fields){
   const th=put(tr,'th')
   if(k===sort)th.setAttribute('aria-sort',desc?'descending':'ascending')
   const b=put(th,'button',label+(sort===k?(desc?' ↓':' ↑'):''))
   b.onclick=()=>{desc=sort===k?!desc:k!=='name';sort=k;table()}
 }
 const list=data.rooms.filter(r=>filter==='all'||r.home===(filter==='home')).map(r=>{
   const row={...r}
   for(const [k] of fields)if(!(k in r))row[k]=sum(r.history,k)
   return row
 })
 list.sort((a,b)=>a[sort]==null?b[sort]==null?0:1:b[sort]==null?-1:(desc?-1:1)*(sort==='name'?a.name.localeCompare(b.name):a[sort]-b[sort]))
 for(const r of list){
   const row=put(body,'tr')
   row.dataset.name=r.name
   row.classList.toggle('selected',r.name===selected)
   row.onclick=e=>{if(!e.target.closest('button'))preview(r.name)}
   for(const [k] of fields){
     const td=put(row,'td')
     if(k==='name'){
       roomButton(td,r.name,undefined,r.name,'viewRoom')
     }else if(k==='level'){
       put(td,'span',r.home?'RCL '+r.level:t('mines'),'role')
       if(r.goal)td.setAttribute('aria-description',num(r.progress)+' / '+num(r.goal)+' · '+num(r.progress/r.goal*100,1)+'%')
     }else td.textContent=num(r[k])
   }
 }
 if(!list.length)put(put(body,'tr'),'td',t('empty'),'nothing').colSpan=fields.length
 $('roomNote').textContent=t('previewRoom')+(data.skipped.length?' · '+t('skipped')+' '+data.skipped.join(', '):'')
}
function readings(target,items){
 target.replaceChildren()
 for(const [title,val,note] of items){
   const block=put(target,'div')
   put(block,'span',title);put(block,'strong',val);put(block,'span',note)
 }
}
function account(){
 const a=data.account
 const gpl=powerLevel(a.power)
 const group=data.rooms.filter(r=>r.home&&(!scope||scope===r.name))
 const total=k=>group.every(r=>Number.isFinite(r[k]))?num(sum(group,k)):'—'
 readings($('powerStats'),[
   ['GPL',gpl?gpl.level+' · '+num(gpl.progress/gpl.goal*100,1)+'%':'—',gpl?num(gpl.progress)+' / '+num(gpl.goal):'—'],
   [t('power'),num(sum(history(),'powerProcessed')),t('interval')+' · '+num(history().at(-1).powerProcessed)],
   [t('powerStock'),total('powerStock'),'Storage + Terminal'],
   [t('powerBuffer'),total('powerBuffer'),'Power Spawn × '+total('powerSpawns')]
 ])
 const level=Math.floor(Math.pow(a.gcl/1e6,1/2.4))+1
 const start=Math.round((level-1)**2.4*1e6),end=Math.round(level**2.4*1e6)
 const progress=(a.gcl-start)/(end-start)
 readings($('account'),[
   ['GCL',level,num(progress*100,2)+'%'],
   [t('nextGcl'),num(end-a.gcl),'GCL '+(level+1)],
   [t('accountPower'),num(a.power),gpl?t('toNext')+' '+num(gpl.remaining):'—'],
   ['CPU',num(a.cpu),a.name]])
}
function render(s,name){
 data=s
 const changed=scope!==name
 scope=name
 cards();trend();table();preview(changed&&scope?scope:selected);account()
 $('plot').setAttribute('aria-label',t('details'))
}
const observer=new ResizeObserver(trend)
observer.observe($('plot'))
return {render,cycle,setKind(k){kind=k;trend()},setFilter(k){filter=k;table()},destroy(){observer.disconnect()}}
}
