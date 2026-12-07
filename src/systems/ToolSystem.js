import * as THREE from 'three';

export class ToolSystem {
  constructor(world, camera, player, ui) {
    this.world=world; this.camera=camera; this.player=player; this.ui=ui;
    this.raycaster=new THREE.Raycaster(); this.center=new THREE.Vector2(0,0);
    this.mode='blueprint'; this.held=null; this.heldPhysicsState=null; this.holdDistance=3.2;
    this.ghost=null; this.duplicateSource=null; this.duplicateDistance=3.5; this.duplicateAxis='free'; this.lastDuplicateOffset=null; this.duplicateRelative=false;
    this.lastTarget=null; this.maxCarryMass=320; this.handCarryMass=40; this.handMaxDimension=1.35; this.lastHeldPosition=null; this.noclipMode=false;this._heldBox=new THREE.Box3();this._otherBox=new THREE.Box3();
  }
  setMode(){ this.mode='blueprint'; this.ui?.setToolName('Чертёж'); this.ui?.setNoclipState(this.noclipMode); this.ui?.setToolDockVisible(true); }
  toggleNoclip(){this.noclipMode=!this.noclipMode;this.ui?.setNoclipState(this.noclipMode);this.ui?.toast(this.noclipMode?'Чертёж: без коллизии':'Чертёж: коллизия включена');return this.noclipMode;}
  getTarget(maxDistance=24){
    this.camera.updateMatrixWorld(true);
    for(const prop of this.world.props)prop.updateMatrixWorld(true);
    this.raycaster.near=0;this.raycaster.far=maxDistance;
    this.raycaster.setFromCamera(this.center,this.camera);
    const candidates=this.world.props.filter(p=>p.visible!==false&&!p.userData?.ghost);
    const hits=this.raycaster.intersectObjects(candidates,true);
    for(const hit of hits){
      if(hit.distance>maxDistance)continue;
      let node=hit.object;while(node&&node!==this.world.scene&&!node.userData?.kind)node=node.parent;
      if(node?.userData?.kind==='prop'&&!node.userData.ghost)return {root:node,hit};
    }
    // Some imported props have sparse or one-sided geometry. Use their real
    // transformed bounds as a fallback so they remain selectable by the blueprint.
    let best=null;
    const point=new THREE.Vector3();
    for(const root of candidates){
      root.updateMatrixWorld(true);
      const box=new THREE.Box3().setFromObject(root);
      const intersection=this.raycaster.ray.intersectBox(box,point);
      if(!intersection)continue;
      const distance=intersection.distanceTo(this.camera.position);
      if(distance<=maxDistance&&(!best||distance<best.hit.distance)){
        best={root,hit:{distance,point:intersection.clone(),object:root}};
      }
    }
    return best;
  }
  grab(mode='blueprint'){
    if(this.held){this.release();return;}
    const target=this.getTarget();
    if(!target){this.ui?.toast('Наведись на предмет');return;}
    const data=target.root.userData;
    const bounds=this.world.getPropBounds(target.root,new THREE.Box3());
    const size=bounds.getSize(new THREE.Vector3());
    const maxDimension=Math.max(size.x,size.y,size.z);
    const handMode=mode==='hands';
    const massLimit=handMode?this.handCarryMass:this.maxCarryMass;
    const dimensionLimit=handMode?this.handMaxDimension:5.5;
    if((Number(data.mass)||10)>massLimit||maxDimension>dimensionLimit){
      this.ui?.toast(handMode?'Слишком тяжёлый или крупный предмет: руками до 40 кг':'Этот объект слишком большой для чертежа');return;
    }
    this.held=target.root; this.holdDistance=THREE.MathUtils.clamp(target.hit.distance,2.1,7);
    this.heldPhysicsState={physicsEnabled:!!data.physicsEnabled,frozen:!!data.frozen};
    this.lastHeldPosition=target.root.position.clone();
    data.held=true;data.sleeping=false;data.velocity ||= new THREE.Vector3();data.velocity.set(0,0,0);
    this.ui?.updateToolDockState(!!data.physicsEnabled);
    this.ui?.setHeldState(true);this.ui?.toast('Объект взят · Q / ПКМ — бросить · колёсико меняет расстояние');
  }
  release(){
    if(!this.held)return;
    const data=this.held.userData;data.held=false;
    const state=this.heldPhysicsState||{physicsEnabled:false,frozen:true};
    data.physicsEnabled=!!state.physicsEnabled;data.frozen=!!state.frozen;
    data.velocity ||= new THREE.Vector3();
    if(!data.physicsEnabled||data.frozen)data.velocity.set(0,0,0);
    else data.sleeping=false;
    this.held=null;this.heldPhysicsState=null;this.lastHeldPosition=null;this.ui?.setHeldState(false);this.ui?.toast('Объект отпущен');
  }
  throwHeld(){
    if(!this.held){this.ui?.toast('Сначала возьми предмет');return false;}
    const obj=this.held,data=obj.userData;
    const direction=this.camera.getWorldDirection(new THREE.Vector3()).normalize();
    data.held=false;data.physicsEnabled=true;data.frozen=false;data.sleeping=false;
    data.velocity ||= new THREE.Vector3();data.angularVelocity ||= new THREE.Vector3();
    data.velocity.copy(direction).multiplyScalar(8.2);data.velocity.y+=2.1;
    data.angularVelocity.set((Math.random()-.5)*3.2,(Math.random()-.5)*2.2,(Math.random()-.5)*3.2);
    this.held=null;this.heldPhysicsState=null;this.lastHeldPosition=null;this.ui?.setHeldState(false);
    this.ui?.updateToolDockState(true);this.ui?.toast('Предмет брошен');return true;
  }
  togglePhysics(){
    const target=this.held || this.getTarget()?.root;
    if(!target){this.ui?.toast('Сначала наведи чертёж на объект');return;}
    const d=target.userData;d.velocity ||= new THREE.Vector3();
    d.physicsEnabled=!d.physicsEnabled;d.frozen=!d.physicsEnabled;
    if(!d.physicsEnabled){d.velocity.set(0,0,0);d.angularVelocity?.set(0,0,0);d.sleeping=true;}else d.sleeping=false;
    if(this.held===target&&this.heldPhysicsState)this.heldPhysicsState={physicsEnabled:d.physicsEnabled,frozen:d.frozen};
    this.ui?.toast(d.physicsEnabled?'Физика включена':'Объект заморожен');
    this.ui?.updateToolDockState(d.physicsEnabled);
  }
  remove(){
    const target=this.getTarget(); if(!target){this.ui?.toast('Объект не выбран');return;}
    if(this.held===target.root){this.held=null;this.heldPhysicsState=null;this.ui?.setHeldState(false);}
    this.world.removeProp(target.root); this.ui?.toast('Объект удалён');
  }
  startDuplicate(source=null, automatic=false){
    if(this.ghost){this.world.scene.remove(this.ghost);this.ghost=null;}
    const target=source || this.getTarget()?.root;
    if(!target){this.ui?.toast('Наведись на объект для копирования');return;}
    this.duplicateSource=target;
    this.duplicateDistance=this.duplicateDistance||3.5;
    this.duplicateAxis='free';
    this.duplicateRelative=!!(automatic && this.lastDuplicateOffset);
    this.ghost=target.clone(true);
    this.ghost.position.copy(target.position);
    if(this.duplicateRelative)this.ghost.position.add(this.lastDuplicateOffset);
    this.ghost.userData={...target.userData,ghost:true,kind:'ghost'};
    this.ghost.traverse(node=>{
      if(!node.isMesh)return;
      const old=node.material;
      const ghostMat=(mat)=>new THREE.MeshStandardMaterial({color:0x9bd65e,emissive:0x365b19,emissiveIntensity:.22,transparent:true,opacity:.34,depthWrite:false,roughness:.65,metalness:.05,side:THREE.DoubleSide});
      node.material=Array.isArray(old)?old.map(ghostMat):ghostMat(old);
      node.castShadow=false; node.receiveShadow=false;
    });
    this.world.scene.add(this.ghost);
    this.ui?.setDuplicateControls(true); this.ui?.setDuplicateDistance(this.duplicateDistance); this.ui?.toast(automatic?'Копия создана. Можно ставить следующую':'Выбери положение копии');
    return true;
  }
  setDuplicateAxis(axis){this.duplicateAxis=axis;this.ui?.setDuplicateAxis(axis);}
  setDuplicateDistance(value){this.duplicateDistance=THREE.MathUtils.clamp(Number(value)||3.5,1,18);if(this.duplicateRelative&&this.lastDuplicateOffset){this.lastDuplicateOffset.normalize().multiplyScalar(this.duplicateDistance);}this.ui?.setDuplicateDistance(this.duplicateDistance);}
  updateDuplicateDistance(delta){this.duplicateDistance=THREE.MathUtils.clamp(this.duplicateDistance+delta,1,18);}
  confirmDuplicate(){
    if(!this.ghost || !this.duplicateSource)return;
    const source=this.duplicateSource;
    const position=this.ghost.position.clone();
    this.lastDuplicateOffset=position.clone().sub(source.position);
    this.duplicateDistance=Math.max(1,this.lastDuplicateOffset.length());
    this.world.scene.remove(this.ghost); this.ghost=null;
    const clone=source.clone(true); clone.position.copy(position); clone.rotation.copy(source.rotation);
    const key=source.userData.modelKey;
    const data={...source.userData}; delete data.ghost; delete data.held; delete data.velocity;
    clone.userData={...data,physicsEnabled:false,frozen:true,velocity:new THREE.Vector3()};
    this.world.registerClone(clone,key,{...clone.userData,halfX:source.userData.halfX,halfZ:source.userData.halfZ,height:source.userData.height,label:source.userData.label});
    this.startDuplicate(clone,true);
    return clone;
  }
  cancelDuplicate(){if(this.ghost)this.ghost.parent?.remove(this.ghost);this.ghost=null;this.duplicateSource=null;this.duplicateRelative=false;this.ui?.setDuplicateControls(false);}
  update(){
    if(!this.held&&!this.ghost)return;
    const forward=this.camera.getWorldDirection(new THREE.Vector3());
    if(this.held){
      const target=this.camera.position.clone().addScaledVector(forward,this.holdDistance);
      const data=this.held.userData;
      target.y=Math.max((data.height||1)*.48,target.y-(data.height||1)*.45);
      target.x=THREE.MathUtils.clamp(target.x,-this.world.worldHalf+(data.halfX||.5),this.world.worldHalf-(data.halfX||.5));
      target.z=THREE.MathUtils.clamp(target.z,-this.world.worldHalf+(data.halfZ||.5),this.world.worldHalf-(data.halfZ||.5));
      const carryFactor=THREE.MathUtils.clamp(24/Math.max(8,data.mass||10),.35,1);
      target.y=Math.max(-(data.bottomOffset||0)+.035,target.y);
      const previous=this.held.position.clone();
      this.held.position.lerp(target,.48*carryFactor);
      this.held.rotation.y=this.player.yaw;
      this.held.updateMatrixWorld(true);
      if(!this.noclipMode){
        const heldBox=this.world.getPropBounds(this.held,this._heldBox);
        let blocked=false;
        for(const other of this.world.props){
          if(other===this.held||other.userData?.ghost||other.userData?.held)continue;
          const otherBox=this.world.getPropBounds(other,this._otherBox);
          if(heldBox.intersectsBox(otherBox)){blocked=true;break;}
        }
        if(blocked){this.held.position.copy(previous);this.held.updateMatrixWorld(true);}
      }
      this.lastHeldPosition?.copy(this.held.position);
    }
    if(this.ghost && this.duplicateSource){
      const sourcePos=this.duplicateSource.position;
      let desired;
      if(this.duplicateRelative && this.lastDuplicateOffset) desired=sourcePos.clone().add(this.lastDuplicateOffset);
      else {
        desired=this.camera.position.clone().addScaledVector(forward,this.duplicateDistance);
        desired.y=Math.max(0,desired.y-(this.ghost.userData.height||1)*.5);
      }
      if(this.duplicateAxis==='x'){desired.y=sourcePos.y;desired.z=sourcePos.z;}
      if(this.duplicateAxis==='y'){desired.x=sourcePos.x;desired.z=sourcePos.z;}
      if(this.duplicateAxis==='z'){desired.x=sourcePos.x;desired.y=sourcePos.y;}
      desired.y=Math.max(0,desired.y);
      this.ghost.position.lerp(desired,.45);
    }
  }
  handleWheel(delta){
    if(this.held)this.holdDistance=THREE.MathUtils.clamp(this.holdDistance+delta*.002,1.3,9);
    else if(this.ghost){if(this.duplicateRelative&&this.lastDuplicateOffset){const length=THREE.MathUtils.clamp(this.lastDuplicateOffset.length()+delta*.006,1,18);this.lastDuplicateOffset.normalize().multiplyScalar(length);this.duplicateDistance=length;}else this.updateDuplicateDistance(delta*.006);}
  }
  getTargetInfo(){const t=this.getTarget();return t?{label:t.root.userData.label,key:t.root.userData.modelKey,physicsEnabled:t.root.userData.physicsEnabled}:null;}
}
