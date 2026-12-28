import {surfaceAt} from './levels.js';
export function stepMotion(body, input, dt, platforms, layer, speed) {
  const dx=(Math.cos(input.yaw)*input.right + Math.sin(input.yaw)*input.forward);
  const dtown=(-Math.sin(input.yaw)*input.right + Math.cos(input.yaw)*input.forward);
  const n=Math.max(1,Math.hypot(dx,dtown));
  const nx=body.x+dx/n*speed*dt, nt=body.t+dtown/n*speed*dt;
  const step=surfaceAt(platforms,nx,nt,layer,body.y+0.48);
  const top=surfaceAt(platforms,nx,nt,layer);
  if (!Number.isFinite(top) || Number.isFinite(step) || top<body.y+0.48) { body.x=nx; body.t=nt; }
  if(input.jump && body.grounded) {body.vy=6.5;body.grounded=false;}
  body.vy-=18*dt;
  const next=body.y+body.vy*dt;
  const floor=surfaceAt(platforms,body.x,body.t,layer,body.y+0.48);
  if(body.vy<=0 && next<=floor && body.y>=floor-0.48) {body.y=floor;body.vy=0;body.grounded=true;}
  else {body.y=next;body.grounded=false;}
  return body;
}
export function distance(a,b) {return Math.hypot(a.x-b.x,a.t-b.t);}

