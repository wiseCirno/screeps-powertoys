import {structures} from './room-actions.js'
import {boosts,spawnBudgetIssue} from './invasion-config.js'

// Local raid model. No game intents, live clocks or random choices. One step
// uses the parts that were alive at its start, then resolves HP and movement.
const attacker='sim-attacker'
const tile=o=>o.y*50+o.x
const pos=i=>({x:i%50,y:Math.floor(i/50)})
const point=o=>({x:o.x,y:o.y})
const range=(a,b)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y))
const barrier=o=>o.type==='constructedWall'||o.type==='rampart'
const walkable=new Set(['road','container','extractor'])
const fixed=new Set(['source','mineral','controller','keeperLair','deposit','powerBank','portal'])
const neighbors=Array.from({length:2500},(_,i)=>{
  const {x,y}=pos(i),result=[]
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    if((dx||dy)&&x+dx>=0&&x+dx<50&&y+dy>=0&&y+dy<50)result.push(i+dy*50+dx)
  }
  return result
})

export function powers(creep){
  const p={attack:0,ranged_attack:0,heal:0,move:0,work:0,claim:0,weight:0}
  for(const part of creep.body){
    if(part.type!=='move'&&part.type!=='carry')p.weight++
    if(part.hits&&Object.hasOwn(boosts,part.type)&&part.type!=='tough'){
      p[part.type]+=2+boosts[part.type].indexOf(part.boost)
    }
  }
  p.attack*=30
  p.work*=50
  p.ranged_attack*=10
  p.move*=2
  p.melee=Math.max(p.attack,p.work)
  return p
}

function damageTaken(creep,amount){
  let damage=amount
  let reduced=0
  for(const part of creep.body){
    if(!damage)break
    const ratio=part.type==='tough'?[1,.7,.5,.3][boosts.tough.indexOf(part.boost)+1]:1
    const absorbed=Math.min(damage,part.hits/ratio)
    reduced+=absorbed*(1-ratio)
    damage-=absorbed
  }
  return amount-Math.round(reduced)
}

function updateBody(creep){
  let hp=creep.hits
  for(let i=creep.body.length-1;i>=0;i--){
    creep.body[i].hits=Math.min(hp,100)
    hp-=creep.body[i].hits
  }
}

// A shared reverse Dijkstra field lets the whole group find a breach and
// regroup. Each cell is priced in roughly tenths of a tick, including time
// to dismantle all blocking layers. Rebuild only on a topology change.
export function routes(terrain,buildings,goals,dps){
  const cost=new Float64Array(2500),dist=new Float64Array(2500).fill(Infinity)
  const goal=[],blocker=[],shield=[],solid=new Set(),road=new Set(),heap=[]
  for(let i=0;i<2500;i++)cost[i]=terrain[i]&1?Infinity:terrain[i]&2?50:10
  for(const o of buildings){
    const i=tile(o)
    if(o.type==='road')road.add(i)
    if(fixed.has(o.type))cost[i]=Infinity
    if(!o.hits||!Object.hasOwn(structures,o.type)||walkable.has(o.type))continue
    if(o.type==='rampart')shield[i]=o
    else solid.add(i)
    if(!blocker[i]||shield[i]===o)blocker[i]=o
    cost[i]+=Math.ceil(o.hits/dps)*10
  }
  for(const i of road)if(Number.isFinite(cost[i]))cost[i]-=terrain[i]&2?43:3
  function push(i,d,target){
    if(d>=dist[i])return
    dist[i]=d
    goal[i]=target
    let k=heap.length
    while(k&&dist[heap[(k-1)>>1]]>d){
      heap[k]=heap[(k-1)>>1]
      k=(k-1)>>1
    }
    heap[k]=i
  }
  for(const o of goals){
    const i=tile(o)
    // Prefer active towers, but don't cross the room for one behind an
    // expensive rampart if an exposed spawn is already within reach.
    const priority=o.type==='tower'&&o.store.energy>=10?0:120
    push(i,priority+Math.ceil((shield[i]?.hits||0)/dps)*10,o)
  }
  while(heap.length){
    const i=heap[0],last=heap.pop()
    if(heap.length){
      let k=0
      while(k*2+1<heap.length){
        let child=k*2+1
        if(child+1<heap.length&&dist[heap[child+1]]<dist[heap[child]])child++
        if(dist[heap[child]]>=dist[last])break
        heap[k]=heap[child]
        k=child
      }
      heap[k]=last
    }
    for(const j of neighbors[i])push(j,dist[i]+cost[j],goal[i])
  }
  return {dist,goal,blocker,shield,road,solid}
}

export function closest(unit,others){
  let best=null
  for(const o of others)if(!best||range(unit,o)<range(unit,best))best=o
  return best
}

export function createInvasion({terrain,objects,units,entry,rampartHits}){
  if(!/^[0-3]{2500}$/.test(terrain)||!Number.isInteger(entry.x)||!Number.isInteger(entry.y)||
    Math.min(entry.x,entry.y,49-entry.x,49-entry.y)!==0||(terrain[tile(entry)]&1))throw new RangeError('Invalid room entrance')
  const room=objects.find(o=>o.room)?.room
  const queue=units.map(({name,body},index)=>{
    if(!body.length||body.length>50)throw new RangeError('Invalid creep body')
    const issue=spawnBudgetIssue(body,name)
    if(issue)throw new RangeError(issue)
    const hits=body.length*100
    return {_id:'sim-unit-'+index,type:'creep',user:attacker,name,room,...point(entry),hits,hitsMax:hits,
      body:body.map(({type,boost})=>({type,boost,hits:100})),fatigue:0,ageTime:1500,store:{},storeCapacity:0,actionLog:{}}
  })
  const dps=Math.max(1,queue.reduce((sum,c)=>{const p=powers(c);return sum+p.melee+p.ranged_attack},0))
  const buildings=[],guards=[],squad=[]
  for(const [index,o] of structuredClone(objects).entries()){
    o._id??='sim-object-'+index
    if(o.actionLog)o.actionLog={}
    if(o.type==='creep'&&Array.isArray(o.body)){
      o.hitsMax??=o.body.length*100
      o.hits??=o.hitsMax
      o.fatigue??=0
      updateBody(o)
      guards.push(o)
    }else{
      if(o.type==='rampart'&&Number.isFinite(rampartHits)){
        o.hits=Math.max(0,Math.floor(rampartHits))
        o.hitsMax=Math.max(o.hits,o.hitsMax||0)
        if(!o.hits)continue
      }
      if(o.type==='tower')o.store={...o.store,energy:o.store?.energy??o.energy??0}
      buildings.push(o)
    }
  }
  const primary=buildings.filter(o=>(o.type==='spawn'||o.type==='tower')&&o.hits)
  const goals=primary.length?primary:buildings.filter(o=>o.hits&&Object.hasOwn(structures,o.type)&&!walkable.has(o.type)&&!barrier(o))
  const stats={tick:0,total:units.length,destroyed:0,breaches:0,damage:0,towerEnergy:0}
  let status=!goals.length?'won':!queue.length?'lost':'running'
  let field=routes(terrain,buildings,goals,dps)
  function enter(){
    if(!queue.length||squad.some(c=>tile(c)===tile(entry)))return
    // A guard may already occupy the selected border cell in a snapshot.
    // Stay on the same continuous exit strip, never jump across a wall.
    let gate=entry
    if(guards.some(c=>tile(c)===tile(entry))){
      const horizontal=entry.y===0||entry.y===49
      const waiting=[entry],seen=new Set([tile(entry)])
      gate=null
      while(waiting.length&&!gate){
        const current=waiting.shift()
        for(const j of neighbors[tile(current)]){
          const p=pos(j)
          if(seen.has(j)||terrain[j]&1||(horizontal?p.y!==entry.y:p.x!==entry.x))continue
          seen.add(j)
          if(![...squad,...guards].some(c=>tile(c)===j)){gate=p;break}
          waiting.push(p)
        }
      }
      if(!gate)return
    }
    squad.push(Object.assign(queue.shift(),point(gate)))
  }
  enter()
  function snapshot(){
    const target=field.goal[tile(squad[0]||entry)]||goals[0]
    return {...stats,status,pending:queue.length,alive:squad.length+queue.length,targetsLeft:goals.length,
      target:target?{_id:target._id,type:target.type,...point(target)}:null,
      objects:structuredClone([...buildings,...guards,...squad])}
  }
  function step(){
    if(status!=='running')return snapshot()
    stats.tick++
    const units=[...squad,...guards],abilities=new Map(),damage=new Map(),healing=new Map()
    const occupied=new Map(units.map(c=>[tile(c),c]))
    const {dist,blocker,shield,goal,road,solid}=field
    for(const c of units){
      c.actionLog={}
      abilities.set(c,powers(c))
    }
    function hit(from,target,amount,key){
      from.actionLog[key]=point(target)
      damage.set(target,(damage.get(target)||0)+amount)
      if(target.type==='creep')target.actionLog.attacked=point(from)
    }
    // Concentrate fire, switching targets once a lethal volley is queued.
    for(const tower of buildings){
      if(tower.type!=='tower')continue
      tower.actionLog={}
      if(tower.store.energy<10||tower.off)continue
      const target=closest(tower,squad.filter(c=>damageTaken(c,damage.get(c)||0)<c.hits))
      if(!target)continue
      hit(tower,target,600-30*Math.min(15,Math.max(0,range(tower,target)-5)),'attack')
      tower.store.energy-=10
      stats.towerEnergy+=10
    }
    function heal(c,allies){
      const power=abilities.get(c).heal
      if(!power)return 0
      let target=null,worst=0
      for(const ally of allies){
        const deficit=ally.hitsMax-ally.hits+damageTaken(ally,damage.get(ally)||0)-(healing.get(ally)||0)
        if(range(c,ally)<=3&&deficit>worst){target=ally;worst=deficit}
      }
      if(!target)return 0
      const near=range(c,target)<=1
      c.actionLog[near?'heal':'rangedHeal']=point(target)
      healing.set(target,(healing.get(target)||0)+power*(near?12:4))
      target.actionLog.healed=point(c)
      return near?1:3
    }
    for(const c of guards){
      const enemy=closest(c,squad),p=abilities.get(c)
      if(!enemy)continue
      if(range(c,enemy)<=1&&p.attack)hit(c,enemy,p.attack,'attack')
      if(range(c,enemy)<=3&&p.ranged_attack)hit(c,enemy,p.ranged_attack,'rangedAttack')
    }
    const plans=new Map()
    const front=[...squad].sort((a,b)=>dist[tile(a)]-dist[tile(b)])
    const lead=front.find(c=>abilities.get(c).melee||abilities.get(c).ranged_attack)
    let blockingGuard
    for(const c of front){
      const i=tile(c),p=abilities.get(c)
      const options=neighbors[i].filter(j=>Number.isFinite(dist[j])).sort((a,b)=>dist[a]-dist[b])
      const next=options[0],objective=goal[i]||closest(c,goals)
      const obstruction=blocker[next]
      // A WORK-only lead cannot attack a creep guarding a choke point.
      // Let an accompanying ranged fighter clear the same lane.
      if(c===lead&&guards.includes(occupied.get(next)))blockingGuard=occupied.get(next)
      const nearby=closest(c,guards.filter(g=>(p.attack||p.ranged_attack||shield[tile(g)])&&
        (abilities.get(g).attack||abilities.get(g).ranged_attack||g===occupied.get(next)||g===blockingGuard)))
      const priority=[nearby,objective,obstruction].filter(Boolean)
      const curing=(!p.melee||!priority.some(o=>range(c,o)<=1))&&heal(c,squad)
      const aim=r=>priority.find(o=>range(c,o)<=r)
      const melee=aim(1),ranged=aim(3)
      if(!curing&&melee&&p.melee){
        const target=shield[tile(melee)]||melee
        const power=target.type==='creep'?p.attack:p.melee
        if(power)hit(c,target,power,'attack')
      }
      if(curing!==3&&ranged&&p.ranged_attack)hit(c,shield[tile(ranged)]||ranged,p.ranged_attack,'rangedAttack')
      plans.set(c,{options,hold:(p.melee&&melee)||(!p.melee&&p.ranged_attack&&ranged)})
    }
    for(const c of guards)if(!c.actionLog.attack&&!c.actionLog.rangedAttack)heal(c,guards)
    // Move leaders first, so a follower may enter a just-vacated tile.
    // A medic in a choke point can exchange places with an advancing fighter.
    const moved=new Set()
    function advance(c,to){
      occupied.set(to,c)
      Object.assign(c,pos(to))
      c.fatigue+=abilities.get(c).weight*(road.has(to)?1:terrain[to]&2?10:2)
      moved.add(c)
    }
    for(const c of [...front,...guards]){
      const p=abilities.get(c),i=tile(c),plan=plans.get(c)
      if(!moved.has(c)&&c.fatigue===0&&p.move){
        let next
        const free=j=>!occupied.has(j)&&Number.isFinite(dist[j])&&(!blocker[j]||(!plan&&!solid.has(j)))
        if(plan){
          const support=!p.melee&&!p.ranged_attack
          const entering=i===tile(entry)&&queue.length>0
          if(entering||(!plan.hold&&(!support||!lead||range(c,lead)>1))){
            next=plan.options.find(j=>free(j)&&dist[j]<dist[i])
            if(entering)next??=plan.options.find(free)
            if(next===undefined&&!support){
              const ahead=plan.options[0],ally=occupied.get(ahead),other=abilities.get(ally)
              if(ally&&plans.has(ally)&&dist[ahead]<dist[i]&&!moved.has(ally)&&!ally.fatigue&&other.move&&!other.melee&&!other.ranged_attack){
                advance(ally,i)
                next=ahead
              }
            }
          }
        }else if(p.attack||p.ranged_attack){
          const target=closest(c,squad)
          if(target&&range(c,target)>(p.attack?1:3)){
            next=neighbors[i].find(j=>free(j)&&range(pos(j),target)<range(c,target))
          }
        }
        if(next!==undefined){
          if(occupied.get(i)===c)occupied.delete(i)
          advance(c,next)
        }
      }
    }
    for(const team of [squad,guards])for(let i=team.length-1;i>=0;i--){
      const c=team[i]
      c.fatigue=Math.max(0,c.fatigue-abilities.get(c).move)
      c.hits=Math.min(c.hitsMax,c.hits-damageTaken(c,damage.get(c)||0)+(healing.get(c)||0))
      if(c.hits<=0)team.splice(i,1)
      else updateBody(c)
    }
    let changed=false
    for(const [target,amount] of damage){
      if(target.type==='creep')continue
      stats.damage+=Math.min(amount,target.hits)
      target.hits-=amount
      if(target.hits>0)continue
      stats.destroyed++
      if(barrier(target))stats.breaches++
      buildings.splice(buildings.indexOf(target),1)
      if(goals.includes(target))goals.splice(goals.indexOf(target),1)
      changed=true
    }
    if(changed)field=routes(terrain,buildings,goals,dps)
    if(!goals.length)status='won'
    else if(!queue.length&&!squad.length)status='lost'
    else if(stats.tick>=1500)status='timeout'
    else enter()
    return snapshot()
  }
  return {step,snapshot}
}
