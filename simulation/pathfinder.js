// The hosted driver normally calls a native cross-room pathfinder. A simulation
// has terrain for one room, so paths to other rooms stop at its frontier.
let terrain,Position
export function setTerrain(value){terrain=value}
export function make(globals){Position=globals.RoomPosition}

export function search(origin,goal,options={}){
  const {roomName}=origin
  const matrix=options.roomCallback?.(roomName)
  const targets=(Array.isArray(goal)?goal:[goal]).map(g=>({pos:g.pos||g,range:g.range||0}))
    .filter(g=>g.pos.roomName===roomName)
  const empty={path:[],ops:0,cost:0,incomplete:true}
  if(!targets.length||matrix===false)return empty
  const distance=(x,y)=>{
    let best=Infinity
    for(const {pos,range} of targets)best=Math.min(best,Math.max(Math.abs(x-pos.x),Math.abs(y-pos.y))-range)
    return Math.max(0,options.flee?1-best:best)
  }
  const start=origin.y*50+origin.x
  const costs=new Float64Array(2500).fill(Infinity),prev=new Int16Array(2500)
  const heap=[]
  function push(cell,cost,h,from){
    costs[cell]=cost
    prev[cell]=from
    let i=heap.length
    const f=cost+h*(options.heuristicWeight||1.2)
    while(i&&heap[(i-1)>>1].f>f){
      heap[i]=heap[(i-1)>>1]
      i=(i-1)>>1
    }
    heap[i]={cell,f,cost,h}
  }
  const startDistance=distance(origin.x,origin.y)
  push(start,0,startDistance,-1)
  let best=start,remaining=startDistance,ops=0
  while(heap.length&&ops<(options.maxOps??2000)){
    const {cell,cost,h}=heap[0],last=heap.pop()
    if(heap.length){
      let k=0
      while(2*k+1<heap.length){
        let j=k*2+1
        if(heap[j+1]?.f<heap[j].f)j++
        if(heap[j].f>=last.f)break
        heap[k]=heap[j];k=j
      }
      heap[k]=last
    }
    if(cost>costs[cell])continue
    if(h<remaining){remaining=h;best=cell}
    if(!h)break
    ops++
    const x=cell%50,y=Math.floor(cell/50)
    for(let ny=Math.max(0,y-1);ny<=Math.min(49,y+1);ny++)for(let nx=Math.max(0,x-1);nx<=Math.min(49,x+1);nx++){
      const next=ny*50+nx
      const weight=matrix?.get?.(nx,ny)||((terrain[next]&1)?255:terrain[next]&2?options.swampCost||5:options.plainCost||1)
      if(weight<255&&cost+weight<costs[next]&&cost+weight<=(options.maxCost??Infinity))
        push(next,cost+weight,distance(nx,ny),cell)
    }
  }
  const path=[]
  for(let i=best;i!==start;i=prev[i])path.push(new Position(i%50,Math.floor(i/50),roomName))
  return {path:path.reverse(),cost:costs[best],ops,incomplete:remaining!==0}
}
