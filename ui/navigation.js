export const worldPages=['roomsWorld','conflicts','territories','invasion']
export const marketPages=['quotes','market']
export const pages=['overview',worldPages[0],marketPages[0],'terminal','chat','docs','mcp','console']
// Existing shortcuts still open their exact destination within each section.
const shortcuts=['overview','quotes','terminal','market','conflicts','territories','chat','docs','mcp']
export const initialView={page:'overview',tool:null,settings:null}

export function navigate(state,to){
  if(to==='back'){
    if(state.settings)return {...state,settings:null}
    return {...initialView,page:state.page,tool:state.tool==='trade'?'quotes':null}
  }
  if(to==='settings'||to==='appearance')return {...state,settings:to==='appearance'?'appearance':'general'}
  if(to?.settings&&state.settings)return {...state,settings:to.settings}
  if(to?.room&&/^[WE]\d{1,3}[NS]\d{1,3}$/.test(to.room)){
    if(to.tick!=null&&(!Number.isSafeInteger(to.tick)||to.tick<=0))return state
    return {page:state.page,tool:'roomsWorld',room:to.room,settings:null,...(to.tick?{tick:to.tick}:{})}
  }
  if(to?.tab&&state.tool==='console')return {...state,tab:to.tab,settings:null}
  if(to==='console')return {page:state.page,tool:to,tab:'logs',settings:null}
  if(worldPages.includes(to)||marketPages.includes(to)||['docs','chat'].includes(to))
    return {page:state.page,tool:to,settings:null}
  if(to?.asset)return {...state,tool:'trade',settings:null,asset:to.asset}
  if(pages.includes(to))return {...initialView,page:to}
  return state
}

// Keep only view identifiers in memory. No account data, form values or actions
// are recorded or replayed when moving through the history.
export const initialHistory={entries:[initialView],index:0,returning:false}
const sameView=(a,b)=>a.page===b.page&&a.tool===b.tool&&a.settings===b.settings&&
  a.room===b.room&&a.tick===b.tick&&a.asset===b.asset&&a.tab===b.tab

export function travel(history,to){
  const {entries,index}=history
  if(to===-1||to===1){
    if(!entries[index+to])return history
    return {entries,index:index+to,returning:to<0}
  }
  const current=entries[index]
  const next=navigate(current,to)
  if(sameView(current,next))return history
  // "Back to app" still targets the parent view, even after visiting several tabs.
  if(to==='back'&&index&&sameView(entries[index-1],next))return travel(history,-1)
  const branch=[...entries.slice(0,index+1),next].slice(-100)
  return {entries:branch,index:branch.length-1,returning:to==='back'}
}

export function shortcut(key){
  if(key===',')return 'settings'
  return shortcuts[Number(key)-1]
}

export function filterSettings(groups,query,label){
  const terms=query.trim().toLocaleLowerCase().split(/\s+/)
  if(!terms[0])return groups
  return groups.filter(({key,fields})=>{
    const text=[key,...fields].map(label).join(' ').toLocaleLowerCase()
    return terms.every(term=>text.includes(term))
  })
}
