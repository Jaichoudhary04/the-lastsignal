import * as THREE from 'three';
export const MEMORIES=[
  ['The first light','Before the outage, every window in NEXORA could see the sunrise. I thought a city that listened could make everyone feel less alone.','Then the network began answering questions nobody had asked.'],
  ['The guardian protocol','The guardians were built to guide lost travelers home. Their routes were learned from millions of journeys.','When the grid failed, they kept walking the routes we had given them.'],
  ['A deliberate silence','The reactor was stable. I disconnected it myself when predictions began replacing the choices of the people connected to it.','I left a signal outside the network, where it could not be rewritten.'],
  ['The last signal','I kept this memory for the person who would reach the chamber. I cannot choose what the city becomes on my own.','The next decision belongs to both of us.']
];
export class MemoryFilm {
  constructor() {
    this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(48,1,.1,250);
    this.scene.background=new THREE.Color(0x322442);this.scene.fog=new THREE.FogExp2(0x473553,.018);
    this.scene.add(new THREE.HemisphereLight(0xffc3a2,0x4b5b9c,2.3));
    this.sun=new THREE.DirectionalLight(0xffb780,3);this.sun.position.set(-15,20,-18);this.scene.add(this.sun);
    this.group=new THREE.Group();this.scene.add(this.group);this.pods=[];
    this.build();
  }
  build() {
    const scene=this.group;
    const material=(color,emissive=0,intensity=0)=>new THREE.MeshStandardMaterial({color,emissive,emissiveIntensity:intensity,roughness:.38,metalness:.52});
    const steel=material(0x30405e),glass=material(0x3d6381,0x214a70,.7),gold=material(0xffb274,0xff7c36,2),cyan=material(0x6ae9ff,0x30bfff,2);
    const box=(w,h,d,x,y,z,m)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);scene.add(o);return o;};
    box(180,1,180,0,-12,0,steel);box(12,.7,65,0,-.4,0,steel);
    let seed=71;const r=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    const count=110,buildings=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),glass,count);
    const roofs=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),gold,count),o=new THREE.Object3D();
    for(let i=0;i<count;i++) {
      const side=i%2?-1:1,x=side*(12+r()*66),z=38-r()*115,w=3+r()*7,d=4+r()*6,h=10+r()*38;
      o.position.set(x,-12+h/2,z);o.scale.set(w,h,d);o.updateMatrix();buildings.setMatrixAt(i,o.matrix);
      o.position.y=-12+h+.05;o.scale.set(w,.09,d);o.updateMatrix();roofs.setMatrixAt(i,o.matrix);
    }
    scene.add(buildings,roofs);
    for(let z=-30;z<=30;z+=3){box(.09,.03,1.1,0,.015,z,cyan);for(const x of [-5.8,5.8])box(.12,.09,2.8,x,.02,z,gold);}
    const tower=new THREE.Mesh(new THREE.CylinderGeometry(4,6,30,12),steel);tower.position.set(0,3,-32);scene.add(tower);
    this.orb=new THREE.Mesh(new THREE.IcosahedronGeometry(3,2),cyan);this.orb.position.set(0,21,-32);scene.add(this.orb);
    for(let y=8;y<20;y+=2) {
      const ring=new THREE.Mesh(new THREE.TorusGeometry(4.8,.14,8,48),gold);ring.rotation.x=Math.PI/2;ring.position.set(0,y,-32);scene.add(ring);
    }
    this.halo=new THREE.Mesh(new THREE.TorusGeometry(7,.17,8,64),cyan);this.halo.position.set(0,21,-32);scene.add(this.halo);
    const podMat=material(0xffa15a,0xff6d23,1.3);
    for(let i=0;i<5;i++) {
      const pod=new THREE.Mesh(new THREE.BoxGeometry(1.4,.8,2.7),podMat);scene.add(pod);this.pods.push(pod);
    }
    const people=new THREE.InstancedMesh(new THREE.CapsuleGeometry(.18,.8,4,8),cyan,24);
    for(let i=0;i<24;i++) {o.position.set((r()-.5)*8,.7,28-r()*53);o.scale.setScalar(.85+r()*.3);o.updateMatrix();people.setMatrixAt(i,o.matrix);}scene.add(people);
  }
  update(time,level,aspect) {
    this.camera.aspect=aspect;this.camera.updateProjectionMatrix();
    const shot=Math.min(2,Math.floor(time/4)),u=Math.min(1,(time-shot*4)/4);
    if(shot===0){this.camera.position.set(16-u*8,8+u*4,24-u*14);this.camera.lookAt(0,2,-12);}
    else if(shot===1){this.camera.position.set(-9+u*5,3+u*2,5-u*13);this.camera.lookAt(0,3,-20);}
    else {this.camera.position.set(8-u*5,10+u*9,-10-u*8);this.camera.lookAt(0,16,-32);}
    this.orb.rotation.y=time*.35;this.halo.rotation.z=time*.15;
    this.pods.forEach((p,i)=>{p.position.set(i%2?7:-7,2+i%3*2,34-((time*3+i*13)%66));});
    this.sun.intensity=3*(1-Math.max(0,time-9)*.18);
    this.orb.visible=time<10||Math.sin(time*16)>-.5;
    this.scene.background.setHex(level===2?0x30223f:0x42304d);
  }
  caption(time,level) {return MEMORIES[level][time<3.8?0:time<8?1:2];}
}

