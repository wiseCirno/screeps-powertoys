import {useState} from 'react'
import {Box,ChevronRight} from 'lucide-react'
import {num} from '../common.js'
import {t} from '../i18n.js'
import {bodyParts,partColors,powerState,remaining,signInfo} from '../room-info.js'
import {Resource} from './resource.jsx'
import {flagColors,structures} from '../room-actions.js'
import {PlayerLabel,PowerLabel,RoomSign} from './room-labels.jsx'

function Body({body}){
  const parts=bodyParts(body),[index,focus]=useState(0)
  if(!parts.length)return null
  const current=parts[index]||parts[0]
  const detail=p=>p.type+' · '+p.hits+'/100 HP'+(p.boost?' · '+t('roomBoost')+' '+p.boost:'')
  return <section className="creepBody">
    <div className="partsTitle">{t('parts')}<span>{parts.length}</span></div>
    <div className="partsGrid" role="group" aria-label={t('parts')} onKeyDown={e=>{
      const step=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-10,ArrowDown:10})[e.key]
      if(!step)return
      e.preventDefault()
      e.currentTarget.children[index+step]?.focus()
    }}>
      {parts.map((part,i)=><button key={i} type="button" tabIndex={part===current?0:-1}
        aria-label={'#'+(i+1)+' '+detail(part)} title={detail(part)}
        data-boosted={!!part.boost} onPointerEnter={()=>focus(i)} onFocus={()=>focus(i)}
        onClick={()=>focus(i)} style={{color:partColors[part.type]||'#ddd'}}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {part.boost&&<circle cx="12" cy="12" r="11" fill="none" stroke="white" strokeWidth="1.7"/>}
          {part.hits<100&&<circle cx="12" cy="12" r="9" fill="#09090b" stroke="currentColor" strokeWidth="1.2"/>}
          {part.hits>0&&<circle cx="12" cy="12" r="9.5" fill="currentColor"
            style={part.hits<100?{clipPath:'inset('+(21.5-.19*part.hits)+'px 0 0)'}:undefined}/>}
        </svg>
      </button>)}
    </div>
    <div className="partDetail"><i style={{background:partColors[current.type]}}/>{detail(current)}</div>
  </section>
}

function Stats({o,tick,users}){
  const controller=o.type==='controller',unit=o.type==='creep'||o.type==='powerCreep'
  const fields=[]
  function add(k,v){if(v!=null)fields.push([k,v])}
  const resource=(type,amount)=>add(<Resource type={type}/>,amount)
  const user=users?.[o.user],reservation=users?.[o.reservation?.user]
  if(user?.username)add(t('roomOwner'),<PlayerLabel name={user.username} badge={user.badge}/>)
  else if(controller)add(t('roomOwner'),o.user?'—':t('roomNone'))
  if(reservation)add(t('roomReservation'),<PlayerLabel name={reservation.username} badge={reservation.badge}/>)
  if(o.name)add(t('roomNameLabel'),o.name)
  if(o.type==='flag'){
    for(const [label,color] of [['flagPrimary',o.color],['flagSecondary',o.secondaryColor]]){
      add(t(label),<span className="partDetail"><i style={{background:flagColors[color-1]}}/>{color}</span>)
    }
  }
  if(o.structureType)add(t('details'),Object.hasOwn(structures,o.structureType)?t('build_'+o.structureType):o.structureType)
  if(o.level||controller)add(t('roomLevel'),o.level)
  if(o.hitsMax)add('HP',num(o.hits)+' / '+num(o.hitsMax))
  if(o.progressTotal)add(t(o.type==='constructionSite'?'roomBuildProgress':'progress'),num(o.progress)+' / '+num(o.progressTotal))
  const sign=controller&&signInfo(o.sign,users)
  if(controller){
    const left=remaining(o.downgradeTime,tick)
    if(left!=null&&o.level)add(t('roomDowngrade'),<span className="downgrade">{num(left)} ticks</span>)
    add(t('roomSafeModes'),o.safeModeAvailable)
    add(t('roomPower'),<PowerLabel enabled={powerState(o.isPowerEnabled)}/>)
  }
  if(unit){
    add(t('roomFatigue'),o.fatigue)
    const life=o.ticksToLive??remaining(o.ageTime??o.deathTime,tick)
    if(life!=null)add(t('roomLife'),num(life)+' ticks')
  }
  if(o.energyCapacity&&!o.store)resource('energy',num(o.energy)+' / '+num(o.energyCapacity))
  if(o.mineralType)resource(o.mineralType,o.mineralAmount==null?'—':num(o.mineralAmount))
  if(o.depositType)add('depositType',<Resource type={o.depositType}/>)
  if(o.type==='energy'||o.type==='resource'){
    const type=o.resourceType||'energy',amount=o[type]??o.amount
    if(amount!=null)resource(type,num(amount))
  }
  if(o.density)add(t('mapDensity'),<b data-density={o.density}>{t('density'+o.density)}</b>)
  for(const k of ['cooldown','isPublic','spawning']){
    if(unit&&k==='spawning')continue
    if(typeof o[k]==='boolean')add(k,t(o[k]?'roomYes':'roomNo'))
    else if(typeof o[k]==='number')add(k,num(o[k]))
  }
  for(const k of ['cooldownTime','decayTime','endTime','deathTime','nextRegenerationTime','safeMode','safeModeCooldown']){
    if(unit&&k==='deathTime')continue
    if(tick&&o[k]>tick)add(k,num(o[k]-tick)+' ticks')
  }
  const amounts=Object.entries(o.store||{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1])
  const used=amounts.reduce((s,[,n])=>s+n,0)
  return <>
    <dl>{fields.map(([k,v],i)=><div key={i}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {sign&&<RoomSign sign={sign} badge={users?.[o.sign.user]?.badge}/>}
    {(!!o.storeCapacity||amounts.length>0)&&<section className="objectStore">
      <div className="partsTitle">{t(unit?'roomCarry':'roomStore')}<span>{num(used)}{o.storeCapacity?' / '+num(o.storeCapacity):''}</span></div>
      <dl>{amounts.map(([type,n])=>{
        const capacity=o.storeCapacityResource?.[type]
        return <div key={type}><dt><Resource type={type}/></dt><dd>{num(n)}{capacity&&capacity!==o.storeCapacity?' / '+num(capacity):''}</dd></div>
      })}</dl>
    </section>}
    {o.body&&<Body body={o.body}/>}
  </>
}

export function ObjectDetails({objects,users,tick,action}){
  const [main,...others]=objects
  return <article className="objectStats">
    <h3><Box/>{main.type}<small>{main.x}, {main.y}</small></h3>
    <Stats o={main} users={users} tick={tick}/>
    {action?.(main)}
    {others.map(o=><details key={o._id} className="tileObject">
      <summary><ChevronRight/>{o.type}{o.name&&' · '+o.name}</summary>
      <Stats o={o} users={users} tick={tick}/>
      {action?.(o)}
    </details>)}
  </article>
}
