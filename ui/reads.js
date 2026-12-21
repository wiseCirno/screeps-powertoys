// The account object belongs to one login. No credentials, writes, trade checks
// or private messages are stored here. Only completed dashboard data goes to disk.
const minute=60000
const lifetime={
  objects:2*minute,decorations:5*minute,history:5*minute,time:4000,world:60*minute,price:5*minute,
  playerRooms:5*minute,findPlayer:10*minute,overview:2*minute,seasons:30*minute
}
const globalKinds=new Set(['playerRooms','findPlayer','seasons','rank','me','shards','ledger'])
const keyOf=(shard,kind,arg)=>JSON.stringify([globalKinds.has(kind)?'':shard,kind,arg])
const period=3*60*minute
const valid=(kind,at,now)=>now>=at&&now-at<(lifetime[kind]||0)&&
  (kind!=='history'||Math.floor(at/period)===Math.floor(now/period))

// Short-lived reads shared by dashboards, player lookup and the terminal desk.
// Keep the native queue short. Age queued bulk jobs to avoid starvation.
export function createReads(fetch,{clock=Date.now,limit=3,capacity=256}={}){
  const accounts=new WeakMap(),queue=[]
  let running=0
  function accountMap(account){
    if(!accounts.has(account))accounts.set(account,new Map())
    return accounts.get(account)
  }
  function trim(map){
    if(map.size<=capacity)return
    for(const [key,row] of map){
      if(!row.pending)map.delete(key)
      if(map.size<=capacity)break
    }
  }
  function pump(){
    while(running<limit&&queue.length){
      const score=q=>q.at-q.priority*4000
      let index=0
      for(let i=1;i<queue.length;i++)if(score(queue[i])<score(queue[index]))index=i
      const [job]=queue.splice(index,1)
      running++
      job.run().finally(()=>{running--;pump()})
    }
  }
  function read(account,shard,kind,arg=null,{force=false,priority=1,active,generation=0}={}){
    const map=accountMap(account),key=keyOf(shard,kind,arg)
    const prior=map.get(key)
    if(prior?.pending&&prior.generation===generation){
      prior.priority=Math.max(prior.priority,priority)
      prior.listeners.push(active)
      return prior.pending
    }
    if(!force&&prior?.generation===generation&&!prior.pending&&valid(kind,prior.at,clock()))return Promise.resolve(prior.data)
    const job={priority,generation,at:clock(),listeners:[active]}
    const current=()=>accounts.get(account)===map&&map.get(key)===job
    job.pending=new Promise((resolve,reject)=>{
      job.run=async()=>{
        try{
          if(!current()||!job.listeners.some(alive=>!alive||alive()))throw 'cancelled'
          const data=await fetch(account,shard,kind,arg)
          if(!current())throw 'cancelled'
          map.delete(key)
          if(lifetime[kind]){
            map.set(key,{at:clock(),data,generation})
            trim(map)
          }
          resolve(data)
        }catch(error){
          if(current())map.delete(key)
          reject(error)
        }
      }
    })
    map.set(key,job)
    queue.push(job)
    pump()
    return job.pending
  }
  return {read,
    clear:account=>accounts.delete(account),
    invalidate:(account,shard,kind,arg=null)=>accounts.get(account)?.delete(keyOf(shard,kind,arg))
  }
}

// Pull lazily so that leaving a page doesn't enqueue every remaining room.
export async function eachLimit(items,width,visit,active=()=>true){
  let next=0,stopped=false
  async function worker(){
    while(!stopped&&next<items.length&&active()){
      const i=next++
      try{await visit(items[i],i)}
      catch(error){stopped=true;throw error}
    }
  }
  await Promise.all(Array.from({length:Math.min(width,items.length)},worker))
}
