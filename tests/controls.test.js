import test from 'node:test';
import assert from 'node:assert/strict';
import {movementInput,TouchControls} from '../src/touch.js';
import {stepMotion} from '../src/physics.js';

test('arrow keys and WASD share movement without doubling',()=>{
  assert.deepEqual(movementInput(new Set(['ArrowUp','KeyW','ArrowRight','KeyD'])),movementInput(new Set(['KeyW','KeyD'])));
  assert.deepEqual(movementInput(new Set(['ArrowDown','ArrowLeft'])),movementInput(new Set(['KeyS','KeyA'])));
  const v=movementInput(new Set(['ArrowUp','ArrowRight']));assert.ok(Math.abs(Math.hypot(v.forward,v.right)-1)<1e-9);
});
test('touch joystick preserves analog speed and direction',()=>{
  const v=movementInput(new Set(),{x:.2,y:-.4});assert.deepEqual(v,{forward:.4,right:.2});
  const b={x:0,t:0,y:0,vy:0,grounded:true};
  stepMotion(b,{...v,yaw:0},.1,[{x0:-10,x1:10,t0:-10,t1:10,y:0,layer:-1}],0,5);
  assert.ok(Math.abs(b.x-.1)<1e-9);assert.ok(Math.abs(b.t-.2)<1e-9);
});
test('touch controls track simultaneous pointers, look, actions and release',()=>{
  class Element {
    constructor(action){this.dataset={touch:action};this.listeners={};this.style={};this.classes=new Set();this.classList={add:c=>this.classes.add(c),remove:c=>this.classes.delete(c),toggle:()=>{}};}
    addEventListener(t,f){(this.listeners[t]||=[]).push(f);}
    fire(t,e={}){for(const f of this.listeners[t]||[])f({preventDefault(){},...e});}
    setPointerCapture(){} getBoundingClientRect(){return {left:0,top:0,width:100,height:100};}
  }
  const pad=new Element(),knob=new Element(),canvas=new Element(),buttons=['jump','use','switch','scan','sprint','crouch','pause','map','ping'].map(a=>new Element(a));
  pad.querySelector=()=>knob;const root=new Element();root.querySelector=()=>pad;root.querySelectorAll=s=>s==='[data-touch]'?buttons:buttons.filter(b=>b.classes.has('held'));
  globalThis.document={createElement:()=>root,body:{append(){}},documentElement:new Element()};
  globalThis.matchMedia=()=>({matches:false,addEventListener(){}});
  const actions=[],looks=[];const game={canvas,screen:'playing',save:{settings:{touch:'on'}},touchAction:a=>actions.push(a),startSlide:()=>actions.push('slide'),lookDelta:(...v)=>looks.push(v)};
  const c=new TouchControls(game);assert.equal(root.hidden,false);
  pad.fire('pointerdown',{pointerId:1,clientX:50,clientY:16});
  buttons[4].fire('pointerdown',{pointerId:2});buttons[0].fire('pointerdown',{pointerId:3});
  assert.ok(c.stick.y<-.9);assert.ok(c.held('sprint'));assert.deepEqual(actions,['jump']);
  canvas.fire('pointerdown',{pointerType:'touch',pointerId:4,clientX:100,clientY:100});
  canvas.fire('pointermove',{pointerId:4,clientX:120,clientY:95});assert.deepEqual(looks,[[20,-5,true]]);
  buttons[4].fire('pointerup',{pointerId:2});assert.equal(c.held('sprint'),false);
  c.setVisible(false);assert.deepEqual(c.stick,{x:0,y:0});assert.equal(root.hidden,true);assert.equal(c.held('jump'),false);
  delete globalThis.document;delete globalThis.matchMedia;
});
