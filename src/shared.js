import {LEVELS} from './levels.js';
import {DISTRICTS,STATIONS,nearStation} from './district.js';
export function freshDistrict(){return {phase:null,echo:null,clue:false,aligned:false};}
export function districtReady(d,team=false) {
  return !!(d?.phase&&d?.echo&&(!team||d.phase!==d.echo));
}
export function applyDistrict(d,event,actor,body,level,team=false) {
  if(!d||!actor)return {ok:false,message:'District unavailable'};
  if(event.type==='clue') {
    if(!STATIONS.slice(0,2).some(s=>nearStation(body,s,11)))return {ok:false,message:'Move closer to an array to scan its code'};
    d.clue=true;return {ok:true,message:'Harmonic code recovered'};
  }
  if(event.type==='phase'||event.type==='echo') {
    const s=STATIONS.find(s=>s.kind===event.type);
    if(!nearStation(body,s)||body.layer!==s.layer)return {ok:false,message:'Use the array in its matching reality'};
    if(team&&d[event.type==='phase'?'echo':'phase']===actor)return {ok:false,message:'A teammate must activate the other array'};
    d[event.type]=actor;return {ok:true,message:s.label+' online'};
  }
  if(event.type==='align') {
    if(!nearStation(body,STATIONS[2]))return {ok:false,message:'Return to the harmonizer'};
    if(!districtReady(d,team))return {ok:false,message:team?'Two explorers must activate the arrays':'Activate both phase arrays first'};
    if(!d.clue)return {ok:false,message:'Scan beside either array to recover the harmonic code'};
    if(event.code!==DISTRICTS[level].code.join(''))return {ok:false,message:'Frequency mismatch. Check the scanned code.'};
    d.aligned=true;return {ok:true,message:'District harmonized'};
  }
  return {ok:false,message:'Unknown district action'};
}

