import {defineConfig} from 'vite';
import {createRequire} from 'node:module';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {partName} from './src/placeSearch.js';

import {areaFile} from './src/currentLocation.js';

const loadData=createRequire(import.meta.url);
function locationIndex(){
  let files;
  function assets(){
    if(files)return files;
    const regions=new Map(loadData('cities.json/admin1').map(r=>[r.code,r.name]));
    const bins=new Map();
    for(const {name,lat,lng,country,admin1} of loadData('cities.json')){
      const key=partName(name);
      if(!bins.has(key))bins.set(key,[]);
      bins.get(key).push([name,regions.get(country+'.'+admin1)||'',country,+lat,+lng]);
      const nearby=areaFile(+lat,+lng);
      if(!bins.has(nearby))bins.set(nearby,[]);
      bins.get(nearby).push([name,+lat,+lng]);
    }
    files=new Map([...bins].map(([path,rows])=>[path,JSON.stringify(rows)]));
    return files;
  }
  return {
    name:'civiclens-city-index',
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const file=req.url?.split('?')[0].slice(1);
        if(!file?.startsWith('places-v1/')||!assets().has(file))return next();
        res.setHeader('Content-Type','application/json');
        res.end(assets().get(file));
      });
    },
    generateBundle(){
      for(const [fileName,source] of assets())this.emitFile({type:'asset',fileName,source});
    }
  };
}
export default defineConfig({
  plugins:[react(),tailwindcss(),locationIndex()],
  server:{proxy:{'/api':'http://127.0.0.1:5050'}}
});
