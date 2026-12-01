import { createCar } from '../src/car.js';
const flat = (s) => ({ spawn:{x:0,z:0,yaw:0}, N:{n2:()=>0}, heightAt:()=>0, surfaceAt:()=>s, collideCircle:()=>null });
const DT = 1/240;
function go(surf, kmh, ctrl, secs, P={}) {
  const car = createCar(flat(surf)); Object.assign(car.P, P); car.reset(0,0,0);
  car.vz = -kmh/3.6; for (const w of car.wheels) w.omega = (kmh/3.6)/car.P.wheelR; car.gear = 3;
  const out = [];
  for (let i=0;i<secs/DT;i++){ const t=i*DT; car.step(DT, ctrl(t,car)); if(i%120===0) out.push(`${t.toFixed(1)}s v=${(Math.hypot(car.vx,car.vz)*3.6).toFixed(0)} slip=${(Math.atan2(car.w,Math.max(car.u,0.1))*57.3).toFixed(0)}° yawRate=${car.yawRate.toFixed(2)} latG=${(car.accLat/9.81).toFixed(2)} steer=${(car.delta*57.3).toFixed(0)}°`); }
  return out;
}
console.log('GRASS 60 km/h, coast, steer right at 0.5s (key held):\n  ' + go(3, 60, (t)=>({right:t>0.5}), 4).join('\n  '));
console.log('GRAVEL 80 km/h, coast, steer right (key held):\n  ' + go(1, 80, (t)=>({right:t>0.5}), 4).join('\n  '));
console.log('GRAVEL 80 km/h, lift-off oversteer: throttle then lift while turning\n  ' + go(1, 80, (t)=>({up:t<1.5,right:t>0.5 && t<2.5}), 4).join('\n  '));
for (const d of ['FWD','RWD','AWD']) { const o = go(4, 10, ()=>({up:true}), 6, {drive:d}); console.log(`MUD ${d} from 10 km/h, full throttle:`, o[o.length-1]); }
