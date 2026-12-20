import {createContext} from 'react'
import {roomResolution} from './map-camera.js'

export const renderModes=['performance','standard','quality']
export const MapRendering=createContext('standard')

// Only change the backing textures and animation budget. The camera, tile
// coordinates and live/replay clocks stay in the same units in every mode.
export function roomGraphics(mode,viewport,dpr){
  if(!viewport){
    if(mode==='performance')return {size:320,terrainSize:768,fps:15}
    if(mode==='quality')return {size:896,terrainSize:1536,fps:30}
    return {size:600,terrainSize:1536,fps:30}
  }
  const side=Math.max(viewport.width,viewport.height)
  if(mode==='performance'){
    const size=Math.max(768,Math.min(1280,Math.ceil(side*dpr*.65/128)*128))
    return {size,terrainSize:Math.max(1024,size),fps:20}
  }
  if(mode==='quality'){
    const size=Math.max(2048,Math.min(3072,Math.ceil(side*dpr*1.25/128)*128))
    return {size,terrainSize:size,fps:30}
  }
  const size=roomResolution(side,dpr)
  return {size,terrainSize:Math.min(2048,Math.max(1536,size)),fps:30}
}

export function worldPixelRatio(mode,dpr){
  if(mode==='performance')return Math.min(1,dpr*.8)
  if(mode==='quality')return Math.min(2.5,dpr*1.25)
  return Math.min(2,dpr)
}
