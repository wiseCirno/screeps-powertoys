import assert from 'node:assert/strict'
import test from 'node:test'
import {scanMap} from '../ui/data.js'
import {worldIndex} from '../ui/world.js'
import {objectsAt,bodyParts,remaining,signInfo,floatingPosition} from '../ui/room-info.js'
import {roomDecorations,textureName} from '../ui/decorations.js'
import {sampleFrame} from '../ui/live-data.js'
import {demo} from '../ui/sample.js'

test('tour rooms share a navigable layout across overview, room and replay',()=>{
  const {rooms}=demo('overview','shard0')
  for(const room of rooms){
    const {terrain,buildings,patrol}=room
    assert.equal(terrain.length,2500)
    const tiles=new Map()
    for(const [kind,x,y] of buildings){
      const key=y*50+x
      if(kind==='rampart')continue
      assert.ok(!tiles.has(key),kind+' overlaps '+tiles.get(key)+' at '+[x,y])
      tiles.set(key,kind)
      if(!['controller','mineral','source'].includes(kind))assert.notEqual(terrain[key],'1')
    }
    for(const [i,[x,y]] of patrol.entries()){
      const [a,b]=patrol.at(i-1)
      assert.equal(Math.max(Math.abs(a-x),Math.abs(b-y)),1)
      assert.equal(tiles.get(y*50+x),'road')
    }
    const count=kind=>buildings.filter(([t])=>kind===t).length
    assert.equal(count('extension'),room.level===8?60:room.level===6?40:0)
    assert.equal(count('spawn'),room.level===8?2:room.level===6?1:0)
    assert.equal(count('lab'),room.level===8?10:room.level===6?3:0)
    const objects=Object.values(sampleFrame(room,100,'demo',{}).objects)
    const workers=objects.filter(o=>o.type==='creep')
    assert.equal(new Set(workers.map(o=>o.y*50+o.x)).size,room.creeps)
    if(!room.home)continue
    const terminal=objects.find(o=>o.type==='terminal')
    assert.deepEqual(objectsAt(objects,[terminal.x,terminal.y]).map(o=>o.type),['terminal','rampart'])
    const extensions=objects.filter(o=>o.type==='extension')
    assert.ok(extensions.some(o=>!o.store.energy)&&extensions.some(o=>o.store.energy))
  }
})

test('map scan retains signs on neutral tiles, signer and reservation independently',async()=>{
  const users={a:{username:'Alpha',badge:{type:1}},b:{username:'Bravo'}}
  const sign={user:'a',text:'<not markup>',time:20,datetime:1700000000000}
  const stats={E0S0:{own:{user:'b',level:0},sign,isPowerEnabled:false},
    E0N0:{sign:{text:'Public',username:'Charlie'},isPowerEnabled:true},W0S0:{},W0N0:{}}
  const data=await scanMap(async kind=>kind==='world'?{width:2,height:2}:{stats,users,gameTime:21},'b')
  const world=worldIndex(data,[],{})
  assert.equal(world.cells.get('E0S0').owner,'Bravo')
  assert.equal(world.cells.get('E0S0').level,0)
  assert.deepEqual(world.roomInfo.E0S0,{power:false,sign:{text:sign.text,username:'Alpha',at:sign.datetime,tick:20}})
  assert.equal(world.roomInfo.E0N0.sign.username,'Charlie')
  assert.equal(world.roomInfo.E0N0.power,true)
  assert.equal(world.roomInfo.W0S0,undefined)
  assert.equal(signInfo({text:'   '}),undefined)
  assert.equal(signInfo({user:'abc',text:'Test',datetime:'invalid'},{}).username,undefined)
})

test('tile inspection keeps buildings before ramparts and honors animated hit targets',()=>{
  const objects=['rampart','road','terminal','creep'].map((type,i)=>({type,_id:String(i),x:i===3?7:6,y:9}))
  const types=hits=>hits.map(o=>o.type)
  assert.deepEqual(types(objectsAt(objects,[6,9])),['terminal','road','rampart'])
  assert.deepEqual(types(objectsAt(objects,[6,9],'3')),['creep','terminal','road','rampart'])
  assert.deepEqual(types(objectsAt(objects.slice(0,1),[6,9])),['rampart'])
  assert.equal(objects[0].type,'rampart')
  assert.deepEqual(objectsAt(objects,[1,9]),[])
})

test('ordered body parts keep destroyed, damaged and boosted segments and use the displayed tick',()=>{
  const parts=bodyParts({3:{type:'move'},1:{type:'work',hits:45,boost:'XUHO2'},0:{type:'tough',hits:0},2:null})
  assert.deepEqual(parts.map(p=>p.hits),[0,45,100])
  assert.equal(parts[1].boost,'XUHO2')
  assert.equal(remaining(1432,1010),422)
  assert.equal(remaining(1432,0),undefined)
  assert.equal(remaining(1432,1440),0)
})

test('map tooltip follows local pointer and stays inside narrow zoomed maps',()=>{
  for(const x of [0,134,407])for(const y of [0,116,353]){
    const [left,top]=floatingPosition({x,y},{w:408,h:354},{w:239,h:206})
    assert.ok(left>=8&&left+239<=400&&top>=8&&top+206<=346)
  }
})

test('room art allows only known assets, skips broken layers and shares texture work',async()=>{
  const file='ab'.repeat(20)+'.png'
  const url='https://s3.amazonaws.com/static.screeps.com/decorations/'+file
  for(const bad of [url+'?x',url.replace('s3.amazonaws','other'),url.replace(file,'../'+file),'data:,x'])
    assert.equal(textureName(bad),undefined)
  const active={foregroundColor:'url(bad)',strokeWidth:200,alpha:.5}
  const data={decorations:[
    {active,decoration:{type:'wallLandscape',foregroundUrl:url}},
    {active,decoration:{type:'floorLandscape',floorForegroundUrl:url.replace('.png','.svg')}},
    {active,decoration:{type:'creep',graphics:[{url}]}},
    {active,decoration:{type:'wallGraffiti',graphics:[{url:'https://example.org/a.png'}]}},
    {active,decoration:{type:'unsupported'}},null
  ]}
  const calls=[]
  const result=await roomDecorations('W0N0',async()=>data,()=>true,async name=>{
    calls.push(name)
    if(name.endsWith('.svg'))throw Error('offline')
    return 'fixture'
  })
  assert.equal(calls.length,2)
  assert.deepEqual(result.map(x=>x.decoration.type),['wallLandscape','creep'])
  assert.equal(result[0].foregroundColor,'#ffffff')
  assert.equal(result[0].strokeWidth,100)
  assert.equal(result[1].decoration.graphics[0].url,'fixture')
  assert.deepEqual(await roomDecorations('W0N0',async()=>data,()=>false),[])
})
