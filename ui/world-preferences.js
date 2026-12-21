import {locationOf} from './world.js'

// Store map coordinates (in rooms), independent of the window and display scale.
export function worldPreferences(account,shard){
  const scope=(account.demo?'demo':account.profile.id)+'.'+shard
  function get(kind){
    try{return JSON.parse(localStorage.getItem('atlas.'+kind+'.'+scope))}catch{return null}
  }
  function put(kind,value){
    try{localStorage.setItem('atlas.'+kind+'.'+scope,JSON.stringify(value))}catch{/* storage unavailable */}
  }
  return {
    view(){
      const v=get('worldView')
      if(v&&[v.x,v.y,v.scale].every(Number.isFinite)&&v.scale>0)return v
      return null
    },
    saveView:pos=>put('worldView',pos),
    rooms(){
      const prefs={}
      for(const [name,r] of Object.entries(get('roomPrefs')||{})){
        if(locationOf(name)&&r)prefs[name]={nickname:typeof r.nickname==='string'?r.nickname.slice(0,32):'',pinned:r.pinned===true}
      }
      return prefs
    },
    saveRooms:prefs=>put('roomPrefs',prefs)
  }
}

export function roomGroups(rooms,prefs,term){
  const groups={pinnedRooms:[],homes:[],mines:[]}
  for(const r of rooms){
    const pref=prefs[r.name]
    if(!r.name.includes(term)&&!pref?.nickname?.toUpperCase().includes(term))continue
    groups[pref?.pinned?'pinnedRooms':r.home?'homes':'mines'].push(r)
  }
  return groups
}
