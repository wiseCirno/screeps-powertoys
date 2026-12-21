const bucket='https://s3.amazonaws.com/static.screeps.com/decorations/'
const hex=(value,fallback)=>/^#[\da-f]{6}$/i.test(value)?value:fallback
const number=(n,fallback,max=1,min=0)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback

export function textureName(url){
  if(typeof url!=='string'||!url.startsWith(bucket))return
  const name=url.slice(bucket.length)
  if(/^[\da-f]{24,64}\.(png|svg)$/i.test(name))return name
}

// Decode SVGs strictly as images and flatten to pixels. Never send remote URLs,
// SVG markup or untrusted style strings to Pixi or the page.
async function raster(name,read){
  const data=await read('decorationTexture',name)
  const image=new Image()
  image.src='data:image/'+(name.endsWith('.svg')?'svg+xml':'png')+';base64,'+data
  await image.decode()
  const w=image.naturalWidth,h=image.naturalHeight
  if(!w||!h)throw Error()
  const scale=Math.min(1,2048/Math.max(w,h))
  const canvas=document.createElement('canvas')
  canvas.width=Math.max(1,Math.round(w*scale))
  canvas.height=Math.max(1,Math.round(h*scale))
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
  return canvas
}

async function prepare({user,active:a,decoration:d},texture){
  if(!a||!d)return
  const {type}=d,decoration={type},item={decoration,user}
  if(type==='wallLandscape'||type==='landscape'){
    decoration.foregroundUrl=await texture(d.foregroundUrl)
    Object.assign(item,{
      backgroundColor:hex(a.backgroundColor,'#202020'),backgroundBrightness:number(a.backgroundBrightness,1,3),
      strokeColor:hex(a.strokeColor,'#000000'),strokeBrightness:number(a.strokeBrightness,1,3),
      strokeWidth:number(a.strokeWidth,10,100),strokeLighting:number(a.strokeLighting,0),
      foregroundColor:hex(a.foregroundColor,'#ffffff'),foregroundBrightness:number(a.foregroundBrightness,1,3),
      foregroundAlpha:number(a.foregroundAlpha,1)
    })
  }
  if(type==='floorLandscape'||type==='landscape'){
    decoration.floorForegroundUrl=await texture(d.floorForegroundUrl)
    decoration.tileScale=number(d.tileScale,0,10)
    Object.assign(item,{
      floorBackgroundColor:hex(a.floorBackgroundColor,'#404040'),floorBackgroundBrightness:number(a.floorBackgroundBrightness,1,3),
      floorForegroundColor:hex(a.floorForegroundColor,'#ffffff'),floorForegroundBrightness:number(a.floorForegroundBrightness,1,3),
      floorForegroundAlpha:number(a.floorForegroundAlpha,1),roadsColor:hex(a.roadsColor,'#808080'),
      roadsBrightness:number(a.roadsBrightness,1,3),swampColor:hex(a.swampColor,'#343922'),
      swampStrokeColor:hex(a.swampStrokeColor,'#4a501e'),swampStrokeWidth:number(a.swampStrokeWidth,50,100)
    })
  }
  if(['landscape','wallLandscape','floorLandscape'].includes(type))return item
  if(!['creep','object','wallGraffiti'].includes(type)||!Array.isArray(d.graphics))return
  const wall=type==='wallGraffiti'
  decoration.graphics=[]
  decoration.tiling=!!d.tiling
  decoration.objectType=d.objectType
  Object.assign(item,{
    width:number(a.width,wall?1:100,wall?50:500),height:number(a.height,wall?1:100,wall?50:500),
    x:number(a.x,0,50,-50),y:number(a.y,0,50,-50),rotation:number(a.rotation,0,7,-7),
    tileScale:number(a.tileScale,1,10,.01),flip:!!a.flip,alpha:number(a.alpha,1),brightness:number(a.brightness,1,3),
    nameFilter:typeof a.nameFilter==='string'?a.nameFilter:'',exclude:!!a.exclude,syncRotate:!!a.syncRotate,
    position:a.position==='below'?'below':'above'
  })
  for(const [i,g] of d.graphics.slice(0,8).entries()){
    if(g.visible&&!a[g.visible])continue
    const color='color'+i,alpha='alpha'+i
    item[color]=hex(a[g.color],'#ffffff')
    item[alpha]=number(a[g.alpha],item.alpha)
    decoration.graphics.push({url:await texture(g.url),color,alpha})
  }
  if(decoration.graphics.length)return item
}

export async function roomDecorations(room,read,active,decode=raster){
  const data=await read('decorations',room)
  if(!active()||!Array.isArray(data?.decorations))return []
  const textures=new Map(),items=[]
  function texture(url){
    const name=textureName(url)
    if(!name||!active())throw Error()
    if(!textures.has(name)){
      if(textures.size>=12)throw Error()
      textures.set(name,decode(name,read))
    }
    return textures.get(name)
  }
  for(const entry of data.decorations.slice(0,32)){
    if(!active())break
    try{
      const item=await prepare(entry,texture)
      if(item)items.push(item)
    }catch{} // A missing texture must not hide other decorations or the room.
  }
  return items
}
