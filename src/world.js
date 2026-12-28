import * as THREE from 'three';
import {makePlatforms,LEVELS} from './levels.js';
import {DISTRICTS,STATIONS,VISTAS,districtSolids} from './district.js';
const C={steel:0x152438, dark:0x091222, cyan:0x3be8ff, violet:0xb35bff, amber:0xffad56};
const rng=(s)=>()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};
function mat(color,em=0,intensity=0,extra={}) {
  return new THREE.MeshStandardMaterial({color,emissive:em,emissiveIntensity:intensity,roughness:.55,metalness:.58,...extra});
}
function box(parent,w,h,d,x,y,z,material) {
  const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
  o.position.set(x,y,z); parent.add(o); return o;
}
function labelTexture(text,sub,color) {
  const c=document.createElement('canvas'); c.width=512;c.height=192;
  const g=c.getContext('2d');g.fillStyle='#07111e';g.fillRect(0,0,512,192);
  g.strokeStyle=color;g.lineWidth=4;g.strokeRect(7,7,498,178);
  g.fillStyle=color;g.font='bold 57px monospace';g.fillText(text,25,87);
  g.fillStyle='#a1bed2';g.font='20px monospace';g.fillText(sub,27,137);
  for(let i=0;i<8;i++)g.fillRect(27+i*12,153,7,3);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function facadeTexture() {
  const c=document.createElement('canvas');c.width=128;c.height=256;
  const g=c.getContext('2d'),r=rng(902);g.fillStyle='#101c31';g.fillRect(0,0,128,256);
  for(let y=7;y<252;y+=13) for(let x=5;x<124;x+=13) {
    const a=r();g.fillStyle=a>.92?'#d89b64':a>.68?'#67a9c0':a>.46?'#36557d':'#192e49';g.fillRect(x,y,7,8);
  }
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
function deckTexture(digital=false) {
  const c=document.createElement('canvas');c.width=c.height=512;
  const g=c.getContext('2d'),r=rng(409);
  g.fillStyle=digital?'#242044':'#26354b';g.fillRect(0,0,512,512);
  for(let y=0;y<512;y+=64)for(let x=0;x<512;x+=64) {
    g.fillStyle=digital?'#30264e':'#2c3b51';g.fillRect(x+2,y+2,60,60);
    g.strokeStyle=digital?'#795ba1':'#43566b';g.lineWidth=1;g.strokeRect(x+3,y+3,58,58);
    g.fillStyle='#718298';for(const dx of [7,55])for(const dy of [7,55])g.fillRect(x+dx,y+dy,2,2);
  }
  for(let i=0;i<1800;i++){g.fillStyle=r()>.5?'#ffffff0b':'#00000016';g.fillRect(r()*512,r()*512,1+r()*3,1);}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;
}
export class World {
  constructor(scene) {
    this.scene=scene;this.root=new THREE.Group();scene.add(this.root);
    this.colliders=[];this.layerGroups=[];this.objects=[];this.decor=[];this.elapsed=0;
    this.m={steel:mat(C.steel),dark:mat(C.dark),cyan:mat(C.cyan,C.cyan,2.4),violet:mat(C.violet,C.violet,2),amber:mat(C.amber,C.amber,2),white:mat(0x87a5bb),
      deck:mat(0xb8c9da,0x152137,.2,{map:deckTexture(),roughness:.62}),digitalDeck:mat(0xd7baff,0x6435a5,.55,{map:deckTexture(true)}),
      trim:mat(0x56829a,0x2b7890,.55),leaf:mat(0x287b76,0x0b4940,.35)};
    this.build(0);
  }
  clear() {
    this.root.traverse(o=>{if(o.geometry)o.geometry.dispose(); if(o.material && !Object.values(this.m).includes(o.material)) {if(o.material.map)o.material.map.dispose();o.material.dispose();}});
    this.root.clear();this.colliders=[];this.objects=[];this.decor=[];this.motion=[];this.scanMarkers=[];this.flickers=[];
  }
  build(level) {
    this.clear();this.level=level;this.platforms=makePlatforms(level);
    const r=rng(135+level*781), m=this.m, root=this.root;
    this.layerGroups=[new THREE.Group(),new THREE.Group()];root.add(...this.layerGroups);
    for(const p of this.platforms) {
      let group=p.layer<0?root:this.layerGroups[p.layer];
      if(p.moving) {
        const moving=new THREE.Group();group.add(moving);group=moving;
        this.motion.push({group:moving,platform:p,base:p.x0});
      }
      if(p.flicker) {
        const flicker=new THREE.Group();group.add(flicker);group=flicker;
        this.flickers.push({group:flicker,platform:p});
      }
      const x=(p.x0+p.x1)/2,t=(p.t0+p.t1)/2,w=p.x1-p.x0,d=p.t1-p.t0;
      const slab=box(group,w,.55,d,x,p.y-.29,-t,p.layer===1?m.digitalDeck:m.deck);
      this.colliders.push(slab);
      const strip=p.layer===1?m.violet:m.cyan;
      for(const side of [-1,1]) box(group,.075,.07,d-.12,x+side*(w/2-.13),p.y+.015,-t,strip);
      for(let z=p.t0+1;z<p.t1-.25;z+=2.5) {
        box(group,.08,.012,1.1,x,p.y+.012,-z,m.white);
      }
    }
    // City below the transit spine.
    box(root,180,.8,175,0,-18,-56,m.dark);
    const facade=facadeTexture();
    const bmat=mat(0x405575,0x92b6e1,1.3,{map:facade,emissiveMap:facade,roughness:.78});
    const buildings=[];
    for(let side of [-1,1]) for(let row=0;row<3;row++) for(let t=-16;t<147;t+=9+r()*5) {
      let x=side*(23+row*16+r()*5), w=5+r()*7,d=5+r()*6,h=15+r()*41+row*6;
      if(side===1 && t>41 && t<70 && row===0)x+=8;
      if(Math.abs(x)<51 && t>29 && t<97)continue;
      buildings.push({x,t,w,d,h});
    }
    const inst=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),bmat,buildings.length);
    const dummy=new THREE.Object3D();
    buildings.forEach((b,i)=>{dummy.position.set(b.x,-17+b.h/2,-b.t);dummy.scale.set(b.w,b.h,b.d);dummy.updateMatrix();inst.setMatrixAt(i,dummy.matrix);});
    root.add(inst);this.colliders.push(inst);
    // Instanced rooftop beacons and facade bands.
    const bands=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),m.violet,buildings.length);
    buildings.forEach((b,i)=>{dummy.position.set(b.x,-17+b.h+.08,-b.t);dummy.scale.set(b.w+.15,.12,b.d+.15);dummy.updateMatrix();bands.setMatrixAt(i,dummy.matrix);});root.add(bands);
    const fins=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),m.trim,buildings.length*2);
    buildings.forEach((b,i)=>{
      for(let j=0;j<2;j++) {
        dummy.position.set(b.x+(j?1:-1)*b.w*.44,-17+b.h*.58,-b.t+b.d/2+.025);
        dummy.scale.set(.075,b.h*.78,.08);dummy.updateMatrix();fins.setMatrixAt(i*2+j,dummy.matrix);
      }
    });root.add(fins);
    for(const side of [-1,1]) for(let t=4;t<122;t+=15) {
      if(side===1 && t>42 && t<68)continue;
      const x=side*8.8;
      box(root,.16,3.7,.16,x,-1.7,-t,m.steel);
      box(root,2.3,.13,.45,x-side*.6, .15,-t,m.cyan);
      if(t%2===0) {
        const tex=labelTexture(['NEX / 07','VANTA','ORION','TRANSIT'][Math.floor(r()*4)],'CITY NETWORK   •   2149',side<0?'#48dfff':'#ce75ff');
        const sign=new THREE.Mesh(new THREE.PlaneGeometry(4.8,1.8),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
        sign.position.set(side*12,2+r()*6,-t-4);root.add(sign);
      }
    }
    // Abandoned transit pods outside the playable path.
    for(let t=9;t<117;t+=23) {
      const x=t%2? -9:9, z=-t;
      box(root,2.1,.6,3.8,x,-1.6,z,m.dark);
      box(root,1.8,.8,2.8,x,-1,z,m.steel);
      box(root,1.85,.12,2.2,x,-.55,z,m.violet);
    }
    // A distant orbital ring gives each district a recognizable skyline.
    const ring=new THREE.Mesh(new THREE.TorusGeometry(12,.16,8,80),m.violet);
    ring.position.set(0,8,-141);root.add(ring);
    const inner=new THREE.Mesh(new THREE.TorusGeometry(10.9,.035,6,80),m.cyan);inner.position.copy(ring.position);root.add(inner);
    this.gate=box(root,12,4,.45,0,2,-102,m.steel);this.colliders.push(this.gate);
    this.gateGlow=box(root,11.7,.09,.51,0,2.1,-102,m.violet);
    this.door=box(root,.35,3.2,10,9.1,1.6,-55,m.steel);this.colliders.push(this.door);
    this.doorGlow=box(root,.39,.08,9.8,9.1,2,-55,m.amber);
    // Enclosed alcove walls leave the entry on the west side open.
    for(const a of [[.25,3.4,14,20,1.7,-55],[8,3.4,.25,16,1.7,-48],[8,3.4,.25,16,1.7,-62]]) {
      const o=box(root,...a,m.steel);this.colliders.push(o);
    }
    this.addDistrictArchitecture(level);
    this.addPlazas(level);
    this.fragments=LEVELS[level].fragments.map(([x,t,l])=>this.makeFragment(x,t,l));
    this.fragments.push(this.makeFragment(16,55,1,true));
    this.fragments.push(this.makeFragment(-18,63,1,true));
    this.nodes=LEVELS[level].nodes.map(([x,t,l],i)=>this.makeNode(x,t,l,i));
    this.log=this.makeBeacon(15,58,0,m.violet);
    this.echo=this.makeBeacon(-18,60,1,m.violet);
    this.terminal=this.makeBeacon(0,114,0,m.amber);
    this.guardian=this.makeGuardian();
    this.makeAtmosphere(r);
    this.makeScanMarkers();
    this.mergeStaticBoxes(root,[this.gate,this.gateGlow,this.door,this.doorGlow]);
    for(const group of this.layerGroups)this.mergeStaticBoxes(group,[]);
    this.update(0,{layer:0,fragments:[],nodes:[],secrets:[],checkpoint:0},false);
  }
  addPlazas(level) {
    const root=this.root,m=this.m,d=DISTRICTS[level];
    for(const s of districtSolids(level)) {
      const wall=box(root,s.x1-s.x0,s.y1-s.y0,s.t1-s.t0,(s.x0+s.x1)/2,(s.y0+s.y1)/2,-(s.t0+s.t1)/2,s.kind.includes('roof')?m.steel:m.dark);
      this.colliders.push(wall);
    }
    for(const [x,t,label] of [[-39,41,d.left],[39,56,d.right]]) {
      const tex=labelTexture(label.toUpperCase().slice(0,14),'NEXORA / DISTRICT SERVICES','#55e5ff');
      const sign=new THREE.Mesh(new THREE.PlaneGeometry(4.4,1.65),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
      sign.position.set(x,4.15,-t+2.9);root.add(sign);
    }
    for(const [x,t] of [[-38,78],[39,69],[-27,42],[27,85]]) {
      box(root,.8,.35,.8,x,.18,-t,m.steel);
      box(root,.18,4,.18,x,2,-t,m.steel);
      box(root,1.6,.13,1.6,x,4,-t,level%2?m.violet:m.cyan);
    }
    // Sculptural signal rings mark each plaza from a distance.
    for(const [x,t] of [[-33,76],[33,50]]) {
      box(root,2,.4,2,x,.2,-t,m.steel);
      const a=new THREE.Mesh(new THREE.TorusGeometry(2,.09,8,48),level%2?m.violet:m.cyan);
      a.position.set(x,4,-t);root.add(a);
      const b=new THREE.Mesh(new THREE.OctahedronGeometry(.7),m.amber);b.position.set(x,4,-t);root.add(b);
    }
    // Outer facades and sky gardens give the plazas distinct silhouettes.
    const facade=facadeTexture(),glass=mat(0x50728c,0x52759d,1.1,{map:facade,emissiveMap:facade});
    for(const side of [-1,1])for(let t=40;t<88;t+=12) {
      const h=12+((t+level*5)%13);
      box(root,5,h,9,side*49,h/2-4,-t,glass);
      box(root,5.2,.16,9.2,side*49,h-4,-t,level%2?m.violet:m.cyan);
    }
    for(const [x,t] of [[-27,58],[-28,72],[-28,81],[27,53],[27,78],[40,72]]) {
      box(root,1.8,.45,2.3,x,.22,-t,m.steel);
      box(root,.12,1.5,.12,x,.9,-t,m.dark);
      const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.85,1),m.leaf);
      crown.scale.y=1.25;crown.position.set(x,1.75,-t);root.add(crown);
    }
    this.plazaLights=[];
    for(const [x,t,col] of [[-32,56,0x4de7ff],[32,74,0xbd65ff]]) {
      const light=new THREE.PointLight(col,32,18,2);light.position.set(x,5,-t);root.add(light);this.plazaLights.push(light);
    }
    this.traffic=[];
    for(let i=0;i<6;i++) {
      const pod=new THREE.Group();root.add(pod);this.traffic.push(pod);
      box(pod,1.3,.55,2.7,0,0,0,m.steel);box(pod,1.1,.12,1.7,0,.32,0,m.cyan);
    }
    // Low, reflective rain pools on plaza edges.
    const wet=new THREE.MeshPhysicalMaterial({color:0x4e7393,metalness:.85,roughness:.12,transparent:true,opacity:.5,depthWrite:false});
    for(let i=0;i<18;i++) {
      const side=i%2?-1:1,x=side*(24+(i*7%16)),t=50+(i*13%34);
      const p=new THREE.Mesh(new THREE.CircleGeometry(1,16),wet);
      p.rotation.x=-Math.PI/2;p.scale.set(1.1+(i%3)*.35,.45+(i%4)*.18,1);p.position.set(x,.018,-t);root.add(p);
    }
    this.stationViews=STATIONS.map(s=>{
      const view=this.makeBeacon(s.x,s.t,s.layer,s.kind==='echo'?m.violet:m.cyan);
      const halo=new THREE.Mesh(new THREE.TorusGeometry(1.05,.045,6,32),m.amber);
      halo.rotation.x=Math.PI/2;halo.position.y=.09;view.g.add(halo);return {...view,kind:s.kind,halo};
    });
    this.vistaViews=VISTAS.map(s=>{const v=this.makeBeacon(s.x,s.t,s.layer,m.amber);v.g.position.y=s.y;return v;});
  }
  mergeStaticBoxes(group,exclude) {
    const sets=new Map();
    for(const o of [...group.children]) {
      if(!o.isMesh||o.isInstancedMesh||o.geometry.type!=='BoxGeometry'||exclude.includes(o))continue;
      if(!sets.has(o.material))sets.set(o.material,[]);
      sets.get(o.material).push(o);
    }
    for(const [material,items] of sets) {
      if(items.length<2)continue;
      const pos=[],normal=[],uv=[];let collider=false;
      for(const o of items) {
        o.updateMatrix();
        const g=o.geometry.toNonIndexed();g.applyMatrix4(o.matrix);
        pos.push(...g.attributes.position.array);normal.push(...g.attributes.normal.array);uv.push(...g.attributes.uv.array);
        if(this.colliders.includes(o)) {collider=true;this.colliders=this.colliders.filter(c=>c!==o);}
        group.remove(o);o.geometry.dispose();g.dispose();
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
      g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
      g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      const mesh=new THREE.Mesh(g,material);mesh.receiveShadow=true;group.add(mesh);
      if(collider)this.colliders.push(mesh);
    }
  }
  addDistrictArchitecture(level) {
    const root=this.root,m=this.m;
    const names=['TRANSIT / 01','PRISM / 02','REACTOR / 03','ORION / 04'];
    for(const t of [20,43,70,90,110]) {
      for(const side of [-1,1]) {
        box(root,.32,6.6,.45,side*6.2,3.1,-t,m.steel);
        box(root,.08,4.8,.5,side*6.02,3.1,-t,level>0?m.violet:m.cyan);
      }
      box(root,12.7,.38,.55,0,6.35,-t,m.steel);
      box(root,11.8,.045,.57,0,6.12,-t,m.cyan);
      if(t===43||t===90) {
        const tex=labelTexture(names[level],'NEXORA  /  FIELD ACCESS',level===0?'#48dfff':'#ce75ff');
        const sign=new THREE.Mesh(new THREE.PlaneGeometry(3.8,1.42),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
        sign.position.set(0,6.7,-t+.3);root.add(sign);
      }
    }
    // Damaged service conduits and warning paint along the edges of the spine.
    for(const t of [22,45,68,92])for(const side of [-1,1]) {
      box(root,.38,.06,1.8,side*5.55,.035,-t,m.amber);
      for(let i=0;i<3;i++)box(root,.25,.04,.12,side*5.05,.035,-t+i*.45,m.white);
    }
    const station=labelTexture('ECHO / 09','DIGITAL SERVICE ANNEX','#ce75ff');
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(3,1.13),new THREE.MeshBasicMaterial({map:station,side:THREE.DoubleSide}));
    sign.position.set(-13,3,-63);root.add(sign);
    for(const t of [58,67]) {
      box(root,.18,3,.18,-20,1.5,-t,m.violet);
      box(root,.18,3,.18,-15,1.5,-t,m.violet);
    }
    if(level===1) {
      for(let t=27;t<105;t+=7)for(const side of [-1,1]) {
        const shard=new THREE.Mesh(new THREE.OctahedronGeometry(1),m.violet);
        shard.scale.set(.35,1.3,.5);shard.position.set(side*(7.2+(t%3)),1.5+(t%4),-t);root.add(shard);
      }
    }
    if(level>=2) {
      for(let t=0;t<124;t+=8) {
        for(const side of [-1,1]) {
          const x=t>=40&&t<88?46:13;
          box(root,.8,15,8,side*x,1,-t-4,m.dark);
          box(root,.92,11,.22,side*(x-.05),1,-t,level===2?m.amber:m.violet);
        }
        box(root,27,.6,8,0,9.1,-t-4,m.dark);
        box(root,9,.07,.24,0,8.74,-t,level===2?m.amber:m.violet);
      }
      for(const t of [108,112,118]) {
        const ring=new THREE.Mesh(new THREE.TorusGeometry(5.4,.16,8,64),level===2?m.amber:m.violet);
        ring.position.set(0,5.5,-t);root.add(ring);
      }
      const orb=new THREE.Mesh(new THREE.IcosahedronGeometry(1.6,2),level===2?m.amber:m.violet);
      orb.position.set(0,7,-120);root.add(orb);
    }
  }
  makeScanMarkers() {
    const geo=new THREE.TorusGeometry(.82,.035,6,32);
    for(const o of [...this.fragments,...this.nodes,this.terminal,this.log,this.echo]) {
      const marker=new THREE.Mesh(geo,this.m.cyan);
      marker.rotation.x=Math.PI/2;marker.position.set(o.x,.22,-o.t);marker.visible=false;
      this.root.add(marker);this.scanMarkers.push({marker,object:o});
    }
  }
  makeFragment(x,t,layer,secret=false) {
    const g=new THREE.Group();this.root.add(g);g.position.set(x,0,-t);
    const o=new THREE.Mesh(new THREE.OctahedronGeometry(.43),this.m.cyan);o.position.y=1.15;g.add(o);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.56,.025,6,24),this.m.cyan);ring.rotation.x=Math.PI/2;ring.position.y=.12;g.add(ring);
    return {g,mesh:o,ring,x,t,layer,secret};
  }
  makeNode(x,t,layer,i) {
    const g=new THREE.Group();this.root.add(g);g.position.set(x,0,-t);
    box(g,1.15,.25,1.15,0,.13,0,this.m.steel);
    box(g,.65,1,.65,0,.65,0,this.m.dark);
    const orb=new THREE.Mesh(new THREE.OctahedronGeometry(.32),this.m.amber);orb.position.y=1.45;g.add(orb);
    const tex=labelTexture('R0'+(i+1),layer?'DIGITAL':'PHYSICAL','#ffad56');
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.6),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));
    sign.position.set(0,2.05,0);g.add(sign);
    return {g,orb,x,t,layer};
  }
  makeBeacon(x,t,layer,material) {
    const g=new THREE.Group();this.root.add(g);g.position.set(x,0,-t);
    box(g,1.3,.22,1.3,0,.11,0,this.m.steel);box(g,.75,1.05,.7,0,.66,0,this.m.dark);
    const orb=new THREE.Mesh(new THREE.TorusGeometry(.36,.07,8,24),material);orb.position.y=1.45;g.add(orb);
    return {g,x,t,layer,orb};
  }
  makeGuardian() {
    const g=new THREE.Group();this.root.add(g);
    const core=new THREE.Mesh(new THREE.IcosahedronGeometry(.52,1),this.m.violet);g.add(core);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.77,.045,8,32),this.m.cyan);g.add(ring);
    const cone=new THREE.Mesh(new THREE.ConeGeometry(1.5,3,24,1,true),new THREE.MeshBasicMaterial({color:0xee6dba,transparent:true,opacity:.09,side:THREE.DoubleSide,depthWrite:false}));
    cone.rotation.z=Math.PI;cone.position.y=-1.65;g.add(cone);
    return g;
  }
  makeAtmosphere(r) {
    const count=550, pos=new Float32Array(count*3);
    for(let i=0;i<count;i++){pos[i*3]=(r()-.5)*65;pos[i*3+1]=r()*24-7;pos[i*3+2]=20-r()*165;}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));
    this.dust=new THREE.Points(geo,new THREE.PointsMaterial({color:0x66cfff,size:.035,transparent:true,opacity:.65,depthWrite:false}));
    this.root.add(this.dust);
    const rainPos=new Float32Array(360*6);
    for(let i=0;i<360;i++){const x=(r()-.5)*48,y=r()*20,z=12-r()*145;rainPos.set([x,y,z,x-.06,y-.65,z],i*6);}
    const rg=new THREE.BufferGeometry();rg.setAttribute('position',new THREE.BufferAttribute(rainPos,3));
    this.rain=new THREE.LineSegments(rg,new THREE.LineBasicMaterial({color:0x75a9cb,transparent:true,opacity:.22,depthWrite:false}));this.root.add(this.rain);
    const pulse=new THREE.Mesh(new THREE.RingGeometry(.98,1,64),new THREE.MeshBasicMaterial({color:0x4de9ff,transparent:true,opacity:0,side:THREE.DoubleSide,depthWrite:false}));
    pulse.rotation.x=-Math.PI/2;this.root.add(pulse);this.pulse=pulse;
  }
  update(dt,run,scanning) {
    this.elapsed+=dt;const s=this.elapsed;
    this.traffic.forEach((p,i)=>{p.position.set((i%2?1:-1)*(52+i*2),5+(i%3)*2,12-((s*(i%2?3:4)+i*31)%155));});
    for(const {group,platform:p} of this.flickers) {
      const phase=(run.elapsed||0)%22;
      const close=(run.t||0)>p.t0-5&&(run.t||0)<p.t1+5;
      p.off=phase>=18&&phase<20&&!close;
      group.visible=!p.off;
    }
    for(const m of this.motion) {
      const offset=Math.sin(s*1.2)*1.15;
      m.group.position.x=offset;m.platform.x0=m.base+offset;m.platform.x1=m.base+10+offset;
    }
    for(const {marker,object} of this.scanMarkers) {
      marker.visible=scanning && Math.hypot(object.x-(run.x||0),object.t-(run.t||0))<16;
      if(marker.visible)marker.scale.setScalar(1+Math.sin(s*6)*.09);
    }
    this.layerGroups[0].visible=run.layer===0;this.layerGroups[1].visible=run.layer===1;
    this.gate.visible=run.nodes.length<LEVELS[this.level].nodes.length || run.fragments.filter(i=>i<3).length<3 || !run.district?.aligned;
    this.gateGlow.visible=this.gate.visible;
    const open=run.secrets.includes('room');this.door.visible=!open;this.doorGlow.visible=!open;
    this.fragments.forEach((f,i)=>{
      f.g.visible=!run.fragments.includes(i) && f.layer===run.layer && (f.secret?scanning||(f.x>0&&open):true);
      f.mesh.rotation.y=s*1.7;f.mesh.position.y=1.15+Math.sin(s*2+i)*.13;
    });
    this.nodes.forEach((n,i)=>{n.g.visible=true;n.orb.rotation.y=s; n.orb.scale.setScalar(run.nodes.includes(i)?1.35:1);});
    this.log.g.visible=!run.secrets.includes('log');
    for(const s of this.stationViews) {
      const active=s.kind==='align'?run.district?.aligned:run.district?.[s.kind];
      s.orb.scale.setScalar(active?1.5:1);s.halo.visible=!!active;
      s.orb.rotation.y=this.elapsed;
    }
    this.vistaViews.forEach((v,i)=>{v.g.visible=!run.secrets.includes('vista-'+VISTAS[i].id)&&run.layer===VISTAS[i].layer;});
    this.echo.g.visible=run.layer===1&&!run.secrets.includes('echo');
    this.guardian.visible=this.level>0 && run.layer===0;
    this.guardian.position.set(Math.sin(s*.75)*3.5,2.8,-53);this.guardian.rotation.y=s;
    this.dust.rotation.y=Math.sin(s*.05)*.025;
    if(this.level===0||this.level===1) {
      const a=this.rain.geometry.attributes.position;
      for(let i=0;i<a.count;i+=2){let y=a.getY(i)-dt*8;if(y< -5)y=16;a.setY(i,y);a.setY(i+1,y-.65);}a.needsUpdate=true;
      this.rain.visible=true;
    } else this.rain.visible=false;
  }
  scanAt(x,t,age) {
    this.pulse.position.set(x,.08,-t);this.pulse.scale.setScalar(Math.max(.01,age*12));
    this.pulse.material.opacity=age<1.5?Math.max(0,1-age/1.5)*.85:0;
  }
}

