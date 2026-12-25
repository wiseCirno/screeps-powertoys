import C from '@screeps/common/lib/constants.js'
import {spawnBudgetIssue,maxGroups,maxSquad,validRoute} from '../ui/invasion-config.js'
import {invasionOptions} from '../ui/mcp-invasion.js'
import {attacker,assault} from './assault.js'
import {range,resolveMoves,tile} from './formation.js'

function gatesFor(entry,terrain){
  const {x,y}=entry
  if(![x,y].every(n=>Number.isInteger(n)&&n>=0&&n<=49)||
    (x===0||x===49)===(y===0||y===49)||terrain[tile(entry)]&1)throw Error('entry')
  const gates=[entry],horizontal=y===0||y===49
  for(const d of [-1,1])for(let i=1;i<49;i++){
    const p={x:x+(horizontal?d*i:0),y:y+(horizontal?0:d*i)}
    const offset=horizontal?p.x:p.y
    if(offset<1||offset>48||terrain[tile(p)]&1)break
    gates.push(p)
  }
  return gates.sort((a,b)=>range(a,entry)-range(b,entry))
}
const claimPart=p=>p.type==='claim'&&p.hits!==0

export function battalions(input){
  const {analysis,terrain}=input
  const plans=analysis?invasionOptions(analysis).groups.map((g,i)=>({...g,entry:input.entries?.[i]??input.entry})):
    input.groups??[input]
  if(!plans.length||plans.length>maxGroups)throw Error('groups')
  const byId=new Map()
  let total=0
  const groups=plans.map(({units,entry,route=[],mission='base'},index)=>{
    if(!units.length||units.length>maxSquad||!validRoute(route,terrain))throw Error('group')
    const group={units,mission,route,gates:gatesFor(entry,terrain),start:total,index,ids:[],
      pending:units.length,waypoint:0,controllerAttacks:0,damage:0,target:null}
    for(const unit of units){
      const issue=spawnBudgetIssue(unit.body,unit.name)
      if(issue)throw new RangeError(issue)
      const id='sim-unit-'+total++
      byId.set(id,group)
      group.ids.push(id)
    }
    return group
  })
  const controlOnly=groups.every(g=>g.mission==='controller')
  function enter(data){
    const objects=data.roomObjects
    if(groups.every(g=>!g.pending))return
    const occupied=new Set(Object.values(objects).filter(o=>o.type==='creep'||o.type==='powerCreep').map(tile))
    // Rotate priority when several groups share a narrow gate.
    for(let i=0;i<groups.length;i++){
      const g=groups[(i+data.time)%groups.length]
      if(!g.pending)continue
      const gate=g.gates.find(p=>!occupied.has(tile(p)))
      if(!gate)continue
      occupied.add(tile(gate))
      const n=g.units.length-g.pending--,unit=g.units[n],id=g.ids[n],hits=unit.body.length*100
      const life=unit.body.some(claimPart)?C.CREEP_CLAIM_LIFE_TIME:C.CREEP_LIFE_TIME
      objects[id]={_id:id,type:'creep',user:attacker,room:data.name,x:gate.x,y:gate.y,
        name:groups.length===1?unit.name:String.fromCharCode(65+g.index)+' · '+unit.name,
        body:unit.body.map(p=>({...p,hits:100})),hits,hitsMax:hits,store:{energy:0},storeCapacity:0,
        fatigue:0,ageTime:data.time+life,actionLog:{}}
    }
  }
  function orders(data,objects,objectives){
    const intents={},moves=[]
    const ctl=objects.find(o=>o.type==='controller'&&(o.user||o.reservation))
    for(const g of groups){
      g.target=null
      const members=g.ids.map(id=>data.roomObjects[id]).filter(c=>c?.hits>0)
      if(!members.length)continue
      const claimers=members.filter(c=>c.body.some(claimPart))
      const controller=!!(g.mission==='controller'&&ctl&&claimers.length)
      // A medic on the flank must not advance the claimer's route.
      const leads=controller?claimers:members.filter(c=>c.body.some(p=>p.hits&&['attack','ranged_attack','work'].includes(p.type)))
      let next
      while(g.waypoint<g.route.length){
        const [x,y]=g.route[g.waypoint]
        next={x,y,type:'waypoint'}
        if(!leads.some(c=>range(c,next)<=1))break
        g.waypoint++
        next=null
      }
      const goals=next?[next]:controller?[ctl]:objectives
      const plan=assault(terrain,objects,goals,{pending:g.pending,time:data.time,members,moves,controller})
      Object.assign(intents,plan.intents)
      g.target=plan.target
    }
    resolveMoves(moves,intents)
    return intents
  }
  function report(objects){
    return groups.map(g=>{
      const {start,pending,damage,controllerAttacks,waypoint,target}=g
      const live=g.ids.map(id=>objects[id]).filter(Boolean)
      const alive=live.length+pending
      const claimers=live.filter(c=>c.body.some(claimPart)).length+
        g.units.slice(g.units.length-pending).filter(u=>u.body.some(claimPart)).length
      return {start,pending,damage,controllerAttacks,waypoint,alive,claimers,total:g.units.length,
        target:target&&(target.type==='waypoint'||objects[target._id])?
          {_id:target._id,type:target.type,x:target.x,y:target.y}:null}
    })
  }
  return {byId,total,controlOnly,enter,orders,report}
}
