import bundle from '@screeps/renderer'
import '@screeps/renderer-metadata'
import {syncUniforms} from '../node_modules/@pixi/unsafe-eval/lib/syncUniforms.mjs'
import {roomCrop,roomResolution} from './map-camera.js'
import {badgeIcon} from './badge.js'
import {visibleObjects,roomAnimationTime} from './live-data.js'

// The Screeps bundle contains its own PIXI 7. Use Pixi's static uniform
// synchronizer on that instance so the WebView never needs unsafe-eval.
const Renderer=bundle.default??bundle
const pixi=bundle.PIXI??window.PIXI
// WebView's CSP blocks blob workers. Decode local assets in the page.
pixi.loadTextures.config.preferWorkers=false
Object.assign(pixi.ShaderSystem.prototype,{
  systemCheck(){},
  syncUniforms(group,program){
    syncUniforms(group,this.shader.program.uniformData,program.uniformData,group.uniforms,this.renderer)
  }
})
const metadata=window.RENDERER_METADATA
metadata.preprocessors=metadata.preprocessors.filter(key=>key!=='setBadgeUrls')
// Draw units above spawns and construction sites without an extra outline.
metadata.objects.creep.zIndex=19
metadata.objects.powerCreep.zIndex=20
Renderer.compileMetadata(metadata)
const files=import.meta.glob('../node_modules/@screeps/renderer-metadata/images/*.{svg,png}',{eager:true,query:'?no-inline',import:'default'})
const resourceMap=Object.fromEntries(Object.entries(files).map(([path,url])=>[path.split('/').pop().split('.')[0].replace(/^regen-/,'regenerate-'),url]))
// The extra lighting pass can sample its own framebuffer on WebView2.
const config={
  ATTACK_PENETRATION:10,CELL_SIZE:100,ROOM_SIZE:50,VIEW_BOX:5000,
  BADGE_URL:'',metadata,lighting:'disabled',userOwnerColor:true,userFlagColor:true
}

export async function startRoom(host,terrain,player){
  const viewport=host.closest('.roomWindow')?.getBoundingClientRect()
  const size=viewport?roomResolution(Math.max(viewport.width,viewport.height),window.devicePixelRatio||1):600
  const terrainSize=Math.min(2048,Math.max(1536,size))
  const worldConfigs={...config,RENDER_SIZE:{width:terrainSize,height:terrainSize},gameData:{player,showMyNames:{},showEnemyNames:{},showFlagsNames:false,showCreepSpeech:false,swampTexture:'static'}}
  const missing=Object.fromEntries(Object.entries(resourceMap).filter(([key])=>!pixi.Assets.cache.has(key)))
  const game=new Renderer({size:{width:size,height:size},resourceMap:missing,worldConfigs,backgroundColor:0x171717,autoStart:false})
  const dispose=()=>{try{game.release()}finally{host.replaceChildren()}}
  try{
    await game.init(host)
    // Drive the action clock from Pixi so idle loops (e.g. extractor rotation)
    // slow down too. Keep rendering and the network on their original clocks.
    const speed=.65
    const ticker=game.app.ticker
    ticker.maxFPS=30
    ticker.add(()=>game.actionManager.update(ticker.elapsedMS/1000*speed))
    const ground=[]
    for(let i=0;i<2500;i++)if(+terrain[i])ground.push({x:i%50,y:Math.floor(i/50),type:(+terrain[i]&1)?'wall':'swamp'})
    game.zoomLevel=size/5000
    await game.setTerrain(ground)
    // In the official stage cell centers run from 0 to 4900. The stage
    // pivot already accounts for the half cell at the top and left edges.
    const stage=game.app.stage
    const ring=new pixi.Graphics()
    ring.lineStyle(10,0x6678dc,.68).drawCircle(0,0,80)
    ring.zIndex=100
    ring.visible=false
    stage.addChild(ring)
    let crop={x:0,y:0,width:1}
    let tick,received,selection
    function track(){
      if(!selection)return
      const {point,id}=selection
      const unit=id&&game.world.gameObjects[id]
      const sprite=['creep','powerCreep'].includes(unit?.state?.type)&&unit.rootContainer
      if(sprite&&Number.isFinite(sprite.x)&&Number.isFinite(sprite.y))ring.position.set(sprite.x,sprite.y)
      else ring.position.set(point[0]*100,point[1]*100)
    }
    ticker.add(track)
    return {
      dispose,
      camera(layout){
        const next=roomCrop(layout,crop)
        if(next===crop)return
        // Swap the texture and its placement in the same paint. Waiting for
        // the 30 Hz animation ticker here makes the board jump during a drag.
        const {x,y,width}=next
        game.zoomLevel=size/width/5000
        stage.position.set(-x*size/width,-y*size/width)
        game.app.render()
        host.style.transform='translate3d('+x*100+'%,'+y*100+'%,0) scale('+width+')'
        crop=next
      },
      select(next){
        selection=next
        ring.visible=!!next
        track()
      },
      // Click a moving unit at its drawn position, even during a long transition.
      unitAt(x,y){
        let best=50**2,id
        for(const obj of Object.values(game.world.gameObjects)){
          if(!['creep','powerCreep'].includes(obj.state?.type))continue
          const sprite=obj.rootContainer
          const d=(sprite.x-x*5000+50)**2+(sprite.y-y*5000+50)**2
          if(d<best){best=d;id=obj.id}
        }
        return id
      },
      draw(frame,paused){
        const users={}
        for(const [key,u] of Object.entries(frame.users)){
          users[key]={...u,badgeUrl:badgeIcon(u.badge)||undefined}
        }
        const objects=structuredClone(visibleObjects(frame))
        // Public rooms may omit a player's record or send body indices as an object.
        for(const o of objects){
          if(o.type==='tower')o.actionLog??={}
          if(o.user&&!users[o.user])users[o.user]={username:'',_id:o.user}
          if(o.type==='creep'||o.type==='powerCreep'){
            o.store??={}
            if(o.type==='creep')o.body=Object.values(o.body||{}).filter(Boolean)
          }
        }
        // A zero duration makes the renderer's eased MoveTo divide by zero.
        // Stationary units then stay at (NaN, NaN) until their next movement.
        const now=performance.now()
        const interval=received==null?undefined:(now-received)/1000
        // Durations are measured in action-clock seconds, not wall time.
        const duration=roomAnimationTime(tick,frame.tick,paused,interval)
        game.applyState({objects,users,gameTime:frame.tick},duration*speed)
        received=now
        tick=frame.tick
      }
    }
  }catch(e){dispose();throw e}
}
