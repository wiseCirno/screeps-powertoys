import {test} from 'node:test'
import assert from 'node:assert/strict'
import {advanceRoom,memoryChange,canEdit,consoleLines,parseEdit,visibleObjects,liveObjects} from '../ui/live-data.js'
import {currentSeason,standings} from '../ui/account.js'
import {messages} from '../ui/i18n.js'

test('month uses UTC and does not fall back to a stale season',async()=>{
  const res=await standings(async(kind,q)=>{
    assert.equal(kind,'rank')
    assert.equal(q.season,currentSeason())
    return {rank:0}
  },'Example')
  assert.equal(res.world,1)
  assert.equal(res.season,new Date().toISOString().slice(0,7))
})

test('unnumbered initial snapshot and nested diffs preserve the frame being inspected',()=>{
  const first=advanceRoom(null,{objects:{a:{type:'creep',x:2,y:5,body:[{type:'move',hits:100}],store:{energy:5}},b:{type:'road',x:8,y:9}},users:{u:{username:'Example'}}})
  const next=advanceRoom(first,{gameTime:5,objects:{a:{x:3,body:{0:{hits:75}},store:{energy:null}},b:null}})
  assert.equal(liveObjects(next).length,1)
  assert.deepEqual(next.objects.a,{type:'creep',x:3,y:5,body:[{type:'move',hits:75}],store:{}})
  assert.equal(first.objects.a.body[0].hits,100)
  assert.equal(first.objects.a.store.energy,5)
  assert.equal(first.objects.b.x,8)
  assert.equal(next.users.u.username,'Example')
  assert.equal(advanceRoom(next,{objects:{a:null},gameTime:4}),next)
  assert.equal(advanceRoom(undefined,{objects:{},gameTime:7}).objects.a,undefined)
})

test('spawning creeps stay in the patch history but not on the map, including when rewinding',()=>{
  const first=advanceRoom(null,{tick:23,objects:{
    s:{type:'spawn',x:21,y:21,spawning:{name:'Scout'}},
    a:{type:'creep',name:'Scout',x:21,y:21},
    b:{type:'creep',name:'Miner',x:25,y:26,spawning:true,body:[{type:'move'}]},
    c:{type:'creep',name:'Carry',x:20,y:21,spawning:false}
  }})
  const names=frame=>visibleObjects(frame).map(o=>o.name||o.type)
  assert.deepEqual(names(first),['spawn','Carry'])
  const next=advanceRoom(first,{tick:24,objects:{s:{spawning:null},a:{x:20},b:{spawning:false,y:27}}})
  assert.deepEqual(names(next),['spawn','Scout','Miner','Carry'])
  assert.equal(next.objects.b.body[0].type,'move')
  assert.deepEqual(names(first),['spawn','Carry'])
})

test('console isolates shard messages, results, errors and limits huge batches',()=>{
  const packet={shard:'shard2',messages:{log:['<a>untrusted</a>'],results:['0']},error:'bad'}
  assert.deepEqual(consoleLines(packet,'shard1'),[])
  assert.deepEqual(consoleLines(packet,'shard2').map(l=>l.kind),['log','result','error'])
  assert.equal(consoleLines({messages:{log:Array(750).fill('test')}},'shard1').length,500)
})

test('Memory edits only support unambiguous non-root JSON paths',()=>{
  assert.equal(canEdit(['rooms','E1N1','foo-bar','0']),true)
  assert.equal(canEdit([]),false)
  assert.equal(canEdit(['creeps','Worker.1']),true)
  for(const key of ['','__proto__','prototype','constructor',"z'","\\"])assert.equal(canEdit(['rooms',key]),false)
  for(const invalid of ['undefined','{"key":','{"x":[{"__proto__":1}]}','1e13000','9007199254740993'])assert.throws(()=>parseEdit(invalid))
  assert.deepEqual(parseEdit('[null,true,"str",4]'),[null,true,'str',4])
  for(const key of ['console','cmdRun','staleMemory','streamLive','liftLimit'])assert.equal(messages[key].length,8)
})

test('editing a single primitive targets the leaf, structural edits preserve the selected scope',()=>{
  const keys=['creeps','Worker.1'],before={target:[20,26],working:false}
  assert.deepEqual(memoryChange(keys,before,{...before,target:[20,23]}),{
    keys:['creeps','Worker.1','target','1'],before:26,value:23
  })
  assert.deepEqual(memoryChange(keys,before,{...before,working:true}),{
    keys:[...keys,'working'],before:false,value:true
  })
  assert.deepEqual(memoryChange(keys,before,{target:[20,21],working:true}).keys,keys)
  assert.deepEqual(memoryChange(keys,before,{...before,extra:0}).keys,keys)
  assert.deepEqual(memoryChange(keys,before,{...before,target:[20]}).keys,[...keys,'target'])
})
