export const tile=o=>o.y*50+o.x
export const range=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))
const offset=[0,-50,-49,1,51,50,49,-1,-51]
const points=Array.from({length:2500},(_,i)=>({x:i%50,y:Math.floor(i/50)}))
const near=points.map((p,i)=>offset.slice(1).map(d=>i+d).filter(j=>points[j]&&range(p,points[j])===1))
const border=p=>Math.min(p.x,p.y,49-p.x,49-p.y)===0
const canMove=(c,p)=>!c.fatigue&&p.move>0
const distance=(a,b)=>range(points[a],points[b])
const pauses=new WeakMap()
const recovery=new WeakMap()

// Trace the actual breach (even from three tiles away) so the ranger and
// the melee pair work on the same layer. Re-elect from live fighters.
export function approach({squad,hostiles,field,skill,controller}){
  const {dist,goal,blocker,shield}=field
  const occupants=new Map(hostiles.map(c=>[tile(c),c]))
  const fighters=squad.filter(c=>skill.get(c).melee||skill.get(c).ranged_attack)
  function cost(c){
    const p=skill.get(c)
    return dist[tile(c)]+(p.melee?0:28)+(p.move?0:5000)
  }
  const claimers=controller?squad.filter(c=>skill.get(c).claim):[]
  const lead=(claimers.length?claimers:fighters.length?fighters:squad).slice().sort((a,b)=>cost(a)-cost(b))[0]
  const i=tile(lead),target=goal[i]
  let current=i,focus=target
  const next=near[i].slice().sort((a,b)=>dist[a]-dist[b])
  while(dist[current]>0&&goal[current]&&current!==tile(target)){
    const best=near[current].reduce((a,b)=>dist[b]<dist[a]?b:a,current)
    if(best===current)break
    current=best
    focus=blocker[best]||occupants.get(best)
    if(focus)break
  }
  if(target&&!controller&&target.type!=='waypoint'&&!skill.get(lead).melee&&range(lead,target)<=3)focus=target
  if(focus)focus=shield[tile(focus)]||focus
  return {lead,target,focus,next,occupants,fighters}
}

// A rectangular assignment over units and their adjacent
// tiles. Permitting cycles handles swaps, column movement and wounded units
// changing places without two creeps claiming the same square.
function assign(options){
  const cells=[...new Set(options.flatMap(row=>[...row.keys()]))]
  const col=new Map(cells.map((cell,i)=>[cell,i+1]))
  const rows=options.map(row=>Array.from(row,([cell,cost])=>[col.get(cell),cost]))
  const u=new Float64Array(options.length+1),v=new Float64Array(cells.length+1)
  const who=new Int16Array(cells.length+1),via=new Int16Array(cells.length+1)
  const delta=new Float64Array(cells.length+1),used=new Uint8Array(cells.length+1)
  // Sparse Hungarian search. A creep has at most nine options, even when
  // several full formations meet. Defer price updates until the path ends.
  for(let n=1;n<=options.length;n++){
    used.fill(0);delta.fill(Infinity);delta[0]=0
    const visited=[],frontier=[]
    who[0]=n
    let j=0
    do{
      used[j]=1;visited.push(j)
      const k=who[j]
      for(const [m,cost] of rows[k-1])if(!used[m]){
        const diff=delta[j]+cost-u[k]-v[m]
        if(diff<delta[m]){
          if(delta[m]===Infinity)frontier.push(m)
          delta[m]=diff;via[m]=j
        }
      }
      let best=0
      for(let a=1;a<frontier.length;a++){
        const x=frontier[a],y=frontier[best]
        if(delta[x]<delta[y]||delta[x]===delta[y]&&x<y)best=a
      }
      j=frontier[best]
      if(!j)throw Error('No legal assignment')
      frontier[best]=frontier[frontier.length-1]
      frontier.pop()
    }while(who[j])
    for(const m of visited){
      const change=delta[j]-delta[m]
      u[who[m]]+=change;v[m]-=change
    }
    do{
      const k=via[j]
      who[j]=who[k];j=k
    }while(j)
  }
  const result=[]
  for(let j=1;j<=cells.length;j++)if(who[j])result[who[j]-1]=cells[j-1]
  return result
}

function formation(anchor,open,dist,width){
  // Try all four orientations. The rear half of the square is preferred
  // when possible, leaving the lead a direct approach to the breach.
  let best=[],score=-Infinity
  for(const dx of [-1,1])for(const dy of [-50,50]){
    const cells=[]
    for(let y=0;y<width;y++)for(let x=0;x<width;x++){
      const j=anchor+dx*x+dy*y
      if(points[j]&&distance(j,anchor)<width&&open(j)&&!border(points[j]))cells.push(j)
    }
    const weight=cells.reduce((sum,j)=>sum+(dist[j]>=dist[anchor]?3:2),0)
      +(width>2?cells.length*width*width:0)
    if(weight>score){score=weight;best=cells}
  }
  return best
}

export function advance(team){
  const {squad,lead,field,focus,next,occupants,fighters,skill,pending,intents,towers}=team
  const {dist,blocker,road}=field
  const i=tile(lead),lp=skill.get(lead)
  if(!Number.isFinite(dist[i]))return
  const fixed=new Set(squad.filter(c=>!canMove(c,skill.get(c))).map(tile))
  const open=j=>Number.isFinite(dist[j])&&!blocker[j]&&!occupants.has(j)&&
    !(field.goal[j]?.type==='controller'&&tile(field.goal[j])===j)
  const free=j=>open(j)&&!fixed.has(j)&&!border(points[j])
  const hand=team.controller||team.target?.type==='waypoint'||lp.melee?1:3
  let anchor=i
  // When the quad cannot absorb incoming fire, back up as a unit for
  // a few turns. Resume even if the defender has permanent coverage.
  const captain=squad[0],remaining=recovery.get(captain)||0
  const worst=Math.min(...squad.map(c=>c.hits/c.hitsMax))
  const healing=squad.reduce((sum,c)=>sum+skill.get(c).heal*12,0)
  const retreat=towers.length*600>healing&&healing>0&&!pending&&
    (remaining>0&&worst<1||remaining===0&&worst<.9)
  recovery.set(captain,retreat?(remaining>1?remaining-1:remaining===1?-5:6):Math.min(0,remaining+1))
  if(retreat&&canMove(lead,lp)){
    const safety=j=>towers.reduce((sum,t)=>sum+Math.min(20,range(t,points[j])),0)
    for(const j of next)if(free(j)&&safety(j)>safety(anchor))anchor=j
  }else if(canMove(lead,lp)&&(!focus||range(lead,focus)>hand||border(lead))){
    anchor=next.find(j=>free(j)&&(dist[j]<dist[i]||border(lead)))??i
    // Give incoming partners time to form up. In a one-wide passage a
    // bounded wait always resumes column movement.
    const gate=squad.find(c=>border(c))
    const escorts=squad.filter(c=>c!==lead&&skill.get(c).heal)
    const split=escorts.length&&(escorts.every(c=>range(c,points[anchor])>2)||
      squad.length<=4&&near[i].filter(free).length>=5&&escorts.some(c=>range(c,points[anchor])>2))
    const rally=pending&&gate&&range(gate,lead)>=2&&near[i].filter(free).length>=5
    if(!border(lead)&&(rally||split)&&(pauses.get(lead)||0)<3){
      anchor=i;pauses.set(lead,(pauses.get(lead)||0)+1)
    }else pauses.delete(lead)
  }
  const width=Math.max(2,Math.ceil(Math.sqrt(squad.length)))
  const square=formation(anchor,open,dist,width)
  const gap=new Uint16Array(2500).fill(65535),queue=[anchor]
  gap[anchor]=0
  for(let k=0;k<queue.length;k++){
    const j=queue[k]
    for(const n of near[j])if(gap[n]===65535&&open(n)){
      gap[n]=gap[j]+1;queue.push(n)
    }
  }
  const front=[lead,...fighters.filter(c=>c!==lead)]
  let partner=0
  const options=squad.map(c=>{
    const p=skill.get(c),from=tile(c)
    if(!canMove(c,p))return new Map([[from,0]])
    const medic=!p.melee&&!p.ranged_attack
    const buddy=medic?front[partner++%front.length]:lead
    const costs=new Map()
    for(const j of [from,...near[from]]){
      if(j!==from&&!free(j))continue
      const pos=points[j],d=distance(anchor,j)
      let value=border(pos)?10000:0
      if(c===lead){
        value+=j===anchor?0:j===from?1000:2000
      }else{
        value+=Math.min(gap[j],100)*25+d*12+(j===from?0:3)
        if(square.includes(j))value-=width===2?49:width*88
        if(road.has(j))value-=2
        if(medic){
          if(d===1)value-=36
          if(dist[j]<dist[anchor])value+=32
          if(buddy!==lead&&range(buddy,pos)<=1)value-=12
        }else if(focus&&!retreat){
          const reach=p.melee?1:3
          value+=Math.max(0,range(pos,focus)-reach)*(p.melee?32:16)
          if(range(pos,focus)<=reach)value-=p.melee?96:48
          if(!p.melee&&range(pos,focus)===1)value+=16
        }
      }
      costs.set(j,value)
    }
    return costs
  })
  if(team.moves){
    for(let k=0;k<squad.length;k++)team.moves.push({c:squad[k],options:options[k]})
  }else resolveMoves(squad.map((c,k)=>({c,options:options[k]})),intents)
}

// Solve the same tick for every group together. Crossings can swap units
// without allowing two leaders to reserve the same destination.
export function resolveMoves(moves,intents){
  const destinations=assign(moves.map(m=>m.options))
  moves.forEach(({c},k)=>{
    const direction=offset.indexOf(destinations[k]-tile(c))
    if(direction>0)intents[c._id].move={direction}
  })
}
