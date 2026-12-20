import {badgeIcon} from './badge.js'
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

// One 500×500 surface replaces up to 100 separate images and requests.
// Rasterize once on arrival, then discard the 250,000-character terrain batch.
function terrainTile(values){
  const tile=surface(500),g=tile.getContext('2d'),pixels=g.createImageData(500,500)
  const rgba=new Uint32Array(pixels.data.buffer)
  const palette=[0xff292929,0xff050505,0xff162123,0xff050505]
  for(let n=0;n<100;n++){
    const data=values[n]
    if(!data)continue
    const offset=Math.floor(n/10)*25000+n%10*50
    let k=0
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
const fresh=(sector,layer)=>sector[layer]&&(layer!=='nodes'||Date.now()-sector.updated<30000)

export function createTiles({demo,paint,report,read,sectors=new Map()}){
  const badges=new Map(),icons=new Map(),layouts=new Map()
  const samples=[],errors=new Map()
  let alive=true,visible=[],layer='owners',pending=false,revision=0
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
    if(!alive||pending)return
    // Always reevaluate the latest viewport between batches. Panning cannot
    // build up a backlog of requests for rooms already off-screen.
    const kinds=fields[layer]?[layer,'terrain']:['terrain']
    const available=kinds.filter(k=>!errors.has(k))
    const kind=available.find(k=>visible.some(s=>!s[k]))||available.find(k=>visible.some(s=>!fresh(s,k)))
    if(!kind){report(errors.get(layer)||errors.get('terrain')||'');return}
    const group=visible.filter(s=>!fresh(s,kind)).sort((a,b)=>Number(!!a[kind])-Number(!!b[kind])).slice(0,8)
    const names=group.flatMap(s=>s.names)
    pending=true
    report('loading')
    try{
      const data=demo?sample(names,kind):layerData(kind,names,await read(fields[kind],names,()=>alive))
      if(!alive)return
      for(const sector of group){
        const values=sectorValues(sector,data)
        sector[kind]=kind==='terrain'?terrainTile(values):values
        if(kind==='nodes'){
          sector.updated=Date.now()
          // Only these four neighbors can gain or lose a cross-sector link.
          const {x,y}=sector
          for(const key of [sector.key,(x-10)+','+y,(x+10)+','+y,x+','+(y-10),x+','+(y+10)]){
            const s=sectors.get(key)
            if(s?.overlay?.mode==='nodes')s.overlay=null
          }
        }
      }
      paint()
    }catch(error){
      if(alive)errors.set(kind,error==='limited'?'limited':error==='denied'?'mapAccess':'tileFailed')
    }finally{
      pending=false
      if(alive)setTimeout(load,0)
    }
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
    info(name){
      const point=locationOf(name)
      if(!point||!fields[layer])return
      const {x,y}=point
      return sectors.get(sectorKey(x,y))?.[layer]?.[index(x,y)]
    },
    layout(room,objects,world){
      if(!alive)return
      const tile=layouts.get(room)
      layouts.delete(room)
      layouts.set(room,layoutTile(objects,world.colors,tile))
      if(layouts.size>800)layouts.delete(layouts.keys().next().value)
      paint()
    },
    layoutFor(name){return layouts.get(name)},
    overlay(region,world,pixels,mode){
      if(mode==='layout')return
      let block=sectors.get(region.key)
      const group=mode==='owners'?world.sectors.get(region.key):block?.[mode]
      if(!group)return
      if(!block){block=region;sectors.set(region.key,block)}
      // Quantize the raster size, not the camera. Reuse it over an entire
      // range of zoom levels and through arbitrary fractional translations.
      const s=pixels<22?20:pixels<38?34:pixels<62?56:pixels<150?96:160
      const prior=block.overlay
      if(prior?.mode===mode&&prior.s===s&&(!prior.loading||prior.rev===revision))return prior.tile
      const tile=surface(10*s),g=tile.getContext('2d')
      const loading=mode==='owners'?drawOwners(g,region,group,s):drawStats(g,region,group,s,mode)
      block.overlay={tile,s,mode,loading,rev:revision}
      return tile
    },
    update(view,size,world,retry=false,mode='owners'){
      if(retry)errors.clear()
      if(mode!==layer)errors.delete(mode)
      layer=mode
      visible=regions(view,size,world,2).sort((a,b)=>a.distance-b.distance).map(region=>{
        const block=sectors.get(region.key)||region
        block.names??=regionRooms(region,world)
        sectors.delete(region.key)
        sectors.set(region.key,block)
        return block
      })
      const keep=new Set(visible)
      for(const [key,block] of sectors){
        if(!keep.has(block))block.overlay=null
        if(sectors.size>Math.max(48,visible.length)&&!keep.has(block))sectors.delete(key)
      }
      for(const [name,buildings] of world.layouts)if(!layouts.has(name))layouts.set(name,layoutTile(buildings,world.colors))
      load();paint()
    },
    dispose(){
      alive=false;visible=[]
      for(const s of sectors.values())s.overlay=null
      badges.clear();layouts.clear()
    }
  }
}

export function paintWorld(canvas,size,world,view,tiles,hover,mode='owners',rendering){
  const {w,h}=size,{x,y,scale}=view,d=worldPixelRatio(rendering,devicePixelRatio||1)
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  }
  const g=canvas.getContext('2d',{alpha:false})
  g.fillStyle='#202124';g.fillRect(0,0,canvas.width,canvas.height)
  // Round the camera offset separately. The same room keeps its exact pixel
  // width through a pan, including at non-integral Windows display scaling.
  const s=scale*d,ox=Math.round(canvas.width/2-x*s),oy=Math.round(canvas.height/2-y*s)
  const X=i=>ox+Math.round(i*s),Y=j=>oy+Math.round(j*s)
  const visible=regions(view,size,world)
  const draw=(tile,i,j,n)=>{if(tile)g.drawImage(tile,X(i),Y(j),X(i+n)-X(i),Y(j+n)-Y(j))}
  g.imageSmoothingEnabled=false
  for(const region of visible)draw(tiles.get(region.key)?.terrain,region.x,region.y,10)
  if(showLayout(view)){
    // The subscription cap limits network traffic, never what we already have.
    const {left,right,top,bottom}=bounds(view,size,world)
    for(let j=top;j<bottom;j++)for(let i=left;i<right;i++)draw(tiles.layoutFor(roomAt(i,j)),i,j,1)
  }
  g.imageSmoothingEnabled=true
  for(const region of visible)draw(tiles.overlay(region,world,s,mode),region.x,region.y,10)
  const p=locationOf(hover)
  if(p){g.fillStyle='#ffffff1c';g.fillRect(X(p.x),Y(p.y),s,s)}
}
