import {request,toolSnapshot,toolRanks,readActivity,terminalRead,playerDirectory,roomTerrain,
  readChartPrice,fetchBook,forgetBook,changedTerminals,syncMcpOverview,syncMcpRankings,holdMarket} from './app.js'
import {marketChart,paginate,finance} from './mcp-data.js'
import {readReference} from './reference.js'
import {manualData} from './mcp-config.js'
import {invasionOptions,templates,exitOffsets} from './mcp-invasion.js'
import {boosts,maxSpawnEnergy,partCosts} from './invasion-config.js'
import {worldPreferences} from './world-preferences.js'
import {playerMatches} from './players.js'
import {orderedOwners} from './activity.js'
import {conversations,normalizeThread,playerId} from './chat.js'
import {expand,freight} from './logic.js'
import {opportunities} from './quotes.js'
import {discover,draft,matchingOrders,resources,roomName} from './trading.js'

// The app resolves the account and shard. No RPC accepts a token, endpoint,
// console expression, approval flag or client-provided ticket.
export function orderInput(name,args){
  const {home,resource,amount,destination,price,side,order}=args
  if(!Number.isSafeInteger(amount)||amount<=0||!resources.includes(resource))throw 'invalid'
  const op=name==='transfer'?'transfer':name==='trade'?(side==='buy'?'buyNow':'sellNow'):
    name==='place_order'?(side==='buy'?'bidOrder':'askOrder'):null
  if(!op||op!=='transfer'&&(!['buy','sell'].includes(side)||!(price>0)||!/^\d+(\.\d{1,3})?$/.test(String(price))))throw 'invalid'
  if(name==='trade'&&!playerId(order))throw 'invalid'
  const input=draft({op,home,resource,quantity:String(amount),price:String(price),destination,
    order:name==='trade'?{id:order,price,amount}:null})
  if(!input)throw 'invalid'
  return input
}

export async function executeTool({id,user,shard,active,approve,verify},name,args={}){
  if(!user?.session||user.demo||!active())throw 'denied'
  const session=user.session,me=user.profile.id
  const read=(kind,arg=null)=>terminalRead(user,shard,kind,arg,false,active)
  const view=(page,force=false)=>toolSnapshot(user,shard,page,force)
  const exact=async()=>{
    const peer=await read('findPlayer',args.player.trim())
    if(!playerId(peer.id)||peer.name?.toLowerCase()!==args.player.trim().toLowerCase())throw 'notFound'
    return peer
  }
  const check=async data=>{
    if(!active()||!await approve(data)||!active()||!await verify()||!active())throw 'Approval declined or expired'
  }
  switch(name){
    case 'refresh_data':{
      if(args.section==='docs'){
        const docs=await readReference(true,()=>{},false)
        await request('mcp_control',{action:'docs',session,shard,data:manualData(docs)})
        return {snapshotUnixMs:docs.at,entries:docs.items.size}
      }
      const data=args.section==='overview'?await syncMcpOverview(user,shard,true):
        args.section==='rankings'?await syncMcpRankings(user,shard,true):
        await view(args.section==='market'?'quotes':'market',true)
      return {snapshotUnixMs:data.at,section:args.section}
    }
    case 'account_ranks':return toolRanks(user,shard)
    case 'search_players':return {players:playerMatches(await playerDirectory(user,shard),args.query)}
    case 'room_activity':{
      const data=await view('conflicts')
      const values=await readActivity(user,shard,data,args.metric,false)
      const rows=orderedOwners(data.owners,{[args.metric]:values},args.metric,true)
        .map((p,i)=>({rank:i+1,player:p.name,value:values[p.name],rooms:p.rooms.length}))
        .filter(p=>!args.player||p.player.toLowerCase()===args.player.toLowerCase())
      return {snapshotUnixMs:data.at,metric:args.metric,...paginate(rows,args)}
    }
    case 'invasion_setup':
    case 'simulate_invasion':{
      const options=name==='simulate_invasion'?invasionOptions(args):null
      const report=await request('mcp_control',{action:'invasion',session,shard,data:{id}})
      if(!active())throw 'denied'
      return options?{...report,squad:options.squad}:{...report,templates,boosts,defaultPreset:'quad',
        maxSpawnEnergy,partCosts:Object.fromEntries(Object.keys(boosts).map(type=>[type,partCosts[type]])),
        example:{groups:[{preset:'claim',mission:'controller'},{preset:'mass',mission:'base'}]}}
    }
    case 'room_map':{
      const data=await view('overview'),r=data.rooms.find(r=>r.name===args.room)
      if(!r)throw 'Room missing from snapshot'
      const terrain=await roomTerrain(user,shard,r.name)
      const {nickname='',pinned=false}=worldPreferences(user,shard).rooms()[r.name]||{}
      return {snapshotUnixMs:data.at,room:r.name,terrain,exits:exitOffsets(terrain),nickname,pinned,buildings:r.buildings,construction:r.construction}
    }
    case 'transport_cost':{
      if(!roomName(args.home)||!roomName(args.destination)||args.home===args.destination)throw 'invalid'
      return {energy:freight({home:args.home,other:args.destination,pays:true,amount:args.amount})}
    }
    case 'terminals':{
      const player=args.player?await exact():user.profile
      const data=await discover(read,shard,player.id,active,()=>{})
      return {player:player.name,missed:data.missed,...paginate(data.list.map(({owner,...d})=>d),args)}
    }
    case 'order_book':{
      const {data,at,warning}=await fetchBook(user,shard,args.resource)
      const book={snapshotUnixMs:at,warning}
      for(const [key,op] of [['asks','buyNow'],['bids','sellNow']]){
        if(!args.side||key===args.side)book[key]=paginate(matchingOrders(data,args.resource,op,me),args)
      }
      return book
    }
    case 'market_chart':
    case 'market_quotes':
    case 'sale_picks':
    case 'recipe':{
      const data=await view('quotes')
      const row=data.rows.find(r=>r.type===args.resource)
      if(args.resource&&!row)throw 'Unknown resource'
      if(name==='sale_picks'){
        const overview=await view('overview')
        return {catalogueAt:data.at,inventoryAt:overview.at,booksLoaded:data.rows.filter(r=>r.bookAt).length,
          total:data.rows.length,picks:opportunities(data.rows,overview.rooms.filter(r=>r.home),data.width)}
      }
      if(name==='recipe'){
        const inputs=expand(row.type,args.amount)
        const cost=Object.entries(inputs).reduce((n,[k,v])=>n+v*(data.rows.find(r=>r.type===k)?.reference??NaN),0)
        return {snapshotUnixMs:data.at,inputs,estimatedCredits:Number.isFinite(cost)?cost:null}
      }
      if(name==='market_chart')return marketChart(row,args,()=>readChartPrice(user,shard,row.type,active))
      const summary=(row?[row]:data.rows).map(({buy,sell,history,samples,...r})=>r)
      return {snapshotUnixMs:data.at,...paginate(summary,args)}
    }
    case 'finance_summary':
    case 'ledger':return finance(await view('market'),args,name==='finance_summary')
    case 'inbox':return paginate(conversations(await read('inbox'),me).map(({name,last})=>({name,last})),args)
    case 'conversation':{
      const peer=await exact()
      const rows=normalizeThread((await read('thread',peer.id)).messages)
      return {player:peer.name,rows:rows.slice(-(args.limit||20))}
    }
    case 'send_message':{
      const peer=await exact()
      if(me===peer.id)throw 'invalid'
      await check({peer:peer.name,text:args.text})
      const reply=await request('send_message',{session,peer:peer.id,text:args.text})
      return {sent:reply.ok===1,player:peer.name}
    }
    case 'transfer':
    case 'trade':
    case 'place_order':{
      const input=orderInput(name,args)
      if(document.querySelector('[role=dialog]'))throw 'txBusy'
      const resume=holdMarket()
      try{
        const ticket=await request('trade_preview',{session,shard,input})
        if(document.querySelector('[role=dialog]'))throw 'txBusy'
        await check({ticket:{...ticket,expires:Date.now()+45000}})
        try{
          const result=await request('trade_submit',{session,shard,id:ticket.id})
          return {status:result.status,filled:result.filled,code:result.code,tick:result.tick}
        }finally{
          changedTerminals(user,shard,ticket.quote)
          if(name!=='transfer')forgetBook(user,shard,input.resource)
        }
      }finally{resume()}
    }
    default:throw 'Unknown desktop tool'
  }
}
