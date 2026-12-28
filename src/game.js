import * as THREE from 'three';
import {World} from './world.js';
import {Pilot} from './player.js';
import {Soundscape} from './audio.js';
import {UI} from './ui.js';
import {LEVELS,freshRun,surfaceAt} from './levels.js';
import {stepMotion,distance} from './physics.js';
import {readSave,writeSave,scoreRun,recordRun} from './storage.js';
import {Expedition} from './expedition.js';
import {freshDistrict} from './shared.js';
import {TouchControls,movementInput} from './touch.js';
import {OrionScene} from './orion-scene.js';
import {KIT_SPOTS,KIT_NAMES,kitKey,hasKit,SEAL_RELAYS,sealTarget,sealLayer,freshSeal,applySeal} from './orion-rules.js';
import {freshFlight,toggleFlight,stepFlight} from './flight.js';
import {LandscapePrompt} from './landscape.js';

export class Game {
  constructor(canvas) {
    this.canvas=canvas;this.save=readSave();this.screen='menu';this.inGame=false;this.stack=[];
    this.run=freshRun();this.keys=new Set();this.yaw=0;this.pitch=.22;this.stamina=100;this.stability=3;
    this.cooldown=0;this.scanAge=99;this.switchAge=99;this.jumpQueued=false;this.locked=false;this.uiTick=0;this.saveTick=0;this.stepTick=0;this.alert=0;this.result=null;
    this.slideTime=0;this.crouched=false;
    this.ui=new UI((a,v)=>this.action(a,v),(k,v)=>this.setting(k,v));this.audio=new Soundscape(this.save.settings);
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:!matchMedia('(pointer: coarse)').matches,powerPreference:'high-performance'});
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x101b30);this.scene.fog=new THREE.FogExp2(0x111c32,.017);
    this.camera=new THREE.PerspectiveCamera(62,1,.08,420);
    this.scene.add(new THREE.HemisphereLight(0x9acfff,0x31314e,2.1));
    this.sun=new THREE.DirectionalLight(0xb6e7ff,2.4);this.sun.position.set(-9,18,7);this.sun.castShadow=true;
    this.sun.shadow.mapSize.set(1024,1024);this.sun.shadow.camera.left=-15;this.sun.shadow.camera.right=15;this.sun.shadow.camera.top=15;this.sun.shadow.camera.bottom=-15;this.sun.shadow.bias=-.0005;
    this.scene.add(this.sun,this.sun.target);
    this.rim=new THREE.PointLight(0xb257ff,55,25,2);this.scene.add(this.rim);
    this.sky=new THREE.Mesh(new THREE.SphereGeometry(280,32,16),new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,
      uniforms:{},vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'varying vec3 vDir; void main(){vec3 d=normalize(vDir);float h=d.y;vec3 low=vec3(0.052,0.075,0.15);vec3 high=vec3(0.004,0.009,0.028);vec3 col=mix(low,high,smoothstep(-0.02,0.65,h));float dusk=exp(-abs(h-0.015)*19.0)*pow(max(0.0,-d.z),4.0);col+=vec3(0.13,0.035,0.065)*dusk;gl_FragColor=vec4(col,1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'
    }));
    this.scene.add(this.sky);
    this.world=new World(this.scene);this.pilot=new Pilot(this.scene);
    this.orion=new OrionScene(this.scene);this.flight=freshFlight();
    this.exp=new Expedition(this);this.exp.setup(0);
    this.ray=new THREE.Raycaster();this.cameraPos=new THREE.Vector3();this.look=new THREE.Vector3();
    this.autoScale=1;this.frameAverage=.025;this.adaptTick=0;
    this.touch=new TouchControls(this);
    this.landscape=new LandscapePrompt();
    this.makePost();this.resize();this.bind();this.renderScreen();
    this.clock=performance.now();this.frame=this.frame.bind(this);requestAnimationFrame(this.frame);
  }
  makePost() {
    this.target=new THREE.WebGLRenderTarget(1,1,{type:this.renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType,depthBuffer:true});
    this.postScene=new THREE.Scene();this.postCam=new THREE.OrthographicCamera(-1,1,1,-1,0,2);this.postCam.position.z=1;
    this.postMat=new THREE.ShaderMaterial({
      uniforms:{t:{value:this.target.texture},px:{value:new THREE.Vector2(1,1)},flash:{value:0},bloom:{value:1}},
      vertexShader:'varying vec2 uvv;void main(){uvv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`uniform sampler2D t;uniform vec2 px;uniform float flash;uniform float bloom;varying vec2 uvv;
      vec3 bright(vec2 p){vec3 c=texture2D(t,p).rgb;return max(c-vec3(1.1),vec3(0.));}
      void main(){vec2 u=uvv;vec2 shift=vec2(flash*.007,0.);vec3 c=texture2D(t,u).rgb;
      c.r=texture2D(t,u+shift).r;c.b=texture2D(t,u-shift).b;
      if(bloom>0.){vec2 d=px*4.;vec3 b=bright(u+vec2(d.x,0.))+bright(u-vec2(d.x,0.))+bright(u+vec2(0.,d.y))+bright(u-vec2(0.,d.y));
      b+=bright(u+d*2.)+bright(u-d*2.)+bright(u+vec2(d.x,-d.y)*2.)+bright(u+vec2(-d.x,d.y)*2.);
      c+=b*.105*bloom;}gl_FragColor=vec4(c,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`
    });
    this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.postMat));
  }
  resize() {
    const w=innerWidth,h=innerHeight,quality=this.save.settings.quality;
    const mobile=this.touch?.enabled;
    const ratio=Math.min(devicePixelRatio||1,quality==='low'?.8:quality==='high'?1.4:Math.min(this.autoScale,mobile?.85:1));
    this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false);
    this.renderer.shadowMap.enabled=quality!=='low'&&(!mobile||quality==='high');this.renderer.shadowMap.type=THREE.PCFShadowMap;
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();
    this.target.setSize(Math.max(1,Math.floor(w*ratio)),Math.max(1,Math.floor(h*ratio)));
    this.postMat.uniforms.px.value.set(1/(w*ratio),1/(h*ratio));this.postMat.uniforms.bloom.value=quality==='low'?0:1;
  }
  bind() {
    addEventListener('resize',()=>{this.touch.refresh();this.resize();});
    addEventListener('keydown',e=>{
      if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)&&this.screen==='playing')e.preventDefault();
      if(e.code==='Escape'&&this.screen==='playing'){this.pause();return;}
      if(e.code==='Escape'&&['map','alignment','help','settings','multiplayer','films'].includes(this.screen)){this.back();return;}
      if(this.screen!=='playing')return;
      this.keys.add(e.code);if(e.repeat)return;
      if(e.code==='Space')this.jumpQueued=true;
      if(e.code==='KeyQ')this.switchLayer();
      if(e.code==='KeyF')this.scan();
      if(e.code==='KeyE')this.interact();
      if(e.code==='KeyH')this.navigate('help');
      if(e.code==='KeyP'&&this.exp.net.active)this.exp.action('ping');
      if(e.code==='KeyM')this.navigate('map');
      if(e.code==='KeyC')this.startSlide();
      if(e.code==='KeyJ')this.fly();
    });
    addEventListener('keyup',e=>this.keys.delete(e.code));
    document.addEventListener('mousemove',e=>{
      if(this.screen==='playing'&&(document.pointerLockElement===this.canvas||e.buttons===2)){
        this.lookDelta(e.movementX,e.movementY);
      }
    });
    this.canvas.addEventListener('click',e=>{if(this.screen==='playing'&&!e.sourceCapabilities?.firesTouchEvents&&!this.touch.lastTouch)this.capture();});
    this.canvas.addEventListener('contextmenu',e=>e.preventDefault());
    document.addEventListener('pointerlockchange',()=>{
      const was=this.locked;this.locked=document.pointerLockElement===this.canvas;
      if(was&&!this.locked&&this.screen==='playing')this.pause();
    });
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.screen==='playing')this.pause();this.clock=performance.now();});
    addEventListener('blur',()=>{this.keys.clear();if(this.screen==='playing')this.pause();});
    document.addEventListener('pointerdown',()=>this.audio.start(),{once:true});
    document.addEventListener('keydown',()=>this.audio.start(),{once:true});
  }
  lookDelta(dx,dy,touch=false) {
    const k=touch ? .0045 : (.0008+this.save.settings.sensitivity*.000035);
    this.yaw+=dx*k;this.pitch=THREE.MathUtils.clamp(this.pitch+dy*k,-.32,.85);
  }
  startSlide() {
    const m=movementInput(this.keys,this.touch?.stick);
    if(this.body?.grounded&&this.stamina>15&&m.forward>.35){this.slideTime=.85;this.stamina-=15;}
  }
  touchAction(action) {
    if(this.screen!=='playing')return;
    if(action==='jump')this.jumpQueued=true;
    else if(action==='switch')this.switchLayer();
    else if(action==='scan')this.scan();
    else if(action==='use')this.interact();
    else if(action==='map')this.navigate('map');
    else if(action==='pause')this.pause();
    else if(action==='ping'&&this.exp.net.active)this.exp.action('ping');
    else if(action==='fly')this.fly();
  }
  fly(){
    if(!toggleFlight(this.flight,hasKit(this.run,3))){this.ui.toast('Recover the flight pack or wait for fuel');return;}
    this.audio.play('switch');this.ui.toast(this.flight.active?'Flight engaged · Space / rise to ascend':'Flight disengaged');
  }
  capture() {
    if(this.touch?.enabled)return;
    try {const p=this.canvas.requestPointerLock?.();if(p&&p.catch)p.catch(()=>{});}catch{}
  }
  release() {if(document.pointerLockElement===this.canvas){this.locked=false;document.exitPointerLock();}}
  renderScreen() {
    this.ui.close();
    if(!this.inGame)this.ui.menu(this.save);else this.ui.playing();
    if(this.exp?.render(this.screen))return;
    if(this.screen==='menu'||this.screen==='playing')return;
    if(this.screen==='pause')this.ui.pause();
    if(this.screen==='help')this.ui.tutorial(false);
    if(this.screen==='intro')this.ui.tutorial(true);
    if(this.screen==='select')this.ui.select(this.save);
    if(this.screen==='challenge')this.ui.challenge();
    if(this.screen==='settings')this.ui.settings(this.save.settings,this.save.charge||0);
    if(this.screen==='credits')this.ui.credits();
    if(this.screen==='decision')this.ui.decision();
    if(this.screen==='complete')this.ui.complete(this.run,this.result||scoreRun(this.run,LEVELS[this.run.level].par),this.save);
    if(this.screen==='ending')this.ui.ending(this.run.decision);
  }
  navigate(s) {
    this.stack.push(this.screen);this.screen=s;this.keys.clear();this.release();this.renderScreen();
  }
  back() {
    this.screen=this.stack.pop()||(this.inGame?'pause':'menu');this.renderScreen();
    if(this.screen==='playing')this.capture();
  }
  pause() {
    if(this.screen!=='playing')return;
    if(this.arrival>0){this.arrival=0;const banner=document.querySelector('#orion-arrival');if(banner)banner.hidden=true;}
    this.screen='pause';this.keys.clear();this.jumpQueued=false;this.release();this.saveProgress();this.renderScreen();
  }
  setting(k,v) {
    if(!(k in this.save.settings))return;
    this.save.settings[k]=v;this.audio.apply();writeSave(this.save);if(k==='touch')this.touch.refresh();if(k==='quality'||k==='touch')this.resize();
  }
  action(a,v) {
    this.audio.start();this.audio.play('ui');
    if(this.exp?.action(a,v))return;
    switch(a) {
      case 'new':this.startLevel(0,'story',true);break;
      case 'continue':this.continueRun();break;
      case 'select':case 'challenge':case 'settings':case 'credits':this.navigate(a);break;
      case 'help':this.navigate('help');break;
      case 'back':this.audio.stopVoice();this.back();break;
      case 'voice':if(!this.audio.speak(this.voiceText||LEVELS[this.run.level].log))this.ui.toast('Local voice unavailable · transcript displayed');break;
      case 'begin':case 'resume':this.screen='playing';this.stack=[];this.renderScreen();if(a==='begin')this.ui.toast(this.hint(this.run.level));if(this.exp.net.room)this.exp.onRoom(this.exp.net.room);break;
      case 'home':this.home();break;
      case 'restart':this.respawn(true);this.screen='playing';this.stack=[];this.renderScreen();break;
      case 'level':if(Number(v)<=this.save.unlocked)this.startLevel(Number(v),'story',false);break;
      case 'speedrun':this.startLevel(0,'speedrun',false);break;
      case 'startChallenge':this.startLevel(0,'challenge',false);break;
      case 'next':this.startLevel(this.run.level+1,this.run.mode,false,this.run.elapsed+(this.run.total||0));break;
      case 'replay':this.startLevel(this.run.level,this.run.mode,false,this.run.total||0);break;
      case 'choose':this.run.decision=v;this.run.boss=freshSeal();this.run.sync=0;this.screen='playing';this.stack=[];this.renderScreen();this.saveProgress(true);this.beginArrival();break;
      case 'ending':this.screen='ending';this.renderScreen();break;
      case 'showComplete':this.screen='complete';this.renderScreen();break;
    }
  }
  startLevel(level,mode='story',intro=false,total=0) {
    const kits=level===this.run.level+1?[...new Set([...(this.run.kits||[]),...this.run.secrets.filter(s=>s.startsWith('kit-')).map(s=>Number(s.slice(4)))])]:[];
    this.run=freshRun(level,mode);this.run.kits=kits;this.flight=freshFlight();this.run.total=total;this.inGame=true;this.world.build(level);this.exp.setup(level);
    this.resetBody();this.stability=3;this.stamina=100;this.yaw=0;this.pitch=.22;this.scanAge=99;this.cooldown=0;this.alert=0;
    this.screen=intro?'intro':'playing';this.stack=[];this.save.run=this.run;writeSave(this.save);this.renderScreen();
    if(!intro)this.ui.toast(this.hint(level));
  }
  hint(level) {return this.touch?.enabled?LEVELS[level].hint.replace('Press Q','Tap LAYER'):LEVELS[level].hint;}
  resetBody() {
    this.body={x:this.run.x,t:this.run.t,y:this.run.y||0,vy:0,grounded:true};
  }
  continueRun() {
    if(!this.save.run)return;
    this.run=structuredClone(this.save.run);this.run.district=this.run.district||freshDistrict();this.inGame=true;this.world.build(this.run.level);this.exp.setup(this.run.level);this.resetBody();
    this.stamina=100;this.stability=3;this.yaw=0;this.pitch=.22;this.cooldown=0;this.scanAge=99;this.flight=freshFlight();
    this.screen=this.run.finished?'complete':'playing';this.result=scoreRun(this.run,LEVELS[this.run.level].par);
    if(this.run.boss?.phase===3){this.stack=[];this.refinish();return;}
    this.stack=[];this.renderScreen();
  }
  home() {
    this.exp?.disconnect();
    if(this.inGame)this.saveProgress();
    this.screen='menu';this.inGame=false;this.stack=[];this.keys.clear();this.release();this.world.build(0);
    this.run=freshRun();this.resetBody();this.yaw=0;this.renderScreen();
  }
  saveProgress(force=false) {
    if(!this.inGame||this.run.mode==='co-op')return;
    if(this.body?.grounded && Number.isFinite(surfaceAt(this.world.platforms,this.body.x,this.body.t,this.run.layer,this.body.y+.5))) {
      Object.assign(this.run,{x:this.body.x,t:this.body.t,y:this.body.y});
    } else if(!force)return;
    this.save.run=structuredClone(this.run);writeSave(this.save);
  }
  switchLayer() {
    if(this.switchAge<.55)return;
    this.run.layer=1-this.run.layer;this.switchAge=0;this.audio.play('switch');
    const fx=document.querySelector('#fx');fx.classList.remove('flash');void fx.offsetWidth;fx.classList.add('flash');
    this.ui.toast(this.run.layer?'Digital layer engaged':'Physical layer engaged');
  }
  scan() {
    if(this.cooldown>0)return;
    this.cooldown=hasKit(this.run,0)?2.5:4;this.scanAge=0;this.audio.play('scan');
    const near=[...this.world.fragments,...this.world.nodes,this.world.log,this.world.terminal].filter(o=>distance(this.body,o)<13);
    this.ui.toast(near.length?'Signal pulse · '+near.length+' nearby signature'+(near.length===1?'':'s'):'Pulse clear · '+LEVELS[this.run.level].hint);
    this.exp.scan();
  }
  interactionTarget() {
    const b=this.body,r=this.run,targets=[];
    this.world.fragments.forEach((f,i)=>{
      if(!r.fragments.includes(i)&&f.layer===r.layer&&(f.secret?(this.scanAge<4||(f.x>0&&r.secrets.includes('room'))):true))
        targets.push({...f,kind:'fragment',id:i,label:'Collect energy fragment'});
    });
    this.world.nodes.forEach((n,i)=>{if(!r.nodes.includes(i))targets.push({...n,kind:'node',id:i,label:'Activate relay R0'+(i+1)});});
    if(!r.secrets.includes('room'))targets.push({x:9.1,t:55,kind:'door',label:'Open archive · 2 fragments required'});
    if(!r.secrets.includes('log'))targets.push({...this.world.log,kind:'log',label:'Recover ORION memory'});
    if(r.layer===1&&!r.secrets.includes('echo'))targets.push({...this.world.echo,kind:'echo',label:'Recover archive echo'});
    targets.push({...this.world.terminal,kind:'terminal',label:'Activate power terminal'});
    targets.push(...this.exp.targets(r));
    if(!hasKit(r,r.level))targets.push({...KIT_SPOTS[r.level],kind:'kit',label:'Recover '+KIT_NAMES[r.level]});
    if(r.boss&&r.boss.phase<3)SEAL_RELAYS.forEach((s,i)=>targets.push({...s,kind:'seal',id:i,label:'Synchronize seal relay '+(i+1)}));
    return targets.filter(o=>distance(b,o)<2.7 && Math.abs(b.y-(o.y||0))<(o.kind==='seal'?2.1:2.8)).sort((a,c)=>distance(b,a)-distance(b,c))[0]||null;
  }
  prompt() {
    const t=this.interactionTarget();if(!t)return '';
      if(t.kind==='seal'&&sealLayer(this.run.boss)!==this.run.layer)return 'LAYER · Seal requires '+(sealLayer(this.run.boss)?'digital':'physical');
      if(t.kind==='kit'&&this.run.layer!==0)return 'LAYER · Equipment requires physical';
      if(['node','station','vista'].includes(t.kind)&&t.layer!==-1&&t.layer!==this.run.layer)return (this.touch?.enabled?'LAYER':'Q')+' · Requires '+(t.layer?'digital':'physical')+' layer';
      return (this.touch?.enabled?'USE':'E')+' · '+t.label;
  }
  guidance() {
    const r=this.run,l=LEVELS[r.level],b=this.body;
    if(r.boss&&r.boss.phase<3){const id=sealTarget(r.boss),s=SEAL_RELAYS[id];return {label:'Seal '+(r.boss.phase+1)+'/3 · relay '+(id+1)+' · '+(sealLayer(r.boss)?'digital':'physical'),meters:Math.round(distance(b,s)),angle:(Math.atan2(s.x-b.x,s.t-b.t)-this.yaw)*180/Math.PI};}
    if(r.level===3&&!hasKit(r,3)){const s=KIT_SPOTS[3];return {label:'Flight pack',meters:Math.round(distance(b,s)),angle:(Math.atan2(s.x-b.x,s.t-b.t)-this.yaw)*180/Math.PI};}
    const remaining=l.fragments.map(([x,t,layer],i)=>({x,t,layer,label:'Fragment 0'+(i+1),id:i})).filter(o=>!r.fragments.includes(o.id));
    let target;
    if(remaining.length)target=remaining.sort((a,c)=>distance(b,a)-distance(b,c))[0];
    else if(!r.district?.aligned&&this.exp?.guide(r,b)) {
      const s=this.exp.guide(r,b);target={...s};
    } else if(r.nodes.length<l.order.length) {
      const id=l.order[r.nodes.length],[x,t,layer]=l.nodes[id];target={x,t,layer,label:'Relay R0'+(id+1)};
    } else target={x:0,t:114,layer:0,label:'Terminal'};
    const waypoint=this.exp.route(target,b);
    return {label:target.label,meters:Math.round(distance(b,target)),angle:(Math.atan2(waypoint.x-b.x,waypoint.t-b.t)-this.yaw)*180/Math.PI};
  }
  interact() {
    const t=this.interactionTarget();if(!t)return;
    if(this.exp.interact(t))return;
    const r=this.run,l=LEVELS[r.level],count=r.fragments.filter(i=>i<3).length;
    if(t.kind==='kit'){
      if(r.layer!==0){this.ui.toast('Switch to physical reality');return;}
      r.secrets.push(kitKey(r.level));this.audio.play('collect');this.ui.toast(KIT_NAMES[r.level]+' recovered');this.saveProgress();return;
    }
    if(t.kind==='seal'){
      if(r.layer!==sealLayer(r.boss)){this.ui.toast('Switch to the required reality');return;}
      const result=applySeal(r.boss,t.id);this.ui.toast(result.message);
      if(result.ok)this.audio.play('terminal');
      if(result.complete){this.startFinalCinema();return;}
      this.saveProgress();return;
    }
    if(t.kind==='fragment') {
      r.fragments.push(t.id);
      const key=r.level+':'+t.id;
      this.save.recovered=this.save.recovered||{};
      if(!this.save.recovered[key]){this.save.recovered[key]=true;this.save.charge=(this.save.charge||0)+1;}
      this.audio.play('collect');this.ui.toast(t.id>=3?'Hidden energy fragment recovered':'Energy fragment recovered');
    }
    if(t.kind==='door') {
      if(count<2){this.ui.toast('Archive needs two recovered fragments');return;}
      r.secrets.push('room');this.audio.play('terminal');this.ui.toast('Archive opened · scan inside to reveal a hidden fragment');
    }
    if(t.kind==='log'||t.kind==='echo') {
      r.secrets.push(t.kind);this.audio.play('collect');
      this.exp.playFilm(r.level,'playing',t.kind==='echo');
    }
    if(t.kind==='node') {
      if(t.layer!==r.layer){this.ui.toast('Switch to '+(t.layer?'digital':'physical')+' layer');return;}
      if(count<3){this.ui.toast('Recover all three energy fragments first');return;}
      if(l.order[r.nodes.length]!==t.id){this.ui.toast('Route R0'+(l.order[r.nodes.length]+1)+' first');this.audio.play('warn');return;}
      r.nodes.push(t.id);if(r.level===3&&r.nodes.length===l.nodes.length)r.sync=45;
      this.audio.play('terminal');this.ui.toast('Relay R0'+(t.id+1)+' online');
    }
    if(t.kind==='terminal') {
      if(r.layer!==0){this.ui.toast('Terminal requires physical layer');return;}
      if(count<3||r.nodes.length<l.nodes.length||!r.district?.aligned){this.ui.toast('Restore fragments, relays and the district harmonizer first');return;}
      if(r.level===3){if(!hasKit(r,3)){this.ui.toast('Recover the flight pack near the entrance first');return;}if(r.boss)return;if(r.sync<=0){r.nodes.pop();this.ui.toast('Sync expired · reactivate the final relay');return;}this.screen='decision';this.release();this.renderScreen();return;}
      this.finish();
    }
    this.saveProgress();
  }
  finish() {
    this.run.finished=true;this.result=scoreRun(this.run,LEVELS[this.run.level].par);
    recordRun(this.save,this.run,this.result);this.saveProgress(true);this.audio.play('complete');
    this.screen='complete';this.release();this.renderScreen();
  }
  startFinalCinema(){
    this.run.finished=true;this.saveProgress(true);this.screen='cinematic';this.cinema=0;this.release();this.ui.close();
    document.querySelector('#hud').hidden=true;document.querySelector('#cinema-caption').hidden=false;this.audio.play('complete');
  }
  beginArrival(){
    this.arrival=2.6;this.keys.clear();this.release();this.audio.play('switch');
    let banner=document.querySelector('#orion-arrival');
    if(!banner){banner=document.createElement('div');banner.id='orion-arrival';document.body.append(banner);}
    banner.textContent='ORION / HOST SIGNAL DETECTED';banner.hidden=false;
  }
  respawn(manual=false) {
    const t=[4,44,91][this.run.checkpoint]||4;
    this.run.x=0;this.run.t=t;this.run.y=0;this.run.layer=0;this.run.checkpointUses++;
    this.resetBody();this.stability=3;this.stamina=100;this.alert=0;this.run.sync=0;this.flight=freshFlight();
    if(this.run.level===3&&!this.run.boss&&this.run.nodes.length===LEVELS[3].nodes.length&&this.run.mode!=='co-op')this.run.nodes.pop();
    if(this.exp.net.active)this.exp.net.event({type:'fall'}).catch(()=>{});
    this.saveProgress();this.ui.toast(manual?'Checkpoint restored':'Signal recovered · checkpoint restored');this.audio.play('warn');
  }
  update(dt) {
    const r=this.run,b=this.body;this.switchAge+=dt;this.scanAge+=dt;this.cooldown=Math.max(0,this.cooldown-dt);
    if(this.screen==='cinematic') {
      this.cinema+=dt;this.world.update(dt,r,false);
      document.querySelector('#cinema-caption').textContent=this.cinema<2?'ORION / SEAL RESONANCE LOCKED':this.cinema<3.5?'CENTRAL NETWORK / ISOLATING': 'NEXORA / SIGNAL SEALED';
      if(this.cinema>5){this.refinish();}return;
    }
    if(this.screen==='film')return;
    if(this.screen!=='playing'){this.world.update(dt,this.inGame?r:freshRun(),false);return;}
    if(this.landscape.blocking)return;
    if(this.arrival>0){this.arrival-=dt;this.world.update(dt,r,false);if(this.arrival<=0){document.querySelector('#orion-arrival').hidden=true;this.ui.toast('Follow the highlighted relays · switch reality when prompted');}return;}
    const oldPhase=r.elapsed%22;
    r.elapsed+=dt;
    if(r.level>0&&oldPhase<15&&r.elapsed%22>=15)this.ui.toast('Grid instability ahead · digital spans may flicker briefly');
    if(r.sync>0&&r.mode!=='co-op'&&!r.boss){r.sync=Math.max(0,r.sync-dt);if(r.sync===0&&r.level===3&&r.nodes.length===LEVELS[3].nodes.length){r.nodes.pop();this.ui.toast('Sync window expired · reactivate the final relay');}}
    const {forward,right}=movementInput(this.keys,this.touch?.stick);
    const moving=!!(forward||right),sprint=moving&&(this.keys.has('ShiftLeft')||this.keys.has('ShiftRight')||this.touch?.held('sprint'));
    const fast=sprint&&this.stamina>4;
    this.slideTime=Math.max(0,(this.slideTime||0)-dt);
    this.crouched=this.slideTime>0||this.keys.has('KeyC')||this.touch?.held('crouch')||this.exp.underRoof(b);
    this.stamina=THREE.MathUtils.clamp(this.stamina+(fast?-24:hasKit(r,2)?23:17)*dt,0,100);
    const oldX=b.x,oldT=b.t;
    if(b.grounded)for(const m of this.world.motion) {
      const p=m.platform;
      if((p.layer===-1||p.layer===r.layer)&&b.x>=p.x0&&b.x<=p.x1&&b.t>=p.t0&&b.t<=p.t1&&Math.abs(b.y-p.y)<.08)
        b.x+=Math.sin((this.world.elapsed+dt)*1.2)*1.15-m.group.position.x;
    }
    const previousY=b.y;
    stepMotion(b,{forward,right,yaw:this.yaw,jump:this.jumpQueued&&!this.flight.active},dt,this.world.platforms,r.layer,this.slideTime>0?8.5:this.crouched?3.2:fast?8:5);
    stepFlight(this.flight,b,previousY,dt,this.world.platforms,r.layer,this.keys.has('Space')||this.touch?.held('rise'),this.keys.has('ControlLeft')||this.touch?.held('descend'));
    this.exp.collide(b,oldX,oldT);
    this.jumpQueued=false;
    const gate=this.world.gate.visible;
    if(gate&&Math.abs(b.x)<6.2&&((oldT<101.6&&b.t>=101.6)||(oldT>102.4&&b.t<=102.4)))b.t=oldT;
    if(!r.secrets.includes('room')&&b.t>49.7&&b.t<60.3&&((oldX<8.7&&b.x>=8.7)||(oldX>9.5&&b.x<=9.5)))b.x=oldX;
    if(b.y< -6||b.t< -3||b.t>127){this.respawn();return;}
    if(b.grounded&&r.checkpoint<1&&b.t>=44){r.checkpoint=1;if(this.exp.net.active)this.exp.net.event({type:'checkpoint',id:1}).catch(()=>{});this.saveProgress();this.ui.toast('Checkpoint established · transit hub');}
    if(b.grounded&&r.checkpoint<2&&b.t>=91){r.checkpoint=2;if(this.exp.net.active)this.exp.net.event({type:'checkpoint',id:2}).catch(()=>{});this.saveProgress();this.ui.toast('Checkpoint established · reactor approach');}
    const guardianX=Math.sin(this.world.elapsed*.75)*3.5;
    const near=r.level>0&&r.layer===0&&Math.hypot(b.x-guardianX,b.t-53)<(r.mode==='challenge'?3.1:1.8);
    this.alert=THREE.MathUtils.clamp(this.alert+(near?(fast?1.8:.85)*(hasKit(r,1)?.65:1):-1.5)*dt,0,2);
    if(near&&this.alert<.05)this.audio.play('warn');
    if(this.alert>=1.4){this.stability--;this.alert=0;this.audio.play('warn');this.ui.toast('Guardian interference · stability reduced. Switch layers to evade.');
      if(this.stability<=0){this.respawn();return;}b.x=oldX;b.t=oldT-2;}
    if(moving&&b.grounded){this.stepTick-=dt;if(this.stepTick<=0){this.audio.play('step');this.stepTick=fast?.25:.39;}}
    this.world.update(dt,{...r,x:b.x,t:b.t},this.scanAge<4);this.world.scanAt(b.x,b.t,this.scanAge);
    this.pilot.update(b,this.yaw,dt,moving,fast,this.save.settings.cosmetic,this.crouched,this.flight.active,hasKit(r,3));
    this.exp.tick(dt,moving);
    this.saveTick+=dt;if(this.saveTick>5){this.saveTick=0;this.saveProgress();}
    this.uiTick+=dt;if(this.uiTick>.12){this.uiTick=0;this.ui.hud(r,this,this.prompt());}
  }
  refinish() {
    document.querySelector('#cinema-caption').hidden=true;
    this.run.finished=true;this.result=scoreRun(this.run,LEVELS[this.run.level].par);
    recordRun(this.save,this.run,this.result);writeSave(this.save);this.saveProgress(true);this.screen='ending';this.renderScreen();
  }
  cameraUpdate(dt) {
    const b=this.body,cam=this.camera;
    if(!this.inGame) {
      const t=performance.now()*.00012;
      cam.position.set(5+Math.sin(t)*2,5.5+Math.sin(t*.7)*.8,10+Math.cos(t)*2);cam.lookAt(-2,2,-35);
      this.pilot.root.visible=false;this.pilot.shadow.visible=false;
    } else if(this.arrival>0&&this.screen==='playing'){
      const t=2.6-this.arrival;cam.position.set(b.x+Math.sin(t*1.1)*4,b.y+2.5+t*.7,-b.t+6-t*.5);cam.lookAt(0,5,-115);
      this.pilot.root.visible=true;
    } else if(this.screen==='cinematic'||this.screen==='ending') {
      const a=this.cinema||0;cam.position.set(Math.sin(a*.7)*6,3+a*.65,-this.body.t+8-a*1.4);cam.lookAt(0,2,-114);
      this.pilot.root.visible=true;
    } else {
      this.pilot.root.visible=true;
      const head=new THREE.Vector3(b.x,b.y+1.35,-b.t);
      const desired=new THREE.Vector3(b.x-Math.sin(this.yaw)*5.6,b.y+2.65+Math.sin(this.pitch)*4,-b.t+Math.cos(this.yaw)*5.6);
      const dir=desired.clone().sub(head),len=dir.length();dir.normalize();this.ray.set(head,dir);this.ray.far=len;
      const valid=o=>{for(let p=o;p;p=p.parent)if(!p.visible)return false;return true;};
      const hits=this.ray.intersectObjects(this.world.colliders,false).filter(h=>valid(h.object));
      if(hits.length)desired.copy(head).addScaledVector(dir,Math.max(.45,hits[0].distance-.25));
      if(this.cameraPos.lengthSq()===0||this.snap){this.cameraPos.copy(desired);this.snap=false;}
      this.cameraPos.lerp(desired,1-Math.exp(-dt*15));cam.position.copy(this.cameraPos);
      this.look.set(b.x+Math.sin(this.yaw)*1.5,b.y+1.35-Math.sin(this.pitch)*1.2,-b.t-Math.cos(this.yaw)*1.5);cam.lookAt(this.look);
    }
    this.sky.position.copy(cam.position);
    this.scene.fog.density=this.inGame?(this.run.level>=2?.023:.016):.011;
    this.sun.castShadow=this.inGame&&this.save.settings.quality!=='low';
    const z=this.inGame?-b.t:-25;this.sun.position.set(-9,18,z+7);this.sun.target.position.set(0,0,z);
    this.rim.position.set(3,5,z-4);this.rim.color.set(this.run.layer?0xbf66ff:0x3cddff);
  }
  frame(now) {
    this.touch.setVisible(this.screen==='playing');
    this.landscape.update(this.touch.enabled&&this.screen==='playing');
    this.touch.setFlight(hasKit(this.run,3),this.flight.active);
    const interval=now-this.clock,limit=this.screen==='menu'?42:16;
    if(interval<limit){requestAnimationFrame(this.frame);return;}
    const dt=Math.min(.15,Math.max(.001,interval/1000));this.clock=now;
    this.frameAverage=this.frameAverage*.94+dt*.06;this.adaptTick+=dt;
    if(this.adaptTick>2&&this.save.settings.quality==='auto') {
      this.adaptTick=0;const next=this.frameAverage>.052?Math.max(.65,this.autoScale-.1):this.frameAverage<.027?Math.min(1,this.autoScale+.05):this.autoScale;
      if(next!==this.autoScale){this.autoScale=next;this.resize();}
    }
    const steps=Math.ceil(dt/.025);for(let i=0;i<steps;i++)this.update(dt/steps);
    this.exp.frame(dt);
    this.orion.update(dt,this.run,this.inGame,this.screen);
    if(this.screen!=='film')this.cameraUpdate(dt);
    this.audio.update(this.screen==='playing'||this.screen==='menu'||this.screen==='cinematic'||this.screen==='film',Math.min(1,(this.alert||0)+(this.run.boss?.phase<3?.65:0)+(this.screen==='film'?.35:0)),this.run.level,this.screen==='film');
    this.postMat.uniforms.flash.value=Math.max(0,1-this.switchAge/.48);
    this.renderer.setRenderTarget(this.target);this.renderer.render(this.screen==='film'?this.exp.film.scene:this.scene,this.screen==='film'?this.exp.film.camera:this.camera);
    this.renderer.setRenderTarget(null);this.renderer.render(this.postScene,this.postCam);
    requestAnimationFrame(this.frame);
  }
}

