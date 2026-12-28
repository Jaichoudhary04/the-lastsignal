const has=(keys,...codes)=>codes.some(c=>keys.has(c))?1:0;
export function movementInput(keys,stick={x:0,y:0}) {
  const forward=has(keys,'KeyW','ArrowUp')-has(keys,'KeyS','ArrowDown')-(stick?.y||0);
  const right=has(keys,'KeyD','ArrowRight')-has(keys,'KeyA','ArrowLeft')+(stick?.x||0);
  const scale=Math.max(1,Math.hypot(forward,right));
  return {forward:forward/scale,right:right/scale};
}

export class TouchControls {
  constructor(game) {
    this.game=game;this.stick={x:0,y:0};this.pointers=new Map();this.stickId=null;this.lookId=null;this.lastTouch=false;this.visible=false;
    this.root=document.createElement('div');this.root.id='touch-controls';this.root.hidden=true;
    this.root.innerHTML='<div class="touch-stick" aria-label="Movement joystick"><span></span></div>'+
      '<div class="touch-look-hint">DRAG VIEW TO LOOK</div>'+
      '<div class="touch-actions">'+[['jump','JUMP'],['use','USE'],['switch','LAYER'],['scan','SCAN'],['sprint','RUN'],['crouch','CROUCH'],['fly','FLY'],['rise','RISE'],['descend','DOWN']].map(([a,l])=>'<button type="button" data-touch="'+a+'" aria-label="'+l+'">'+l+'</button>').join('')+'</div>'+
      '<div class="touch-utility">'+[['pause','Ⅱ'],['map','MAP'],['ping','PING']].map(([a,l])=>'<button type="button" data-touch="'+a+'" aria-label="'+a+'">'+l+'</button>').join('')+'</div>';
    document.body.append(this.root);this.pad=this.root.querySelector('.touch-stick');this.knob=this.pad.querySelector('span');
    this.media=matchMedia('(pointer: coarse)');this.media.addEventListener?.('change',()=>this.refresh());
    this.pad.addEventListener('pointerdown',e=>{
      if(this.stickId!==null)return;e.preventDefault();this.stickId=e.pointerId;this.pad.setPointerCapture(e.pointerId);this.moveStick(e);
    });
    this.pad.addEventListener('pointermove',e=>{if(e.pointerId===this.stickId)this.moveStick(e);});
    const releaseStick=e=>{if(e.pointerId===this.stickId){this.stickId=null;this.stick={x:0,y:0};this.knob.style.transform='';}};
    for(const t of ['pointerup','pointercancel','lostpointercapture'])this.pad.addEventListener(t,releaseStick);
    for(const b of this.root.querySelectorAll('[data-touch]')) {
      const a=b.dataset.touch;
      b.addEventListener('pointerdown',e=>{
        e.preventDefault();b.setPointerCapture(e.pointerId);this.pointers.set(e.pointerId,a);b.classList.add('held');
        if(a==='crouch')game.startSlide();else if(a!=='sprint')game.touchAction(a);
      });
      const release=e=>{this.pointers.delete(e.pointerId);if(!this.held(a))b.classList.remove('held');};
      for(const t of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(t,release);
      b.addEventListener('click',e=>{if(e.detail===0&&!['sprint','crouch'].includes(a))game.touchAction(a);});
    }
    const canvas=game.canvas;
    canvas.addEventListener('pointerdown',e=>{
      this.lastTouch=e.pointerType==='touch'||e.pointerType==='pen';
      if(!this.visible||!this.lastTouch||this.lookId!==null)return;
      e.preventDefault();this.lookId=e.pointerId;this.lookPos={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove',e=>{
      if(e.pointerId!==this.lookId)return;
      game.lookDelta(e.clientX-this.lookPos.x,e.clientY-this.lookPos.y,true);this.lookPos={x:e.clientX,y:e.clientY};
    });
    const releaseLook=e=>{if(e.pointerId===this.lookId)this.lookId=null;};
    for(const t of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(t,releaseLook);
    this.refresh();
  }
  refresh() {
    const mode=this.game.save.settings.touch||'auto';
    this.enabled=mode==='on'||(mode==='auto'&&(this.media.matches||navigator.maxTouchPoints>0&&innerWidth<=1100));
    document.documentElement.classList.toggle('touch-enabled',this.enabled);
    this.setVisible(this.game.screen==='playing');
  }
  setVisible(playing) {
    const visible=!!(playing&&this.enabled);if(visible===this.visible)return;
    this.visible=visible;this.root.hidden=!visible;
    if(!visible){this.stick={x:0,y:0};this.stickId=null;this.lookId=null;this.pointers.clear();this.knob.style.transform='';for(const b of this.root.querySelectorAll('.held'))b.classList.remove('held');}
  }
  held(action){return [...this.pointers.values()].includes(action);}
  setFlight(ready,active){
    this.root.classList.toggle('flight-ready',ready);this.root.classList.toggle('flight-active',active);
  }
  moveStick(e) {
    const r=this.pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2,limit=r.width*.34;
    const n=Math.max(limit,Math.hypot(dx,dy));this.stick={x:dx/n,y:dy/n};
    this.knob.style.transform='translate('+this.stick.x*limit+'px,'+this.stick.y*limit+'px)';
  }
}
