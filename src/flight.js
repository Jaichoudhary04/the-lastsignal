import {surfaceAt} from './levels.js';
export function freshFlight(){return {active:false,fuel:100};}
export function toggleFlight(f,available){
  if(!available||(!f.active&&f.fuel<15))return false;
  f.active=!f.active;return true;
}
export function stepFlight(f,b,previousY,dt,platforms,layer,up,down){
  if(!f.active){f.fuel=Math.min(100,f.fuel+20*dt);return;}
  f.fuel=Math.max(0,f.fuel-13*dt);
  const floor=surfaceAt(platforms,b.x,b.t,layer,previousY+.48);
  const y=previousY+(up?3.8:down?-3.8:0)*dt;
  b.y=Math.max(Number.isFinite(floor)?floor:y,y);b.vy=0;b.grounded=false;
  if(f.fuel<=0||(down&&Number.isFinite(floor)&&y<=floor)){
    f.active=false;b.grounded=Number.isFinite(floor)&&b.y<=floor+.03;
  }
}
