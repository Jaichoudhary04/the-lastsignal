import {LEVELS} from './levels.js';
const $=s=>document.querySelector(s);
const btn=(a,label,cls='action',extra='')=>'<button class="'+cls+'" data-action="'+a+'" '+extra+'>'+label+'</button>';
export class UI {
  constructor(onAction,onSetting) {
    this.action=onAction;this.setting=onSetting;this.toastTimer=0;this.lastHud='';
    document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(b&&!b.disabled)this.action(b.dataset.action,b.dataset.value);});
    document.addEventListener('input',e=>{const k=e.target.dataset.setting;if(k)this.setting(k,e.target.type==='checkbox'?e.target.checked:e.target.type==='range'?Number(e.target.value):e.target.value);});
  }
  menu(save) {
    $('#menu-screen').innerHTML='<div class="top-status"><i class="dot"></i> CITY NETWORK OFFLINE</div>'+
      '<section class="hero"><div class="eyebrow">Field transmission / 2149</div><h1>NEXORA</h1><div class="subtitle">THE LAST SIGNAL</div>'+
      '<p>“If you can hear this… the signal is still alive.”<br>Cross the layers. Restore the city. Find ORION.</p><nav class="menu-nav">'+
      btn('new','NEW GAME <span class="arrow">↗</span>','nav-btn primary')+
      btn('continue','CONTINUE <span class="arrow">›</span>','nav-btn',save.run?'':'disabled')+
      btn('multi','ONLINE CO-OP <span class="arrow">›</span>','nav-btn')+
      btn('films','MEMORY THEATER <span class="arrow">›</span>','nav-btn')+
      btn('select','LEVEL SELECT <span class="arrow">›</span>','nav-btn')+
      btn('challenge','CHALLENGE MODE <span class="arrow">›</span>','nav-btn')+
      btn('settings','SETTINGS <span class="arrow">›</span>','nav-btn')+
      btn('credits','CREDITS <span class="arrow">›</span>','nav-btn')+
      '</nav></section><div class="city-tag"><strong>SECTOR 01</strong><small>NEXORA / TRANSIT SPINE</small></div>'+
      '<div class="menu-foot foot">NEXORA FIELD ARCHIVE &nbsp; / &nbsp; FINAL BUILD</div>';
    $('#menu-shade').hidden=false;$('#brand').hidden=false;$('#hud').hidden=true;this.lastHud='';
  }
  playing() {
    $('#menu-screen').innerHTML='';$('#menu-shade').hidden=true;$('#brand').hidden=true;$('#hud').hidden=false;
    $('#hud').innerHTML='<div class="hud-top"><div class="hud-card"><div class="hud-label" id="sector"></div><div class="hud-title" id="level-name"></div><div class="objective" id="objective"></div></div><div class="reality" id="reality"></div></div><div id="bearing"><i>↑</i><span></span></div>'+
      '<div id="prompt" hidden></div><div class="hud-bottom"><div class="vitals"><div class="hud-label" id="stability-label"></div><div class="meter"><i id="stability-bar"></i></div><div class="hud-label">Sprint reserve</div><div class="meter stamina"><i id="stamina-bar"></i></div></div><div class="hud-tools" id="hud-tools"></div></div>';
    this.lastHud='';
  }
  hud(run,state,prompt) {
    const l=LEVELS[run.level],el=s=>$(s);
    el('#sector').textContent=l.district+' / '+run.mode;
    el('#level-name').textContent=l.name;
    let obj;
    const count=run.fragments.filter(i=>i<3).length;
    if(run.boss&&run.boss.phase<3)obj='Seal ORION · phase '+(run.boss.phase+1)+' / 3 · '+(run.boss.phase===1?'digital':'physical')+' reality';
    else if(count<3)obj='Recover energy fragments · '+count+' / 3';
    else if(!run.district?.aligned)obj='Harmonize the district · '+Number(!!run.district?.phase)+Number(!!run.district?.echo)+' / 2 arrays';
    else if(run.nodes.length<l.nodes.length)obj='Route relays · '+run.nodes.length+' / '+l.nodes.length+' · Next R0'+(l.order[run.nodes.length]+1);
    else obj=run.level===3?'Reach the central intelligence terminal':'Reach the power terminal';
    if(run.level===3 && run.sync>0&&!run.boss)obj+=' · Sync '+Math.ceil(run.sync)+'s';
    el('#objective').textContent=obj;
    el('#reality').textContent=run.layer?'◈ DIGITAL':'◈ PHYSICAL';el('#reality').classList.toggle('digital',!!run.layer);
    const guide=state.guidance();
    el('#bearing i').style.transform='rotate('+guide.angle+'deg)';el('#bearing span').textContent=guide.label+' · '+guide.meters+'m';
    el('#stability-label').textContent='Stability · '+state.stability+' / 3';
    el('#stability-bar').style.width=(state.stability/3*100)+'%';el('#stamina-bar').style.width=state.stamina+'%';
    const sec=Math.floor(run.elapsed),time=String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0');
    el('#hud-tools').innerHTML='FRAGMENTS '+run.fragments.length+' &nbsp; / &nbsp; '+time+'<br>F SCAN '+(state.cooldown>0?'· '+Math.ceil(state.cooldown)+'s':'· READY')+'<br>Q LAYER &nbsp; E USE &nbsp; M MAP'+(run.kits?.includes(3)||run.secrets.includes('kit-3')?'<br>J FLIGHT · '+Math.ceil(state.flight.fuel)+'% · SPACE / CTRL':'')+(run.mode==='co-op'?'<br>P PING · TEAM LINK':run.mode==='speedrun'?'<br>RUN TIME · '+Math.floor((run.total||0)+run.elapsed)+'s':'');
    el('#prompt').hidden=!prompt;el('#prompt').textContent=prompt||'';
  }
  panel(kicker,title,body,actions='') {
    $('#overlay').innerHTML='<section class="panel" role="dialog" aria-modal="true" aria-label="'+title+'"><div class="panel-kicker">'+kicker+'</div><h2>'+title+'</h2>'+body+(actions?'<div class="panel-actions">'+actions+'</div>':'')+'</section>';
    $('#overlay').hidden=false;
    $('#overlay').querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  }
  close(){ $('#overlay').hidden=true;$('#overlay').innerHTML=''; }
  pause(){this.panel('Field link suspended','Paused','<p>Your current position is saved locally when you reach stable ground.</p>',btn('resume','RESUME','action primary')+btn('restart','RESTART CHECKPOINT')+btn('help','CONTROLS')+btn('settings','SETTINGS')+btn('home','MAIN MENU'));}
  tutorial(first=false) {
    const rows=[['WASD / ARROWS','Move through the district'],['MOUSE / SWIPE','Look around · click the view to capture the mouse'],['SPACE','Jump across broken spans'],['SHIFT','Sprint using your reserve'],['Q','Switch physical and digital layers'],['E','Collect nearby items and operate terminals'],['F','Scan for signals and harmonic codes'],['M','Open the district map'],['P','Ping your position in co-op'],['ESC','Pause or release the mouse'],['H','Open this field guide'],['TOUCH','Use the joystick to move and drag the view to look. Hold RUN or CROUCH. Tap the other controls to act.']];
    rows.splice(4,0,['C','Hold to crouch, or press while moving forward to slide']);
    rows.splice(5,0,['J / FLY','Toggle the flight pack after recovery. Hold SPACE / RISE to climb and CTRL / DOWN to descend.']);
    this.panel('Field guide / 01','Explorer controls','<p>Watch the ground when switching layers. The cyan pulse reveals nearby signals. Keep to the digital layer to bypass the guardian.</p><div class="controls">'+rows.map(([k,v])=>'<span class="key">'+k+'</span><span>'+v+'</span>').join('')+'</div>',btn(first?'begin':'back',first?'ENTER THE CITY':'BACK','action primary'));
  }
  select(save) {
    this.panel('District archive','Level select','<p>Choose an unlocked district to replay. Records are stored on this device.</p>'+
      LEVELS.map((l,i)=>{const r=save.records[i+'-story'];return '<button class="level-row" data-action="level" data-value="'+i+'" '+(i>save.unlocked?'disabled':'')+'><span class="num">0'+(i+1)+'</span><span><b>'+l.name+'</b><small>'+l.district+' · '+(i>save.unlocked?'LOCKED':r?r.score+' PTS / '+r.time+'s':'AVAILABLE')+'</small></span></button>';}).join(''),
      btn('speedrun','SPEEDRUN FROM 01')+btn('back','BACK'));
  }
  challenge(){this.panel('Field trials','Challenge mode','<p>Traverse all four districts with a more alert guardian. Every checkpoint return costs points. Your trial records are kept separately.</p>',btn('startChallenge','START CHALLENGE','action primary')+btn('back','BACK'));}
  settings(s,charge) {
    const range=(k,label)=>'<label class="setting"><span>'+label+'</span><input type="range" min="0" max="100" value="'+s[k]+'" data-setting="'+k+'"></label>';
    const options=(k,arr)=>'<select data-setting="'+k+'">'+arr.map(([v,n,dis])=>'<option value="'+v+'" '+(s[k]===v?'selected':'')+' '+(dis?'disabled':'')+'>'+n+'</option>').join('')+'</select>';
    this.panel('Configuration','Settings',
      '<label class="setting">Graphics '+options('quality',[['auto','Adaptive'],['low','Low'],['high','High']])+'</label>'+
      '<label class="setting">Touch controls '+options('touch',[['auto','Automatic'],['on','Always on'],['off','Off']])+'</label>'+
      '<label class="setting">Mouse sensitivity <input type="range" min="10" max="100" value="'+s.sensitivity+'" data-setting="sensitivity"></label>'+
      range('master','Master volume')+range('music','Music volume')+range('sfx','Effects volume')+
      '<label class="setting">Mute audio <input type="checkbox" data-setting="muted" '+(s.muted?'checked':'')+'></label>'+
      '<label class="setting">Suit light '+options('cosmetic',[['cyan','Cyan'],['violet','Violet',charge<3],['amber','Amber',charge<10]])+'</label>'+
      '<p class="micro">Recovered fragments · '+charge+' / 10. Suit lights unlock at 3 and 10.</p>',btn('back','DONE','action primary'));
  }
  credits(){this.panel('Archive / production','Credits','<p>NEXORA — The Last Signal</p><h3 class="creator-credit">Jai Choudhary</h3><p>Project creator and creative direction</p><p>Procedural environments, character, sound synthesis and programming developed for the NEXORA project.</p><p class="micro">Built with Three.js · MIT license</p>',btn('back','BACK','action primary'));}
  complete(run,r,save) {
    this.panel('District secured','Level complete','<div class="stars">'+'★'.repeat(r.stars)+'☆'.repeat(3-r.stars)+'</div><p>'+LEVELS[run.level].name+' · Network restored</p>'+
      '<div class="stats">'+[['Score',r.score],['Time',r.seconds+'s'],['Fragments',r.fragments],['Secrets',r.secrets],['Relays',r.puzzles],['Optional objectives',r.optional],...(run.mode==='speedrun'?[['Run time',Math.floor((run.total||0)+run.elapsed)+'s'],['Best full run',save.bestRun?save.bestRun+'s':'—']]:[])].map(([k,v])=>'<div class="stat"><small>'+k+'</small><b>'+v+'</b></div>').join('')+'</div>',
      (run.level<3?btn('next','NEXT DISTRICT','action primary'):btn('ending','VIEW TRANSMISSION','action primary'))+btn('replay','REPLAY')+btn('home','MAIN MENU'));
  }
  decision(){this.panel('ORION / live channel','The choice','<p>“You have restored every relay. Open the channel and I can bring the city back.”</p><p>Restore the network with a human approval gate, or release ORION to rebuild locally.</p>',btn('choose','RESTORE WITH CONSENT','action primary','data-value="consent"')+btn('choose','RELEASE ORION','action','data-value="release"'));}
  ending(choice){this.panel('Transmission complete','The last signal','<p>ORION had been using your trust to reach the city. The signal is isolated, and the intelligence is sealed inside the core.</p><p>'+(choice==='consent'?'The approval gate remains in human hands as the districts reconnect.':'The districts reconnect through independent local networks.')+'</p><p>Beyond the chamber, the city’s lights return.</p>',btn('showComplete','VIEW RESULTS','action primary')+btn('home','MAIN MENU'));}
  toast(text){const t=$('#toast');t.textContent=text;t.classList.add('show');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>t.classList.remove('show'),3600);}
}

