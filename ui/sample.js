import {marketHistory,orderBook} from './quotes.js'
import {metrics} from './activity.js'
import {rankOwners} from './data.js'
// Synthetic data only. No requests or account identifiers are needed for the tour.
import {combine,rank,statement} from './logic.js'
export const sampleProfile={name:'Sandbox',cpu:80,gcl:36814200,power:12500,
  credits:24356123.125,cpuUnlock:12,pixel:3780,accessKey:5}
export const sampleRanks={power:152,world:64,season:new Date().toISOString().slice(0,7)}
export function demo(page,shard){
  const at=Date.now(),bin=10800000,index=Number(shard.slice(-1))
  const tick=42008000+index*50000
  let seed=721+index
  function rand(n){
    seed=(1664525*seed+1013904223)>>>0
    return Math.floor(seed*n/4294967296)
  }
  const names=['E11N22','E12N23','E14N21','E11N23']
  if(page==='conflicts'||page==='territories'){
    const actors=['Aurora','Cinder','Lumen','Scout','Lattice','Ember','Zephyr','Iris']
    const rows=[]
    for(let i=0;i<80;i++){
      const room=(i%2?'W':'E')+Math.floor(i/2)+(rand(2)?'N':'S')+rand(48)
      const parts=[{name:actors[i%8],damage:rand(1000000)+100}]
      if(i%3)parts.push({name:actors[(i+3)%8],damage:rand(120000)+30})
      if(i===3||i===20)parts.push({name:'Sandbox',self:true,damage:26000})
      rows.push({room,parts,damage:parts.reduce((n,r)=>n+r.damage,0),last:i===2?null:tick-rand(9500)})
    }
    const owners=rankOwners([...actors.map((name,k)=>({name,
      rooms:Array.from({length:k+1},(_,i)=>['W'+(i+1)+'N'+(k*4+2),Math.max(2,8-i)]),
      reserved:['W0N'+(k*4+2)]})),{name:'Sandbox',self:true,rooms:names.slice(0,3).map((n,i)=>[n,i===2?6:8]),reserved:names.slice(3)}])
    const badges=Object.fromEntries(owners.map((p,i)=>[p.name,p.self?{type:5,param:12,color1:'#303b46',color2:'#a3ecd9',color3:'#ca7554'}:
      {type:1+i*2,color1:2+i,color2:30+i,color3:68-i,param:i*10-30,flip:i%2===0}]))
    const activity=Object.fromEntries(metrics.map((metric,j)=>[metric,Object.fromEntries(owners.map((p,i)=>
      [p.name,(1+(i*7+j*5)%11)*p.rooms.length*[3201,185400,76300,61200,958,17,74][j]]))]))
    return {at,tick,owners,badges,activity,width:100,height:100,scanned:10000,rows:rank(rows),total:rows.reduce((s,r)=>s+r.damage,0)}
  }
  if(page==='quotes'){
    const values={energy:64,oxidant:800,battery:910,O:65,H:97,X:800,L:370,U:71,Z:112,K:180,power:3400,GH2O:1080,OH:192,metal:291,biomass:745,wire:2100}
    const rows=Object.entries(values).map(([type,reference],j)=>{
      const history=marketHistory(Array.from({length:15},(_,i)=>({
        date:new Date(at-(14-i)*86400000).toISOString().slice(0,10),volume:rand(200000)+1500,
        avgPrice:reference*(.9+.013*i+Math.sin(i*.85+j)*.06+rand(60)*.001)
      })))
      const book=orderBook(Array.from({length:20+j},(_,i)=>({
        type:i%2?'buy':'sell',amount:rand(3500)+180,price:reference*(i%2?1.03-i*.011:1.05+i*.01),roomName:'E'+(16+i)+'N24'
      })))
      const samples=Array.from({length:360},(_,i)=>[at-(359-i)*3600000,
        reference*(1+.08*Math.cos(i/27+j)+.05*Math.sin(i/13)+.018*Math.sin(i*.33)+.01*Math.cos(i*1.73))])
      return {type,reference,...history,...book,samples,historyAt:at,bookAt:at}
    })
    return {at,rows,width:100}
  }
  if(page==='market'){
    const db={rows:{},prices:{},w:100}
    const resources=['oxidant','O','battery','energy','U','OH','silicon','X']
    for(let d=0;d<38;d++){
      for(const type of ['energy','O','H']){
        db.prices[type]??={days:{}}
        db.prices[type].days[new Date(at-d*86400000).toISOString().slice(0,10)]=type==='energy'?7:51
      }
      for(let j=0;j<24;j++){
        const type=resources[j%resources.length],sell=['battery','oxidant','OH','silicon'].includes(type)
        const amount=100*(1+rand(10))*(!sell&&d%4===1?9:1),price=(sell?['battery','oxidant'].includes(type)?365:210:48)+rand(40)
        db.rows[d*24+j]={at:at-d*86400000-j*120000,kind:sell?'market.sell':'market.buy',amount,price,type,shard,
          tick:tick-d*22000-j*30,home:names[j%3],other:'E8N24',pays:true,change:amount*price*(sell?1:-1)}
      }
    }
    return {at,rows:statement(db,shard,at)}
  }
  const rooms=names.map((name,i)=>{
    const home=i<3,level=home?i===2?6:8:0
    const history=Array.from({length:8},(_,j)=>{
      const ratio=j===7?Math.max(.03,at%bin/bin):1
      const n=(v)=>Math.floor((v+rand(v/2))*ratio)
      return {end:(Math.ceil(at/bin)-7+j)*bin,energyHarvested:n(38000),energyCreeps:home?n(10400):0,
        energyConstruction:n(home?14000:800),energyControl:home?n(i===2?4600:200):0,creepsProduced:home?n(174):0,
        creepsLost:home?n(60):0,powerProcessed:level===8?n(230):0,pvpDamage:0}
    })
    const buildings=[['source',6,16],['source',44,34],['mineral',12,39],['controller',37,12]]
    for(let k=0;k<39;k++)buildings.push(['road',6+k,16+Math.round(k/2)])
    if(home){
      for(let y=-9;y<=9;y++)for(let x=-9;x<=9;x++){
        const r=Math.max(Math.abs(x),Math.abs(y))
        const type=r===9?'rampart':x===0||y===0||Math.abs(x)===Math.abs(y)?'road':
          r<3?(x===2||x===-2&&y===-1?'spawn':y===1?'terminal':x===1&&y===2?'storage':'tower'):
          x+y>7?'lab':Math.abs(x*y)%2?'extension':null
        if(type)buildings.push([type,x+25,y+25])
      }
    }
    const terrain=Array.from({length:2500},(_,k)=>{
      const x=k%50,y=Math.floor(k/50)
      if(Math.abs(x-25)<10&&Math.abs(y-25)<10)return 0
      return Math.sin(x/3+i)+Math.cos(y/2)+Math.sin((x+y)/5)>1.65?1:Math.cos(y/4-x/6)>0.82?2:0
    }).join('')
    if(home)for(const x of [13,14,15,17,18,19,20])if(terrain[38*50+x]!=='1')buildings.push(['constructedWall',x,38])
    return {name,home,level,history,buildings,terrain,powerStock:home?i*320:0,powerBuffer:level===8?65:0,powerSpawns:level===8?1:0,stock:home?{energy:150000,oxidant:1500}:null,goal:level===6?3645000:0,progress:1650000,energy:home?rand(280000)+125000:null,
      shield:home?4000000+rand(3200000):null,creeps:rand(14)+3,sites:rand(7),mineral:['K','U','L','X'][i]}
  })
  return {at,tick,rooms,history:combine(rooms),skipped:[],account:sampleProfile}
}
