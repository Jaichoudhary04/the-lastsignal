import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {createGameServer} from '../server/http.mjs';
import {LEVELS} from '../src/levels.js';
import {KIT_SPOTS,SEAL_RELAYS,SEAL_ORDER,sealLayer} from '../src/orion-rules.js';
import {DISTRICTS,STATIONS,VISTAS,solidAt,districtSolids} from '../src/district.js';

test('district terraces and low passage have distinct collision heights',()=>{
  const s=districtSolids(0);
  assert.equal(solidAt(s,-37,82,0,.25,1.65),true);
  assert.equal(solidAt(s,-37,82,0,.25,.85),false);
});
test('two explorers share a code lobby and finish all four districts',async()=>{
  const {server}=createGameServer(path.resolve(import.meta.dirname,'..'));
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port;
  const post=async data=>(await fetch(base+'/api/lobby',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).json();
  const controllers=[];
  try {
    const a=await post({op:'host',name:'Aster'});assert.ok(a.ok);
    const b=await post({op:'join',code:a.session.code,name:'Vela'});assert.ok(b.ok);
    for(const s of [a.session,b.session]) {
      const ctrl=new AbortController();controllers.push(ctrl);
      const q=new URLSearchParams(s);
      const res=await fetch(base+'/api/events?'+q,{signal:ctrl.signal});assert.equal(res.status,200);
      await res.body.getReader().read();
    }
    assert.equal((await post({op:'start',...b.session})).ok,false);
    assert.ok((await post({op:'start',...a.session})).ok);
    const move=async(s,x,t,layer)=>post({op:'move',...s,x,t,y:0,layer,yaw:0,moving:false});
    const act=async(s,type,extra={})=>post({op:'event',...s,event:{type,...extra}});
    for(let level=0;level<4;level++) {
      for(let i=0;i<3;i++){const [x,t,l]=LEVELS[level].fragments[i];await move(a.session,x,t,l);assert.ok((await act(a.session,'fragment',{id:i})).ok);}
      await move(a.session,-30,53,0);assert.ok((await act(a.session,'clue')).ok);assert.ok((await act(a.session,'phase')).ok);
      await move(a.session,32,75,1);assert.equal((await act(a.session,'echo')).ok,false);
      await move(b.session,32,75,1);assert.ok((await act(b.session,'echo')).ok);
      await move(a.session,0,66,0);assert.equal((await act(a.session,'align',{code:'bad'})).ok,false);
      assert.ok((await act(a.session,'align',{code:DISTRICTS[level].code.join('')})).ok);
      for(const id of LEVELS[level].order){const [x,t,l]=LEVELS[level].nodes[id];await move(a.session,x,t,l);assert.ok((await act(a.session,'node',{id})).ok);}
      if(level===3){const k=KIT_SPOTS[level];await move(a.session,k.x,k.t,k.layer);assert.ok((await act(a.session,'kit')).ok);}
      await move(a.session,0,114,0);let result=await act(a.session,'terminal');assert.ok(result.ok);
      if(level===3){
        assert.ok(result.room.state.decisionOpen);
        let state=(await act(b.session,'decision',{value:'consent'})).room.state;
        assert.equal(state.finished,false);assert.ok(state.boss);
        for(const order of SEAL_ORDER)for(const id of order){
          const s=SEAL_RELAYS[id];await post({op:'move',...b.session,x:s.x,t:s.t,y:s.y,layer:sealLayer(state.boss),yaw:0});
          const step=await act(b.session,'seal',{id});assert.ok(step.ok);state=step.room.state;
        }
        assert.ok(state.finished);
      }
      else {assert.ok(result.room.state.finished);const next=await post({op:'next',...a.session});assert.equal(next.room.state.level,level+1);}
    }
    assert.ok((await post({op:'leave',...b.session})).ok);
    assert.ok((await post({op:'leave',...a.session})).ok);
  } finally {
    controllers.forEach(c=>c.abort());server.closeAllConnections();
    await new Promise(r=>server.close(r));
  }
});

