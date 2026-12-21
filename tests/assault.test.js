import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import {bundle} from '../scripts/bundle-simulation.mjs'
import {assault,attacker,objectives} from '../simulation/assault.js'
import {expandSquad,squadPreset} from '../ui/invasion-config.js'

const plain='0'.repeat(2500)
function creep(_id,x,y,parts,user=attacker){
  const body=parts.map(type=>({type,hits:100}))
  return {_id,x,y,type:'creep',body,user,hits:body.length*100,hitsMax:body.length*100}
}
const structure=(_id,type,x,y,hits=3000)=>({_id,x,y,type,hits,hitsMax:hits,user:'home'})
const spawn=structure('spawn','spawn',25,25,5000)
const plan=(objects,terrain=plain)=>assault(terrain,objects,objectives(objects)).intents

test('a breaker, brawler and ranger focus the same breach, including layered tiles',()=>{
  const team=[creep('work',24,24,['work','move']),creep('fighter',25,24,['attack','move']),
    creep('ranger',24,22,['ranged_attack','move'])]
  const rampart=structure('cover','rampart',25,25,500000)
  const objects=[...team,rampart,spawn]
  const before=structuredClone(objects)
  const intents=plan(objects)
  assert.equal(intents.work.dismantle.id,'cover')
  assert.equal(intents.fighter.attack.id,'cover')
  assert.equal(intents.ranger.rangedAttack.id,'cover')
  assert.deepEqual(objects,before)
  assert.equal(plan([...team,spawn]).work.dismantle.id,'spawn')
})

test('a full-health breaker gets a pre-heal and keeps working under tower fire',()=>{
  const breaker=creep('a',25,24,['tough','work','move','heal'])
  breaker.body[0].boost='XGHO2'
  const medic=creep('m',24,23,['heal','heal','move'])
  const tower={...structure('t','tower',25,39),store:{energy:1000}}
  const {a,m}=plan([breaker,medic,spawn,tower])
  assert.equal(a.dismantle.id,'spawn')
  assert.equal(m.heal.id,'a')
  assert.equal(plan([breaker,medic,spawn]).m.heal,undefined)
})

test('reserve lethal damage, switch targets and avoid mass fire on shielded defenders',()=>{
  const archers=['a','b'].map((id,i)=>creep(id,22,23+i,['ranged_attack','ranged_attack','ranged_attack','move']))
  const healer=creep('medic',25,21,['move','heal'],'home')
  healer.hits=healer.body[1].hits=10
  healer.body[0].hits=0
  const foe=creep('foe',19,24,['attack','move'],'home')
  const duo=plan([...archers,healer,foe,{...spawn,x:28}])
  assert.equal(duo.a.rangedAttack.id,'medic')
  assert.equal(duo.b.rangedAttack.id,'foe')
  const cover=structure('wall','rampart',19,24)
  const covered=plan([archers[0],foe,spawn,cover])
  assert.notEqual(covered.a.rangedAttack?.id,'foe')
  assert.equal(covered.a.rangedMassAttack,undefined)
})

test('a ranger fires a mass attack into adjacent targets and can heal at the same time',()=>{
  const ranger=creep('a',24,24,['ranged_attack','heal','move'])
  ranger.hits-=10
  const tower={...structure('t','tower',25,24),store:{energy:0}}
  const {a}=plan([ranger,spawn,tower])
  assert.deepEqual(a.rangedMassAttack,{})
  assert.equal(a.rangedAttack,undefined)
  assert.equal(a.heal.id,'a')
})

test('a medic yields in a one-tile corridor and a shooter clears the blocking worker',()=>{
  const passage='1'.repeat(1250)+'0'.repeat(50)+'1'.repeat(1200)
  const medic=creep('medic',22,25,['heal','move'])
  const breaker=creep('breaker',21,25,['work','move'])
  const shooter=creep('ranger',20,25,['ranged_attack','move'])
  const worker=creep('worker',23,25,['work','move'],'home')
  const action=plan([medic,breaker,shooter,worker,spawn],passage)
  assert.equal(action.ranger.rangedAttack.id,'worker')
  assert.equal(action.breaker.move.direction,3)
  assert.equal(action.medic.move.direction,7)
})

test('a lone dismantler detours around a worker and never tries to dismantle a creep',()=>{
  const breaker=creep('a',22,25,['work','move'])
  const line=[24,25,26].map(y=>creep('w'+y,23,y,['move'],'home'))
  const {a}=plan([breaker,...line,spawn])
  assert.ok([1,5].includes(a.move.direction))
  assert.equal(a.dismantle,undefined)
})

// Synthetic room, stock processor. No account, server or external script.
test('a quad forms up, absorbs six towers, recovers and breaches the line',async()=>{
  const input={name:'W1N1',shard:'shard2',terrain:plain,player:{id:'home',name:'Demo'},
    units:expandSquad(squadPreset('simSiege')),entry:{x:25,y:0},time:1000,
    objects:[
      {_id:'control',x:20,y:38,type:'controller',level:8,user:'home',downgradeTime:20000},
      {...spawn,y:24,name:'Home',store:{energy:300},storeCapacityResource:{energy:300}},
      ...[[-4,0],[-2,0],[0,0],[2,0],[4,0],[0,2]].map(([dx,dy],i)=>({
        ...structure('t'+i,'tower',25+dx,20+dy),store:{energy:1000},storeCapacityResource:{energy:1000}})),
      ...Array.from({length:50},(_,x)=>({...structure('r'+x,'rampart',x,18,200000),nextDecayTime:2000}))
    ]}
  const ctx=vm.createContext({})
  vm.runInContext(await bundle(),ctx)
  let f,formed=false,regrouped=false
  for(let tick=0;tick<250;tick++){
    f=JSON.parse(await ctx.dispatch(tick===0?JSON.stringify(input):'null'))
    const attackers=f.objects.filter(c=>c.type==='creep'&&c.user===attacker)
    const xs=new Set(attackers.map(c=>c.x)),ys=new Set(attackers.map(c=>c.y))
    assert.equal(new Set(attackers.map(c=>c.x+c.y*50)).size,attackers.length)
    if(attackers.length===4&&xs.size===2&&ys.size===2&&Math.max(...xs)-Math.min(...xs)===1&&
      Math.max(...ys)-Math.min(...ys)===1)formed=true
    if(f.damage>0&&Math.max(...ys)<15)regrouped=true
    if(f.status!=='running')break
  }
  assert.ok(formed&&regrouped)
  assert.ok(f.breaches>0&&f.towerEnergy>0)
  assert.equal(f.status,'won')
  assert.equal(f.alive,4)
})
