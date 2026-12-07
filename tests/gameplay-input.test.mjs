import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { InputController, DEFAULT_BINDINGS, shouldHandleWorldPointer } from '../src/player/InputController.js';
import { resolveMovementState, advanceStamina } from '../src/player/MovementRules.js';

class MockTarget {
  constructor(id='') { this.id=id; this.listeners={}; this.style={}; this.classes=new Set(); this.classList={
    add:(c)=>this.classes.add(c), remove:(c)=>this.classes.delete(c),
    toggle:(c,v)=>{ if(v===undefined) v=!this.classes.has(c); v?this.classes.add(c):this.classes.delete(c); return v; },
    contains:(c)=>this.classes.has(c)
  }; }
  addEventListener(type,fn){(this.listeners[type]??=[]).push(fn);}
  dispatch(type,event={}){ const e={target:this,button:0,pointerId:1,preventDefault(){},stopPropagation(){},stopImmediatePropagation(){},...event}; for(const fn of this.listeners[type]||[])fn(e); return e; }
  closest(){return null;}
  setPointerCapture(){}
  focus(){}
  getBoundingClientRect(){return {left:0,top:0,width:100,height:100};}
  requestPointerLock(){}
}

function setupInput(){
  const elements=new Map();
  for(const id of ['game-screen','joystick','joy-knob','touch-look','mobile-crouch','mobile-run','mobile-jump','mobile-fire','mobile-aim','mobile-reload','mobile-interact'])elements.set(id,new MockTarget(id));
  const doc=new MockTarget('document');doc.pointerLockElement=null;doc.exitPointerLock=()=>{};doc.getElementById=id=>elements.get(id)||null;
  const win=new MockTarget('window');
  globalThis.document=doc;globalThis.window=win;Object.defineProperty(globalThis,'navigator',{configurable:true,value:{maxTouchPoints:0}});globalThis.matchMedia=()=>({matches:false});
  const canvas=new MockTarget('canvas');
  const ui={isGameActive:()=>true,toast:()=>{}};
  const input=new InputController(canvas,ui);input.setEnabled(true);
  return {input,doc,win,elements};
}

test('interaction defaults to E while sitting remains on F',()=>{
  assert.equal(DEFAULT_BINDINGS.interact,'KeyE');
  assert.equal(DEFAULT_BINDINGS.sit,'KeyF');
});

test('keyboard E invokes interaction and F toggles sitting',()=>{
  const {input,doc}=setupInput();let uses=0,sits=0;
  input.onUse=()=>uses++;input.onSit=()=>sits++;
  doc.dispatch('keydown',{code:'KeyE'});
  doc.dispatch('keydown',{code:'KeyF'});
  assert.equal(uses,1);assert.equal(sits,1);
});

test('PC keyboard input supplies forward, strafe, jump, sprint and crouch states',()=>{
  const {input,doc}=setupInput();
  doc.dispatch('keydown',{code:'KeyW'});
  assert.equal(input.getMovement().z,-1);
  doc.dispatch('keydown',{code:'KeyD'});
  assert.ok(input.getMovement().x>0);
  doc.dispatch('keydown',{code:'ShiftLeft'});
  assert.equal(input.getMovement().sprint,true);
  doc.dispatch('keydown',{code:'ControlLeft'});
  assert.equal(input.getMovement().crouch,true);
  doc.dispatch('keydown',{code:'Space'});
  assert.equal(input.consumeJump(),true);
  doc.dispatch('keyup',{code:'KeyW'});
  assert.equal(input.getMovement().z,0);
});

test('mobile joystick updates movement and resets when released',()=>{
  const {input,elements}=setupInput();
  const stick=elements.get('joystick');
  stick.dispatch('pointerdown',{pointerId:7,clientX:84,clientY:50});
  assert.ok(input.getMovement().x>.8);
  stick.dispatch('pointerup',{pointerId:7});
  assert.equal(input.getMovement().x,0);
  assert.equal(input.getMovement().z,0);
});

test('mobile FIRE button sends one press and one release; unrelated touches are not world-fire input',()=>{
  const {input,elements}=setupInput();
  let starts=0,stops=0;input.onFireStart=()=>starts++;input.onFireStop=()=>stops++;
  const fire=elements.get('mobile-fire');
  fire.dispatch('pointerdown',{pointerId:11,pointerType:'touch'});
  assert.equal(starts,1);
  fire.dispatch('pointerup',{pointerId:11,pointerType:'touch'});
  assert.equal(stops,1);
  assert.equal(shouldHandleWorldPointer({pointerType:'touch',target:new MockTarget('world')}),false);
  assert.equal(shouldHandleWorldPointer({pointerType:'mouse',target:{closest:()=>({})}}),false);
  assert.equal(shouldHandleWorldPointer({pointerType:'mouse',target:{closest:()=>null}}),true);
});


test('mobile interaction button calls the generic use action',()=>{
  const {input,elements}=setupInput();let uses=0;input.onUse=()=>uses++;
  elements.get('mobile-interact').dispatch('pointerdown',{pointerId:31,pointerType:'touch'});
  assert.equal(uses,1);
});

test('weapon is press-to-fire only; no held-trigger auto repeat remains',async()=>{
  const source=await readFile(new URL('../src/systems/WeaponSystem.js',import.meta.url),'utf8');
  assert.match(source,/if\(!this\.triggerHeld\)return;|if\(this\.triggerHeld\)return;/);
  assert.doesNotMatch(source,/else if\(this\.triggerHeld&&this\.cooldown<=0\)\{this\.shoot\(\);\}/);
});

test('game HUD controls are round and scope mask leaves only a transparent centre',async()=>{
  const css=await readFile(new URL('../styles.css',import.meta.url),'utf8');
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  assert.match(css,/\.round-control\{[^}]*border-radius:50%/s);
  assert.match(css,/\.aim-overlay\{[^}]*mask-image:radial-gradient/s);
  for(const id of ['mobile-run','mobile-crouch','mobile-jump','mobile-fire','mobile-aim','mobile-reload']){
    assert.match(html,new RegExp(`id="${id}"[^>]*round-control`));
  }
});


test('shared movement rules provide walk, sprint, crouch and stamina drain/regen',()=>{
  assert.equal(resolveMovementState({x:0,z:-1},100).speed,5.2);
  const running=resolveMovementState({x:0,z:-1,sprint:true},100);
  assert.equal(running.speed,8.1);assert.equal(running.sprinting,true);
  const crouched=resolveMovementState({x:0,z:-1,sprint:true,crouch:true},100);
  assert.equal(crouched.speed,2.5);assert.equal(crouched.sprinting,false);
  assert.equal(resolveMovementState({x:0,z:0,sprint:true},100).sprinting,false);
  assert.equal(advanceStamina(100,100,true,1,30,22),70);
  assert.equal(advanceStamina(70,100,false,1,30,22),92);
});

test('FPS is placed in the upper-left and weapon selection has a bounded upper drawer',async()=>{
  const css=await readFile(new URL('../styles.css',import.meta.url),'utf8');
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  const config=await readFile(new URL('../src/config.js',import.meta.url),'utf8');
  assert.match(css,/#fps-readout\{top:7px!important;left:8px!important/s);
  assert.match(css,/\.weapon-inventory-list\{[^}]*max-height:min\(62vh,430px\)/s);
  assert.match(config,/showFPS: true/);
  assert.match(html,/id="open-spawn-btn"[^>]*round-control/);
});

test('first-person arms hide when empty and depth-test while equipped',async()=>{
  const source=await readFile(new URL('../src/player/PlayerAvatar.js',import.meta.url),'utf8');
  assert.match(source,/const showArms=this\.visible&&\(weapon\|\|blueprint\)/);
  assert.match(source,/CylinderGeometry\(\.132,\.142/);
  assert.match(source,/mat\.depthTest=true;mat\.depthWrite=true/);
  assert.match(source,/o\.renderOrder=0/);
  assert.doesNotMatch(source,/renderOrder=100[01]/);
});

test('mobile run/crouch hold buttons and jump button respond independently',()=>{
  const {input,doc,elements}=setupInput();
  const run=elements.get('mobile-run'),crouch=elements.get('mobile-crouch'),jump=elements.get('mobile-jump');
  run.dispatch('pointerdown',{pointerId:21,pointerType:'touch'});
  assert.equal(input.getMovement().sprint,true);
  run.dispatch('pointerup',{pointerId:21,pointerType:'touch'});
  assert.equal(input.getMovement().sprint,false);
  crouch.dispatch('pointerdown',{pointerId:22,pointerType:'touch'});
  assert.equal(input.getMovement().crouch,true);
  crouch.dispatch('pointerup',{pointerId:22,pointerType:'touch'});
  assert.equal(input.getMovement().crouch,false);
  jump.dispatch('pointerdown',{pointerId:23,pointerType:'touch'});
  assert.equal(input.consumeJump(),true);
});


test('toggle crouch stays active after key or touch release and toggles off on second press',()=>{
  const {input,doc,elements}=setupInput();
  input.setCrouchToggle(true);
  doc.dispatch('keydown',{code:'ControlLeft'});
  assert.equal(input.getMovement().crouch,true);
  doc.dispatch('keyup',{code:'ControlLeft'});
  assert.equal(input.getMovement().crouch,true);
  doc.dispatch('keydown',{code:'ControlLeft'});
  assert.equal(input.getMovement().crouch,false);
  const button=elements.get('mobile-crouch');
  button.dispatch('pointerdown',{pointerId:88,pointerType:'touch'});
  assert.equal(input.getMovement().crouch,true);
  button.dispatch('pointerup',{pointerId:88,pointerType:'touch'});
  assert.equal(input.getMovement().crouch,true);
  button.dispatch('pointerdown',{pointerId:89,pointerType:'touch'});
  assert.equal(input.getMovement().crouch,false);
});
