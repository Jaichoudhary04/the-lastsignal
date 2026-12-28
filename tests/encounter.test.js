import test from 'node:test';
import assert from 'node:assert/strict';
import {freshSeal,sealTarget,sealLayer,applySeal,SEAL_ORDER,SEAL_RELAYS,KIT_SPOTS,hasKit} from '../src/orion-rules.js';
import {freshFlight,toggleFlight,stepFlight} from '../src/flight.js';
import {makePlatforms} from '../src/levels.js';
import {newTeam,applyTeamEvent} from '../src/session-rules.js';

test('seal requires ordered relays and matching realities',()=>{
  const r=newTeam(3);r.boss=freshSeal();
  assert.equal(applySeal(r.boss,2).ok,false);
  for(const order of SEAL_ORDER)for(const id of order){
    assert.equal(sealTarget(r.boss),id);
    const s=SEAL_RELAYS[id],p={...s,layer:sealLayer(r.boss),id:'test'};
    assert.equal(applyTeamEvent(r,{type:'seal',id},{...p,layer:1-p.layer}).ok,false);
    assert.equal(applyTeamEvent(r,{type:'seal',id},p).ok,true);
  }
  assert.equal(r.finished,true);assert.equal(r.boss.phase,3);
});
test('equipment and flight require recovery, climb, descend and recharge',()=>{
  const r=newTeam(3),k=KIT_SPOTS[3];
  assert.equal(hasKit(r,3),false);
  assert.equal(applyTeamEvent(r,{type:'kit'},{...k,y:0,id:'test'}).ok,true);
  assert.equal(hasKit(r,3),true);
  const f=freshFlight(),b={x:0,t:110,y:0,vy:0,grounded:true},platforms=makePlatforms(3);
  assert.equal(toggleFlight(f,false),false);assert.equal(toggleFlight(f,true),true);
  for(let i=0;i<25;i++)stepFlight(f,b,b.y,.04,platforms,0,true,false);
  assert.ok(b.y>3);assert.ok(f.fuel<100);
  for(let i=0;i<30;i++)stepFlight(f,b,b.y,.04,platforms,0,false,true);
  assert.equal(f.active,false);assert.equal(b.y,0);
  const fuel=f.fuel;stepFlight(f,b,b.y,1,platforms,0,false,false);assert.ok(f.fuel>fuel);
});
