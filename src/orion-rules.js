export const KIT_NAMES=['Signal lens','Field projector','Resonance suit','Vector flight pack'];
export const KIT_SPOTS=[{x:3,t:19,layer:0},{x:-3,t:19,layer:0},{x:3,t:19,layer:0},{x:-3,t:19,layer:0}];
export const SEAL_RELAYS=[{x:-4,t:110,y:0},{x:4,t:110,y:0},{x:0,t:119,y:3.2}];
export const SEAL_ORDER=[[0,1],[2,0],[1,2]];
export const SEAL_LAYERS=[0,1,0];
export function sealLayer(boss){return SEAL_LAYERS[boss?.phase]??0;}
export function freshSeal(){return {phase:0,step:0};}
export function sealTarget(boss){return boss&&boss.phase<SEAL_ORDER.length?SEAL_ORDER[boss.phase][boss.step]:null;}
export function applySeal(boss,id){
  if(!boss||boss.phase>=SEAL_ORDER.length)return {ok:false,message:'Seal is inactive'};
  if(id!==sealTarget(boss))return {ok:false,message:'Follow the highlighted relay'};
  boss.step++;
  if(boss.step===SEAL_ORDER[boss.phase].length){boss.phase++;boss.step=0;}
  return {ok:true,message:boss.phase===3?'ORION sealed':'Seal resonance advanced',complete:boss.phase===3};
}
export function kitKey(level){return 'kit-'+level;}
export function hasKit(run,level){return !!(run?.kits?.includes(level)||run?.secrets?.includes(kitKey(level)));}
