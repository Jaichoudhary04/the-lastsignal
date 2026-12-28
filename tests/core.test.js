import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS,makePlatforms,surfaceAt,freshRun} from '../src/levels.js';
import {stepMotion} from '../src/physics.js';
import {scoreRun,recordRun,readSave,writeSave} from '../src/storage.js';
for(let i=0;i<4;i++)test('district '+(i+1)+' has reachable objects and connected layers',()=>{
  const p=makePlatforms(i),l=LEVELS[i];
  for(const [x,t,layer] of [...l.fragments,...l.nodes]) {
    assert.ok(Number.isFinite(surfaceAt(p,x,t,layer)), 'missing surface at '+t+' in '+layer);
  }
  for(let t=4;t<=120;t+=.1) {
    if(i===0&&t>78.5&&t<80.5)continue; // The first district's broken span is jumpable.
    assert.ok(Number.isFinite(surfaceAt(p,0,t,0))||Number.isFinite(surfaceAt(p,0,t,1)), 'gap at '+t);
  }
  assert.deepEqual([...l.order].sort((a,b)=>a-b),l.nodes.map((_,n)=>n));
  assert.ok(Number.isFinite(surfaceAt(p,15,55,1)));
});
test('movement, jumping, landing and layer gaps',()=>{
  const p=makePlatforms(0),b={x:0,t:4,y:0,vy:0,grounded:true};
  for(let i=0;i<20;i++)stepMotion(b,{forward:1,right:0,yaw:0,jump:i===0},.02,p,0,5);
  assert.ok(b.t>5&&b.y>0);
  for(let i=0;i<60;i++)stepMotion(b,{forward:0,right:0,yaw:0},.02,p,0,5);
  assert.equal(b.y,0);assert.equal(b.grounded,true);
  assert.equal(surfaceAt(p,0,34,0),-Infinity);assert.equal(surfaceAt(p,0,34,1),0);
});
test('scores, records and storage persist',()=>{
  const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};
  const save=readSave(s),r=freshRun(0);r.fragments=[0,1,2];r.secrets=['room','log'];r.elapsed=70;
  const result=scoreRun(r,160);recordRun(save,r,result);save.run=r;assert.ok(writeSave(save,s));
  const copy=readSave(s);assert.equal(copy.unlocked,1);assert.equal(copy.run.elapsed,70);assert.equal(copy.records['0-story'].score,result.score);
});
test('speedrun records retain the fastest full run',()=>{
  const save={records:{},unlocked:0,bestRun:0},r=freshRun(3,'speedrun');
  r.total=240;r.elapsed=80;recordRun(save,r,scoreRun(r,210));assert.equal(save.bestRun,320);
  r.elapsed=90;recordRun(save,r,scoreRun(r,210));assert.equal(save.bestRun,320);
  r.elapsed=70;recordRun(save,r,scoreRun(r,210));assert.equal(save.bestRun,310);
});

