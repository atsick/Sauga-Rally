import { createRequire } from 'node:module'; import { resolve, dirname } from 'node:path'; import { fileURLToPath } from 'node:url'; const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..'); const puppeteer = createRequire(ROOT+'/package.json')('puppeteer-core');
import { readFileSync } from 'fs';import { execSync } from 'child_process';
const ids=process.argv.slice(2);const {STAGES}=await import(ROOT+'/src/stages.js'),{geoDecode}=await import(ROOT+'/src/stagegeo.js');
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',headless:'new',protocolTimeout:1800000,args:['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const id of ids){const L=JSON.parse(readFileSync(`air/${id}.json`));if(!L.length)continue;const st=L[0].st,D=geoDecode(STAGES[st].geo);const p=await b.newPage();await p.setViewport({width:760,height:430});p.on('pageerror',e=>console.log('ERR',id,e.message));
 await p.evaluateOnNewDocument(()=>{try{localStorage.setItem('rally_radio','loop')}catch(e){}});
 await p.goto('file://'+ROOT+'/dist/gravel-road-rally.html?q=high&weather=sun&wchange=none&stage='+st);await p.waitForFunction(()=>window.__game&&window.__game.rally&&document.getElementById('loading').classList.contains('hide'),{timeout:900000,polling:1000});
 await p.evaluate(()=>{const g=window.__game;g.rally.start();g.rally.update(6);g.sc.setTimeOfDay(13);g.sc.refreshEnvironment();for(const e of document.body.children)if(e.tagName!=='CANVAS')e.style.opacity=0});
 for(const v of L){const [E,N]=v.EN,t=D.xzOf(E,N),c=D.xzOf(E+v.off[0],N+v.off[1]);
  await p.evaluate((t,c,h)=>{const g=window.__game,W=g.world;let b=1e18,k=0;const R=W.road;for(let j=0;j<W.M;j++){const d=(R.rx[j]-t[0])**2+(R.rz[j]-t[1])**2;if(d<b){b=d;k=j}}g.teleport(k/W.M,0);const y=W.heightAt(t[0],t[1]);const cam=g.sc.camera;
   window.__camOverride={target:[t[0],y,t[1]],get pos(){if(cam.fov!==34){cam.fov=34;cam.updateProjectionMatrix()}g.sc.scene.fog.near=4000;g.sc.scene.fog.far=9000;return [c[0],y+h,c[1]]}}},[...t],[...c],v.off[2]);await new Promise(r=>setTimeout(r,15000));await p.screenshot({path:`air/${v.n}_game.jpg`,type:'jpeg',quality:84})}
 await p.close();console.log(id,L.length)}
await b.close();
