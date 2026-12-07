export class InputController {
  constructor(canvas, ui) {
    this.canvas=canvas; this.ui=ui; this.keys=new Set();
    this.moveX=0; this.moveZ=0; this.lookDX=0; this.lookDY=0;
    this.jumpQueued=false; this.crouch=false; this.sprint=false;
    this.enabled=false; this.pointerLocked=false; this.joyPointer=null;
    this.lookPointer=null; this.lookLast=null;
    this.onMenu=null; this.onPause=null; this.onUse=null; this.onConfirm=null;
    this.onFireStart=null; this.onFireStop=null; this.onAim=null; this.onReload=null; this.onEquipWeapon=null; this.onBlueprint=null;
    this.onCancel=null; this.onAxis=null; this.onSit=null;
    this.bind();
  }
  bind(){
    window.addEventListener('keydown',e=>{
      const code=e.code||'';
      const typing=e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
      if(typing)return;
      if(this.enabled && ['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight','KeyC'].includes(code))e.preventDefault();
      if(code)this.keys.add(code);
      if(!this.enabled)return;
      if(code==='Space'&&!e.repeat)this.jumpQueued=true;
      if(code==='KeyI'&&!e.repeat)this.onMenu?.();
      if(code==='Escape'&&!e.repeat)this.onPause?.();
      if(code==='KeyE'&&!e.repeat)this.onUse?.();
      if(code==='KeyF'&&!e.repeat)this.onSit?.();
      if(code==='KeyV'&&!e.repeat)this.onCameraToggle?.();
      if(code==='KeyR'&&!e.repeat)this.onReload?.();
      if(code==='Digit2'&&!e.repeat)this.onEquipWeapon?.();
      if(code==='Digit1'&&!e.repeat)this.onBlueprint?.();
      if(code==='Enter'&&!e.repeat)this.onConfirm?.();
      if(code==='Backspace'&&!e.repeat)this.onCancel?.();
      if(['KeyX','KeyY','KeyZ'].includes(code)&&!e.repeat)this.onAxis?.(code.slice(-1).toLowerCase());
    });
    window.addEventListener('keyup',e=>this.keys.delete(e.code||''));
    window.addEventListener('blur',()=>{this.keys.clear();this.pointerLocked=false;this.crouch=false;this.sprint=false;this.moveX=this.moveZ=0;this.onFireStop?.();this.onAim?.(false);});
    document.addEventListener('pointerlockchange',()=>{this.pointerLocked=document.pointerLockElement===this.canvas;});
    const surface=document.getElementById('game-screen')||this.canvas;
    surface.addEventListener('click',e=>{
      if(!this.enabled||this.isTouchDevice()||this.pointerLocked||!this.ui?.isGameActive())return;
      if(e.target.closest('button,input,select,.overlay-panel,.modal-backdrop,.tool-dock,.dup-controls'))return;
      this.canvas.requestPointerLock?.();
    });
    window.addEventListener('mousemove',e=>{
      if(!this.enabled||!this.ui?.isGameActive())return;
      if(this.pointerLocked){this.lookDX+=e.movementX;this.lookDY+=e.movementY;}
    });
    this.bindJoystick(); this.bindTouchLook();
    this.bindHoldButton('mobile-crouch',v=>{this.crouch=v;});
    this.bindHoldButton('mobile-run',v=>{this.sprint=v;});
    this.byId('mobile-jump')?.addEventListener('pointerdown',e=>{e.preventDefault();this.jumpQueued=true;});
    const fire=this.byId('mobile-fire');
    if(fire){fire.addEventListener('pointerdown',e=>{e.preventDefault();fire.setPointerCapture?.(e.pointerId);this.onFireStart?.();fire.classList.add('active');});['pointerup','pointercancel','lostpointercapture'].forEach(t=>fire.addEventListener(t,()=>{this.onFireStop?.();fire.classList.remove('active');}));}
    const aim=this.byId('mobile-aim');
    if(aim){aim.addEventListener('pointerdown',e=>{e.preventDefault();aim.setPointerCapture?.(e.pointerId);this.onAim?.(true);aim.classList.add('active');});['pointerup','pointercancel','lostpointercapture'].forEach(t=>aim.addEventListener(t,()=>{this.onAim?.(false);aim.classList.remove('active');}));}
    this.byId('mobile-reload')?.addEventListener('pointerdown',e=>{e.preventDefault();this.onReload?.();});
    this.byId('mobile-sit')?.addEventListener('pointerdown',e=>{e.preventDefault();this.onSit?.();});
  }
  byId(id){return document.getElementById(id);}
  bindHoldButton(id,callback){
    const button=this.byId(id); if(!button)return;
    button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture?.(e.pointerId);callback(true);button.classList.add('active');});
    ['pointerup','pointercancel','pointerleave','lostpointercapture'].forEach(type=>button.addEventListener(type,()=>{callback(false);button.classList.remove('active');}));
  }
  bindJoystick(){
    const stick=this.byId('joystick'),knob=this.byId('joy-knob');if(!stick||!knob)return;
    const update=e=>{
      const r=stick.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
      let dx=e.clientX-cx,dy=e.clientY-cy;const max=Math.max(1,r.width*.34),len=Math.hypot(dx,dy);
      if(len>max){dx=dx/len*max;dy=dy/len*max;}
      knob.style.transform=`translate(${dx}px,${dy}px)`;
      this.moveX=Math.max(-1,Math.min(1,dx/max));this.moveZ=Math.max(-1,Math.min(1,dy/max));
    };
    stick.addEventListener('pointerdown',e=>{e.preventDefault();this.joyPointer=e.pointerId;stick.setPointerCapture(e.pointerId);update(e);});
    stick.addEventListener('pointermove',e=>{if(e.pointerId===this.joyPointer)update(e);});
    const reset=e=>{if(e.pointerId!==this.joyPointer)return;this.joyPointer=null;this.moveX=this.moveZ=0;knob.style.transform='translate(0,0)';};
    stick.addEventListener('pointerup',reset);stick.addEventListener('pointercancel',reset);stick.addEventListener('lostpointercapture',reset);
  }
  bindTouchLook(){
    const zone=this.byId('touch-look');if(!zone)return;
    zone.addEventListener('pointerdown',e=>{
      if(!this.enabled||!this.ui?.isGameActive()||e.pointerType==='mouse')return;
      e.preventDefault();this.lookPointer=e.pointerId;this.lookLast={x:e.clientX,y:e.clientY};zone.setPointerCapture(e.pointerId);
    });
    zone.addEventListener('pointermove',e=>{
      if(e.pointerId!==this.lookPointer||!this.lookLast)return;e.preventDefault();
      this.lookDX+=e.clientX-this.lookLast.x;this.lookDY+=e.clientY-this.lookLast.y;this.lookLast={x:e.clientX,y:e.clientY};
    });
    const end=e=>{if(e.pointerId===this.lookPointer){this.lookPointer=null;this.lookLast=null;}};
    zone.addEventListener('pointerup',end);zone.addEventListener('pointercancel',end);
  }
  consumeLook(){const out={x:this.lookDX,y:this.lookDY};this.lookDX=this.lookDY=0;return out;}
  consumeJump(){const value=this.jumpQueued;this.jumpQueued=false;return value;}
  getMovement(){
    const x=(this.keys.has('KeyD')?1:0)-(this.keys.has('KeyA')?1:0)+this.moveX;
    const z=(this.keys.has('KeyS')?1:0)-(this.keys.has('KeyW')?1:0)+this.moveZ;
    const len=Math.hypot(x,z);
    return {x:len>1?x/len:x,z:len>1?z/len:z,sprint:this.sprint||this.keys.has('ShiftLeft')||this.keys.has('ShiftRight'),crouch:this.crouch||this.keys.has('ControlLeft')||this.keys.has('ControlRight')||this.keys.has('KeyC')};
  }
  setEnabled(value){
    this.enabled=!!value;
    if(!this.enabled){if(document.pointerLockElement)document.exitPointerLock?.();this.clear();return;}
    try{this.canvas?.focus({preventScroll:true});}catch{try{this.canvas?.focus();}catch{}}
  }
  isTouchDevice(){return matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;}
  clear(){this.keys.clear();this.moveX=this.moveZ=0;this.crouch=this.sprint=false;this.jumpQueued=false;this.onFireStop?.();this.onAim?.(false);}
}
