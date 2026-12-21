import C from '@screeps/common/lib/constants.js'
import {powers,routes} from '../ui/invasion-engine.js'
import {structures} from '../ui/room-actions.js'
import {advance,approach,tile,range} from './formation.js'

export const attacker='sim-attacker'
const main=o=>o.type==='tower'||o.type==='spawn'
const mobile=o=>o.type==='creep'||o.type==='powerCreep'
export const building=o=>Object.hasOwn(structures,o.type)&&o.hits>0
export function objectives(objects,primary=objects.some(o=>building(o)&&main(o))){
  return objects.filter(o=>building(o)&&(primary?main(o):
    !['road','container','extractor','rampart','constructedWall'].includes(o.type)))
}

// Estimate the whole volley together. A damaged or mixed-boost front line
// can run out of TOUGH before the last tower fires.
function loss(unit,raw){
  let left=raw,saved=0
  for(const part of unit.body||[]){
    if(!left)break
    const multiplier=C.BOOSTS[part.type]?.[part.boost]?.damage||1
    const absorbed=Math.min(left,part.hits/multiplier)
    left-=absorbed
    saved+=absorbed*(1-multiplier)
  }
  return raw-Math.round(saved)
}

function towerDamage(tower,unit,time){
  const falloff=Math.min(1,Math.max(0,(range(tower,unit)-C.TOWER_OPTIMAL_RANGE)/(C.TOWER_FALLOFF_RANGE-C.TOWER_OPTIMAL_RANGE)))
  let damage=C.TOWER_POWER_ATTACK*(1-C.TOWER_FALLOFF*falloff)
  for(const e of tower.effects||[]){
    if(e.endTime>time&&(e.power===C.PWR_OPERATE_TOWER||e.power===C.PWR_DISRUPT_TOWER))
      damage*=C.POWER_INFO[e.power].effect[e.level-1]
  }
  return Math.floor(damage)
}

const canShoot=t=>t.type==='tower'&&!t.off&&(t.store?.energy??t.energy)>=C.TOWER_ENERGY_COST
const frozen=(o,time)=>o.effects?.some(e=>e.endTime>=time&&
  (e.power===C.PWR_FORTIFY||e.power===C.PWR_SHIELD||e.effect===C.EFFECT_INVULNERABILITY))
const healPower=(p,d)=>p.heal*(d<=1?C.HEAL_POWER:d<=3?C.RANGED_HEAL_POWER:0)

// Forecast from positions and the previous frame, never the defender's
// submitted intents. Reserve healing now, even for a full-health tank.
function triage({squad,hostiles,skill,towers,time,intents,lead},melee){
  const risks=squad.map(c=>({c,incoming:0,maximum:0,allocated:0}))
  for(const o of [...towers,...hostiles]){
    let best,score=Infinity
    for(const r of risks){
      const d=range(o,r.c),p=skill.get(o)
      const amount=p?(d<=1?p.attack:0)+(d<=3?p.ranged_attack:0):towerDamage(o,r.c,time)
      if(!amount)continue
      r.maximum+=amount
      const last=r.c.actionLog?.attacked
      const cost=d-(last&&range(last,o)<=1 ? 1.5 : 0)-(r.c===lead ? .1 : 0)
      if(cost<score){score=cost;best={r,amount}}
    }
    if(best)best.r.incoming+=best.amount
  }
  const medics=squad.filter(c=>skill.get(c).heal).sort((a,b)=>
    Number(melee.has(a))-Number(melee.has(b))||skill.get(b).heal-skill.get(a).heal)
  for(const c of medics){
    const p=skill.get(c)
    let chosen,score=0
    for(const r of risks){
      const d=range(c,r.c),power=healPower(p,d)
      if(!power)continue
      const expected=r.c.hitsMax-r.c.hits+loss(r.c,r.incoming)-r.allocated
      // A spare medic covers a different victim if targeting changes.
      const backup=r.c.hitsMax-r.c.hits+loss(r.c,r.maximum)-r.allocated
      if(expected<=0&&(backup<=0||melee.has(c)||(p.ranged_attack&&d>1)))continue
      const critical=expected>=r.c.hitsMax
      if(!critical&&melee.has(c))continue
      const value=critical?100000:expected>0?10000:0
      const rank=value+Math.min(power,expected>0?expected:backup)+(d<=1?50:0)
      if(rank>score){chosen={r,d,power};score=rank}
    }
    if(!chosen)continue
    const {r,d,power}=chosen
    intents[c._id][d<=1?'heal':'rangedHeal']={id:r.c._id}
    r.allocated+=power
  }
}

function fight(team,objects,goals){
  const {squad,hostiles,skill,field,focus,time,intents}=team
  const candidates=new Map(),salvo=new Map()
  const cover=o=>field.shield[tile(o)]||o
  function prioritize(o,score){
    const t=cover(o)
    if(frozen(t,time))return
    candidates.set(t,Math.max(candidates.get(t)||0,score))
  }
  for(const o of objects)if(building(o)&&!['road','container','extractor'].includes(o.type))
    prioritize(o,canShoot(o)?90:goals.includes(o)?68:12)
  if(focus&&(building(focus)||mobile(focus)))prioritize(focus,110)
  for(const o of hostiles){
    if(cover(o)!==o)continue
    const p=skill.get(o)
    const recovery=hostiles.reduce((sum,h)=>sum+healPower(skill.get(h),range(h,o)),0)
    const attack=squad.reduce((sum,c)=>{
      const d=range(c,o),p=skill.get(c)
      return sum+(d<=1?p.attack:0)+(d<=3?p.ranged_attack:0)
    },0)
    const lethal=loss(o,attack)>=o.hits+recovery
    const threat=p.heal*12+p.attack+p.ranged_attack
    prioritize(o,(threat?100+Math.min(40,threat/20)+(lethal?60:0):20)+(o===focus?90:0))
  }
  // Only retarget after reserving lethal damage. Prefer the same enemy
  // across adjacent breakers and distant shooters.
  function rank(o){
    const amount=salvo.get(o)||0
    if(amount&&loss(o,amount)>=o.hits)return 0
    return candidates.get(o)+(amount?20:0)
  }
  function aim(c,reach){
    let best,score=0
    for(const o of candidates.keys()){
      if(range(o,c)>reach||reach===1&&mobile(o)&&!skill.get(c).attack)continue
      const n=rank(o)
      if(n>score){best=o;score=n}
    }
    return best
  }
  const melee=new Set(squad.filter(c=>skill.get(c).melee&&aim(c,1)))
  triage(team,melee)
  function hit(o,amount){salvo.set(o,(salvo.get(o)||0)+amount)}
  for(const c of melee){
    const a=intents[c._id],p=skill.get(c),target=aim(c,1)
    if(!target||a.heal||a.rangedHeal)continue
    const work=!mobile(target)&&p.work>p.attack
    a[work?'dismantle':'attack']={id:target._id}
    hit(target,work?p.work:p.attack)
  }
  for(const c of squad){
    const a=intents[c._id],power=skill.get(c).ranged_attack
    if(!power||a.rangedHeal)continue
    const target=aim(c,3)
    if(!target)continue
    let value=0
    const splash=[]
    for(const o of candidates.keys()){
      const d=range(o,c)
      if(d>3||!o.user||!rank(o))continue
      const damage=Math.round(power*[1,1,.4,.1][d])
      value+=rank(o)*Math.min(damage,o.hits)
      splash.push([o,damage])
    }
    if(value>rank(target)*Math.min(power,target.hits)){
      a.rangedMassAttack={}
      for(const [o,amount] of splash)hit(o,amount)
    }else{
      a.rangedAttack={id:target._id}
      hit(target,power)
    }
  }
}

// Only submit intents. The stock processor resolves movement, damage,
// healing, fatigue, destruction and death for both sides together.
export function assault(terrain,objects,goals,{time=0,pending=0,members,moves,controller=false}={}){
  const squad=members??objects.filter(o=>o.user===attacker&&o.type==='creep'&&o.hits>0)
  const intents=Object.fromEntries(squad.map(c=>[c._id,{}]))
  if(!squad.length||!goals.length)return {intents}
  const hostiles=objects.filter(o=>mobile(o)&&o.user!==attacker&&!o.spawning&&o.hits>0)
  const skill=new Map([...squad,...hostiles].map(c=>[c,powers(c.body?c:{body:[]})]))
  const dps=squad.reduce((sum,c)=>sum+skill.get(c).melee+skill.get(c).ranged_attack,0)
  // Do not plot a shortcut through a different room's exits. A
  // dismantler alone must route around creeps, it cannot attack them.
  const ground=Array.from(terrain)
  for(const o of objects){
    if(o.type==='road')ground[tile(o)]=0
    if(o.type==='invaderCore')ground[tile(o)]=1
  }
  for(let i=0;i<50;i++)ground[i]=ground[2450+i]=ground[i*50]=ground[i*50+49]=1
  for(const c of squad)ground[tile(c)]=terrain[tile(c)]
  if(!squad.some(c=>skill.get(c).attack||skill.get(c).ranged_attack))
    for(const c of hostiles)ground[tile(c)]=1
  const field=routes(ground,objects,goals,Math.max(1,dps))
  const team={squad,hostiles,skill,field,intents,pending,time,towers:objects.filter(canShoot),controller,moves}
  const plan=approach(team)
  Object.assign(team,plan)
  fight(team,objects,goals)
  if(controller&&plan.target?.type==='controller'){
    for(const c of squad)if(skill.get(c).claim&&range(c,plan.target)<=1)
      intents[c._id].attackController={id:plan.target._id}
  }
  advance(team)
  return {intents,target:plan.target}
}
