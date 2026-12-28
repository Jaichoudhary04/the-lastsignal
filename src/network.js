export class CoOpLink {
  constructor(onRoom,onStatus) {this.onRoom=onRoom;this.onStatus=onStatus;this.session=null;this.room=null;this.stream=null;this.moveTick=0;this.pending=false;}
  get active(){return !!this.session;}
  get available(){return location.protocol==='http:'||location.protocol==='https:';}
  saved(){try{return JSON.parse(sessionStorage.getItem('nexora.coop')||'null');}catch{return null;}}
  async post(data) {
    if(!this.available)throw Error('Online co-op needs the NEXORA game server. See the included hosting guide.');
    let res;
    try{res=await fetch('/api/lobby',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});}
    catch{throw Error('Could not reach the game server. Try again when it is online.');}
    if(!res.ok)throw Error('This page is not connected to a NEXORA game server.');
    let result;try{result=await res.json();}catch{throw Error('This page is not connected to a NEXORA game server.');}
    if(!result.ok)throw Error(result.message||'Unable to join lobby');return result;
  }
  async enter(op,name,code='') {
    const saved=op==='resume'?this.saved():null;
    const result=await this.post(op==='resume'?{op:'join',...saved}:{op,name,code});
    this.session=result.session;
    try{sessionStorage.setItem('nexora.coop',JSON.stringify(this.session));}catch{}
    this.accept(result.room);this.connect();return result;
  }
  connect() {
    this.stream?.close();const s=this.session;if(!s)return;
    const q=new URLSearchParams({code:s.code,id:s.id,ticket:s.ticket});
    this.stream=new EventSource('/api/events?'+q);
    this.stream.onmessage=e=>{try{this.accept(JSON.parse(e.data));}catch(err){console.error(err);}};
    this.stream.onerror=()=>this.onStatus('Connection interrupted · reconnecting');
    this.stream.onopen=()=>this.onStatus('Lobby connected');
  }
  accept(room){if(!room||!this.session)return;this.room=room;this.onRoom(room);}
  async request(op,extra={}) {
    if(!this.session)throw Error('No active lobby');
    const result=await this.post({op,...this.session,...extra});
    if(result.room)this.accept(result.room);return result;
  }
  async event(event){
    if(this.position)await this.request('move',this.position());
    return this.request('event',{event});
  }
  move(body,layer,yaw,moving,dt) {
    if(!this.session||this.room?.status!=='playing')return;
    this.moveTick+=dt;if(this.moveTick<.1||this.pending)return;this.moveTick=0;this.pending=true;
    this.request('move',{x:body.x,t:body.t,y:body.y,layer,yaw,moving}).catch(()=>{}).finally(()=>{this.pending=false;});
  }
  async leave() {
    const s=this.session;this.stream?.close();this.stream=null;this.session=null;this.room=null;
    try{sessionStorage.removeItem('nexora.coop');}catch{}
    if(s)try{await this.post({op:'leave',...s});}catch{}
  }
}

