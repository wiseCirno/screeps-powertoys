import * as pathFinder from './pathfinder.js'
import constants from '@screeps/common/lib/constants.js'
import system from '@screeps/common/lib/system.js'
import strongholds from '@screeps/common/lib/strongholds.js'
import terminalNodes from '@screeps/common/lib/terminal-nodes.js'
import _ from 'lodash'
export {constants,pathFinder,system,strongholds,terminalNodes}

const noop=()=>{}
const empty=()=>({inc:noop,update:noop,insert:noop,remove:noop,execute:noop})
export const config={emit:noop,historyChunkSize:100}
export const history={saveTick:noop,upload:()=>Promise.resolve()}
export const getRoomStatsUpdater=empty,bulkUsersPowerCreeps=empty
export const mapViewSave=noop,activateRoom=noop,saveRoomInfo=noop,roomsStatsSave=noop
export const sendNotification=noop,addRoomToUser=noop,removeRoomFromUser=noop
let world,serial=0,added,deleted
export function getWorldSize(){return world.size}
export function saveRoomEventLog(room,events){
  world.roomEventLog[room]=typeof events==='string'?events:JSON.stringify(events)
}
export function begin(data){
  world=data
  added=[];deleted=new Set()
}
export function commit(){
  for(const o of added)world.roomObjects[o._id]=o
  for(const id of deleted)delete world.roomObjects[id]
  for(const o of Object.values(world.roomObjects)){
    if(o.room!==world.name||o.interRoom){delete world.roomObjects[o._id];continue}
    // The processor preserves pre-damage parts only until this tick ends.
    if(Array.isArray(o.body))for(const part of o.body)delete part._oldHits
    for(const key of Object.keys(o))if(key.startsWith('_')&&key!=='_id')delete o[key]
  }
  world.flags=world.flags.filter(f=>f.data).map(({_id,room,user,data})=>({_id,room,user,data}))
}
function bulk(records){
  function get(o){return typeof o==='object'?o:records[o]}
  return {
    ...empty(),
    update(o,patch){const obj=get(o);if(obj)_.merge(obj,patch)},
    inc(o,key,n){const obj=get(o);if(obj)obj[key]=(obj[key]||0)+n}
  }
}
export function bulkUsersWrite(){return bulk(world.users)}
export function bulkFlagsWrite(){
  return {...bulk(Object.fromEntries(world.flags.map(f=>[f._id,f]))),
    insert:o=>Object.assign(world.flags.find(f=>f.user===o.user),o,{_id:'flags-'+o.user}),
    remove:id=>{world.flags=world.flags.filter(f=>f._id!==id)}}
}
export function bulkObjectsWrite(){
  return {...bulk(world.roomObjects),
    insert(o){o._id=(++serial).toString(16).padStart(24,'0');added.push(o);return o._id},
    remove(id){deleted.add(id)}
  }
}

// Only the standalone V8 child has this module loader. No host bindings.
export function evalCode(module,globals){
  if(module.name==='__mainLoop')return module.exports.loop()
  return Function('module','exports','require',module.code).call(globals,module,module.exports,globals.require)
}
export function bufferFromBase64(value){
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  const bytes=[]
  let bits=0,n=0
  for(const c of value){
    const v=alphabet.indexOf(c)
    if(v<0)continue
    n=n<<6|v;bits+=6
    if(bits>=8){bits-=8;bytes.push((n>>bits)&255)}
  }
  return Uint8Array.from(bytes)
}
