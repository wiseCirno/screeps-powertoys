import test from 'node:test'
import assert from 'node:assert/strict'
import {locationOf,roomAt,focusRoom,pickRoom,limitView,zoomAt,adjacentRooms,worldIndex,detailTiles} from '../ui/world.js'
import {advanceRoom,replayFrames,roomAnimationTime,liveObjects} from '../ui/live-data.js'
import {bindCamera,interpolate,limitRoom,project,roomCenter,roomCrop,roomResolution,roomLayout,roomViewport,zoomAround} from '../ui/map-camera.js'
import {tileAt} from '../ui/room-grid.js'
import {renderModes,roomBuffer,roomGraphics,worldPixelRatio} from '../ui/map-rendering.js'
import {defaults} from '../ui/theme.js'
import {badgeIcon} from '../ui/badge.js'

const map={width:160,height:100},size={w:1260,h:800},middle={x:630,y:400}

test('quality buffers follow visible size while terrain masks use a separate budget',()=>{
  assert.deepEqual(roomGraphics('quality',{width:1312,height:979},1.25),{size:1280,terrainSize:1536,fps:30})
  assert.deepEqual(roomGraphics('quality',{width:3840,height:2160},2),{size:3072,terrainSize:2048,fps:30})
})

test('repeated sparse updates reuse history without changing previous ticks',()=>{
  const first=advanceRoom(null,{tick:1,objects:{a:{x:4,body:[{hits:100}]},b:{x:5}}})
  const next=advanceRoom(first,{tick:2,objects:{a:{x:4,body:{0:{hits:100}}},missing:null}})
  assert.equal(next.tick,2)
  assert.equal(next.objects,first.objects)
  assert.equal(next.users,first.users)
  const moved=advanceRoom(next,{tick:3,objects:{a:{x:6},b:null}})
  assert.equal(moved.objects.a.body,first.objects.a.body)
  assert.equal(moved.objects.b,undefined)
  const damaged=advanceRoom(moved,{tick:4,objects:{a:{body:{0:{hits:50}}}}})
  assert.equal(damaged.objects.a.body[0].hits,50)
  assert.deepEqual(first.objects,{a:{x:4,body:[{hits:100}]},b:{x:5}})
})

test('standard sizes the square to its display area, including old settings',()=>{
  assert.equal(defaults.mapRendering,'standard')
  for(const mode of ['standard',undefined,'unknown']){
    assert.deepEqual(roomGraphics(mode,null,1.5),{size:600,terrainSize:768,fps:30})
    assert.deepEqual(roomGraphics(mode,{width:900,height:1200},1.5),{size:1152,terrainSize:1280,fps:30})
    const normal=roomGraphics(mode,{width:2048,height:1112},1.25)
    assert.deepEqual(normal,{size:1152,terrainSize:1280,fps:30})
    assert.deepEqual(normal,roomGraphics(mode,{width:1112,height:5000},1.25))
    assert.equal(worldPixelRatio(mode,3),2)
  }
})

test('map presets bound the preview, room and world buffers independently of zoom',()=>{
  const preview=renderModes.map(mode=>roomGraphics(mode,null,2))
  assert.deepEqual(preview.map(p=>p.size),[320,600,896])
  assert.deepEqual(preview.map(p=>p.fps),[15,30,30])
  for(const dpr of [1,1.25,1.5,2,3]){
    const ratios=renderModes.map(mode=>worldPixelRatio(mode,dpr))
    assert.ok(ratios[0]<=1&&ratios[0]<ratios[1]&&ratios[1]<ratios[2]&&ratios[2]<=2.5)
    for(const width of [640,1280,1920,3840]){
      const [fast,normal,high]=renderModes.map(mode=>roomGraphics(mode,{width,height:658},dpr))
      assert.ok(fast.size>=768&&fast.size<=1280&&fast.fps===20)
      assert.ok(fast.size<normal.size&&normal.size<high.size&&high.size<=3072)
      assert.ok(fast.terrainSize<normal.terrainSize&&normal.terrainSize<high.terrainSize)
    }
  }
})

test('world coordinates and picks agree across all four quadrants and both zero axes',()=>{
  assert.deepEqual(locationOf('W0N0'),{x:-1,y:-1})
  assert.equal(roomAt(0,0),'E0S0')
  for(let x=-80;x<80;x++)for(let y=-50;y<50;y++)assert.deepEqual(locationOf(roomAt(x,y)),{x,y})
  for(const bad of ['E0N0.png','W03S2','../','E1S1/foo','W2N3?x'])assert.equal(locationOf(bad),null)
  const v=focusRoom('W55S41',size,map)
  assert.equal(pickRoom(v,middle,size,map),'W55S41')
  assert.equal(pickRoom(v,{x:middle.x+v.scale,y:middle.y-v.scale},size,map),'W54S40')
  assert.equal(detailTiles(v,size,map)[0].name,'W55S41')
})
test('zoom is anchored at the pointer, clamps edges and avoids a shard full of requests',()=>{
  const v=focusRoom('E20N20',size,map),p={x:310,y:100}
  const next=zoomAt(v,p,1.7,size,map)
  assert.equal(pickRoom(v,p,size,map),pickRoom(next,p,size,map))
  const far=limitView({x:-10000,y:5000,scale:.01},size,map)
  assert.equal(detailTiles(far,size,map).length,0)
  assert.equal(pickRoom(far,{x:0,y:0},size,map),'W79S10')
  for(const tile of detailTiles(limitView({x:999,y:888,scale:110},size,map),size,map)){
    assert.ok(tile.x<80&&tile.y<50)
  }
})
test('room ownership distinguishes remote mines and reuses local profile and badges',()=>{
  const badge={type:5,param:12,color1:'#303b46',color2:'#a3ecd9',color3:'#ca7554'}
  const index=worldIndex({...map,owners:[{name:'Neighbor',rooms:[['W1S0',6]],reserved:['E2S0']}],badges:{Neighbor:badge}},
    [{name:'W0S0',home:true,level:8},{name:'E1S1',home:false}],{name:'Example',badge})
  assert.equal(index.cells.get('E1S1').level,0)
  assert.equal(index.cells.get('W0S0').self,true)
  assert.equal(index.cells.get('E2S0').owner,'Neighbor')
  assert.equal(index.cells.get('W1S0').badge,badge)
  assert.match(decodeURIComponent(badgeIcon(badge)),/clip-path="url\(#disc\)"/)
})
test('first frame, replay, reconnect and repeated ticks never send zero to eased movement',()=>{
  for(const pair of [[undefined,0,false],[0,123,false],[4,5,true],[4,4,false],[17,2,true]]){
    const time=roomAnimationTime(...pair)
    assert.ok(time>0&&time<1/60)
  }
  assert.ok(roomAnimationTime(3,4,false)>1)
  const seed=advanceRoom(null,{objects:{a:{x:2,y:1,type:'creep',spawning:true},b:{x:2,y:1,type:'spawn'},c:{x:0,y:0,type:'powerCreep'}}})
  const moved=advanceRoom(seed,{gameTime:123,objects:{c:{x:1}}})
  assert.equal(liveObjects(moved).length,3)
  assert.equal(moved.objects.a,seed.objects.a)
})

test('outside arrows cross the W/E and N/S seams and stop at the shard boundaries',()=>{
  assert.deepEqual(adjacentRooms('W0N0',map),{north:'W0N1',east:'E0N0',south:'W0S0',west:'W1N0'})
  assert.deepEqual(adjacentRooms('W55S41',map),{north:'W55S40',south:'W55S42',west:'W56S41',east:'W54S41'})
  assert.deepEqual(adjacentRooms('E79S49',map),{north:'E79S48',west:'E78S49'})
  assert.deepEqual(adjacentRooms('W79N49',map),{south:'W79N48',east:'W78N49'})
  assert.deepEqual(adjacentRooms('bad',map),{})
})
test('zoom keeps the world point and the room tile under the pointer all the way through',()=>{
  const square={w:1,h:1},p={x:23.5/50,y:26.5/50}
  const limit=v=>limitRoom(v,square)
  const a=roomCenter(),b=zoomAround(a,p,10,square,limit)
  assert.equal(b.scale,5)
  const base=focusRoom('W55S41',size,map),cursor={x:210,y:167}
  const final=zoomAt(base,cursor,2,size,map)
  const anchor=project(base,cursor,size)
  for(const t of [0,.08,.2,.5,.95,1]){
    const {x,y}=project(interpolate(a,b,t),p,square)
    assert.deepEqual(tileAt({left:0,top:0,width:1,height:1},x,y),[23,26])
    const q=project(interpolate(base,final,t),cursor,size)
    assert.ok(Math.hypot(q.x-anchor.x,q.y-anchor.y)<1e-12)
  }
  assert.deepEqual(limit({x:-2,y:4,scale:2}),{x:-.125,y:1.125,scale:2})
  assert.equal(zoomAround(b,p,.01,square,limit).scale,.4)
})
test('room resolution accounts for output density with a bounded WebGL buffer',()=>{
  assert.equal(roomResolution(800,1),1024)
  assert.equal(roomResolution(1200,1.5),1920)
  assert.equal(roomResolution(2212,1),2304)
  assert.equal(roomResolution(3840,2),2304)
  const layout=roomLayout({...roomCenter(),scale:5},roomViewport(2048,1112))
  const crop=roomCrop(layout)
  assert.equal(roomBuffer('standard',layout.side*crop.width,1.25),2304)
  assert.equal(roomBuffer('performance',layout.side*crop.width,1.25),1280)
  assert.equal(roomBuffer('quality',layout.side*crop.width,1.25),3072)
})
test('room boundaries scale and pan independently of the surrounding viewport',()=>{
  const viewport=roomViewport(1200,800)
  const small=roomLayout({x:.5,y:.5,scale:.8},viewport)
  assert.equal(small.side,500)
  assert.equal(small.left,350)
  assert.equal(small.top,150)
  const large=roomLayout({x:.75,y:.8,scale:3},viewport)
  assert.ok(large.side>1200&&large.left<0&&large.top<0)
  assert.ok(large.left+large.side<1200&&large.top+large.side<800)
  assert.equal(large.span,1200)
  assert.equal(large.dx+large.span,large.side)
  assert.equal(large.dy+large.span,large.side)
})
test('the render surface covers the visible region of a dragged room without stretching',()=>{
  for(const [w,h] of [[1340,720],[430,700],[320,280]]){
    const size=roomViewport(w,h)
    for(const scale of [.4,.75,1,1.6,3,5])for(const x of [-2,0,.2,.5,.85,2]){
      const view=limitRoom({x,y:1-x,scale},size)
      const {left,top,side,span,dx,dy}=roomLayout(view,size)
      for(const [start,offset,pixels] of [[left,dx,w],[top,dy,h]]){
        assert.ok(start+offset<=Math.max(0,start)+1e-6)
        assert.ok(start+offset+span>=Math.min(start+side,pixels)-1e-6)
        assert.ok(offset>=0&&offset+span<=side+1e-6)
        assert.ok(start<pixels&&start+side>0)
      }
    }
  }
})
test('a zoomed room reuses its texture on short drags and stays covered across long pans',()=>{
  const size=roomViewport(1016,722)
  let previous,changes=0
  // A drag across the full room and back, including both off-center edges.
  for(let i=0;i<=400;i++){
    const x=Math.abs(i-200)/200
    const layout=roomLayout({x,y:1-x,scale:4.22},size)
    const crop=roomCrop(layout,previous)
    if(crop!==previous)changes++
    previous=crop
    for(const [start,origin,pixels] of [[layout.left,crop.x,1016],[layout.top,crop.y,722]]){
      assert.ok(origin>=0&&origin+crop.width<=1+1e-7)
      assert.ok(start+origin*layout.side<=Math.max(0,start)+1e-6)
      assert.ok(start+(origin+crop.width)*layout.side>=Math.min(pixels,start+layout.side)-1e-6)
    }
  }
  assert.ok(changes>1&&changes<30)
})
test('zoom preserves the centered tile across the full viewport and restores full room coverage',()=>{
  const size=roomViewport(800,760)
  let crop
  for(const scale of [1,1.5,2,3,4,5,3.5,2,1,.4]){
    const layout=roomLayout({...roomCenter(),scale},size)
    crop=roomCrop(layout,crop)
    assert.equal(layout.left+layout.side/2,400)
    assert.equal(layout.top+layout.side/2,380)
    assert.ok(crop.width>=layout.span/layout.side-1e-7)
    assert.ok(crop.width<=1.28*layout.span/layout.side)
    if(scale<=1.5)assert.deepEqual(crop,{x:0,y:0,width:1})
  }
})
test('slower consecutive moves still finish before the next frame on fast shards',()=>{
  assert.equal(roomAnimationTime(1,2,false,2.5),1.9)
  assert.equal(roomAnimationTime(1,2,false,1),.9)
  assert.equal(roomAnimationTime(1,2,true,1),.001)
  assert.equal(roomAnimationTime(2,4,false,4),.001)
  assert.ok(roomAnimationTime(2,3,false,0)>0)
})

test('battle archives replay sparse changes from the block start and reject gaps',()=>{
  const chunk={room:'W1N2',base:1200,ticks:{
    1200:{a:{x:4,y:6,body:[{hits:80}]},b:{x:2}},1201:{a:{x:5,body:{0:{hits:10}}},b:null},1202:{}
  }}
  const frames=replayFrames(chunk,'W1N2',1201)
  assert.deepEqual(frames.map(f=>f.tick),[1200,1201,1202])
  assert.equal(frames[0].objects.a.body[0].hits,80)
  assert.deepEqual(frames[1].objects.a,{x:5,y:6,body:[{hits:10}]})
  assert.equal(frames[2].objects.b,undefined)
  assert.throws(()=>replayFrames(chunk,'W1N3',1201))
  assert.throws(()=>replayFrames(chunk,'W1N2',1300))
  assert.throws(()=>replayFrames(chunk,'W1N2',1203))
  delete chunk.ticks[1201]
  assert.throws(()=>replayFrames(chunk,'W1N2',1202))
})

test('middle mouse pans without autoscroll, selection or navigation, and side buttons stay free',t=>{
  const listeners={}
  let captures=0,prevented=0,taps=0
  const surface={
    addEventListener:(key,fn)=>{listeners[key]=fn},
    removeEventListener:key=>{delete listeners[key]},
    getBoundingClientRect:()=>({left:0,top:0,width:700,height:700}),
    closest:()=>null,setPointerCapture:()=>captures++
  }
  const saved=globalThis.cancelAnimationFrame
  globalThis.cancelAnimationFrame=()=>{}
  t.after(()=>{if(saved)globalThis.cancelAnimationFrame=saved;else delete globalThis.cancelAnimationFrame})
  let view=roomCenter()
  const camera=bindCamera(surface,{
    size:()=>roomViewport(700,700),view:()=>view,limit:v=>v,update:v=>{view=v},tap:()=>taps++
  })
  const event={button:1,pointerType:'mouse',pointerId:1,target:surface,clientX:200,clientY:310,preventDefault:()=>prevented++}
  for(const button of [2,3,4])listeners.pointerdown({...event,button})
  assert.equal(captures,0)
  listeners.pointerdown(event)
  listeners.pointerup({...event,type:'pointerup'})
  listeners.auxclick(event)
  assert.equal(prevented,2)
  listeners.pointerdown(event)
  listeners.pointermove({...event,clientX:300,clientY:220})
  listeners.pointerup({...event,type:'pointerup',clientX:300,clientY:220})
  assert.ok(view.x<.5&&view.y>.5)
  assert.equal(taps,0)
  listeners.pointerdown({...event,button:0})
  listeners.pointerup({...event,button:0,type:'pointerup'})
  assert.equal(taps,1)
  let menuBlocked=false
  listeners.contextmenu({...event,button:2,preventDefault(){menuBlocked=true}})
  assert.equal(menuBlocked,true)
  camera.dispose()
  assert.deepEqual(listeners,{})
})

test('a primary stroke can draw without moving the camera or suppressing the next tap',t=>{
  const events={},strokes=[]
  const surface={addEventListener:(key,fn)=>{events[key]=fn},removeEventListener(){},
    getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),closest:()=>null,setPointerCapture(){}}
  const saved=globalThis.cancelAnimationFrame
  globalThis.cancelAnimationFrame=()=>{}
  t.after(()=>{if(saved)globalThis.cancelAnimationFrame=saved;else delete globalThis.cancelAnimationFrame})
  let taps=0,pans=0
  const camera=bindCamera(surface,{size:()=>({w:100,h:100}),view:()=>({x:0,y:0,scale:1}),
    tap:()=>taps++,stroke:start=>p=>strokes.push([start.x,p.x]),limit:v=>v,update:()=>pans++})
  function fire(type,x,button=0){
    events[type]({type,button,pointerType:'mouse',pointerId:1,target:surface,clientX:x,clientY:10,preventDefault(){}})
  }
  fire('pointerdown',10);fire('pointermove',35);fire('pointerup',50)
  assert.deepEqual(strokes,[[10,35],[10,50]])
  assert.equal(taps+pans,0)
  fire('pointerdown',15,1);fire('pointermove',55,1);fire('pointerup',55,1)
  assert.equal(pans,1)
  fire('pointerdown',20);fire('pointercancel',25)
  fire('pointerdown',20);fire('pointerup',20)
  assert.equal(strokes.length,2)
  assert.equal(taps,1)
  camera.dispose()
})

test('navigation uses one native click per tap and suppresses drag clicks only',t=>{
  const listeners={}
  const surface={
    addEventListener:(key,fn)=>{listeners[key]=fn},
    removeEventListener:key=>{delete listeners[key]},
    getBoundingClientRect:()=>({left:0,top:0,width:700,height:700})
  }
  const button={
    closest:()=>button,classList:{contains:key=>key==='neighbor'},
    setPointerCapture(){},click:()=>assert.fail('a synthetic click could travel an extra room')
  }
  const saved=globalThis.cancelAnimationFrame
  globalThis.cancelAnimationFrame=()=>{}
  t.after(()=>{if(saved)globalThis.cancelAnimationFrame=saved;else delete globalThis.cancelAnimationFrame})
  const viewport=roomViewport(700,700)
  let view=roomCenter()
  const controller=bindCamera(surface,{
    size:()=>viewport,view:()=>view,limit:v=>limitRoom(v,viewport),update:v=>{view=v},
    tap:()=>assert.fail('neighbor taps should not select a tile')
  })
  const event={button:0,pointerId:1,target:button,clientX:20,clientY:310}
  const clickBlocked=detail=>{
    let blocked=false
    listeners.click({detail,preventDefault(){blocked=true},stopPropagation(){}})
    return blocked
  }
  listeners.pointerdown(event)
  listeners.pointerup({...event,type:'pointerup'})
  assert.equal(clickBlocked(1),false)
  listeners.pointerdown(event)
  listeners.pointermove({...event,clientX:150})
  listeners.pointerup({...event,type:'pointerup',clientX:150})
  assert.ok(view.x<.5)
  assert.equal(clickBlocked(1),true)
  assert.equal(clickBlocked(0),false)
  controller.dispose()
  assert.deepEqual(listeners,{})
})
