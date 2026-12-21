import test from 'node:test'
import assert from 'node:assert/strict'
import {indexedDB} from 'fake-indexeddb'
import {mapAge,mapOptions,mapDefaults,setMapOptions,refreshShard} from '../ui/map-cache.js'
import {createSectorCache,createTerrainCache,packTerrain} from '../ui/map-terrain.js'
import {cacheRoomObjects,fixedMarkers,layoutPreviews} from '../ui/map-layout.js'
import {createTiles} from '../ui/world-tiles.js'
import {worldIndex} from '../ui/world.js'
import {createReads} from '../ui/reads.js'

const hour=3600000
test('map defaults, independent expiry, invalid settings and a shard refresh',async t=>{
  const prefs=new Map()
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)
  }})
  t.after(()=>{setMapOptions(mapDefaults);delete globalThis.localStorage})
  assert.deepEqual(mapOptions(),{terrain:2160,minerals:-1,buildings:1,strongholds:24})
  let now=1000
  const factory=kind=>createSectorCache(kind,{clock:()=>now,store:async()=>null})
  const caches=Object.keys(mapDefaults).map(factory)
  for(const cache of caches){
    for(const shard of ['alpha','beta'])await cache.save(shard,[['W0N0',true]])
  }
  const sizes=shard=>Promise.all(caches.map(async c=>(await c.read(shard,['W0N0'])).size))
  assert.deepEqual(await sizes('alpha'),[1,1,1,1])
  now+=hour
  assert.deepEqual(await sizes('alpha'),[1,1,0,1])
  now+=23*hour
  assert.deepEqual(await sizes('alpha'),[1,1,0,0])
  setMapOptions({minerals:12,terrain:0,strongholds:NaN})
  assert.equal(mapAge('terrain'),90*24*hour)
  assert.equal(mapAge('strongholds'),24*hour)
  assert.deepEqual(await sizes('alpha'),[1,0,0,0])
  setMapOptions(mapDefaults)
  now+=89*24*hour
  assert.deepEqual(await sizes('alpha'),[0,1,0,0])
  refreshShard('alpha')
  assert.deepEqual(await sizes('alpha'),[0,0,0,0])
  assert.deepEqual(await sizes('beta'),[0,1,0,0])
})

test('upgrade the old packed terrain in place and ignore late pre-refresh data',async()=>{
  const before='0'.repeat(2500),after='1'.repeat(2500)
  const record={W0N0:packTerrain(before)}
  const store=async(key,changes)=>structuredClone(Object.assign(record,changes))
  const cache=createTerrainCache(store)
  assert.equal((await cache.read('upgrade',['W0N0'])).get('W0N0'),before)
  assert.ok(Number.isFinite(record.W0N0.at))
  let finish
  const old=cache.fill('upgrade',['W1N1'],new Map(),()=>new Promise(resolve=>{finish=resolve}))
  await Promise.resolve()
  refreshShard('upgrade')
  await cache.fill('upgrade',['W1N1'],new Map(),async()=>new Map([['W1N1',after]]))
  finish(new Map([['W1N1',before]]))
  await assert.rejects(old,e=>e==='cancelled')
  assert.deepEqual(await createTerrainCache(store).read('upgrade',['W1N1','W0N0']),new Map([['W1N1',after]]))
})

test('new map generation cannot join a pending request from before refresh',async()=>{
  let done
  const pending=new Promise(resolve=>{done=resolve})
  let n=0
  const reads=createReads(()=>++n===1?pending:Promise.resolve('new'))
  const account={}
  const read=generation=>reads.read(account,'a','mapMinerals',['E0S0'],{generation})
  const old=read(1)
  assert.equal(await read(2),'new')
  done('old')
  await assert.rejects(old,e=>e==='cancelled')
})

test('static previews preserve only identified structures, sources and NPC markers, and never cover live packets',async()=>{
  const shard='markers',room='E1S1',world={cells:new Map([[room,{playerId:'owner'}]])}
  const objects=['creep','powerCreep','invaderCore','tower','mineral','source','keeperLair','road','constructedWall']
    .map((type,x)=>({x,y:2,type,name:'secret',user:x===2?'2':'owner'}))
  await cacheRoomObjects(shard,room,objects)
  const results=[]
  const preview=layoutPreviews(shard,world,(_,values)=>results.push(values))
  await preview.watch([room])
  assert.deepEqual(results,[{2:[[2,2]],owner:[[3,2]],m:[[4,2]],s:[[5,2]],k:[[6,2]],r:[[7,2]],w:[[8,2]]}])
  await preview.watch([])
  const restore=preview.watch([room])
  preview.packet(room,{owner:[[30,33]]})
  await restore
  assert.equal(results.length,1)
  preview.dispose()
  const packet={m:[[1,2]],r:[[2,2]],2:[[4,5]],owner:[[6,7]],k:[[8,8]]}
  assert.deepEqual(fixedMarkers('E10N1',packet,false),{minerals:{},buildings:{r:[[2,2]]},strongholds:{k:[[8,8]]}})
  assert.deepEqual(fixedMarkers(room,packet,true).strongholds[2],[[4,5]])
})

test('a repeat mineral viewport makes no tile requests, force refresh updates all layers and invalidates distant sectors',async t=>{
  globalThis.indexedDB=indexedDB
  globalThis.document={createElement:()=>({getContext:()=>({
    createImageData:()=>({data:new Uint8ClampedArray(500*500*4)}),putImageData(){}
  })})}
  t.after(()=>{delete globalThis.document;delete globalThis.indexedDB})
  const shard='mineral-test',world=worldIndex({width:80,height:80},[],{})
  const requests=[]
  let type='K'
  const read=async(kind,names)=>{
    requests.push([kind,names.length])
    if(kind==='mapTerrain')return {rooms:names.map(room=>({room,terrain:'0'.repeat(2500)}))}
    return {stats:Object.fromEntries(names.map(name=>[name,{minerals0:name==='E5S5'?{type,density:2}:null,terminalNode:null}]))}
  }
  async function visit(x,mode='minerals',refreshAll=false){
    const {promise,resolve}=Promise.withResolvers()
    const tiles=createTiles({shard,paint(){},read,refreshAll,report:s=>{if(s!=='loading')resolve(s)}})
    tiles.update({x,y:5,scale:100},{w:200,h:200},world,false,mode)
    assert.equal(await promise,'')
    const value=tiles.info('E5S5')
    tiles.dispose()
    return value
  }
  assert.deepEqual(await visit(5),{type,density:2})
  assert.deepEqual(requests.splice(0),[['mapTerrain',100],['mapMinerals',100]])
  await visit(25)
  requests.length=0
  assert.deepEqual(await visit(5),{type,density:2})
  assert.deepEqual(requests,[])
  refreshShard(shard)
  type='U'
  await visit(5,'owners',true)
  assert.deepEqual(requests.splice(0),[['mapTerrain',100],['mapMinerals',100],['mapNodes',100]])
  assert.deepEqual(await visit(5),{type,density:2})
  assert.deepEqual(requests,[])
  await visit(25)
  assert.deepEqual(requests,[['mapTerrain',100],['mapMinerals',100]])
})
