// The leaderboard API is zero based, including the first player of a season.
export const currentSeason=()=>new Date().toISOString().slice(0,7)
export async function standings(call,username,season=currentSeason()){
  const read=async mode=>{
    try{
      const data=await call('rank',{mode,season,username})
      return Number.isSafeInteger(data.rank)&&data.rank>=0?data.rank+1:null
    }catch{return null}
  }
  const [world,power]=await Promise.all([read('world'),read('power')])
  return {season,world,power,at:Date.now()}
}
