export const DISTRICTS=[
  {name:'Aster Exchange',left:'Transit substations',right:'Signal gardens',code:['△','○','◇'],color:0x45e5ff},
  {name:'Prism Quarter',left:'Prism archive',right:'Mirror observatory',code:['◇','△','○'],color:0xc37aff},
  {name:'Helix Works',left:'Thermal exchange',right:'Reactor overlook',code:['○','◇','△'],color:0xffa85d},
  {name:'ORION Commons',left:'Memory library',right:'Consensus gallery',code:['△','◇','○'],color:0x9c9dff}
];
export const STATIONS=[
  {x:-30,t:53,layer:0,kind:'phase',label:'Physical phase array'},
  {x:32,t:75,layer:1,kind:'echo',label:'Digital echo array'},
  {x:0,t:66,layer:-1,kind:'align',label:'District harmonizer'}
];
export const VISTAS=[
  {x:-39,t:66,y:2.1,layer:0,id:'west',label:'Survey west terrace'},
  {x:39,t:61,y:2.1,layer:1,id:'east',label:'Survey east terrace'},
  {x:-37,t:82,y:0,layer:0,id:'capsule',label:'Recover transit capsule'}
];
export function plazaPlatforms(level) {
  const p=[],add=(x0,x1,t0,t1,y=0,layer=-1)=>p.push({x0,x1,t0,t1,y,layer});
  add(-44,-22,36,87);add(-22,-6,44,50);
  add(22,44,49,89);add(6,22,64,70);
  add(-22,-21,57,68,0,1);
  // Six walkable service stairs lead to an elevated observation terrace.
  for(let i=0;i<6;i++) {
    add(-31-i,-30-i,62,68,(i+1)*.35);
    add(30+i,31+i,54,59,(i+1)*.35,1);
  }
  add(-43,-36,60,72,2.1);add(36,43,52,63,2.1,1);
  // Suspended digital stepping stones above the right plaza.
  for(let i=0;i<5;i++)add(24+i*2.5,26+i*2.5,81,84, .35*(i%2+1),1);
  return p;
}
export function districtSolids(level) {
  const s=[],add=(x0,x1,t0,t1,y0,y1,kind='wall')=>s.push({x0,x1,t0,t1,y0,y1,kind});
  // Two open-front service pavilions, with traversable interiors.
  for(const [x,t] of [[-39,41],[39,56]]) {
    add(x-3,x-2.7,t-3,t+3,0,3.4);
    add(x+2.7,x+3,t-3,t+3,0,3.4);
    add(x-3,x+3,t+2.7,t+3,0,3.4);
    add(x-3,x+3,t-3,t+3,3.4,3.7,'roof');
    add(x-3,x-1.7,t-3,t-2.7,0,3.4);
    add(x+1.7,x+3,t-3,t-2.7,0,3.4);
  }
  add(-42,-32,80,84,1.2,1.55,'low-roof');
  return s;
}
export function solidAt(solids,x,t,y,r=.25,height=1.65) {
  return solids.some(s=>x+r>s.x0&&x-r<s.x1&&t+r>s.t0&&t-r<s.t1&&y+height>s.y0&&y+.12<s.y1);
}
export function nearStation(body,s,r=3) {return Math.hypot(body.x-s.x,body.t-s.t)<r && Math.abs(body.y||0)<2.8;}

