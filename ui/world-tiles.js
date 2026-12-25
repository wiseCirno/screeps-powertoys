import {badgeIcon} from './badge.js'
import {trackGraphics} from './diagnostics.js'
import {terrainCache,mineralCache} from './map-terrain.js'
import {mapAge,mapEpoch} from './map-cache.js'
import {layoutPreviews} from './map-layout.js'
import {worldPixelRatio} from './map-rendering.js'
import {bounds,locationOf,regions,regionRooms,roomAt,showLayout} from './world.js'
import {minerals,connections,exampleStat,layerData,layoutPixels,sectorValues} from './world-layers.js'

// The offline tour can only use synthetic world data. Room views in both
// modes are rendered exclusively by the Screeps engine.
export function sampleTerrain({x,y}){
  let terrain=''
  for(let i=0;i<2500;i++){
    const a=i%50,b=Math.floor(i/50)
    const n=Math.sin(a/4+x*6)+Math.cos(b/5+y*7)+Math.sin((a+b)/3+x-y)+Math.cos((a-b)/5+y)
    terrain+=n>1.05?1:n< -1.4?2:0
  }
  return terrain
}

function surface(width){
  const c=document.createElement('canvas')
  c.width=c.height=width
  return c
}
// A close-up overlay can hold a 1600² backing store. Drop its pixels when
// it leaves the working set rather than waiting for DOM garbage collection.
function dropOverlay(block){
  if(block.overlay)block.overlay.tile.width=0
  block.overlay=null
}
function releaseBlock(block){
  dropOverlay(block)
  if(block.terrain)block.terrain.width=0
  if(block.preview)block.preview.width=0
}
export function releaseSectors(sectors){
  for(const block of sectors.values())releaseBlock(block)
  sectors.clear()
}

// One 500×500 surface replaces up to 100 separate images and requests.
// Rasterize once on arrival, then discard the 250,000-character terrain batch.
function terrainTile(values,tile=surface(500)){
  const g=tile.getContext('2d'),pixels=g.createImageData(500,500)
  const rgba=new Uint32Array(pixels.data.buffer)
  const palette=[0xff292929,0xff050505,0xff162123,0xff050505]
  for(let n=0;n<100;n++){
    const data=values[n]
    if(!data)continue
    const offset=Math.floor(n/10)*25000+n%10*50
    let k=0
    // Decode cached tiles straight into pixels. No 250 KB string per sector.
    if(data instanceof Uint8Array){
      for(let j=offset;j<offset+25000;j+=500){
        for(let i=j;i<j+50;i++,k++)rgba[i]=palette[data[k>>2]>>(6-(k&3)*2)&3]
      }
      continue
    }
    for(let j=offset;j<offset+25000;j+=500){
      for(let i=j;i<j+50;i++)rgba[i]=palette[data.charCodeAt(k++)-48]
    }
  }
  g.putImageData(pixels,0,0)
  return tile
}
function layoutTile(data,colors,tile=surface(50)){
  const g=tile.getContext('2d')
  g.clearRect(0,0,50,50)
  layoutPixels(data,colors,(fill,x,y)=>{g.fillStyle=fill;g.fillRect(x,y,1,1)})
  return tile
}
// Render once per sector resolution so the letters aren't resampled twice.
const mineralRadii=[.113,.167,.234,.305]
function mineralIcon({type,density},size){
  const tile=surface(size),g=tile.getContext('2d')
  const [ink,base]=minerals[type],r=Math.max(3+density,size*mineralRadii[density-1])
  g.translate(size/2,size/2)
  g.beginPath()
  g.arc(0,0,r*.91,0,Math.PI*2)
  g.fillStyle=base+'e6';g.fill()
  g.lineWidth=Math.max(1,r*.18);g.strokeStyle=ink;g.stroke()
  g.font='bold '+Math.max(6,r*1.32)+'px Arial, sans-serif'
  g.fillStyle=ink
  // Center the visible glyph, excluding the font's side bearings and descender space.
  const box=g.measureText(type)
  g.fillText(type,(box.actualBoundingBoxLeft-box.actualBoundingBoxRight)/2,
    (box.actualBoundingBoxAscent-box.actualBoundingBoxDescent)/2)
  return tile
}
function nodeIcon(node){
  const tile=surface(96),g=tile.getContext('2d')
  const color=!node.active?'#ff7c67':node.hits<node.hitsMax?'#ffd179':'#e5f6ff'
  g.translate(48,48)
  g.fillStyle='#080b11';g.beginPath();g.arc(0,0,45,0,Math.PI*2);g.fill()
  g.strokeStyle=color;g.lineWidth=6
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    g.beginPath();g.arc(0,0,34,a+.27,a+1.3);g.stroke()
  }
  g.beginPath();g.arc(0,0,17,0,Math.PI*2);g.stroke()
  g.fillStyle=color;g.fillRect(-5,-5,10,10)
  return tile
}
const fields={terrain:'mapTerrain',minerals:'mapMinerals',nodes:'mapNodes'}
const sectorKey=(x,y)=>Math.floor(x/10)*10+','+Math.floor(y/10)*10
const index=(x,y)=>((y%10+10)%10)*10+(x%10+10)%10
export function createTiles({demo,shard,paint,report,read,sectors=new Map(),refreshAll=false}){
  const badges=new Map(),icons=new Map(),layouts=new Map()
  const untrack=trackGraphics(counts=>{
    const count=tile=>{
      if(!tile?.width)return
      counts[4]++
      counts[5]+=tile.width*tile.height
    }
    for(const s of sectors.values()){
      count(s.terrain);count(s.preview);count(s.overlay?.tile)
    }
    for(const tile of layouts.values())count(tile)
    for(const tile of icons.values())count(tile)
  })
  const samples=[],errors=new Map()
  let alive=true,visible=[],layer='owners',pending=false,revision=0
  const caches=shard&&!demo?{terrain:terrainCache,minerals:mineralCache}:{}
  const epoch=mapEpoch(shard)
  let previews,watched=new Set()
  const current=()=>alive&&(demo||epoch===mapEpoch(shard))
  const kinds=()=>refreshAll?['terrain','minerals','nodes']:fields[layer]?['terrain',layer]:['terrain']
  const fresh=(block,kind)=>block[kind]&&Date.now()<block.until[kind]
  function install(block,kind,values){
    block[kind]=kind==='terrain'?terrainTile(values,block.terrain||block.preview||undefined):values
    if(block.overlay?.mode===kind)dropOverlay(block)
    if(kind==='terrain')block.preview=null
    delete block.cached[kind]
    const age=kind==='nodes'?30000:mapAge(kind)
    block.until[kind]=Math.min(block.expiry[kind]??Infinity,Date.now()+age)
    delete block.expiry[kind]
  }
  let lastView,scheduled=false
  // Serve already visited sectors even during a slow HTTP request for a new
  // area. Decode in small slices and always resume at the current viewport.
  function schedule(){
    if(scheduled)return
    scheduled=true
    setTimeout(()=>{scheduled=false;restore()},0)
  }
  function restore(){
    if(!current())return
    const start=performance.now()
    for(const block of visible){
      for(const kind of kinds()){
        const data=block.cached[kind]
        if(!data?.size)continue
        if(data.size===block.names.length)install(block,kind,sectorValues(block,data))
        else if(kind==='terrain'&&!block.terrain&&!block.preview)block.preview=terrainTile(sectorValues(block,data))
        else continue
        paint()
        if(performance.now()-start>3){
          schedule()
          return
        }
      }
    }
    load()
  }
  function prime(block){
    block.until??={}
    block.cached??={}
    block.expiry??={}
    for(const kind of kinds()){
      if(!caches[kind]||fresh(block,kind)||kind in block.cached)continue
      block.cached[kind]=null
      caches[kind].readBlock(shard,block.names,true).then(({values,expires})=>{
        if(!current())return
        block.cached[kind]=values
        block.expiry[kind]=expires
        schedule()
      })
    }
  }
  const lookup=(x,y)=>sectors.get(sectorKey(x,y))?.nodes?.[index(x,y)]
  // Only the synthetic tour reuses procedural terrain patterns.
  function sample(names,kind){
    const data=new Map()
    for(const name of names){
      const room=demo.get(name)
      if(kind==='terrain'){
        const {x,y}=locationOf(name),n=Math.abs((x*37^y*13)%48)
        data.set(name,room?.terrain||(samples[n]??=sampleTerrain({x:n%7,y:n>>2})))
      }else data.set(name,exampleStat(name,room)[kind==='nodes'?'terminalNode':'minerals0'])
    }
    return data
  }
  async function load(){
    if(!current()||pending)return
    // Always reevaluate the latest viewport between batches. Panning cannot
    // build up a backlog of requests for rooms already off-screen.
    const available=kinds().filter(k=>!errors.has(k))
    const kind=available.find(k=>visible.some(s=>!s[k]))||available.find(k=>visible.some(s=>!fresh(s,k)))
    if(!kind){
      const error=kinds().map(k=>errors.get(k)).find(Boolean)
      if(!error)refreshAll=false
      report(error||'')
      return
    }
    const terrain=kind==='terrain'
    const cache=caches[kind]
    const group=visible.filter(s=>!fresh(s,kind)&&(!cache||s.cached[kind]&&s.cached[kind].size<s.names.length))
      .sort((a,b)=>Number(!!a[kind])-Number(!!b[kind])).slice(0,terrain?4:8)
    if(!group.length)return
    const names=group.flatMap(s=>s.names)
    pending=true
    report('loading')
    try{
      const fetch=async list=>layerData(kind,list,await read(fields[kind],list,()=>current()&&group.some(s=>visible.includes(s))))
      const data=demo?sample(names,kind):cache?
        await cache.fill(shard,names,new Map(group.flatMap(s=>[...s.cached[kind]])),fetch):await fetch(names)
      if(!current())return
      for(const sector of group){
        if(!visible.includes(sector)){
          delete sector.cached[kind]
          if(terrain&&sector.preview){sector.preview.width=0;sector.preview=null}
          continue
        }
        const values=sectorValues(sector,data)
        install(sector,kind,values)
        if(kind==='nodes'){
          // Only these four neighbors can gain or lose a cross-sector link.
          const {x,y}=sector
          for(const key of [sector.key,(x-10)+','+y,(x+10)+','+y,x+','+(y-10),x+','+(y+10)]){
            const s=sectors.get(key)
            if(s?.overlay?.mode==='nodes')dropOverlay(s)
          }
        }
      }
      paint()
    }catch(error){
      if(alive&&error!=='cancelled')errors.set(kind,error==='limited'?'limited':error==='denied'?'mapAccess':'tileFailed')
    }finally{
      pending=false
      if(alive)setTimeout(load,0)
    }
  }
  function dropLayout(name){
    const tile=layouts.get(name)
    if(tile)tile.width=0
    layouts.delete(name)
  }
  function badge(cell){
    if(!cell.badge)return
    if(!badges.has(cell.owner)){
      const src=badgeIcon(cell.badge)
      if(!src){badges.set(cell.owner,null);return}
      const image=new Image()
      image.onload=image.onerror=()=>{if(alive){revision++;paint()}}
      image.src=src
      badges.set(cell.owner,image)
    }
    return badges.get(cell.owner)
  }
  function drawOwners(g,region,group,s){
    let loading=false
    for(const cell of group.cells){
      const a=(cell.x-region.x+.5)*s,b=(cell.y-region.y+.5)*s
      const r=s*(cell.level ? .1+.023*cell.level : .093)
      const image=badge(cell),ready=image?.complete&&image.naturalWidth
      if(image&&!image.complete)loading=true
      g.globalAlpha=cell.level?1:.62
      g.beginPath();g.arc(a,b,r,0,Math.PI*2);g.fillStyle=ready?'#050505':'#90a4ab';g.fill()
      if(ready)g.drawImage(image,a-r*.94,b-r*.94,r*1.88,r*1.88)
    }
    g.globalAlpha=1
    return loading
  }
  function drawStats(g,region,values,s,mode){
    if(mode==='nodes'){
      g.lineWidth=Math.max(1,s*.042);g.strokeStyle='#4ac8e8bd'
      g.beginPath()
      values.forEach((node,i)=>{
        if(!node?.active)return
        const a=i%10,b=Math.floor(i/10)
        for(const [dx,dy] of connections(region.x+a,region.y+b,lookup)){
          g.moveTo((a+.5)*s,(b+.5)*s);g.lineTo((a+.5+dx*.5)*s,(b+.5+dy*.5)*s)
        }
      })
      g.stroke()
    }
    values.forEach((item,i)=>{
      if(!item)return
      const node=mode==='nodes'
      const key=node?(!item.active?'down':item.hits<item.hitsMax?'damaged':'on'):item.type+item.density+':'+s
      if(!icons.has(key))icons.set(key,node?nodeIcon(item):mineralIcon(item,s))
      const width=node?s*.4:s
      g.drawImage(icons.get(key),(i%10+.5)*s-width/2,(Math.floor(i/10)+.5)*s-width/2,width,width)
    })
  }
  return {
    get(key){return sectors.get(key)},
    watch(names,world){
      if(!shard||demo)return
      // Keep units only for rooms with an active subscription. A later
      // visit can show fixed markers immediately without stale creeps.
      watched=new Set(names)
      for(const name of layouts.keys())if(!watched.has(name))dropLayout(name)
      previews??=layoutPreviews(shard,world,(name,objects)=>{
        if(current()&&watched.has(name)&&!layouts.has(name)){
          layouts.set(name,layoutTile(objects,world.colors))
          paint()
        }
      })
      previews.watch(names)
    },
    info(name){
      const point=locationOf(name)
      if(!point||!fields[layer])return
      const {x,y}=point
      return sectors.get(sectorKey(x,y))?.[layer]?.[index(x,y)]
    },
    layout(room,objects,world){
      if(!current()||previews&&!watched.has(room))return
      previews?.packet(room,objects)
      const tile=layouts.get(room)
      layouts.delete(room)
      layouts.set(room,layoutTile(objects,world.colors,tile))
      if(layouts.size>800)dropLayout(layouts.keys().next().value)
      paint()
    },
    layoutFor(name){return layouts.get(name)},
    overlay(region,world,pixels,mode){
      let block=sectors.get(region.key)
      if(mode==='layout'){
        if(block?.overlay)dropOverlay(block)
        return
      }
      const group=mode==='owners'?world.sectors.get(region.key):block?.[mode]
      if(!group){
        if(block?.overlay)dropOverlay(block)
        return
      }
      if(!block){block=region;sectors.set(region.key,block)}
      // Quantize the raster size, not the camera. Reuse it over an entire
      // range of zoom levels and through arbitrary fractional translations.
      const s=pixels<22?20:pixels<38?34:pixels<62?56:pixels<150?96:160
      const prior=block.overlay
      if(prior?.mode===mode&&prior.s===s&&(!prior.loading||prior.rev===revision))return prior.tile
      if(prior&&prior.s!==s)dropOverlay(block)
      const tile=block.overlay?.tile||surface(10*s),g=tile.getContext('2d')
      if(block.overlay)g.clearRect(0,0,tile.width,tile.height)
      const loading=mode==='owners'?drawOwners(g,region,group,s):drawStats(g,region,group,s,mode)
      block.overlay={tile,s,mode,loading,rev:revision}
      return tile
    },
    update(view,size,world,retry=false,mode='owners'){
      if(retry)errors.clear()
      if(mode!==layer)errors.delete(mode)
      layer=mode
      const near=regions(view,size,world),keys=new Set(near.map(r=>r.key))
      // Start with the center, then the edge in the direction of travel.
      // A recenter or a large jump isn't a drag. Don't fetch beyond its target.
      const jump=!lastView||Math.abs(view.x-lastView.x)*view.scale>size.w||Math.abs(view.y-lastView.y)*view.scale>size.h
      const delta=axis=>jump?0:Math.max(-5,Math.min(5,(view[axis]-lastView[axis])*1.6))
      const dx=delta('x'),dy=delta('y')
      const ahead={...view,x:view.x+dx/2,y:view.y+dy/2}
      const area={w:size.w+Math.abs(dx)*view.scale,h:size.h+Math.abs(dy)*view.scale}
      lastView=view
      const margin=regions(ahead,area,world,2).filter(r=>!keys.has(r.key))
      const nearest=(a,b)=>a.distance-b.distance
      visible=[...near.sort(nearest),...margin.sort(nearest)].map(region=>{
        const block=sectors.get(region.key)||region
        block.names??=regionRooms(region,world)
        sectors.delete(region.key)
        sectors.set(region.key,block)
        prime(block)
        return block
      })
      // Retain packed terrain in the sector cache. Each decoded sector
      // costs ~1 MiB, so keep only a small trail beyond the prefetched area.
      const keep=new Set(visible)
      for(const [key,block] of sectors){
        if(!keys.has(key))dropOverlay(block)
        if(!keep.has(block)&&sectors.size>visible.length+8){
          releaseBlock(block)
          sectors.delete(key)
        }
      }
      if(demo||world.layoutTime>=epoch&&Date.now()-world.layoutTime<mapAge('buildings')){
        for(const [name,buildings] of world.layouts)if(!layouts.has(name)&&(!previews||watched.has(name)))
          layouts.set(name,layoutTile(buildings,world.colors))
      }
      restore()
      paint()
    },
    dispose(){
      untrack()
      alive=false;visible=[]
      previews?.dispose()
      for(const s of sectors.values()){
        dropOverlay(s)
        if(s.preview)s.preview.width=0
        s.cached=null;s.preview=null;s.expiry=null
      }
      for(const image of badges.values())if(image)image.onload=image.onerror=null
      for(const tile of icons.values())tile.width=0
      for(const tile of layouts.values())tile.width=0
      badges.clear();icons.clear();layouts.clear()
    }
  }
}

export function worldGrid({w,h},{x,y,scale},rendering,dpr=devicePixelRatio||1){
  const d=worldPixelRatio(rendering,dpr)
  const width=Math.round(w*d),height=Math.round(h*d)
  // Round the camera offset separately. The same room keeps its exact pixel
  // width through a pan, including at non-integral Windows display scaling.
  const s=scale*d,ox=Math.round(width/2-x*s),oy=Math.round(height/2-y*s)
  const X=i=>ox+Math.round(i*s),Y=j=>oy+Math.round(j*s)
  // Use the same four edges as the canvas. Scaling a 1px DOM element magnifies
  // the browser's pixel snapping when the app uses fractional text zoom.
  function inset(name){
    const {x,y}=locationOf(name)
    return [Y(y)/height,1-X(x+1)/width,1-Y(y+1)/height,X(x)/width]
      .map(fraction=>fraction*100+'%').join(' ')
  }
  return {width,height,s,X,Y,inset}
}

export function paintWorld(canvas,size,world,view,tiles,background,mode,grid){
  const {width,height,s,X,Y}=grid
  if(canvas.width!==width||canvas.height!==height){
    canvas.width=width;canvas.height=height
  }
  const g=canvas.getContext('2d',{alpha:false})
  g.fillStyle=background||'#202124';g.fillRect(0,0,width,height)
  const visible=regions(view,size,world)
  const draw=(tile,i,j,n)=>{if(tile)g.drawImage(tile,X(i),Y(j),X(i+n)-X(i),Y(j+n)-Y(j))}
  g.imageSmoothingEnabled=false
  for(const region of visible){
    const block=tiles.get(region.key)
    draw(block?.terrain||block?.preview,region.x,region.y,10)
  }
  if(showLayout(view)){
    // The subscription cap limits network traffic, never what we already have.
    const {left,right,top,bottom}=bounds(view,size,world)
    for(let j=top;j<bottom;j++)for(let i=left;i<right;i++)draw(tiles.layoutFor(roomAt(i,j)),i,j,1)
  }
  g.imageSmoothingEnabled=true
  for(const region of visible)draw(tiles.overlay(region,world,s,mode),region.x,region.y,10)
}
