import {execFileSync} from 'node:child_process';
import {mkdtemp,writeFile,readFile,unlink,rmdir} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {MEMORIES} from '../src/film.js';
const root=path.resolve(import.meta.dirname,'..');
const dir=await mkdtemp(path.join(os.tmpdir(),'nexora-voice-'));
const lines=MEMORIES.map(x=>x.slice(1).join(' '));
lines.push('The residents called this place the quiet line. We used it to keep one another connected when the city went dark. A city survives in the people who remember it.');
await writeFile(path.join(dir,'lines.json'),JSON.stringify(lines),'utf8');
const quote=s=>"'"+s.replaceAll("'","''")+"'";
const script=[
  'Add-Type -AssemblyName System.Speech',
  '$lines = Get-Content -Raw -Encoding UTF8 '+quote(path.join(dir,'lines.json'))+' | ConvertFrom-Json',
  '$s = New-Object System.Speech.Synthesis.SpeechSynthesizer',
  '$s.Rate = -1; $s.Volume = 90',
  'for ($i=0; $i -lt $lines.Count; $i++) {',
  '  $s.SetOutputToWaveFile((Join-Path '+quote(dir)+' ("voice"+$i+".wav")))',
  '  $s.Speak($lines[$i]); $s.SetOutputToNull()',
  '}',
  '$s.Dispose()'
].join('\n');
execFileSync('powershell.exe',['-NoProfile','-Command',script],{stdio:'pipe'});
const voices=[];
for(let i=0;i<lines.length;i++) {
  const file=path.join(dir,'voice'+i+'.wav'),b=await readFile(file);
  let at=12,rate=22050,channels=1,bits=16,data;
  while(at+8<=b.length) {
    const id=b.toString('ascii',at,at+4),size=b.readUInt32LE(at+4);
    if(id==='fmt '){channels=b.readUInt16LE(at+10);rate=b.readUInt32LE(at+12);bits=b.readUInt16LE(at+22);}
    if(id==='data'){data=b.subarray(at+8,at+8+size);break;}
    at+=8+size+(size%2);
  }
  if(!data||bits!==16||channels!==1)throw Error('Expected mono 16-bit speech');
  const outRate=12000,n=Math.floor(data.length/2*outRate/rate),samples=new Float32Array(n);
  let low=0,dc=0,peak=0;
  for(let j=0;j<n;j++) {
    const idx=j*rate/outRate,k=Math.floor(idx),f=idx-k;
    const a=data.readInt16LE(k*2),z=k+1<data.length/2?data.readInt16LE((k+1)*2):a;
    const v=a+(z-a)*f;low+=.62*(v-low);dc+=.025*(low-dc);
    samples[j]=low-dc;
    if(j>900)samples[j]+=samples[j-900]*.13;
    peak=Math.max(peak,Math.abs(samples[j]));
  }
  const wav=Buffer.alloc(44+n*2);
  wav.write('RIFF',0);wav.writeUInt32LE(36+n*2,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);
  wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(outRate,24);wav.writeUInt32LE(outRate*2,28);
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(n*2,40);
  for(let j=0;j<n;j++)wav.writeInt16LE(Math.round(samples[j]/Math.max(1,peak)*24500),44+j*2);
  voices.push(wav.toString('base64'));await unlink(file);
}
await writeFile(path.join(root,'src/voices.js'),'// Original ORION narration, synthesized for this project.\nexport const VOICE_DATA='+JSON.stringify(voices)+';\n');
await unlink(path.join(dir,'lines.json'));await rmdir(dir);
console.log('Generated '+voices.length+' ORION voice recordings.');

