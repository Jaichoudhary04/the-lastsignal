const KEY='nexora.signal.v1';
export const defaults={quality:'auto',master:70,music:42,sfx:65,muted:false,cosmetic:'cyan',sensitivity:55,touch:'auto'};
export function readSave(storage) {
  try {
    storage=storage||globalThis.localStorage;
    const raw=JSON.parse(storage.getItem(KEY) || '{}');
    return {settings:{...defaults,...raw.settings},records:raw.records||{},unlocked:raw.unlocked||0,run:raw.run||null,charge:raw.charge||0,recovered:raw.recovered||{},bestRun:raw.bestRun||0,memories:raw.memories||[]};
  } catch { return {settings:{...defaults},records:{},unlocked:0,run:null,charge:0,recovered:{},bestRun:0,memories:[]}; }
}
export function writeSave(save,storage) {
  try { storage=storage||globalThis.localStorage;storage.setItem(KEY,JSON.stringify(save)); return true; } catch { return false; }
}
export function scoreRun(run,par) {
  const seconds=Math.max(1,Math.floor(run.elapsed));
  const score=Math.max(0,1000+run.fragments.length*180+run.nodes.length*160+run.secrets.length*250+(run.district?.aligned?220:0)+Math.max(0,Math.round((par-seconds)*4))-run.checkpointUses*120);
  const stars=score>=2300?3:score>=1650?2:1;
  return {score,seconds,stars,fragments:run.fragments.length,secrets:run.secrets.length,optional:run.secrets.length,puzzles:run.nodes.length};
}
export function recordRun(save,run,result) {
  const key=run.level+'-'+run.mode, old=save.records[key];
  save.records[key]={score:Math.max(old?.score||0,result.score),time:Math.min(old?.time||Infinity,result.seconds),stars:Math.max(old?.stars||0,result.stars)};
  save.unlocked=Math.max(save.unlocked,Math.min(3,run.level+1));
  if(run.mode==='speedrun'&&run.level===3) {
    const total=Math.floor((run.total||0)+run.elapsed);
    save.bestRun=Math.min(save.bestRun||Infinity,total);
  }
}

