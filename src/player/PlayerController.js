import * as THREE from 'three';

export class PlayerController {
  constructor(camera,world,input){
    this.camera=camera;this.world=world;this.input=input;
    this.position=new THREE.Vector3(0,0,0);this.velocityY=0;this.yaw=0;this.pitch=0;
    this.radius=.34;this.height=1.72;this.grounded=true;
    this.walkSpeed=5.2;this.runSpeed=8.1;this.crouchSpeed=2.5;this.jumpPower=6.1;this.gravity=18;
    this.active=false;this.cameraDistance=5.2;this.cameraMode='first';this.lookSensitivity=1.15;
    this.sitting=false;this.currentSeat=null;this.aiming=false;this.defaultFov=camera.fov||75;this.recoilKick=0;
    this.cameraTarget=new THREE.Vector3();this.cameraDirection=new THREE.Vector3();this.updateCamera();
  }
  reset(spawn={x:0,y:0,z:12}){
    this.position.set(spawn.x??0,spawn.y??0,spawn.z??12);
    this.velocityY=0;this.yaw=0;this.pitch=0;this.grounded=true;this.height=1.72;
    this.sitting=false;this.currentSeat=null;this.aiming=false;this.recoilKick=0;
    this.camera.fov=this.defaultFov;this.camera.updateProjectionMatrix();this.updateCamera();
  }
  setCameraDistance(distance){this.cameraDistance=THREE.MathUtils.clamp(Number(distance)||5.2,2.5,9);this.updateCamera();}
  setLookSensitivity(value){this.lookSensitivity=THREE.MathUtils.clamp(Number(value)||1,0.5,2.2);}
  setCameraMode(mode){this.cameraMode=mode==='third'?'third':'first';this.updateCamera();return this.cameraMode;}
  toggleCameraMode(){return this.setCameraMode(this.cameraMode==='first'?'third':'first');}
  setAiming(value){this.aiming=!!value;this.camera.fov=this.aiming?52:this.defaultFov;this.camera.updateProjectionMatrix();this.updateCamera();}
  applyArcadeRecoil(amount=.018){this.recoilKick=Math.min(.09,this.recoilKick+Math.max(0,amount));}
  getForward(out=new THREE.Vector3()){return out.set(-Math.sin(this.yaw),0,-Math.cos(this.yaw)).normalize();}
  getViewDirection(out=new THREE.Vector3()){
    const cp=Math.cos(this.pitch);
    return out.set(-Math.sin(this.yaw)*cp,Math.sin(this.pitch),-Math.cos(this.yaw)*cp).normalize();
  }
  update(dt){
    if(!this.active)return;
    const move=this.input.getMovement();
    if(this.sitting&&(Math.abs(move.x)+Math.abs(move.z)>.1||this.input.consumeJump()))this.stand();
    const look=this.input.consumeLook();
    const sensitivity=(this.input.isTouchDevice()?.0047:.00255)*this.lookSensitivity;
    this.yaw-=look.x*sensitivity;
    this.pitch-=look.y*sensitivity;
    if(this.recoilKick>0){this.pitch-=this.recoilKick;this.recoilKick*=Math.exp(-dt*15);if(this.recoilKick<.0005)this.recoilKick=0;}
    this.pitch=THREE.MathUtils.clamp(this.pitch,-1.22,1.22);
    if(!this.sitting){
      const speed=move.crouch?this.crouchSpeed:(move.sprint?this.runSpeed:this.walkSpeed);
      const forward=this.getForward(),right=new THREE.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));
      const delta=new THREE.Vector3().addScaledVector(right,move.x).addScaledVector(forward,-move.z).multiplyScalar(speed*dt);
      this.tryHorizontal(delta);
      if(this.input.consumeJump()&&this.grounded&&!move.crouch){this.velocityY=this.jumpPower;this.grounded=false;}
      this.velocityY-=this.gravity*dt;this.position.y+=this.velocityY*dt;
      if(this.position.y<=0){this.position.y=0;this.velocityY=0;this.grounded=true;}
      this.height=move.crouch?1.12:1.72;
    }else{this.velocityY=0;this.position.y=0;}
    const max=this.world.worldHalf-this.radius-.1;
    this.position.x=THREE.MathUtils.clamp(this.position.x,-max,max);this.position.z=THREE.MathUtils.clamp(this.position.z,-max,max);
    this.updateCamera();
  }
  tryHorizontal(delta){
    if(!delta.lengthSq())return;
    const x=this.position.clone();x.x+=delta.x;if(!this.world.playerCollides(x,this.radius,this.height))this.position.x=x.x;
    const z=this.position.clone();z.z+=delta.z;if(!this.world.playerCollides(z,this.radius,this.height))this.position.z=z.z;
  }
  updateCamera(){
    const eyeHeight=this.sitting?1.28:(this.height<1.3?1.08:1.58);
    const eye=this.cameraTarget.set(this.position.x,this.position.y+eyeHeight,this.position.z);
    const dir=this.getViewDirection(this.cameraDirection);
    if(this.cameraMode==='first'){
      this.camera.position.copy(eye);
      this.camera.lookAt(eye.clone().addScaledVector(dir,12));
    }else{
      const forward=this.getForward();
      const distance=this.aiming?Math.max(2.4,this.cameraDistance*.72):this.cameraDistance;
      const desired=eye.clone().addScaledVector(forward,-distance);
      desired.y+=this.sitting?.12:.52;
      this.camera.position.copy(desired);
      const target=eye.clone().addScaledVector(dir,1.8);
      this.camera.lookAt(target);
    }
    this.camera.updateMatrixWorld();
  }
  sitOn(seat){
    if(!seat?.userData?.seat)return false;
    this.currentSeat=seat;this.sitting=true;this.position.set(seat.position.x,0,seat.position.z);
    this.yaw=seat.rotation.y;this.velocityY=0;this.updateCamera();return true;
  }
  stand(){
    if(!this.sitting)return;this.sitting=false;this.currentSeat=null;
    const forward=this.getForward();this.position.addScaledVector(forward,-.7);this.position.y=0;this.updateCamera();
  }
  toggleSit(){
    if(this.sitting){this.stand();return true;}
    const seat=this.world.findNearbySeat(this.position,2.5);return seat?this.sitOn(seat):false;
  }
}
