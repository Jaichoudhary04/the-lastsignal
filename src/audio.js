import {VOICE_DATA} from './voices.js';
// All tones and ambience are synthesized locally after a user gesture.
export class Soundscape {
  constructor(settings) {this.settings=settings;this.ctx=null;this.next=0;this.beat=0;this.active=false;}
  start() {
    if(!this.ctx) {
      const A=globalThis.AudioContext||globalThis.webkitAudioContext;if(!A)return;
      this.ctx=new A();const c=this.ctx;
      this.master=c.createGain();this.music=c.createGain();this.sfx=c.createGain();
      this.music.connect(this.master);this.sfx.connect(this.master);this.master.connect(c.destination);
      this.delay=c.createDelay(1);this.delay.delayTime.value=.31;
      const feedback=c.createGain();feedback.gain.value=.28;this.delay.connect(feedback);feedback.connect(this.delay);this.delay.connect(this.music);
      this.noise=c.createBuffer(1,Math.floor(c.sampleRate*.3),c.sampleRate);
      const samples=this.noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    this.apply();
  }
  apply() {
    if(this.voice)this.voice.volume=this.settings.muted?0:this.settings.master/100*this.settings.sfx/100;
    if(this.settings.muted && globalThis.speechSynthesis)globalThis.speechSynthesis.cancel();
    if(!this.ctx)return;const t=this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.settings.muted?0:this.settings.master/100,t,.04);
    this.music.gain.setTargetAtTime(this.settings.music/100*.35,t,.04);
    this.sfx.gain.setTargetAtTime(this.settings.sfx/100*.45,t,.04);
  }
  speak(text) {
    const synth=globalThis.speechSynthesis;
    if(!synth||this.settings.muted)return false;
    const voice=synth.getVoices().find(v=>v.localService && v.lang.startsWith('en'));
    if(!voice)return false;
    synth.cancel();
    const utterance=new SpeechSynthesisUtterance(text);
    utterance.voice=voice;utterance.rate=.88;utterance.pitch=.8;
    utterance.volume=this.settings.master/100*this.settings.sfx/100;
    synth.speak(utterance);return true;
  }
  narrate(level,echo=false) {
    this.stopVoice();
    const data=VOICE_DATA[echo?4:level];if(!data)return 12;
    this.voice=new Audio('data:audio/wav;base64,'+data);
    this.voice.volume=this.settings.muted?0:this.settings.master/100*this.settings.sfx/100;
    this.voice.play().catch(()=>{});
    return Math.max(12,((data.length*3/4-44)/24000)+.8);
  }
  stopVoice(){if(this.voice){this.voice.pause();this.voice=null;}globalThis.speechSynthesis?.cancel();}
  percussion(time,soft=false) {
    if(!this.ctx||!this.noise)return;
    const c=this.ctx,n=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();
    n.buffer=this.noise;f.type='highpass';f.frequency.value=soft?6500:4100;
    g.gain.setValueAtTime(.0001,time);g.gain.exponentialRampToValueAtTime(soft?.012:.026,time+.006);
    g.gain.exponentialRampToValueAtTime(.0001,time+.09);
    n.connect(f);f.connect(g);g.connect(this.music);n.start(time);n.stop(time+.1);
    n.onended=()=>{n.disconnect();f.disconnect();g.disconnect();};
  }
  tone(freq,dur,vol,type='sine',bus='sfx',when=0,end=0) {
    if(!this.ctx)return;const c=this.ctx,t=Math.max(c.currentTime+.005,when||0);
    const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);
    if(end)o.frequency.exponentialRampToValueAtTime(end,t+dur);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,vol),t+.025);
    g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g);g.connect(this[bus]);if(bus==='music')g.connect(this.delay);
    o.start(t);o.stop(t+dur+.02);o.onended=()=>{o.disconnect();g.disconnect();};
  }
  play(name) {
    if(!this.ctx)return;
    const t=this.ctx.currentTime;
    if(name==='switch'){this.tone(190,.28,.42,'triangle','sfx',t,780);this.tone(810,.22,.17,'sine','sfx',t+.08,250);}
    else if(name==='scan'){this.tone(920,.55,.22,'sine','sfx',t,180);}
    else if(name==='collect'){[440,660,880].forEach((f,i)=>this.tone(f,.25,.24,'sine','sfx',t+i*.07));}
    else if(name==='terminal'){[220,330,440,660].forEach((f,i)=>this.tone(f,.48,.24,'triangle','sfx',t+i*.11));}
    else if(name==='step')this.tone(72,.085,.12,'triangle','sfx',t,42);
    else if(name==='warn')this.tone(180,.35,.28,'triangle','sfx',t,100);
    else if(name==='memory'){[110,164.81,220,329.63].forEach((f,i)=>this.tone(f,1.8,.12,'sine','sfx',t+i*.16));}
    else if(name==='complete'){[220,277.18,329.63,440].forEach((f,i)=>this.tone(f,1.2,.2,'sine','sfx',t+i*.12));}
    else this.tone(510,.1,.16,'sine');
  }
  update(active,intensity=0,level=0,film=false) {
    if(!this.ctx)return;this.active=active;const now=this.ctx.currentTime;
    if(this.next<now)this.next=now+.04;
    if(!active){this.next=now+.1;return;}
    const chords=[[110,164.81,220,261.63],[98,146.83,196,246.94],[130.81,196,261.63,311.13],[110,164.81,220,293.66]];
    this.music.gain.setTargetAtTime(this.settings.music/100*.35*(film?.52:1),now,.18);
    const transpose=Math.pow(2,[0,2,-3,5][level]/12);
    while(this.next<now+.15) {
      const chord=chords[Math.floor(this.beat/8)%4],i=this.beat%8;
      if(i===0){
        for(const f of chord.slice(0,3))this.tone(f*transpose,film?4.4:2.9,.05,'sine','music',this.next);
        this.tone(chord[0]*transpose/2,1.8,.07,'triangle','music',this.next);
      }
      if(!film&&(i%2===0||intensity>.6))this.tone(chord[[2,3,2,1,3,2,1,3][i]]*transpose*2,.48,.035+intensity*.018,'sine','music',this.next);
      if(!film&&i%2===1)this.percussion(this.next,intensity<.4);
      if(!film&&i%4===0)this.tone(70,.19,.065,'sine','music',this.next,42);
      this.next+=(film?.55:.39)-intensity*.08;this.beat++;
    }
  }
}

