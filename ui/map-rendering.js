import {createContext,useContext,useSyncExternalStore} from 'react'
import {roomResolution,roomViewport} from './map-camera.js'

export const renderModes=['performance','standard','quality']
export const MapRendering=createContext('standard')

function subscribe(listener){
  document.addEventListener('visibilitychange',listener)
  return ()=>document.removeEventListener('visibilitychange',listener)
}
const hidden=()=>document.hidden
export function useMapRendering(){
  const mode=useContext(MapRendering)
  return useSyncExternalStore(subscribe,hidden)?null:mode
}

// Only change the backing textures and animation budget. The camera, tile
// coordinates and live/replay clocks stay in the same units in every mode.
export function roomGraphics(mode,viewport,dpr){
  if(!viewport){
    if(mode==='performance')return {size:320,terrainSize:512,fps:15}
    if(mode==='quality')return {size:896,terrainSize:1280,fps:30}
    return {size:600,terrainSize:768,fps:30}
  }
  const side=roomViewport(viewport.width,viewport.height).unit
  const size=roomBuffer(mode,side,dpr)
  // The terrain is several full-size masks, shadow and floor textures.
  // Keep it independent of the camera to avoid rebuilding it on zoom.
  if(mode==='performance')return {size,terrainSize:Math.min(1024,size),fps:20}
  // Terrain masks persist for the life of the room. Large monitors can
  // still use the full drawing buffer without a matching set of 3K masks.
  if(mode==='quality')return {size,terrainSize:Math.min(2048,Math.max(1536,size)),fps:30}
  return {size,terrainSize:Math.min(1792,Math.max(1280,size)),fps:30}
}

export function roomBuffer(mode,side,dpr){
  if(mode==='performance'){
    return Math.max(768,Math.min(1280,Math.ceil(side*dpr*.65/128)*128))
  }
  if(mode==='quality'){
    return Math.max(1280,Math.min(3072,Math.ceil(side*dpr*1.25/128)*128))
  }
  return roomResolution(side,dpr)
}

export function worldPixelRatio(mode,dpr){
  if(mode==='performance')return Math.min(1,dpr*.8)
  if(mode==='quality')return Math.min(2.5,dpr*1.25)
  return Math.min(2,dpr)
}
