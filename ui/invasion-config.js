import C from '@screeps/common/lib/constants.js'

// Attackers can arrive from a different room. Use the largest possible
// spawning room, never the defender's RCL, current energy or storage.
export const partCosts=C.BODYPART_COST
export const maxSpawnEnergy=C.CONTROLLER_STRUCTURES.spawn[8]*C.SPAWN_ENERGY_CAPACITY+
  C.CONTROLLER_STRUCTURES.extension[8]*C.EXTENSION_ENERGY_CAPACITY[8]

export function spawnCost(spec){
  return partTypes.reduce((cost,type)=>cost+spec[type].count*partCosts[type],0)
}

// Also check expanded bodies, including repeated groups with different boosts.
export function spawnBudgetIssue(body,name){
  const energy=body.reduce((sum,p)=>sum+partCosts[p.type],0)
  if(!Number.isFinite(energy))return 'Invalid body part'
  return energy>maxSpawnEnergy?name+' costs '+energy+' energy. RCL 8 limit: '+maxSpawnEnergy+'.':''
}

// Order matters: exposed TOUGH parts absorb damage before movement and healing.
export const boosts={
  tough:['GO','GHO2','XGHO2'],work:['ZH','ZH2O','XZH2O'],attack:['UH','UH2O','XUH2O'],
  ranged_attack:['KO','KHO2','XKHO2'],claim:[],move:['ZO','ZHO2','XZHO2'],heal:['LO','LHO2','XLHO2']
}
export const partTypes=Object.keys(boosts)
export const maxSquad=36,maxGroups=6,maxRoute=24
const roles={
  // Ratios and source revisions are recorded in docs/assault.md.
  raider:{attack:25,move:25},
  claimer:{tough:20,claim:20,move:10},
  duoBreaker:{tough:16,work:24,move:10},
  duoMedic:{tough:16,heal:24,move:10},
  quad:{tough:10,ranged_attack:18,move:10,heal:12},
  dismantler:{tough:10,work:30,move:10},
  healer:{tough:10,move:10,heal:30},
  melee:{tough:10,attack:30,move:10},
  ranged:{tough:10,ranged_attack:20,move:10,heal:10},
  breaker:{tough:8,work:20,move:16,heal:6},
  ranger:{tough:8,ranged_attack:18,move:16,heal:8},
  medic:{tough:10,move:15,heal:25}
}
const quadOrder=[['tough',2],['ranged_attack',18],['move',9],['tough',8],['move',1],['heal',12]]
export const presets={
  simScout:['raider'],
  simDuo:['duoBreaker','duoMedic'],
  simQuad:['quad','quad','quad','quad'],
  simClaim:['claimer','ranged','healer','healer'],
  simMass:Array.from({length:9},()=>['dismantler','quad','ranged','healer']).flat(),
  simSiege:['breaker','medic','ranger','medic'],
  simElite:['dismantler','healer','melee','healer','ranged','healer']
}
export function squadPreset(key){
  const tier=key==='simScout'?0:key==='simSiege'?2:3
  return presets[key].map(role=>{
    const spec=Object.fromEntries(partTypes.map(type=>[type,{
      count:roles[role][type]||0,boost:roles[role][type]&&tier&&boosts[type].length?boosts[type][tier-1]:'none'
    }]))
    if(role==='quad')spec.order=quadOrder
    if(role==='duoMedic')spec.order=[['tough',16],['heal',24],['move',10]]
    return spec
  })
}
// Preserve split groups when editing a template. Append any extra parts once.
export function bodyGroups(spec){
  const remaining=Object.fromEntries(partTypes.map(type=>[type,spec[type].count]))
  const groups=[]
  for(const [type,limit] of [...(spec.order||[]),...Object.entries(remaining)]){
    const count=Math.min(remaining[type],limit)
    if(count)groups.push({type,count,boost:spec[type].boost})
    remaining[type]-=count
  }
  return groups
}
export function partCount(spec){
  return partTypes.reduce((n,type)=>n+spec[type].count,0)
}
export function validCreep(spec){
  return partCount(spec)<=50&&spawnCost(spec)<=maxSpawnEnergy&&spec.move.count>0&&partTypes.every(type=>{
    const {count,boost}=spec[type]
    return Number.isInteger(count)&&count>=0&&(boost==='none'||boosts[type].includes(boost))
  })
}
export function expandSquad(squad){
  if(!squad.length||squad.length>maxSquad||!squad.every(validCreep)||
    !squad.some(s=>s.attack.count||s.work.count||s.ranged_attack.count||s.claim.count))return null
  return squad.map((spec,i)=>({
    name:'Creep '+(i+1),
    body:bodyGroups(spec).flatMap(({type,count,boost})=>{
      return Array.from({length:count},()=>boost==='none'?{type}:{type,boost})
    })
  }))
}

export function groupIssue(units,mission){
  if(mission==='controller')return units?.some(u=>u.body.some(p=>p.type==='claim'))?'':'simNeedClaim'
  return units?.some(u=>u.body.some(p=>['work','attack','ranged_attack'].includes(p.type)))?'':'simNeedAttack'
}

export function validRoute(route,terrain){
  return Array.isArray(route)&&route.length<=maxRoute&&route.every(point=>
    Array.isArray(point)&&point.length===2&&point.every(n=>Number.isInteger(n)&&n>0&&n<49)&&
    (!terrain||!(terrain[point[1]*50+point[0]]&1)))
}

// Use the actual exit tiles, including separate openings on the same edge.
export function entrances(terrain){
  const exits=[]
  for(const side of ['N','E','S','W']){
    for(let i=1;i<49;i++){
      const x=side==='W'?0:side==='E'?49:i
      const y=side==='N'?0:side==='S'?49:i
      if(!(terrain[y*50+x]&1))exits.push({side,x,y})
    }
  }
  return exits
}
export function centerExit(exits,side){
  const list=exits.filter(o=>o.side===side)
  return list[Math.floor(list.length/2)]
}
export function rampartOverride(value){
  if(value==='')return undefined
  return /^\d+$/.test(value)&&Number(value)<=300000000?Number(value):NaN
}

export function simulationFrame(state,users){
  const id='sim-attacker'
  return {tick:state.gameTime??state.tick,flags:state.flags,objects:Object.fromEntries(state.objects.map(o=>[o._id,o])),
    users:{...users,[id]:{_id:id,username:'Invaders',badge:{type:1,color1:'#f14e50',color2:'#4b1320',color3:'#ffdbac',param:0,flip:false}}}}
}
