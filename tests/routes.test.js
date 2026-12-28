import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Expedition} from '../src/expedition.js';
import {DISTRICTS} from '../src/district.js';
import {LEVELS,makePlatforms,freshRun,surfaceAt} from '../src/levels.js';
import {defaults} from '../src/storage.js';
import {freshFlight} from '../src/flight.js';
import {KIT_SPOTS,SEAL_RELAYS,SEAL_ORDER,sealLayer} from '../src/orion-rules.js';

function fixture(level) {
  const run=freshRun(level),g=Object.create(Game.prototype),l=LEVELS[level];
  const obj=([x,t,layer])=>({x,t,layer});
  const world={
    platforms:makePlatforms(level),fragments:[...l.fragments.map(obj),obj([16,55,1]),obj([-18,63,1])],
    nodes:l.nodes.map(obj),log:obj([15,58,0]),echo:obj([-18,60,1]),terminal:obj([0,114,0]),
    gate:{visible:true},motion:[],elapsed:0,
    update(dt,r){this.elapsed+=dt;this.gate.visible=r.fragments.filter(i=>i<3).length<3||r.nodes.length<l.nodes.length;},
    scanAt(){}
  };
  const noop=()=>{};
  Object.assign(g,{run,world,body:{x:0,t:4,y:0,vy:0,grounded:true},screen:'playing',inGame:true,
    keys:new Set(),yaw:0,pitch:0,stamina:100,stability:3,cooldown:0,scanAge:99,switchAge:99,
    jumpQueued:false,uiTick:0,saveTick:0,stepTick:0,alert:0,stack:[],
    save:{settings:{...defaults},records:{},unlocked:0,run:null},
    ui:{toast:noop,hud:noop,panel:noop,close:noop},audio:{play:noop,start:noop,speak:noop,stopVoice:noop},
    pilot:{update:noop},release:noop,renderScreen:noop,flight:freshFlight(),landscape:{blocking:false},
    beginArrival:noop});
  g.exp=new Expedition(g);g.exp.setup(level);
  g.exp.playFilm=()=>{g.stack.push('playing');g.screen='memory';};
  return g;
}
const dom={querySelector:()=>({hidden:false,style:{},classList:{remove:()=>{},add:()=>{}},offsetWidth:1,textContent:''})};
globalThis.document=dom;
function walk(g,x,t,layer) {
  const dt=.02;
  for(let n=0;n<15000;n++) {
    const b=g.body,dx=x-b.x,dd=t-b.t,dist=Math.hypot(dx,dd);
    if(dist<.13) {
      g.keys.clear();
      if(g.run.layer!==layer) {
        assert.ok(Number.isFinite(surfaceAt(g.world.platforms,b.x,b.t,layer,b.y+.5)),'destination layer must support player');
        while(g.switchAge<.56)g.update(dt);
        g.switchLayer();
      }
      return;
    }
    g.yaw=Math.atan2(dx,dd);g.keys.add('KeyW');
    const nx=b.x+Math.sin(g.yaw)*.22,nt=b.t+Math.cos(g.yaw)*.22;
    const floor=surfaceAt(g.world.platforms,nx,nt,g.run.layer);
    const other=surfaceAt(g.world.platforms,nx,nt,1-g.run.layer);
    if(!Number.isFinite(floor)&&Number.isFinite(other)&&g.switchAge>.55)g.switchLayer();
    if(!Number.isFinite(floor)&&!Number.isFinite(other)&&b.grounded)g.jumpQueued=true;
    g.update(dt);
    assert.equal(g.screen,'playing','unexpected screen during walk');
    assert.equal(g.run.checkpointUses,0,'unexpected fall during route to '+x+','+t+' from '+b.x+','+b.t);
  }
  throw Error('Route stalled at '+g.body.x+','+g.body.t+' toward '+x+','+t);
}
async function solveDistrict(g) {
  walk(g,0,47,0);walk(g,-25,47,0);walk(g,-30,53,0);
  g.scan();g.interact();assert.ok(g.run.district.phase);
  walk(g,-25,47,0);walk(g,0,47,0);walk(g,0,67,0);
  walk(g,24,67,0);walk(g,32,75,1);g.interact();assert.ok(g.run.district.echo);
  walk(g,24,67,1);walk(g,0,67,0);
  const result=await g.exp.districtAction({type:'align',code:DISTRICTS[g.run.level].code.join('')});
  assert.ok(result.ok);assert.ok(g.run.district.aligned);
}
for(let level=0;level<4;level++)test('play district '+(level+1)+' through its actual movement and interaction rules',async()=>{
  const g=fixture(level),l=LEVELS[level];
  for(let i=0;i<3;i++) {
    const [x,t,layer]=l.fragments[i];walk(g,x,t,layer);g.interact();
    assert.ok(g.run.fragments.includes(i),'fragment '+i+' was not collected');
  }
  await solveDistrict(g);
  for(const i of l.order) {
    const [x,t,layer]=l.nodes[i];walk(g,x,t,layer);g.interact();
    assert.ok(g.run.nodes.includes(i),'relay '+i+' was not activated');
  }
  if(level===3){const k=KIT_SPOTS[level];walk(g,k.x,k.t,k.layer);g.interact();}
  walk(g,0,114,0);g.interact();
  if(level===3) {
    assert.equal(g.screen,'decision');g.action('choose','consent');
    assert.ok(g.run.boss);assert.equal(g.run.finished,false);
    for(const order of SEAL_ORDER)for(const id of order){
      const s=SEAL_RELAYS[id],layer=sealLayer(g.run.boss);
      if(s.y){
        walk(g,s.x,s.t,layer);g.fly();g.keys.add('Space');
        for(let i=0;i<45;i++)g.update(.02);g.keys.clear();
      }else {g.flight.active=false;walk(g,s.x,s.t,layer);}
      g.interact();
    }
    for(let i=0;i<110;i++)g.update(.05);
    assert.equal(g.screen,'ending');assert.equal(g.run.decision,'consent');
  } else assert.equal(g.screen,'complete');
  assert.equal(g.run.finished,true);assert.ok(g.result.score>0);assert.ok(g.save.records[level+'-story']);
});
test('archive door, scanner, hidden fragments and memory',()=>{
  const g=fixture(0),l=LEVELS[0];
  for(let i=0;i<3;i++){const [x,t,layer]=l.fragments[i];walk(g,x,t,layer);g.interact();}
  walk(g,7.5,55,0);g.interact();assert.ok(g.run.secrets.includes('room'));
  walk(g,16,55,1);g.scan();g.interact();assert.ok(g.run.fragments.includes(3));
  walk(g,15,58,0);g.interact();assert.equal(g.screen,'memory');assert.ok(g.run.secrets.includes('log'));g.back();
  walk(g,-18,63,1);g.scan();g.interact();assert.ok(g.run.fragments.includes(4));
  walk(g,-18,60,1);g.interact();assert.ok(g.run.secrets.includes('echo'));
});
test('synchronization expires and checkpoint restart retains collected progress',()=>{
  const g=fixture(3);g.run.nodes=[1,0,2];g.run.sync=.01;g.run.checkpoint=2;g.run.fragments=[0,1,2];
  g.update(.02);assert.deepEqual(g.run.nodes,[1,0]);g.respawn(true);
  assert.equal(g.body.t,91);assert.equal(g.run.checkpointUses,1);assert.equal(g.run.fragments.length,3);
});

