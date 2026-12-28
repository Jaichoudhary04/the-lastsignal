import {LEVELS,freshRun} from './levels.js';
import {DISTRICTS,STATIONS,VISTAS,nearStation} from './district.js';
import {applyDistrict} from './shared.js';
import {KIT_SPOTS,kitKey,freshSeal,SEAL_RELAYS,applySeal,sealLayer} from './orion-rules.js';
export function newTeam(level=0) {return {...freshRun(level,'co-op'),decisionOpen:false};}
export function applyTeamEvent(r,e,p) {
  const l=LEVELS[r.level],near=(x,t,range=4)=>Math.hypot(p.x-x,p.t-t)<range&&Math.abs(p.y||0)<3;
  const count=r.fragments.filter(i=>i<3).length;
  const fail=message=>({ok:false,message}),ok=message=>({ok:true,message});
  if(r.finished)return fail('District complete');
  if(e.type==='kit') {
    const k=KIT_SPOTS[r.level],key=kitKey(r.level);
    if(!near(k.x,k.t)||p.layer!==k.layer||r.secrets.includes(key))return fail('Move to the equipment beacon');
    r.secrets.push(key);return ok('District equipment recovered');
  }
  if(e.type==='seal') {
    const s=SEAL_RELAYS[e.id];
    if(!r.boss||!s||Math.hypot(p.x-s.x,p.t-s.t)>=3||Math.abs(p.y-s.y)>=2.2||p.layer!==sealLayer(r.boss))return fail('Move to the seal relay in its matching reality');
    const result=applySeal(r.boss,e.id);
    if(result.complete)r.finished=true;
    return result;
  }
  if(['phase','echo','clue','align'].includes(e.type)) {
    const result=applyDistrict(r.district,e,p.id,p,r.level,true);
    if(result.ok&&e.type==='align')r.district.aligned=true;
    return result;
  }
  if(e.type==='fragment') {
    const f=[...l.fragments,[16,55,1],[-18,63,1]][e.id];
    if(!f||!near(f[0],f[1])||p.layer!==f[2])return fail('Move to the fragment in its matching reality');
    if(e.id===3&&!r.secrets.includes('room'))return fail('Open the archive first');
    if(!r.fragments.includes(e.id))r.fragments.push(e.id);
    return ok('Fragment recovered');
  }
  if(e.type==='door') {
    if(!near(9.1,55)||count<2)return fail('Recover two fragments near the archive');
    if(!r.secrets.includes('room'))r.secrets.push('room');return ok('Archive opened');
  }
  if(e.type==='vista') {
    const v=VISTAS.find(v=>v.id===e.id);
    if(!v||!near(v.x,v.t)||p.layer!==v.layer)return fail('Move to the survey beacon in its reality');
    if(!r.secrets.includes('vista-'+v.id))r.secrets.push('vista-'+v.id);
    return ok('Field survey recovered · exploration bonus');
  }
  if(e.type==='log'||e.type==='memoryEcho') {
    const echo=e.type==='memoryEcho',key=echo?'echo':'log';
    if(!near(echo?-18:15,echo?60:58)||(echo&&p.layer!==1))return fail('Move closer to the recording');
    if(!r.secrets.includes(key))r.secrets.push(key);return ok('Memory recovered');
  }
  if(e.type==='node') {
    const n=l.nodes[e.id];
    if(!n||!near(n[0],n[1])||p.layer!==n[2]||count<3)return fail('Relay requires fragments and its matching reality');
    if(l.order[r.nodes.length]!==e.id)return fail('Activate the next relay in sequence');
    r.nodes.push(e.id);return ok('Relay online');
  }
  if(e.type==='checkpoint') {
    const min=e.id===1?44:e.id===2?91:Infinity;
    if(p.t<min)return fail('Checkpoint not reached');
    r.checkpoint=Math.max(r.checkpoint,e.id);return ok('Team checkpoint established');
  }
  if(e.type==='fall'){r.checkpointUses++;return ok('Checkpoint return recorded');}
  if(e.type==='terminal') {
    if(!near(0,114)||p.layer!==0||count<3||r.nodes.length!==l.nodes.length||!r.district.aligned)return fail('Complete the district and restore every relay first');
    if(r.level===3&&!r.secrets.includes('kit-3'))return fail('Recover the flight pack near the district entrance');
    if(r.level===3){if(!r.boss)r.decisionOpen=true;return ok('ORION is ready');}
    r.finished=true;return ok('District complete');
  }
  if(e.type==='decision') {
    if(!r.decisionOpen||!['consent','release'].includes(e.value))return fail('Decision unavailable');
    r.decision=e.value;r.boss=freshSeal();r.decisionOpen=false;return ok('ORION revealed · seal relays online');
  }
  return fail('Unknown action');
}
export function teamGateOpen(r) {
  return r.fragments.filter(i=>i<3).length===3&&r.nodes.length===LEVELS[r.level].nodes.length&&!!r.district?.aligned;
}

