import {zoomAround} from './map-camera.js'
export const unit=6
export function point(name,{width,height}){
  const {x,y}=locationOf(name)
  return [x+width/2,y+height/2]
}
export function world(canvas,{width:w,height:h}){
  const ctx=canvas.getContext('2d')
  canvas.width=w*unit;canvas.height=h*unit
  ctx.fillStyle='#111214';ctx.fillRect(0,0,canvas.width,canvas.height)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const heavy=(x-w/2)%10===0||(y-h/2)%10===0
    ctx.fillStyle=heavy?'#303134':'#222326'
    ctx.fillRect(x*unit,y*unit,unit-1,unit-1)
  }
  ctx.strokeStyle='#737478';ctx.lineWidth=1
  ctx.beginPath();ctx.moveTo(canvas.width/2,0);ctx.lineTo(canvas.width/2,canvas.height)
  ctx.moveTo(0,canvas.height/2);ctx.lineTo(canvas.width,canvas.height/2);ctx.stroke()
  return ctx
}
export function mark(ctx,room,dimensions,color,pad=0){
  const [x,y]=point(room,dimensions)
  ctx.fillStyle=color
  ctx.fillRect(x*unit-pad,y*unit-pad,unit+2*pad,unit+2*pad)
}

export function nearest(event,lookup,{width,height}){
  const rect=event.currentTarget.getBoundingClientRect()
  const x=(event.clientX-rect.left)/rect.width*width-.5,y=(event.clientY-rect.top)/rect.height*height-.5
  let best=2.6,item
  for(let i=Math.round(x)-2;i<=Math.round(x)+2;i++)for(let j=Math.round(y)-2;j<=Math.round(y)+2;j++){
    const r=lookup.get(i+','+j),d=(i-x)**2+(j-y)**2
    if(r&&d<best){best=d;item=r}
  }
  return item
}

export function locationOf(name){
  const m=/^([EW])(0|[1-9]\d{0,2})([NS])(0|[1-9]\d{0,2})$/.exec(name)
  return m?{x:m[1]==='E'?+m[2]:-1-m[2],y:m[3]==='S'?+m[4]:-1-m[4]}:null
}
export const roomAt=(x,y)=>(x<0?'W'+(-x-1):'E'+x)+(y<0?'N'+(-y-1):'S'+y)
const clamp=(value,min,max)=>Math.min(max,Math.max(min,value))
// Each +/− step is nine points on the world map scale.
export const worldScale=level=>20*1.25**(level/9)
export const worldLevel=scale=>Math.round(9*Math.log(scale/20)/Math.log(1.25))
export function limitView(view,size,world){
  // The world must cover both axes, even at minimum zoom on a wide window.
  const min=Math.max(20,size.w/world.width,size.h/world.height)
  const scale=clamp(view.scale,min,Math.max(min,320))
  const range=(n,pixels)=>Math.max(0,(n-pixels/scale)/2)
  const dx=range(world.width,size.w),dy=range(world.height,size.h)
  return {scale,x:clamp(view.x,-dx,dx),y:clamp(view.y,-dy,dy)}
}
export function focusRoom(name,size,world){
  const {x,y}=locationOf(name)||{x:0,y:0}
  return limitView({x:x+.5,y:y+.5,scale:worldScale(63)},size,world)
}
export function zoomAt(view,point,factor,size,world){
  return zoomAround(view,point,factor,size,v=>limitView(v,size,world))
}
export function adjacentRooms(name,{width,height}){
  const here=locationOf(name)
  const result={}
  if(!here)return result
  for(const [key,dx,dy] of [['north',0,-1],['east',1,0],['south',0,1],['west',-1,0]]){
    const x=here.x+dx,y=here.y+dy
    if(x>=-width/2&&x<width/2&&y>=-height/2&&y<height/2)result[key]=roomAt(x,y)
  }
  return result
}
export function pickRoom({x,y,scale},point,size,world){
  const col=Math.floor(x+(point.x-size.w/2)/scale)
  const row=Math.floor(y+(point.y-size.h/2)/scale)
  if(col>=-world.width/2&&col<world.width/2&&row>=-world.height/2&&row<world.height/2)return roomAt(col,row)
}
export function bounds({x,y,scale},{w,h},{width,height}){
  const dx=w/scale/2,dy=h/scale/2
  const left=Math.max(-width/2,Math.floor(x-dx)),right=Math.min(width/2,Math.ceil(x+dx))
  const top=Math.max(-height/2,Math.floor(y-dy)),bottom=Math.min(height/2,Math.ceil(y+dy))
  return {left,right,top,bottom,count:(right-left)*(bottom-top)}
}
// The layout level depends only on zoom. A partial row entering the viewport
// must never make all the other rooms disappear.
export const showLayout=view=>worldLevel(view.scale)>=45
export function detailTiles(view,size,world){
  if(!showLayout(view))return []
  const {left,right,top,bottom}=bounds(view,size,world)
  const tiles=[]
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
    tiles.push({x,y,name:roomAt(x,y),distance:(x+.5-view.x)**2+(y+.5-view.y)**2})
  }
  return tiles.sort((a,b)=>a.distance-b.distance).slice(0,640)
}
export function regions(view,size,world,pad=0){
  const {left,right,top,bottom}=bounds(view,size,world)
  const result=[]
  const start=n=>Math.floor(n/10)*10
  for(let y=start(Math.max(top-pad,-world.height/2));y<Math.min(bottom+pad,world.height/2);y+=10){
    for(let x=start(Math.max(left-pad,-world.width/2));x<Math.min(right+pad,world.width/2);x+=10){
      result.push({x,y,key:x+','+y,distance:(x+5-view.x)**2+(y+5-view.y)**2})
    }
  }
  return result
}
export function regionRooms({x,y},world){
  const names=[]
  for(let j=Math.max(y,-world.height/2);j<Math.min(y+10,world.height/2);j++){
    for(let i=Math.max(x,-world.width/2);i<Math.min(x+10,world.width/2);i++)names.push(roomAt(i,j))
  }
  return names
}
export function worldIndex(data,rooms,profile,layoutTime){
  const cells=new Map(),colors=new Map()
  for(const owner of data?.owners||[]){
    const badge=data.badges?.[owner.name]
    if(owner.id)colors.set(owner.id,owner.self?'#6bff98':badge?.color1)
    const add=(name,level)=>cells.set(name,{name,level,self:owner.self,owner:owner.name,playerId:owner.id,badge})
    for(const [name,level] of owner.rooms)add(name,level)
    for(const name of owner.reserved||[])add(name,0)
  }
  for(const r of rooms){
    const known=cells.get(r.name)
    cells.set(r.name,{name:r.name,level:r.home?r.level:0,self:true,owner:profile.name,playerId:profile.id,badge:profile.badge||known?.badge})
  }
  // Resolve coordinates once per ownership snapshot. Group the badges into
  // Screeps sectors so a pan only has to paint newly visible sectors.
  const sectors=new Map()
  for(const cell of cells.values()){
    const pos=locationOf(cell.name)
    if(!pos)continue
    cell.x=pos.x;cell.y=pos.y
    const x=Math.floor(pos.x/10)*10,y=Math.floor(pos.y/10)*10,key=x+','+y
    if(!sectors.has(key))sectors.set(key,{x,y,cells:[]})
    sectors.get(key).cells.push(cell)
  }
  if(profile.id)colors.set(profile.id,'#6bff98')
  const layouts=new Map(rooms.filter(r=>r.buildings?.length).map(r=>[r.name,r.buildings]))
  return {width:data?.width||300,height:data?.height||300,cells,sectors,colors,layouts,layoutTime,
    strongholds:data?.strongholds||{},at:data?.at,
    roomInfo:data?.roomInfo||{},badges:data?.badges||{}}
}
