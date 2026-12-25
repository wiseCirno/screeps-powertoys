import assert from 'node:assert/strict'
import test from 'node:test'
import {createTerrainCache,packTerrain} from '../ui/map-terrain.js'
import {roomFlags,availability,placementError,sampleName,placeSample,withSampleSites,structures,
  siteDraft,draftCapacity,sendSites,removalAction,removalTarget,sameTarget,removeSample} from '../ui/room-actions.js'
import {advanceRoom,visibleObjects} from '../ui/live-data.js'

const ground='0123'.repeat(625),plain='0'.repeat(2500)
test('site planning fills skipped cells, deduplicates strokes and lets a tap remove one tile',()=>{
  const check=([x])=>x===7?'roomSpot':undefined
  const a=siteDraft([], [5,5],[9,9],10,check)
  assert.equal(a.error,'roomSpot')
  assert.deepEqual(a.points,[[5,5],[6,6],[8,8],[9,9]])
  const b=siteDraft(a.points,[9,9],[5,5],10,check)
  assert.deepEqual(b,a)
  assert.deepEqual(siteDraft(b.points,[6,6],null,3,check).points,[[5,5],[8,8],[9,9]])
  const c=siteDraft([], [6,6],[10,6],2,check)
  assert.deepEqual(c,{points:[[6,6],[8,6]],error:'roomLimit'})
  assert.equal(siteDraft([], [6,6],[6,6],2,check).points.length,1)
})

test('site drafts respect structure limits and existing local sites',()=>{
  const objects=Array.from({length:98},()=>({type:'constructionSite',user:'me'}))
  objects.push({type:'constructionSite',user:'other'})
  assert.equal(draftCapacity('road',{road:Infinity},objects,'me'),2)
  assert.equal(draftCapacity('tower',{tower:1},objects,'me'),1)
  assert.equal(draftCapacity('storage',{storage:0},objects,'me'),0)
})

test('placement stops on the first failure and excludes uncertain or accepted tiles from a subsequent draft',async()=>{
  for(const reason of ['limited','roomSpot','network']){
    const sent=[],events=[]
    await sendSites('rampart',[[2,2],[3,3],[4,4]],new AbortController().signal,async input=>{
      sent.push(input)
      if(input.x===3)throw reason
    },(done,error)=>events.push([done,error]))
    assert.deepEqual(sent,[{kind:'rampart',x:2,y:2},{kind:'rampart',x:3,y:3}])
    assert.deepEqual(events,[[1,undefined],reason==='network'?[2,'txUnknown']:[1,reason]])
  }
})

test('cancelling a placement during an in-flight request stops the queue and ignores its callback',async()=>{
  const controller=new AbortController(),sent=[]
  await sendSites('road',[[2,2],[3,3]],controller.signal,async input=>{
    sent.push(input)
    controller.abort()
  },()=>assert.fail('stale result'))
  assert.deepEqual(sent,[{kind:'road',x:2,y:2}])
})

test('removal follows ownership and the reviewed object even on a shared tile',()=>{
  const mine={type:'controller',user:'me'},other={...mine,user:'other'}
  const structure={_id:'building',x:20,y:30,type:'spawn'}
  const rampart={...structure,_id:'wall',type:'rampart'}
  const site={...structure,type:'constructionSite',structureType:'spawn',user:'me'}
  assert.equal(removalAction(structure,mine,'me'),'roomDestroy')
  assert.equal(removalAction(structure,other,'me'),undefined)
  assert.equal(removalAction(site,other,'me'),'roomRemoveSite')
  assert.equal(removalAction({...site,user:'other'},other,'me'),undefined)
  for(const type of ['controller','creep','mineral','source','unclaim','portal']){
    assert.equal(removalAction({...structure,type},mine,'me'),undefined)
  }
  assert.equal(removalAction({...structure,type:'constructedWall',decayTime:15},mine,'me'),undefined)
  const target=removalTarget(structure)
  assert.ok(sameTarget({...structure,hits:123},target))
  assert.ok(!sameTarget(rampart,target))
  assert.ok(!sameTarget({...structure,_id:'replacement'},target))
  assert.ok(!sameTarget(structure,removalTarget(site)))
  const [flag]=roomFlags('alpha~3~5~20~30')
  assert.equal(removalAction(flag,other,'me'),'roomRemoveFlag')
  assert.ok(!sameTarget({...flag,x:19},removalTarget(flag)))
})
test('demo removal never reuses IDs or removes the same building in a different room',()=>{
  const account={profile:{id:'me'}},room='E0N0'
  const flag=placeSample(account,'a',room,{kind:'flag',name:'Flag1',x:1,y:2})
  const site=placeSample(account,'a',room,{kind:'tower',x:2,y:2})
  removeSample(account,'a',room,flag)
  assert.equal(sampleName(account,'a','flag'),'Flag1')
  const next=placeSample(account,'a',room,{kind:'flag',name:'Flag1',x:1,y:2})
  assert.notEqual(next._id,site._id)
  const make=name=>withSampleSites({objects:{b0:{type:'spawn',_id:'b0'}}},account,'a',name)
  const before=make(room)
  removeSample(account,'a',room,before.objects.b0)
  removeSample(account,'a',room,site)
  assert.deepEqual(Object.values(make(room).objects),[next])
  assert.ok(before.objects.b0&&make('E1N0').objects.b0)
})

test('packed terrain survives eviction and a fresh cache without mixing shards or adjacent sectors',async()=>{
  const records=new Map()
  const store=async(key,changes)=>{
    if(changes)records.set(key,{...records.get(key),...structuredClone(changes)})
    return structuredClone(records.get(key))
  }
  assert.equal(packTerrain(ground).length,625)
  assert.equal(packTerrain(ground)[0],27)
  assert.equal(packTerrain(ground+'1'),undefined)
  const cache=createTerrainCache(store,1)
  await cache.save('a',new Map([['W1N1',ground],['W9N9','invalid']]))
  await cache.save('a',new Map([['W9N9',plain],['E0S0',plain]]))
  await cache.save('b',new Map([['W1N1',plain]]))
  assert.equal(records.size,3)
  assert.equal((await cache.read('a',['W1N1'])).get('W1N1'),ground)
  const fresh=createTerrainCache(store)
  assert.deepEqual(await fresh.read('a',['W1N1','W9N9','E0S0','W0N1']),
    new Map([['W1N1',ground],['W9N9',plain],['E0S0',plain]]))
  assert.equal((await fresh.read('b',['W1N1'])).get('W1N1'),plain)
  assert.deepEqual((await fresh.read('a',['W1N1'],true)).get('W1N1'),packTerrain(ground))
})
test('map and room calls share in-flight terrain, skipping loaded rooms even without disk access',async()=>{
  const cache=createTerrainCache(async()=>{throw Error('quota')})
  const calls=[]
  const fetch=async names=>{
    calls.push(names)
    return new Map(names.map(n=>[n,ground]))
  }
  const [map,room]=await Promise.all([
    cache.fill('a',['E0N0','E1N0'],new Map([['E0N0',plain]]),fetch),
    cache.fill('a',['E1N0'],new Map(),fetch)
  ])
  assert.deepEqual(calls,[['E1N0']])
  assert.equal(map.get('E0N0'),plain)
  assert.equal(room.get('E1N0'),ground)
  assert.deepEqual(await cache.read('a',['E1N0']),room)
})
test('opening a room can recover from a cancelled map request or a corrupt local sector',async()=>{
  const cache=createTerrainCache(async()=>({E0N0:new Uint8Array(1)}))
  assert.equal((await cache.read('a',['E0N0'])).size,0)
  const batch=cache.fill('a',['E0N0'],new Map(),async()=>{throw 'cancelled'})
  const room=cache.fill('a',['E0N0'],new Map(),async()=>new Map([['E0N0',plain]]))
  await assert.rejects(batch,e=>e==='cancelled')
  assert.equal((await room).get('E0N0'),plain)
})
test('live flags keep both colors and escaped names through sparse and empty ticks',()=>{
  const raw='A$TILDE$B$VLINE$C~2~10~0~49|bad~1~0~2~3|bad~1~1~20~50'
  assert.deepEqual(roomFlags(raw),[{type:'flag',_id:'flag:A~B|C',name:'A~B|C',color:2,secondaryColor:10,x:0,y:49}])
  const frame=advanceRoom(null,{tick:1,objects:{},flags:raw})
  const next=advanceRoom(frame,{tick:2,objects:{}})
  assert.deepEqual(visibleObjects(next),roomFlags(raw))
  assert.deepEqual(visibleObjects(advanceRoom(next,{tick:3,objects:{},flags:null})),[])
})
test('construction limits include sites, controller level and foreign reservations',()=>{
  const self={type:'controller',user:'me',level:3}
  const left=availability([self,{type:'tower'},{type:'constructionSite',structureType:'extension'}],'me')
  assert.equal(Object.keys(left).length,16)
  assert.equal(left.tower,0)
  assert.equal(left.extension,9)
  assert.equal(left.road,Infinity)
  assert.equal(availability([{type:'controller',reservation:{user:'me'}}],'me').container,5)
  for(const ctrl of [self,{type:'controller',reservation:{user:'me'}}]){
    assert.ok(Object.values(availability([ctrl],'other')).every(n=>!n))
  }
})
test('tile checks allow flags at exits, mineral extraction, and compatible road and rampart overlays',()=>{
  const left=availability([{type:'controller',level:8,user:'me'}],'me')
  const check=(kind,type,terrain=plain)=>placementError(kind,[4,5],terrain,[{type,x:4,y:5}],left)
  assert.equal(placementError('flag',[0,49],plain,[],left),undefined)
  assert.equal(placementError('road',[0,5],plain,[],left),'roomSpot')
  assert.equal(check('extractor','mineral'),undefined)
  assert.equal(check('extractor','source'),'roomSpot')
  assert.equal(check('container','road'),undefined)
  assert.equal(check('rampart','spawn'),undefined)
  assert.equal(check('tower','constructionSite'),'roomSpot')
  assert.equal(check('tower','road'),'roomSpot')
  assert.equal(check('tower','creep','1'.repeat(2500)),'roomSpot')
  for(const kind of Object.keys(structures))assert.equal(placementError(kind,[3,4],plain,[],{}),'roomLimit')
})
test('demo placements survive ticks within the same room and login only',()=>{
  const account={profile:{id:'me'}}
  const input={kind:'flag',x:4,y:7,name:'Flag1',color:5,secondaryColor:2}
  placeSample(account,'a','E0N0',input)
  assert.throws(()=>placeSample(account,'a','W1S1',input),e=>e==='roomNameTaken')
  assert.equal(sampleName(account,'a','flag'),'Flag2')
  placeSample(account,'a','E0N0',{kind:'container',x:1,y:6})
  const list=(a,s,r)=>visibleObjects(withSampleSites({objects:{}},a,s,r))
  assert.deepEqual(list(account,'a','E0N0').map(o=>o.type),['flag','constructionSite'])
  assert.equal(list(account,'b','E0N0').length+list(account,'a','W1S1').length+list({...account},'a','E0N0').length,0)
})
