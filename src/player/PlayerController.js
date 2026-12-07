import * as THREE from 'three';

export class PlayerController {
  constructor(camera,world,input){
    this.camera=camera;this.world=world;this.input=input;
    this.position=new THREE.Vector3(0,0,0);this.velocityY=0;this.yaw=0;this.pitch=0;
    this.radius=.34;this.height=1.72;this.grounded=true;
    this.walkSpeed=5.2;this.runSpeed=8.1;this.crouchSpeed=2.5;this.jumpPower=6.1;this.gravity=18;
    this.active=false;this.cameraDistance=5.2;this.cameraMode='first';this.lookSensitivity=1.15;
    this.sitting=false;this.currentSeat=null;this.aiming=false;this.defaultFov=camera.fov||75;this.recoilKick=0;
    this.maxHealth=100;this.health=this.maxHealth;this.downed=false;this.fallPeakY=0;this.fallStartY=0;this.onHealthChange=null;
    this.cameraTarget=new THREE.Vector3();this.cameraDirection=new THREE.Vector3();this.updateCamera();
  }
  reset(spawn={x:0,y:0,z:12}){
    const sx=spawn.x??0,sz=spawn.z??12,requestedY=Math.max(0,spawn.y??0);
    const supportY=this.world.getGroundHeightAt(sx,sz,this.radius,requestedY+.45);
    const onSurface=Math.abs(requestedY-supportY)<=.42;
    this.position.set(sx,onSurface?supportY:requestedY,sz);
    this.velocityY=0;this.yaw=0;this.pitch=0;this.grounded=onSurface;this.height=1.72;
    this.health=this.maxHealth;this.downed=false;this.fallPeakY=this.position.y;this.fallStartY=this.position.y;this.onHealthChange?.(this.health,this.maxHealth);
    this.sitting=false;this.currentSeat=null;this.aiming=false;this.recoilKick=0;
    this.camera.fov=this.defaultFov;this.camera.updateProjectionMatrix();this.updateCamera();
  }
  setCameraDistance(distance){this.cameraDistance=THREE.MathUtils.clamp(Number(distance)||5.2,2.5,9);this.updateCamera();}
  setLookSensitivity(value){this.lookSensitivity=THREE.MathUtils.clamp(Number(value)||1,0.5,2.2);}
  setCameraMode(mode){this.cameraMode=mode==='third'?'third':'first';this.updateCamera();return this.cameraMode;}
  toggleCameraMode(){return this.setCameraMode(this.cameraMode==='first'?'third':'first');}
  setAiming(value){this.aiming=!!value;this.camera.fov=this.aiming?52:this.defaultFov;this.camera.updateProjectionMatrix();this.updateCamera();}
  applyArcadeRecoil(amount=.018){this.recoilKick=Math.min(.09,this.recoilKick+Math.max(0,amount));}
  restoreHealth(){this.health=this.maxHealth;this.downed=false;this.fallPeakY=this.position.y;this.fallStartY=this.position.y;this.onHealthChange?.(this.health,this.maxHealth);}
  applyFallDamage(distance){
    if(distance<=1.35 || this.downed)return 0;
    const damage=Math.max(1,Math.round((distance-1.35)*24));
    this.health=THREE.MathUtils.clamp(this.health-damage,0,this.maxHealth);
    this.onHealthChange?.(this.health,this.maxHealth);
    if(this.health<=0){this.downed=true;this.active=false;}
    return damage;
  }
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
    // Positive pitch points upward in this controller; recoil lifts the view.
    if(this.recoilKick>0){this.pitch+=this.recoilKick;this.recoilKick*=Math.exp(-dt*15);if(this.recoilKick<.0005)this.recoilKick=0;}
    this.pitch=THREE.MathUtils.clamp(this.pitch,-1.22,1.22);

    if(!this.sitting){
      const speed=move.crouch?this.crouchSpeed:(move.sprint?this.runSpeed:this.walkSpeed);
      const forward=this.getForward(),right=new THREE.Vector3(Math.cos(this.yaw),0,-Math.sin(this.yaw));
      const delta=new THREE.Vector3().addScaledVector(right,move.x).addScaledVector(forward,-move.z).multiplyScalar(speed*dt);
      this.tryHorizontal(delta);

      const support=this.world.getGroundHeightAt(this.position.x,this.position.z,this.radius,this.position.y+.42);
      if(this.grounded){
        if(support>=this.position.y-.34){
          this.position.y=support;
          if(this.input.consumeJump()&&!move.crouch){this.velocityY=this.jumpPower;this.grounded=false;this.fallStartY=this.position.y;this.fallPeakY=this.position.y;}
        }else{
          this.grounded=false;this.fallStartY=this.position.y;this.fallPeakY=this.position.y;this.velocityY=0;
        }
      }
      if(!this.grounded){
        this.velocityY-=this.gravity*dt;
        const nextY=this.position.y+this.velocityY*dt;
        const landing=this.world.getGroundHeightAt(this.position.x,this.position.z,this.radius,this.position.y+.04);
        this.fallPeakY=Math.max(this.fallPeakY,this.position.y);
        if(this.velocityY<=0 && nextY<=landing){
          const drop=Math.max(0,this.fallStartY-landing);
          this.position.y=landing;this.velocityY=0;this.grounded=true;
          this.applyFallDamage(drop);this.fallPeakY=landing;this.fallStartY=landing;
        }else this.position.y=nextY;
      }
      this.height=move.crouch?1.12:1.72;
    }else{this.velocityY=0;this.position.y=this.world.getGroundHeightAt(this.position.x,this.position.z,this.radius,this.position.y+.4);}
    const max=this.world.worldHalf-this.radius-.1;
    this.position.x=THREE.MathUtils.clamp(this.position.x,-max,max);this.position.z=THREE.MathUtils.clamp(this.position.z,-max,max);
    this.updateCamera();
  }
  tryHorizontal(delta){
    if(!delta.lengthSq())return;
    const tryAxis=(axis,amount)=>{
      if(!amount)return;
      const candidate=this.position.clone();candidate[axis]+=amount;
      const oldY=this.position.y;
      const stepTop=this.world.getGroundHeightAt(candidate.x,candidate.z,this.radius,oldY+.40);
      const stepped=stepTop>oldY+.025 && stepTop<=oldY+.40;
      if(stepped)candidate.y=stepTop;
      const blocker=this.world.getBlockingProp(candidate,this.radius,this.height);
      if(!blocker){this.position.copy(candidate);if(stepped){this.grounded=true;this.velocityY=0;this.fallStartY=candidate.y;this.fallPeakY=candidate.y;}return;}
      const data=blocker.userData;
      // Dynamic props can be nudged by the player; frozen props remain solid.
      if(data.physicsEnabled&&!data.frozen&&!data.held){
        data.velocity ||= new THREE.Vector3();
        const mass=Math.max(2,data.mass||10);
        data.velocity[axis]+=Math.sign(amount)*Math.min(2.8,Math.abs(amount)*95*(10/mass));
      }
    };
    tryAxis('x',delta.x);
    tryAxis('z',delta.z);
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
    const forward=this.getForward();this.position.addScaledVector(forward,-.7);this.position.y=this.world.getGroundHeightAt(this.position.x,this.position.z,this.radius,this.position.y+.5);this.updateCamera();
  }
  toggleSit(){
    if(this.sitting){this.stand();return true;}
    const seat=this.world.findNearbySeat(this.position,2.5);return seat?this.sitOn(seat):false;
  }
}
