import pkg from './package.json' with {type:'json'}
import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import {sampleProcessor} from './scripts/bundle-simulation.mjs'
export default defineConfig({
  root:'ui',
  define:{__VERSION__:JSON.stringify(pkg.version)},
  plugins:[react(),tailwind(),sampleProcessor()],
  server:{host:'127.0.0.1',port:31743,strictPort:true},
  build:{
    outDir:'../web-dist',emptyOutDir:true,target:'es2022',
    rollupOptions:{output:{manualChunks:{react:['react','react-dom','react-dom/client'],icons:['lucide-react']}}}
  }
})
