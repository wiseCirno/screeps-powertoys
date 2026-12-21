// Adapt the published room processor's server entry point at build time.
// No runtime filesystem, node:vm or module loader in the child isolate.
import {build} from 'esbuild'
import {readFile,readdir} from 'node:fs/promises'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('..',import.meta.url))
export async function bundle(){
  const licenses=await Promise.all(['@screeps/engine/LICENSE.txt','@screeps/common/LICENSE.txt','lodash/LICENSE']
    .map(file=>readFile(resolve(root,'node_modules',file),'utf8')))
  const result=await build({
    absWorkingDir:root,entryPoints:['simulation/runtime.js'],bundle:true,format:'iife',
    write:false,platform:'neutral',mainFields:['main'],target:'es2022',
    banner:{js:'/*!\n'+[...new Set(licenses)].join('\n')+'\n*/\nglobalThis.global=globalThis;'},
    define:{'process.env.PTR':'"false"','process.env.DRIVER_MODULE':'undefined'},
    plugins:[{name:'single-room',setup(build){
      build.onResolve({filter:/^(~runtime-driver|@screeps\/core)$/},()=>({path:resolve(root,'simulation/driver.js')}))
      build.onResolve({filter:/^(util|q)$/},args=>({path:args.path,namespace:'builtin'}))
      build.onLoad({filter:/.*/,namespace:'builtin'},({path})=>({contents:path==='q'?
        'exports.when=v=>Promise.resolve(v);exports.all=v=>Promise.all(v)':'module.exports={}'}))
      build.onLoad({filter:/[\\/]engine[\\/]dist[\\/]processor\.js$/},async({path})=>{
        const source=await readFile(path,'utf8')
        const end=source.indexOf("driver.connect('processor')")
        if(end<0)throw Error('Unsupported room processor')
        return {contents:source.slice(source.indexOf("'use strict'"),end)+'\nmodule.exports=processRoom'}
      })
      build.onLoad({filter:/[\\/](power-)?creeps[\\/]intents\.js$/},async({path})=>{
        const modules=(await readdir(dirname(path))).filter(n=>n.endsWith('.js')&&n!=='intents.js')
          .map(n=>JSON.stringify(n.slice(0,-3))+':require("./'+n+'")')
        const source=await readFile(path,'utf8')
        return {contents:source.replace("require('bulk-require')(__dirname, ['*.js'])",'{'+modules.join(',')+'}')}
      })
    }}]
  })
  return result.outputFiles[0].text
}

// Browser-only demo: accept scenario parameters, never a defense module.
// Installed builds use the native executable for both real and demo rooms.
export function sampleProcessor(){
  const fileName='sample-processor.js'
  const source=async()=>await bundle()+`
    self.onmessage=async({data})=>{
      if(data){delete data.modules; delete data.memory}
      self.postMessage(JSON.parse(await dispatch(JSON.stringify(data))))
    }`
  return {
    name:'sample-processor',
    configureServer(server){
      server.middlewares.use('/'+fileName,async(req,res,next)=>{
        try{
          res.setHeader('Content-Type','text/javascript')
          res.end(await source())
        }catch(error){next(error)}
      })
    },
    async generateBundle(){
      if(!process.env.TAURI_ENV_PLATFORM)this.emitFile({type:'asset',fileName,source:await source()})
    }
  }
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const {writeFile}=await import('node:fs/promises')
  await writeFile(process.argv[2],await bundle())
}
