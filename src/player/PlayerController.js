import * as THREE from 'three';

export class PlayerController {
  constructor(camera, world, input) {
    this.camera = camera; this.world = world; this.input = input;
    this.position = new THREE.Vector3(0,0,6);
    this.velocityY = 0; this.yaw = 0; this.pitch = 0;
    this.radius = .34; this.height = 1.72; this.eyeHeight = 1.58;
    this.grounded = true; this.walkSpeed = 5.2; this.runSpeed = 8.1; this.crouchSpeed = 2.5;
    this.jumpPower = 6.1; this.gravity = 18; this.active = false;
    this.camera.rotation.order = 'YXZ';
  }
  reset() { this.position.set(0,0,6); this.velocityY=0; this.yaw=0; this.pitch=0; this.grounded=true; this.updateCamera(); }
  update(dt) {
    if (!this.active) return;
    const look=this.input.consumeLook();
    const sens = this.input.isTouchDevice() ? .0044 : .0022;
    this.yaw -= look.x*sens;
    this.pitch -= look.y*sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.42, 1.42);
    const move=this.input.getMovement();
    const speed = move.crouch ? this.crouchSpeed : (move.sprint ? this.runSpeed : this.walkSpeed);
    const forward = new THREE.Vector3(-Math.sin(this.yaw),0,-Math.cos(this.yaw));
    const right = new THREE.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));
    const delta = new THREE.Vector3().addScaledVector(right,move.x).addScaledVector(forward,-move.z).multiplyScalar(speed*dt);
    this.tryHorizontal(delta);
    if (this.input.consumeJump() && this.grounded && !move.crouch) { this.velocityY=this.jumpPower; this.grounded=false; }
    this.velocityY -= this.gravity*dt;
    this.position.y += this.velocityY*dt;
    if (this.position.y <= 0) { this.position.y=0; this.velocityY=0; this.grounded=true; }
    const max = this.world.worldHalf - this.radius - .1;
    this.position.x=THREE.MathUtils.clamp(this.position.x,-max,max);
    this.position.z=THREE.MathUtils.clamp(this.position.z,-max,max);
    this.height=move.crouch?1.12:1.72; this.eyeHeight=move.crouch?1.02:1.58;
    this.updateCamera();
  }
  tryHorizontal(delta) {
    if (!delta.lengthSq()) return;
    const tryX=this.position.clone(); tryX.x+=delta.x;
    if (!this.world.playerCollides(tryX,this.radius,this.height)) this.position.x=tryX.x;
    const tryZ=this.position.clone(); tryZ.z+=delta.z;
    if (!this.world.playerCollides(tryZ,this.radius,this.height)) this.position.z=tryZ.z;
  }
  updateCamera() { this.camera.position.set(this.position.x,this.position.y+this.eyeHeight,this.position.z); this.camera.rotation.set(this.pitch,this.yaw,0,'YXZ'); }
  getForward(out=new THREE.Vector3()) { return this.camera.getWorldDirection(out); }
}
