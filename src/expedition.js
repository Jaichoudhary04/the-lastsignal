import {DISTRICTS,STATIONS,VISTAS,nearStation,districtSolids,solidAt} from './district.js';
import {applyDistrict,districtReady} from './shared.js';
import {LEVELS,freshRun} from './levels.js';
import {CoOpLink} from './network.js';
import {MemoryFilm,MEMORIES} from './film.js';
import {Teammates} from './avatars.js';
import {writeSave,scoreRun,recordRun} from './storage.js';
import {freshFlight} from './flight.js';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(a,label,primary=false,value='')=>'<button class="action '+(primary?'primary':'')+'" data-action="'+a+'" data-value="'+esc(value)+'">'+label+'</button>';
export class Expedition {
  constructor(game) {
    this.g=game;this.net=new CoOpLink(r=>this.onRoom(r),s=>{if(s.includes('interrupted'))game.ui.toast(s);});
    this.net.position=()=>({...game.body,layer:game.run.layer,yaw:game.yaw,moving:!!game.keys.size});
    this.avatars=new Teammates(game.scene);this.film=null;this.filmTime=0;this.solids=[];this.lastLobby='';this.finishedLevel=-1;
  }
  setup(level){this.solids=districtSolids(level);}
  collide(b,oldX,oldT) {
    const h=this.g.crouched?.85:1.65;
    if(!solidAt(this.solids,b.x,b.t,b.y,.25,h))return;
    const x=b.x,t=b.t;
    if(!solidAt(this.solids,x,oldT,b.y,.25,h))b.t=oldT;
    else if(!solidAt(this.solids,oldX,t,b.y,.25,h))b.x=oldX;
    else {b.x=oldX;b.t=oldT;}
  }
  targets(run) {
    return [...STATIONS.filter(s=>s.kind==='align'?!run.district?.aligned:!run.district?.[s.kind])
      .map(s=>({...s,kind:'station',station:s.kind,label:s.label})),
      ...VISTAS.filter(s=>!run.secrets.includes('vista-'+s.id)).map(s=>({...s,kind:'vista'}))];
  }
  underRoof(b){return solidAt(this.solids,b.x,b.t,b.y,.25,1.65)&&!solidAt(this.solids,b.x,b.t,b.y,.25,.85);}
  guide(run,b) {
    const d=run.district;if(!d||d.aligned)return null;
    let s;
    if(!d.phase)s=STATIONS[0];else if(!d.echo)s=STATIONS[1];
    else if(!d.clue)s=STATIONS.slice(0,2).sort((a,c)=>Math.hypot(a.x-b.x,a.t-b.t)-Math.hypot(c.x-b.x,c.t-b.t))[0];
    else s=STATIONS[2];
    return {...s,label:d.phase&&d.echo&&!d.clue?'Scan an array':s.label};
  }
  route(target,b) {
    const left=target.x< -22,right=target.x>22;
    const inLeft=b.x< -6&&b.t>43&&b.t<51||b.x< -22;
    const inRight=b.x>6&&b.t>63&&b.t<71||b.x>22;
    const via=(x,t)=>({...target,x,t});
    if(inLeft&&!left)return Math.abs(b.t-47)>1.4?via(-25,47):via(0,47);
    if(inRight&&!right)return Math.abs(b.t-67)>1.4?via(25,67):via(0,67);
    if(left&&b.x> -22)return Math.abs(b.t-47)>1.4?via(0,47):via(-25,47);
    if(right&&b.x<22)return Math.abs(b.t-67)>1.4?via(0,67):via(25,67);
    return target;
  }
  async districtAction(event) {
    const g=this.g;
    if(this.net.active) {try{return await this.net.event(event);}catch(e){g.ui.toast(e.message);return {ok:false};}}
    const res=applyDistrict(g.run.district,event,'solo',{...g.body,layer:g.run.layer},g.run.level,false);
    if(res.ok)g.saveProgress();return res;
  }
  scan() {
    const g=this.g;
    if(STATIONS.slice(0,2).some(s=>nearStation(g.body,s,11))) {
      this.districtAction({type:'clue'}).then(r=>{
        if(r.ok)g.ui.toast('Harmonic code · '+DISTRICTS[g.run.level].code.join('  '));
      });
    } else if(g.run.district?.clue&&!g.run.district.aligned)g.ui.toast('Harmonic code · '+DISTRICTS[g.run.level].code.join('  '));
  }
  interact(t) {
    const g=this.g;
    if(t.kind==='vista') {
      if(t.layer!==g.run.layer){g.ui.toast('Survey requires the matching reality');return true;}
      if(this.net.active)this.net.event({type:'vista',id:t.id}).then(r=>g.ui.toast(r.message)).catch(e=>g.ui.toast(e.message));
      else {g.run.secrets.push('vista-'+t.id);g.saveProgress();g.ui.toast('Field survey recovered · exploration bonus');}
      return true;
    }
    if(t.kind==='station') {
      if(t.station==='align'){g.navigate('alignment');return true;}
      this.districtAction({type:t.station}).then(r=>{g.ui.toast(r.message||'Array updated');if(r.ok)g.audio.play('terminal');});return true;
    }
    if(!this.net.active)return false;
    const type=t.kind==='echo'?'memoryEcho':t.kind;
    if(t.kind==='node'&&t.layer!==g.run.layer){g.ui.toast('Switch to the relay reality');return true;}
    if(t.kind==='fragment'&&t.id>=3&&!g.run.secrets.includes('room')&&t.id===3){g.ui.toast('Open the archive first');return true;}
    this.net.event({type,id:t.id}).then(r=>{
      g.ui.toast(r.message||'Team updated');
      if(r.ok){g.audio.play(t.kind==='fragment'?'collect':'terminal');
        if(t.kind==='log'||t.kind==='echo')this.playFilm(g.run.level,'playing',t.kind==='echo');
      }
    }).catch(e=>g.ui.toast(e.message));
    return true;
  }
  onRoom(room) {
    const g=this.g;
    if(room.status==='lobby') {
      if(g.screen!=='lobby'){g.screen='lobby';g.inGame=false;g.stack=[];g.renderScreen();}
      const sig=JSON.stringify([room.host,room.players.map(p=>[p.id,p.name,p.online])]);
      if(sig!==this.lastLobby){this.lastLobby=sig;if(g.screen==='lobby')this.render('lobby');}
      return;
    }
    const state=room.state;if(!state)return;
    if(g.screen==='film'&&(state.finished||state.decisionOpen||g.run.level!==state.level))this.endFilm();
    if(!g.inGame||g.run.level!==state.level||g.run.mode!=='co-op') {
      const self=room.players.find(p=>p.id===this.net.session?.id);
      g.run=structuredClone(state);g.run.mode='co-op';g.inGame=true;g.world.build(state.level);this.setup(state.level);
      g.body={x:self?.x||0,t:self?.t||4,y:self?.y||0,vy:0,grounded:true};g.run.layer=self?.layer||0;
      g.stamina=100;g.stability=3;g.yaw=0;g.pitch=.22;g.scanAge=99;g.cooldown=0;g.alert=0;g.screen='playing';g.stack=[];g.snap=true;g.flight=freshFlight();
      this.finishedLevel=-1;g.renderScreen();g.ui.toast('Co-op expedition · P to ping');
    }
    const hadBoss=!!g.run.boss;
    for(const k of ['fragments','nodes','secrets','district','checkpoint','checkpointUses','elapsed','sync','decision','finished','decisionOpen','boss','kits'])g.run[k]=structuredClone(state[k]);
    if(state.boss&&!hadBoss&&!state.finished){g.screen='playing';g.stack=[];g.renderScreen();g.beginArrival();}
    if((state.decisionOpen||state.finished)&&g.screen==='film')this.endFilm();
    if(state.decisionOpen&&!['decision','cinematic','ending','complete'].includes(g.screen)){
      g.screen='decision';g.stack=[];g.keys.clear();g.release();g.renderScreen();
    }
    if(state.finished&&this.finishedLevel!==state.level) {
      this.finishedLevel=state.level;g.keys.clear();g.release();g.result=scoreRun(g.run,LEVELS[state.level].par);
      if(state.level===3&&state.decision){g.screen='cinematic';g.cinema=0;g.ui.close();document.querySelector('#hud').hidden=true;document.querySelector('#cinema-caption').hidden=false;}
      else {recordRun(g.save,g.run,g.result);writeSave(g.save);g.screen='complete';g.renderScreen();}
      g.audio.play('complete');
    }
  }
  tick(dt,moving) {if(this.net.active&&this.g.screen==='playing')this.net.move(this.g.body,this.g.run.layer,this.g.yaw,moving,dt);}
  frame(dt) {
    const g=this.g;this.avatars.update(this.net.room,this.net.session?.id,dt,g.inGame&&g.screen!=='film'&&g.screen!=='cinematic');
    if(g.screen==='film') {
      this.filmTime+=dt;
      const progress=this.filmTime/(this.filmDuration||12);
      if(progress>=1){this.endFilm();return;}
      const t=progress*12,cap=this.film.caption(t,this.filmLevel);
      document.querySelector('#film-caption').textContent=cap;
      document.querySelector('#film-progress').style.width=(progress*100)+'%';
      this.film.update(t,this.filmLevel,innerWidth/innerHeight);
    }
  }
  playFilm(level,back='playing',echo=false) {
    const g=this.g;this.film=this.film||new MemoryFilm();this.filmLevel=level;this.filmTime=0;this.filmBack=back;
    this.filmEcho=echo;
    const lines=echo?['Archive echo','The residents called this place the quiet line. We used it to keep one another connected when the city went dark.','A city survives in the people who remember it.']:MEMORIES[level];
    this.film.caption=(time)=>lines[time<.65?0:time<8?1:2];
    g.save.memories=g.save.memories||[];const key=level+(echo?4:0);
    if(!g.save.memories.includes(key)){g.save.memories.push(key);writeSave(g.save);}
    g.keys.clear();g.release();g.ui.close();g.screen='film';
    document.querySelector('#hud').hidden=true;document.querySelector('#menu-screen').innerHTML='';document.querySelector('#menu-shade').hidden=true;document.querySelector('#brand').hidden=true;
    let el=document.querySelector('#film-ui');
    if(!el){el=document.createElement('div');el.id='film-ui';document.body.append(el);}
    el.innerHTML='<div class="film-top"><span>ORION / RECOVERED MEMORY</span><div>'+button('filmVoice','REPLAY VOICE')+button('filmEnd','SKIP ▸')+'</div></div><div class="film-sub"><small>ORION · MEMORY '+String(level+1).padStart(2,'0')+'</small><div id="film-caption">'+esc(lines[0])+'</div><div class="film-track"><i id="film-progress"></i></div></div>';
    el.hidden=false;g.audio.play('memory');this.filmDuration=g.audio.narrate(level,echo);
  }
  endFilm() {
    const el=document.querySelector('#film-ui');if(el)el.hidden=true;
    this.g.audio.stopVoice();this.g.screen=this.filmBack||'playing';this.g.renderScreen();
  }
  render(screen) {
    const g=this.g,ui=g.ui,net=this.net;
    if(screen==='multiplayer') {
      ui.panel('Network expedition','Online co-op','<p>Host a 2–4 player expedition or enter a friend’s five-character lobby code.</p>'+
        (net.available?'':'<p>Online play requires the NEXORA game server. Open the hosted game address to connect.</p>')+
        '<label class="setting">Explorer name <input id="coop-name" maxlength="18" value="Explorer"></label>'+
        '<label class="setting">Lobby code <input id="coop-code" maxlength="5" placeholder="ABCDE" autocomplete="off"></label>',
        button('hostLobby','HOST GAME',true)+button('joinLobby','JOIN GAME')+(net.saved()?button('resumeLobby','REJOIN'): '')+button('back','BACK'));
      return true;
    }
    if(screen==='lobby') {
      const room=net.room;if(!room)return true;
      ui.panel('Co-op lobby','Expedition crew','<p>Share this code with friends using the same game server.</p><div class="lobby-code">'+esc(room.code)+'</div>'+
        '<div class="crew-list">'+room.players.map(p=>'<div><i class="dot"></i>'+esc(p.name)+(p.id===room.host?' · HOST':'')+(p.online?'':' · connecting')+'</div>').join('')+'</div>'+
        '<p>Two explorers must activate the phase arrays in different realities. Press P to ping your position in the field.</p>',
        button('copyCode','COPY CODE')+(net.session?.id===room.host?button('lobbyStart','START EXPEDITION',true):'<span class="micro">Waiting for host</span>')+button('leaveLobby','LEAVE'));
      return true;
    }
    if(screen==='alignment') {
      const d=g.run.district;
      const codes=['△○◇','△◇○','○△◇','○◇△','◇△○','◇○△'];
      ui.panel('District harmonizer',DISTRICTS[g.run.level].name,'<p>Activate both reality arrays, scan beside either array, then select the recovered harmonic code.</p>'+
        '<div class="crew-list"><div>Physical array · '+(d.phase?'ONLINE':'OFFLINE')+'</div><div>Digital array · '+(d.echo?'ONLINE':'OFFLINE')+'</div><div>Code · '+(d.clue?DISTRICTS[g.run.level].code.join(' '):'SCAN REQUIRED')+'</div></div>',
        codes.map(c=>button('alignCode',Array.from(c).join(' '),false,c)).join('')+button('back','BACK'));
      return true;
    }
    if(screen==='map') {
      const rects=g.world.platforms.map(p=>'<rect x="'+(p.x0+48)+'" y="'+(128-p.t1)+'" width="'+(p.x1-p.x0)+'" height="'+(p.t1-p.t0)+'" fill="'+(p.layer===1?'#9a6de0':p.layer===0?'#3f9cb0':'#334e68')+'" stroke="#14263b" stroke-width=".25"/>').join('');
      const marks=STATIONS.map(s=>'<circle cx="'+(s.x+48)+'" cy="'+(128-s.t)+'" r="1.25" fill="#ffb86e"/>').join('');
      ui.panel('Field atlas','District map','<div class="map-wrap"><svg viewBox="0 0 96 128" role="img" aria-label="District paths and your position">'+rects+marks+
        '<circle cx="'+(g.body.x+48)+'" cy="'+(128-g.body.t)+'" r="1.5" fill="#fff" stroke="#55e5ff" stroke-width=".6"/></svg>'+
        '<div><p><b>'+esc(DISTRICTS[g.run.level].name)+'</b></p><p>White · your position<br>Amber · district arrays<br>Cyan · physical paths<br>Violet · digital paths</p><p>Explore both plazas from the central transit spine. Scan near either array for the harmonizer code.</p></div></div>',button('back','BACK',true));
      return true;
    }
    if(screen==='films') {
      const entries=g.save.memories||[];
      ui.panel('ORION archive','Memory theater','<p>Replay recovered ORION recordings as cinematic scenes.</p>'+
        (entries.length?entries.map(k=>'<button class="level-row" data-action="playFilm" data-value="'+k+'"><span class="num">▶</span><span><b>'+esc(k>=4?'Archive echo':MEMORIES[k][0])+'</b><small>DISTRICT 0'+(k%4+1)+'</small></span></button>').join(''):'<p>Recover a memory at an archive beacon to unlock it here.</p>'),
+        button('back','BACK',true));return true;
    }
    if(screen==='complete'&&net.active) {
      ui.complete(g.run,g.result,g.save);
      document.querySelector('[data-action="replay"]')?.remove();
      if(g.run.level<3&&net.room?.host!==net.session?.id) {
        const next=document.querySelector('[data-action="next"]');if(next){next.disabled=true;next.textContent='WAITING FOR HOST';}
      }
      return true;
    }
    return false;
  }
  action(a,v) {
    const g=this.g,net=this.net;
    if(a==='multi'){g.navigate('multiplayer');return true;}
    if(a==='films'){g.navigate('films');return true;}
    if(a==='playFilm'){this.playFilm(Number(v)%4,g.screen,Number(v)>=4);return true;}
    if(a==='filmEnd'){this.endFilm();return true;}
    if(a==='filmVoice'){this.filmDuration=g.audio.narrate(this.filmLevel,this.filmEcho);this.filmTime=0;return true;}
    if(a==='alignCode') {
      this.districtAction({type:'align',code:v}).then(r=>{g.ui.toast(r.message||'Harmonizer updated');if(r.ok){g.audio.play('terminal');if(g.screen==='alignment')g.back();}});
      return true;
    }
    if(['hostLobby','joinLobby','resumeLobby'].includes(a)) {
      const name=document.querySelector('#coop-name')?.value||'Explorer',code=(document.querySelector('#coop-code')?.value||'').trim().toUpperCase();
      net.enter(a==='hostLobby'?'host':a==='joinLobby'?'join':'resume',name,code).catch(e=>g.ui.toast(e.message));return true;
    }
    if(a==='copyCode'){navigator.clipboard?.writeText(net.session.code).then(()=>g.ui.toast('Lobby code copied')).catch(()=>g.ui.toast('Code · '+net.session.code));return true;}
    if(a==='lobbyStart'){net.request('start').catch(e=>g.ui.toast(e.message));return true;}
    if(a==='leaveLobby'){g.home();return true;}
    if(net.active&&a==='next'){net.request('next').catch(e=>g.ui.toast(e.message));return true;}
    if(net.active&&a==='choose'){net.event({type:'decision',value:v}).catch(e=>g.ui.toast(e.message));return true;}
    if(a==='ping'&&net.active){net.request('ping').catch(e=>g.ui.toast(e.message));return true;}
    return false;
  }
  disconnect(){if(this.net.active)this.net.leave();this.avatars.clear();this.lastLobby='';}
}

