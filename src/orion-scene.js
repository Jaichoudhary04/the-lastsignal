import * as THREE from 'three';
import {KIT_SPOTS,SEAL_RELAYS,sealTarget,sealLayer,hasKit} from './orion-rules.js';

export class OrionScene {
  constructor(scene) {
    this.root=new THREE.Group();scene.add(this.root);
    this.core=new THREE.Group();this.root.add(this.core);
    this.dark=new THREE.MeshStandardMaterial({color:0x172437,metalness:.8,roughness:.28});
    this.silver=new THREE.MeshStandardMaterial({color:0x627a91,metalness:.78,roughness:.24});
    this.glow=new THREE.MeshStandardMaterial({color:0x9cfaff,emissive:0x23c6ff,emissiveIntensity:3});
    this.violet=new THREE.MeshStandardMaterial({color:0xd5a4ff,emissive:0x8833ff,emissiveIntensity:2.4});
    const mesh=(parent,geo,mat,x,y,z)=>{
      const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;
    };
    this.mesh=mesh;
    const box=(p,mat,x,y,z,a,b,c)=>mesh(p,new THREE.BoxGeometry(a,b,c),mat,x,y,z);
    const ring=(p,mat,x,y,z,r,t)=>mesh(p,new THREE.TorusGeometry(r,t,8,48),mat,x,y,z);
    const ball=(p,mat,x,y,z,r)=>mesh(p,new THREE.IcosahedronGeometry(r,1),mat,x,y,z);
    const c=this.core;
    mesh(c,new THREE.CylinderGeometry(.78,.46,1.45,8),this.dark,0,.15,0);
    ball(c,this.glow,0,.35,.52,.31);
    ring(c,this.silver,0,.35,.58,.43,.065);
    mesh(c,new THREE.CylinderGeometry(.38,.51,.48,8),this.silver,0,1.18,0);
    box(c,this.glow,0,1.2,.34,.54,.12,.07);
    this.arms=[];
    for(const side of [-1,1]) {
      const arm=new THREE.Group();arm.position.set(side*.85,.65,0);c.add(arm);this.arms.push(arm);
      ball(arm,this.silver,0,0,0,.29);
      box(arm,this.dark,side*.19,-.42,0,.36,.72,.42);
      ball(arm,this.violet,side*.2,-.81,0,.19);
      box(arm,this.silver,side*.2,-1.08,.02,.32,.45,.38);
      box(c,this.dark,side*.31,-.94,0,.37,.91,.44);
      box(c,this.silver,side*.31,-1.43,.13,.38,.25,.66);
      const jet=mesh(c,new THREE.CylinderGeometry(.24,.34,.62,10),this.silver,side*.77,-.1,-.53);
      mesh(c,new THREE.ConeGeometry(.19,.95,10),this.glow,side*.77,-.72,-.53).rotation.z=Math.PI;
    }
    this.halo=ring(c,this.violet,0,.1,-.35,1.38,.055);
    this.burst=ring(this.root,this.glow,0,1,-115,1,.045);this.burst.rotation.x=Math.PI/2;
    this.light=new THREE.PointLight(0x65dfff,75,20,2);this.root.add(this.light);
    this.relays=SEAL_RELAYS.map((s,i)=>{
      const p=new THREE.Group();this.root.add(p);p.position.set(s.x,s.y,-s.t);
      const mat=new THREE.MeshStandardMaterial({color:0x5e7491,emissive:0x102844,emissiveIntensity:1.5});
      const base=mesh(p,new THREE.CylinderGeometry(.46,.7,.18,12),this.dark,0,.1,0);
      const icon=mesh(p,new THREE.OctahedronGeometry(.35),mat,0,1,0);
      const halo=ring(p,mat,0,.85,0,.58,.045);halo.rotation.x=Math.PI/2;
      return {p,mat,icon,halo,base};
    });
    this.kit=new THREE.Group();scene.add(this.kit);
    this.kitIcon=mesh(this.kit,new THREE.OctahedronGeometry(.38),this.glow,0,1.1,0);
    const kr=ring(this.kit,this.violet,0,.82,0,.65,.045);kr.rotation.x=Math.PI/2;
    this.kitBase=mesh(this.kit,new THREE.CylinderGeometry(.54,.7,.16,12),this.dark,0,.08,0);
    this.age=0;this.sealAge=0;this.lastBoss=false;this.root.visible=false;this.kit.visible=false;
  }
  update(dt,run,inGame,screen) {
    const active=!!(inGame&&run.level===3&&run.boss);
    if(active&&!this.lastBoss){this.age=0;this.sealAge=0;}
    this.lastBoss=active;this.age+=dt;
    this.root.visible=active;this.kit.visible=!!(inGame&&!hasKit(run,run.level)&&screen!=='film');
    if(this.kit.visible) {
      const s=KIT_SPOTS[run.level];this.kit.position.set(s.x,0,-s.t);
      this.kitIcon.rotation.y=this.age*1.8;this.kitIcon.position.y=1.1+Math.sin(this.age*2)*.13;
    }
    if(!active)return;
    const a=this.age,phase=run.boss.phase,entry=Math.min(1,a/2.4);
    this.sealAge=phase===3?this.sealAge+dt:0;
    this.core.scale.setScalar(Math.max(.025,1-this.sealAge/3.5));
    this.core.position.set(Math.sin(a*.85)*1.4,4.8+Math.sin(a*1.8)*.5+(1-entry)*12,-115);
    this.core.rotation.y=Math.sin(a*.7)*.25;
    this.halo.rotation.z=a*.8;
    this.arms.forEach((arm,i)=>arm.rotation.z=Math.sin(a*1.8+i)*.15);
    this.light.position.copy(this.core.position);
    const wave=(a%3)/3;this.burst.scale.setScalar(1+wave*12);
    this.burst.visible=wave<.8;
    this.burst.material=this.violet;
    this.relays.forEach((r,i)=>{
      const current=i===sealTarget(run.boss);
      r.mat.emissive.setHex(current?0x28eaff:0x312757);
      r.mat.color.setHex(current?0x9dfaff:0x596680);
      r.p.visible=phase<3;
      r.icon.rotation.y=a*1.5;r.halo.rotation.z=a;
    });
    this.root.visible=screen!=='film';
  }
}
