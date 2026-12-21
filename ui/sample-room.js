// The central 14 × 16 tiles of the example room start at (19,18).
// Lowercase e/l are unfilled extensions/labs. Roads and ramparts can overlap.
const core=[
  'Tr....rr.....T',
  '.r....rrE.EE..',
  '..reeerreeerE.',
  '..erEErree.EE.',
  'r.eErrrrrreE..',
  'r.EErrrrrrEEE.',
  'rrrrrrSSrrrrrr',
  'rrrrrr.Arrrrrr',
  '..EErrrrrMEEE.',
  '..eErrrrrree..',
  '..erEErrEereE.',
  '..reeErrEeEr..',
  '.r....rrE.E...',
  'T.rrrrrr......',
  '...LrlrL......',
  '...LrlrL......'
]
const types={T:'tower',E:'extension',L:'lab',S:'spawn',A:'storage',M:'terminal',R:'road'}

// A one-way circuit between the spawns and the lab wing. The same path
// drives both the live tour and its replay, one adjacent tile per tick.
const circuit=[
  [27,24],[27,25],[27,26],[27,27],[26,28],[26,29],[26,30],[26,31],
  [25,32],[24,31],[23,31],[22,31],[21,31],[20,30],[21,29],[22,28],
  [23,27],[23,26],[23,25],[23,24],[24,23],[25,22],[26,22],[27,23]
]

function landscape(x,y){
  if(x===0||x===49)return y>=20&&y<=24?0:1
  if(y===0||y===49)return x>=23&&x<=28?0:1
  const edge=Math.sin(.93*x+.48*y)+Math.sin(.76*y-.36*x)
  const hill=(cx,cy,w,h)=>((x-cx)/w)**2+((y-cy)/h)**2<1+.13*edge
  if(hill(12,24,5.8,7.5)||hill(15,27,3,4.8)||hill(14,33,2.7,5.5)||
     hill(39,24,5,5)||hill(44,26,8.4,4)||hill(35,15,2.8,2)||
     hill(32,35,4.8,5.8)||hill(30,34,2.7,4.4)||hill(23,14,2.1,3.8)||
     hill(5,8,5,3.8)||hill(17,5,6,4.8)||hill(34,6,5.5,4.9)||
     hill(48,12,5,4.8)||hill(9,46,6,4)||hill(47,40,6,5)||hill(22,44,3,3.5))return 1
  if(hill(3,32,5,6)||hill(28,8,4,3)||hill(9,12,5,4)||hill(39,40,4,4)||
     hill(17,39,5,3)||hill(40,14,4,4)||hill(30,46,6,2.5))return 2
  return 0
}

export function sampleRoom(level,variant){
  const buildings=[],terrain=Array(2500),roads=new Set()
  const orient=(x,y)=>variant===1?[49-y,x]:variant===2?[49-x,y]:[x,y]
  for(let y=0;y<50;y++)for(let x=0;x<50;x++){
    const [a,b]=orient(x,y)
    terrain[b*50+a]=landscape(x,y)
  }
  function place(type,x,y,empty=false){
    const [a,b]=orient(x,y),index=b*50+a
    if(type==='road'){
      if(roads.has(index))return
      roads.add(index)
    }
    terrain[index]=['controller','source','mineral'].includes(type)?1:0
    buildings.push(empty?[type,a,b,0]:[type,a,b])
  }
  function road(...points){
    let [x,y]=points[0]
    place('road',x,y)
    for(const [a,b] of points){
      while(x!==a||y!==b){
        x+=Math.sign(a-x)
        y+=Math.sign(b-y)
        place('road',x,y)
      }
    }
  }
  place('source',7,14)
  place('source',43,23)
  place('mineral',12,39)
  place('controller',37,12)
  road([1,22],[4,22],[10,16],[17,16],[18,17],[19,17],[20,18])
  road([9,17],[8,16],[8,15])
  road([14,16],[14,17],[19,22])
  road([16,16],[21,11],[24,11],[25,10],[25,1])
  road([25,18],[24,17],[26,15],[26,12],[25,11],[25,10])
  road([28,22],[31,19],[33,21],[35,19],[36,19],[38,21],[40,21],[43,18],[46,18],[48,20])
  road([35,19],[35,15],[37,13])
  road([40,21],[41,22],[42,22])
  road([20,30],[20,33],[23,36],[25,36],[23,38],[23,40],[26,43],[26,48])
  road([23,38],[20,38],[18,36],[15,36],[13,38])
  road(...circuit,circuit[0])
  if(level){
    const available=level===6?{extension:40,lab:3,spawn:1,tower:2}:{}
    core.forEach((row,j)=>[...row].forEach((symbol,i)=>{
      const type=types[symbol.toUpperCase()]
      if(!type||available[type]===0)return
      if(available[type])available[type]--
      place(type,19+i,18+j,symbol==='e'||symbol==='l')
    }))
    for(let y=18;y<=29;y++)for(let x=18;x<=32;x++){
      const north=y<=20&&x>=19
      const west=x<=21&&(y===21&&x>=19||y>=22&&y<=24)
      const east=x>=30&&y>=21&&(y!==29||x!==31)
      if(north||west||east)place('rampart',x,y)
    }
    // Protect the two inner stores as well as the outer line.
    place('rampart',26,25)
    place('rampart',28,26)
    if(level===8){
      for(const dx of [-1,1]){
        for(const y of [6,7,8])place('extension',25+dx,y,y===8)
        for(const y of [7,8])place('extension',25+2*dx,y)
      }
      for(const x of [23,24,25,26])place('lab',x,35,x===24)
      for(const [x,y] of [[24,9],[27,13],[26,36]])place('tower',x,y)
      place('powerSpawn',25,37)
      place('link',36,13)
      place('link',7,15)
      place('link',42,23)
    }
  }
  return {terrain:terrain.join(''),buildings,patrol:circuit.map(([x,y])=>orient(x,y))}
}
