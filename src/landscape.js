export class LandscapePrompt {
  constructor(){
    this.blocking=false;this.dismissed=false;this.el=document.createElement('div');
    this.el.id='landscape-prompt';this.el.hidden=true;
    this.el.innerHTML='<section><small>NEXORA / DISPLAY</small><h2>Turn your device sideways</h2><p>Landscape gives you more room to explore. Your browser may ask for fullscreen permission.</p><button type="button" data-rotate>FULLSCREEN &amp; LANDSCAPE</button><button type="button" data-continue>CONTINUE IN PORTRAIT</button><p class="rotate-status" aria-live="polite"></p></section>';
    document.body.append(this.el);
    this.el.querySelector('[data-continue]').onclick=()=>{this.dismissed=true;this.show(false);};
    this.el.querySelector('[data-rotate]').onclick=async()=>{
      try{
        if(!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
        if(!screen.orientation?.lock)throw new Error('unsupported');
        await screen.orientation.lock('landscape');
      }catch{
        this.el.querySelector('.rotate-status').textContent='Please rotate your device manually, or continue in portrait.';
      }
    };
  }
  show(v){this.blocking=v;this.el.hidden=!v;}
  update(enabled){
    const portrait=innerHeight>innerWidth;
    if(!portrait)this.dismissed=false;
    this.show(!!(enabled&&portrait&&!this.dismissed));
  }
}
