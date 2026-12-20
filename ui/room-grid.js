// Both endpoints use (0,0) at the upper left. Only encoded terrain is flattened.
const inside=n=>Number.isInteger(n)&&n>=0&&n<50
export function terrainFor(rows,room){
  if(!Array.isArray(rows))return
  const row=rows.find(r=>r?.room===room)??(rows.length===1&&!rows[0]?.room?rows[0]:null)
  if(typeof row?.terrain==='string'&&/^[0-3]{2500}$/.test(row.terrain))return row.terrain
}
export function tileAt(bounds,clientX,clientY){
  const x=Math.floor(50*(clientX-bounds.left)/bounds.width)
  const y=Math.floor(50*(clientY-bounds.top)/bounds.height)
  return inside(x)&&inside(y)?[x,y]:null
}

const structures=new Set(['road','rampart','constructedWall','extension','spawn','tower','lab','link','storage',
  'terminal','factory','powerSpawn','nuker','observer','extractor','container','source','mineral','controller'])
const ratio=(value,limit)=>limit>0?Math.min(1,Math.max(0,(Number(value)||0)/limit)):undefined
// Project just the data painted by the map. No names, user IDs or action logs.
export function mapObjects(objects){
  const buildings=[],sites=[]
  for(const o of objects){
    const {type,x,y}=o
    if(!inside(x)||!inside(y))continue
    if(structures.has(type)){
      const entry=[type,x,y]
      const fill=type==='source'?ratio(o.energy,o.energyCapacity):undefined
      if(fill!=null)entry.push(fill)
      if(type==='lab')entry[4]=Object.keys(o.store||{}).find(k=>k!=='energy'&&o.store[k]>0)
      buildings.push(entry)
    }else if(type==='constructionSite'&&structures.has(o.structureType)){
      sites.push([o.structureType,x,y])
    }
  }
  return {buildings,construction:sites}
}
