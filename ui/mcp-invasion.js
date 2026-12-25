import {boosts,bodyGroups,spawnBudgetIssue,expandSquad,maxSquad,maxGroups,presets,squadPreset,entrances,groupIssue,validRoute} from './invasion-config.js'

const keys=Object.fromEntries(Object.keys(presets).map(key=>[key.slice(3).toLowerCase(),key]))
export const templates=Object.fromEntries(Object.entries(keys).map(([name,key])=>[name,
  squadPreset(key).map(spec=>bodyGroups(spec).map(({count,type,boost})=>
    count+'*'+type+(boost==='none'?'':':'+boost)).join(' '))
]))

// Each item is one creep in entry order. Repeated groups can have different boosts.
export function invasionUnits({preset,squad}){
  if(squad===undefined){
    const name=preset??'quad'
    if(!Object.hasOwn(keys,name))throw 'Unknown invasion preset'
    return expandSquad(squadPreset(keys[name]))
  }
  if(preset!==undefined)throw 'Use either squad or preset'
  if(!Array.isArray(squad)||!squad.length||squad.length>maxSquad)throw 'Expected 1–36 creeps'
  const units=squad.map((line,index)=>{
    const name='Creep '+(index+1),body=[]
    if(typeof line!=='string'||line.length>1024)throw name+' needs a body string'
    for(const group of line.trim().split(/\s+/)){
      const match=/^(?:([1-9]\d?)\*)?([a-z_]+)(?::([a-z0-9]+))?$/i.exec(group)
      const type=match?.[2].toLowerCase(),boost=match?.[3]?.toUpperCase(),count=Number(match?.[1]||1)
      if(!Object.hasOwn(boosts,type)||boost&&!boosts[type].includes(boost))
        throw name+' has an invalid part or boost. Example: 10*attack:XUH2O 10*move'
      if(body.length+count>50)throw name+' exceeds 50 parts'
      for(let i=0;i<count;i++)body.push(boost?{type,boost}:{type})
    }
    if(!body.some(p=>p.type==='move'))throw name+' needs MOVE'
    const issue=spawnBudgetIssue(body,name)
    if(issue)throw issue
    return {name,body}
  })
  if(groupIssue(units,'base')&&groupIssue(units,'controller'))throw 'Include an attacker, dismantler or claimer'
  return units
}

export function exitOffsets(terrain){
  const exits={N:[],E:[],S:[],W:[]}
  for(const {side,x,y} of entrances(terrain))exits[side].push(side==='N'||side==='S'?x:y)
  return exits
}

export function invasionOptions(args){
  if(args.groups!==undefined&&['squad','preset','side','offset','route','mission'].some(k=>args[k]!==undefined))
    throw 'Set squad, preset, side, offset, route and mission inside each group'
  const list=args.groups??[args]
  if(!Array.isArray(list)||!list.length||list.length>maxGroups)throw 'Expected 1–6 groups'
  const groups=list.map(g=>{
    if(g.offset!==undefined&&!g.side)throw 'Specify side when using offset'
    const route=g.route??[],mission=g.mission??(g.preset==='claim'?'controller':'base')
    if(!['base','controller'].includes(mission)||!validRoute(route))throw 'Invalid mission or waypoints'
    const preset=g.preset??(mission==='controller'?'claim':'quad')
    const units=invasionUnits(g.squad===undefined?{preset}:g)
    if(groupIssue(units,mission))throw mission==='controller'?'Controller mission requires CLAIM':'Base mission needs an attacker or dismantler'
    return {mission,route,units,squad:g.squad??templates[preset]}
  })
  return {groups,squad:args.groups?undefined:groups[0].squad}
}
