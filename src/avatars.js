import * as THREE from 'three';
import {Pilot} from './player.js';
export class Teammates {
  constructor(scene){this.scene=scene;this.views=new Map();this.pings=new Map();}
  nameTag(name) {
    const c=document.createElement('canvas');c.width=256;c.height=64;const g=c.getContext('2d');
    g.fillStyle='#081426dd';g.fillRect(0,0,256,64);g.fillStyle='#8ceaff';g.font='bold 26px monospace';g.textAlign='center';g.fillText(name.slice(0,15),128,41,242);
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true}));s.scale.set(2.5,.63,1);this.scene.add(s);return s;
  }
  remove(id) {
    const v=this.views.get(id);if(!v)return;
    this.scene.remove(v.pilot.root,v.pilot.shadow,v.tag);
    for(const root of [v.pilot.root,v.pilot.shadow,v.tag])root.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose();}});
    this.views.delete(id);
  }
  update(room,self,dt,visible) {
    const others=(room?.players||[]).filter(p=>p.id!==self&&p.online);
    for(const id of this.views.keys())if(!others.some(p=>p.id===id))this.remove(id);
    for(const p of others) {
      let v=this.views.get(p.id);
      if(!v) {
        v={pilot:new Pilot(this.scene),tag:this.nameTag(p.name),body:{x:p.x,t:p.t,y:p.y,grounded:true},yaw:p.yaw};
        this.views.set(p.id,v);
      }
      const a=1-Math.exp(-dt*12);
      for(const k of ['x','t','y'])v.body[k]+=(p[k]-v.body[k])*a;
      const turn=Math.atan2(Math.sin(p.yaw-v.yaw),Math.cos(p.yaw-v.yaw));v.yaw+=turn*a;
      v.pilot.update(v.body,v.yaw,dt,p.moving,false,p.layer?'violet':'cyan');
      v.pilot.root.visible=visible;v.pilot.shadow.visible=visible;v.tag.visible=visible;
      v.tag.position.set(v.body.x,v.body.y+2.3,-v.body.t);
    }
    const pings=(room?.pings||[]).filter(p=>p.id!==self);
    for(const [id,o] of this.pings)if(!pings.some(p=>p.id===id)){this.scene.remove(o);o.geometry.dispose();o.material.dispose();this.pings.delete(id);}
    for(const p of pings) {
      let o=this.pings.get(p.id);
      if(!o){o=new THREE.Mesh(new THREE.TorusGeometry(.9,.06,8,36),new THREE.MeshBasicMaterial({color:0xffc36a,transparent:true,opacity:.85}));o.rotation.x=Math.PI/2;this.scene.add(o);this.pings.set(p.id,o);}
      o.position.set(p.x,p.y+.2,-p.t);o.visible=visible;o.scale.setScalar(1+Math.sin(performance.now()*.006)*.12);
    }
  }
  clear(){for(const id of [...this.views.keys()])this.remove(id);this.update(null,null,0,false);}
}

