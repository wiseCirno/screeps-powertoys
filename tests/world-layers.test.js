import test from 'node:test'
import assert from 'node:assert/strict'
import {bounds,detailTiles,limitView,locationOf,regions,regionRooms,roomAt,showLayout,worldIndex,worldLevel,worldScale} from '../ui/world.js'
import {connections,layerData,layoutPixels,mapValue,nodeStatus,sectorValues} from '../ui/world-layers.js'
import {createTiles} from '../ui/world-tiles.js'

const world={width:160,height:160},size={w:1769,h:1066}
test('map levels work at 125% desktop scaling and fill wide and tall windows',()=>{
  for(const level of [0,9,18,27,36,45,54,63,72,81,90,99]){
    const scale=worldScale(level)
    assert.equal(worldLevel(scale),level)
    assert.equal(showLayout({scale}),level>=45)
    assert.equal(worldLevel(scale*1.25),level+9)
    for(const area of [size,{w:3500,h:640},{w:430,h:3500}]){
      for(const sign of [-1,1]){
        const view=limitView({scale,x:sign*1e4,y:-sign*1e4},area,world)
        assert.ok(Math.abs(view.x)+area.w/view.scale/2<=80+1e-9)
        assert.ok(Math.abs(view.y)+area.h/view.scale/2<=80+1e-9)
      }
    }
  }
})
test('pans crossing the old 240-room threshold never hide terrain or layouts',()=>{
  const counts=new Set()
  for(let i=0;i<160;i++){
    const view={scale:96,x:i*.063,y:i*.053}
    const box=bounds(view,size,world)
    counts.add(box.count)
    assert.equal(detailTiles(view,size,world).length,box.count)
    assert.ok(regions(view,size,world).length)
  }
  assert.ok(Math.min(...counts)<=240&&Math.max(...counts)>240)
  assert.equal(detailTiles({x:0,y:0,scale:62},{w:6000,h:4000},world).length,640)
})
test('sectors tile a shard with partial edges and both zero seams without gaps or duplicate requests',()=>{
  const dims={width:22,height:16}
  const tiles=regions({x:0,y:0,scale:20},size,dims,2)
  const names=tiles.flatMap(r=>regionRooms(r,dims))
  assert.equal(names.length,22*16)
  assert.equal(new Set(names).size,names.length)
  const batch=new Map(names.map(name=>[name,name]))
  for(const tile of tiles){
    sectorValues(tile,batch).forEach((name,n)=>{
      const x=tile.x+n%10,y=tile.y+Math.floor(n/10)
      if(x>=-11&&x<11&&y>=-8&&y<8)assert.deepEqual(locationOf(name),{x,y})
      else assert.equal(name,undefined)
    })
  }
  const index=worldIndex({...dims,owners:[{name:'test',rooms:[['W0S0',8]],reserved:['E0N0']}]},[],{})
  assert.equal(index.sectors.get('-10,0').cells[0].x,-1)
  assert.equal(index.sectors.get('0,-10').cells[0].y,-1)
})
test('map stats keep density, absent nodes and unknown readings distinct',()=>{
  const names=['E0N0','E0N1','E0N2']
  const ore={type:'K',density:4},node={active:true,hits:20,hitsMax:30}
  const response={stats:{E0N0:{minerals0:ore,terminalNode:node},E0N1:{terminalNode:null},E0N2:{}}}
  assert.deepEqual(layerData('minerals',names,response).get(names[0]),ore)
  assert.equal(mapValue('minerals',{minerals0:{type:'constructor',density:3}}),undefined)
  const nodes=layerData('nodes',names,response)
  assert.deepEqual(names.map(n=>nodeStatus(nodes.get(n))),['nodeDamage','noNode',undefined])
  assert.equal(layerData('nodes',names,{...response,gameTime:782}).get(names[0]).tick,782)
  assert.equal(nodeStatus({...node,active:false}),'nodeRepair')
  assert.equal(nodeStatus({...node,hits:30}),'nodeActive')
  assert.throws(()=>layerData('nodes',names,{stats:{}}))
  const terrain='0001'.repeat(625)
  assert.equal(layerData('terrain',names,{rooms:[{room:names[1],terrain}]}).get(names[1]),terrain)
  assert.throws(()=>layerData('terrain',names,{rooms:[{room:names[0],terrain:'111'}]}))
})
test('links cross sector borders only for active orthogonal pairs, even if damaged',()=>{
  const grid=new Map([['W0S0',{active:true,hits:3,hitsMax:7}],['E0S0',{active:true}],['W0S1',{active:false}],['E0S1',{active:true}]])
  const get=(x,y)=>grid.get(roomAt(x,y))
  assert.deepEqual(connections(-1,0,get),[[1,0]])
  assert.deepEqual(connections(0,0,get),[[0,1],[-1,0]])
  assert.deepEqual(connections(-1,1,get),[])
})
test('live layout handles owner colors, overlapping roads and invalid pixels',()=>{
  const pixels=new Map(),paint=(color,x,y)=>pixels.set(x+','+y,color)
  layoutPixels({owner:[[1,2]],r:[[1,2],[0,49]],m:[[-1,0],[2,51],null]},new Map([['owner','#abcdef']]),paint)
  assert.equal(pixels.get('1,2'),'#abcdef')
  assert.equal(pixels.size,2)
  layoutPixels([['road',1,2],['spawn',1,2]],new Map(),paint)
  assert.equal(pixels.get('1,2'),'#65ff9c')
})
test('bulk loading covers the latest viewport, coalesces pans and never refetches cached terrain',async t=>{
  const requests=[],canvas={getContext:()=>({createImageData:()=>({data:new Uint8ClampedArray(500*500*4)}),putImageData(){}})}
  global.document={createElement:()=>canvas}
  t.after(()=>{delete global.document})
  let done
  const ready=()=>new Promise(resolve=>{done=resolve})
  const read=async(kind,names)=>{
    requests.push([kind,names])
    assert.ok(names.length<=800)
    if(kind==='mapTerrain')return {rooms:names.map(room=>({room,terrain:'0'.repeat(2500)}))}
    return {stats:Object.fromEntries(names.map(room=>[room,{terminalNode:{active:true,hits:100,hitsMax:100}}]))}
  }
  const tiles=createTiles({paint:()=>{},report:s=>{if(s!=='loading')done(s)},read})
  const map=worldIndex(world,[],{})
  const view={x:-2,y:-1,scale:96}
  const finish=ready()
  tiles.update(view,size,map)
  tiles.update({...view,x:0},size,map)
  assert.equal(await finish,'')
  const count=requests.length
  assert.ok(count>0)
  const next=ready()
  tiles.update({...view,x:0},size,map,false,'nodes')
  assert.equal(await next,'')
  assert.ok(requests.length>count)
  assert.ok(requests.slice(count).every(([kind])=>kind==='mapNodes'))
  assert.equal(tiles.info('E0S0').active,true)
  tiles.dispose()
})
