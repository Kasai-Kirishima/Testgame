export class InputController {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.keys = new Set();
    this.moveX = 0;
    this.moveZ = 0;
    this.lookDX = 0;
    this.lookDY = 0;
    this.jumpQueued = false;
    this.crouch = false;
    this.sprint = false;
    this.enabled = false;
    this.pointerLocked = false;
    this.joyPointer = null;
    this.joyOrigin = null;
    this.lookPointer = null;
    this.lookLast = null;
    this.onMenu = null;
    this.onPause = null;
    this.onUse = null;
    this.onConfirm = null;
    this.onCancel = null;
    this.onAxis = null;
    this.bind();
  }

  bind() {
    window.addEventListener('keydown', e => {
      const key = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) e.preventDefault();
      this.keys.add(key);
      if (!this.enabled) return;
      if (key === ' ' && !e.repeat) this.jumpQueued = true;
      if (key === 'i' && !e.repeat) this.onMenu?.();
      if (key === 'escape' && !e.repeat) this.onPause?.();
      if (key === 'e' && !e.repeat) this.onUse?.();
      if (key === 'enter' && !e.repeat) this.onConfirm?.();
      if (key === 'backspace' && !e.repeat) this.onCancel?.();
      if (['x','y','z'].includes(key) && !e.repeat) this.onAxis?.(key);
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.pointerLocked = false; });
    document.addEventListener('pointerlockchange', () => { this.pointerLocked = document.pointerLockElement === this.canvas; });
    const gameSurface=document.getElementById('game-screen') || this.canvas;
    gameSurface.addEventListener('click', (e) => {
      if (!this.enabled || this.isTouchDevice() || this.pointerLocked || !this.ui?.isGameActive()) return;
      if (e.target.closest('button,input,select,.overlay-panel,.modal-backdrop,.tool-dock,.dup-controls')) return;
      this.canvas.requestPointerLock?.();
    });
    window.addEventListener('mousemove', e => {
      if (!this.enabled || !this.ui?.isGameActive()) return;
      if (this.pointerLocked) {
        this.lookDX += e.movementX;
        this.lookDY += e.movementY;
      }
    });
    this.bindJoystick();
    this.bindTouchLook();
    document.getElementById('mobile-jump')?.addEventListener('pointerdown', e => { e.preventDefault(); this.jumpQueued = true; });
    const crouch = document.getElementById('mobile-crouch');
    crouch?.addEventListener('pointerdown', e => { e.preventDefault(); this.crouch = true; crouch.classList.add('active'); });
    ['pointerup','pointercancel','pointerleave'].forEach(type => crouch?.addEventListener(type, () => { this.crouch = false; crouch.classList.remove('active'); }));
    const run = document.getElementById('mobile-run');
    run?.addEventListener('pointerdown', e => { e.preventDefault(); this.sprint = true; run.classList.add('active'); });
    ['pointerup','pointercancel','pointerleave'].forEach(type => run?.addEventListener(type, () => { this.sprint = false; run.classList.remove('active'); }));
  }

  bindJoystick() {
    const stick = document.getElementById('joystick');
    const knob = document.getElementById('joy-knob');
    if (!stick || !knob) return;
    const update = e => {
      const rect = stick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const max = rect.width * .34;
      const len = Math.hypot(dx, dy);
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      this.moveX = Math.max(-1, Math.min(1, dx / max));
      this.moveZ = Math.max(-1, Math.min(1, dy / max));
    };
    stick.addEventListener('pointerdown', e => { e.preventDefault(); this.joyPointer = e.pointerId; stick.setPointerCapture(e.pointerId); update(e); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === this.joyPointer) update(e); });
    const reset = e => { if (e.pointerId !== this.joyPointer) return; this.joyPointer = null; this.moveX = 0; this.moveZ = 0; knob.style.transform = 'translate(0px,0px)'; };
    stick.addEventListener('pointerup', reset); stick.addEventListener('pointercancel', reset);
  }

  bindTouchLook() {
    const zone = document.getElementById('touch-look');
    if (!zone) return;
    zone.addEventListener('pointerdown', e => {
      if (!this.enabled || !this.ui?.isGameActive()) return;
      if (e.pointerType === 'mouse') return;
      e.preventDefault(); this.lookPointer = e.pointerId; this.lookLast = { x:e.clientX, y:e.clientY };
      zone.setPointerCapture(e.pointerId);
    });
    zone.addEventListener('pointermove', e => {
      if (e.pointerId !== this.lookPointer || !this.lookLast) return;
      e.preventDefault();
      this.lookDX += e.clientX - this.lookLast.x;
      this.lookDY += e.clientY - this.lookLast.y;
      this.lookLast = { x:e.clientX, y:e.clientY };
    });
    const end = e => { if (e.pointerId === this.lookPointer) { this.lookPointer = null; this.lookLast = null; } };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
  }

  consumeLook() { const out = { x:this.lookDX, y:this.lookDY }; this.lookDX = 0; this.lookDY = 0; return out; }
  consumeJump() { const v = this.jumpQueued; this.jumpQueued = false; return v; }
  getMovement() {
    const x = (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) - (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0) + this.moveX;
    const z = (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0) - (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) + this.moveZ;
    const len = Math.hypot(x,z);
    return { x: len > 1 ? x / len : x, z: len > 1 ? z / len : z,
      sprint: this.sprint || this.keys.has('shift'), crouch: this.crouch || this.keys.has('control') || this.keys.has('c') };
  }
  setEnabled(v) { this.enabled = v; if (!v && document.pointerLockElement) document.exitPointerLock?.(); }
  isTouchDevice() { return matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0; }
  clear() { this.keys.clear(); this.moveX = this.moveZ = 0; this.crouch = this.sprint = false; }
}
