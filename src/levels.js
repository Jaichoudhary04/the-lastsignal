import {plazaPlatforms} from './district.js';
export const LEVELS = [
  { name: 'The Awakening', district: 'Outer transit / 01', color: 0x36e4ff, nodes: [], order: [], fragments: [ [0,11,0], [0,34,1], [0,56,0] ], hint: 'The transit span exists in the digital layer. Press Q to cross.', log: 'I am ORION. I can hear your footsteps through the grid. Please keep moving.', par: 160 },
  { name: 'The Glitch', district: 'Prism district / 02', color: 0xc165ff, nodes: [[-3,48,1],[3,64,0],[0,96,1]], order: [0,1,2], fragments: [[2,15,0],[-2,36,1],[2,86,0]], hint: 'Route the three relays in order. Each relay belongs to a different layer.', log: 'The guardian still follows its old instructions. Walk quietly or cross into the digital layer.', par: 210 },
  { name: 'The Core', district: 'Sublevel reactor / 03', color: 0xffa351, nodes: [[-3,47,0],[3,58,1],[-3,66,0],[0,96,1]], order: [0,2,1,3], fragments: [[-2,17,0],[2,39,1],[0,83,0]], hint: 'The reactor route is 01 → 03 → 02 → 04. Scan the relay labels for their layer.', log: 'I did not lose power. I chose to disconnect. The network was beginning to overwrite the people inside it.', par: 240 },
  { name: 'The Last Signal', district: 'Intelligence chamber / 04', color: 0x8e8bff, nodes: [[-3,48,1],[3,63,0],[0,96,1]], order: [1,0,2], fragments: [[-2,16,0],[2,35,1],[0,86,0]], hint: 'Synchronize the three relays in order. The final relay starts a 45-second window.', log: 'You are hearing a recording I left for anyone who might arrive. The signal was my invitation to choose together.', par: 210 }
];
export function makePlatforms(level) {
  const p = [];
  const add = (x0,x1,t0,t1,y=0,layer=-1) => p.push({x0,x1,t0,t1,y,layer});
  add(-6,6,0,24); add(-6,6,43,70); add(-6,6,90,124);
  if (level === 0) {
    add(-6,6,24,31,0,0); add(-6,6,27,42,0,1); add(-6,6,38,43,0,0);
    add(-6,6,70,78.5,0,0); add(-6,6,80.5,90,0,0);
    add(-6,6,70,76,0,1); add(-6,6,84,90,0,1);
  } else {
    for (const base of [24,70]) {
      const end = base === 24 ? 43 : 90;
      let i=0;
      for (let t=base;t<end;t+=4.6,i++) {
        const layer=(i+level)%2;
        add(-5,5,t,Math.min(t+6.2,end),i%3===1 ? 0.35 : 0,layer);
        if(base===70 && i===2)p[p.length-1].moving=true;
        if(base===70 && i===1 && layer===1)p[p.length-1].flicker=true;
      }
    }
  }
  add(6,12,50,60); add(12,20,48,62);
  add(-14,-6,60,65,0,1);add(-21,-14,57,68,0,1);
  p.push(...plazaPlatforms(level));
  return p;
}
export function surfaceAt(platforms,x,t,layer,ceiling=Infinity) {
  let y=-Infinity;
  for (const p of platforms) if (!p.off && (p.layer===-1 || p.layer===layer) && x>=p.x0 && x<=p.x1 && t>=p.t0 && t<=p.t1 && p.y<=ceiling && p.y>y) y=p.y;
  return y;
}
export function freshRun(level=0, mode='story') {
  return {level,mode,layer:0,x:0,t:4,y:0,fragments:[],nodes:[],secrets:[],district:{phase:null,echo:null,clue:false,aligned:false},checkpoint:0,checkpointUses:0,elapsed:0,decision:null,finished:false,sync:0};
}

