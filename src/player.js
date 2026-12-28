import * as THREE from 'three';
export class Pilot {
  constructor(scene) {
    this.root=new THREE.Group();scene.add(this.root);
    const armor=new THREE.MeshStandardMaterial({color:0x94aabd,metalness:.72,roughness:.32});
    const dark=new THREE.MeshStandardMaterial({color:0x17233a,metalness:.6,roughness:.5});
    this.glow=new THREE.MeshStandardMaterial({color:0x42e8ff,emissive:0x28ceff,emissiveIntensity:2});
    const part=(parent,geo,mat,x,y,z)=>{const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o;};
    part(this.root,new THREE.CapsuleGeometry(.26,.42,5,10),armor,0,1.12,0);
    part(this.root,new THREE.SphereGeometry(.26,12,9),dark,0,1.66,0);
    part(this.root,new THREE.BoxGeometry(.4,.13,.14),this.glow,0,1.68,-.2);
    part(this.root,new THREE.BoxGeometry(.42,.53,.24),dark,0,1.15,.25);
    part(this.root,new THREE.BoxGeometry(.25,.31,.04),this.glow,0,1.16,.39);
    this.pack=new THREE.Group();this.root.add(this.pack);this.plumes=[];
    for(const side of [-1,1]){
      part(this.pack,new THREE.CylinderGeometry(.105,.13,.43,10),armor,side*.2,1.13,.4);
      part(this.pack,new THREE.CylinderGeometry(.09,.11,.12,10),dark,side*.2,.88,.4);
      const plume=part(this.pack,new THREE.ConeGeometry(.075,.55,10),this.glow,side*.2,.6,.4);
      plume.rotation.z=Math.PI;this.plumes.push(plume);
    }
    this.pack.visible=false;
    this.legs=[];this.arms=[];
    for(const side of [-1,1]) {
      const leg=new THREE.Group();leg.position.set(side*.14,.89,0);this.root.add(leg);this.legs.push(leg);
      part(leg,new THREE.CapsuleGeometry(.115,.49,4,8),dark,0,-.35,0);
      part(leg,new THREE.BoxGeometry(.21,.17,.38),armor,0,-.79,-.07);
      const arm=new THREE.Group();arm.position.set(side*.33,1.4,0);this.root.add(arm);this.arms.push(arm);
      part(arm,new THREE.CapsuleGeometry(.105,.46,4,8),armor,0,-.3,0);
      part(arm,new THREE.SphereGeometry(.105,8,6),dark,0,-.6,0);
    }
    this.shadow=new THREE.Mesh(new THREE.CircleGeometry(.46,24),new THREE.MeshBasicMaterial({color:0x00000c,transparent:true,opacity:.4,depthWrite:false}));
    this.shadow.rotation.x=-Math.PI/2;scene.add(this.shadow);this.phase=0;
  }
  update(body,yaw,dt,moving,sprint,cosmetic,crouched=false,flying=false,pack=false) {
    this.root.position.set(body.x,body.y,-body.t);this.root.rotation.y=-yaw;
    this.root.scale.y=crouched?.55:1;
    this.phase+=dt*(sprint?13:9)*(moving?1:0);
    this.pack.visible=pack;this.plumes.forEach(p=>{p.visible=flying;p.scale.y=.85+Math.random()*.22;});
    const a=moving&&body.grounded?Math.sin(this.phase)*(sprint?.85:.55):0;
    this.legs[0].rotation.x=a;this.legs[1].rotation.x=-a;
    this.arms[0].rotation.x=-a*.8;this.arms[1].rotation.x=a*.8;
    this.glow.color.set(cosmetic==='amber'?0xffa34c:cosmetic==='violet'?0xb75aff:0x42e8ff);
    this.glow.emissive.copy(this.glow.color);
    this.shadow.position.set(body.x,Math.max(0,body.y)+.025,-body.t);
    this.shadow.visible=body.y>-.4;
  }
}

