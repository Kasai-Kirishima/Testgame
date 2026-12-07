import * as THREE from 'three';

export class ToolSystem {
  constructor(world, camera, player, ui) {
    this.world=world; this.camera=camera; this.player=player; this.ui=ui;
    this.raycaster=new THREE.Raycaster(); this.center=new THREE.Vector2(0,0);
    this.mode='blueprint'; this.held=null; this.holdDistance=3.2;
    this.ghost=null; this.duplicateSource=null; this.duplicateDistance=3.5; this.duplicateAxis='free'; this.lastDuplicateOffset=null; this.duplicateRelative=false;
    this.lastTarget=null;
  }
  setMode(mode){ this.mode=mode; this.ui?.setToolName(mode==='scanner'?'Сканер':'Чертёж'); this.ui?.setToolDockVisible(mode==='blueprint'); }
  getTarget(maxDistance=18){
    this.raycaster.setFromCamera(this.center,this.camera);
    const hits=this.raycaster.intersectObjects(this.world.props,true).filter(h=>!h.object.userData?.ghost);
    for(const hit of hits){ if(hit.distance>maxDistance) continue; let node=hit.object; while(node && !node.userData?.kind) node=node.parent; if(node?.userData?.kind==='prop') return {root:node,hit}; }
    return null;
  }
  scan(){
    const target=this.getTarget();
    if(!target){this.ui?.toast('Сканер: в центре прицела нет объекта');return null;}
    const data=target.root.userData; this.lastTarget=target.root;
    this.ui?.toast(`Обнаружено: ${data.label||data.modelKey} · дистанция ${target.hit.distance.toFixed(1)} м`);
    return target.root;
  }
  grab(){
    if(this.held){this.release();return;}
    const target=this.getTarget();
    if(!target){this.ui?.toast('Наведись на небольшой объект');return;}
    const data=target.root.userData;
    if((data.halfX||.5)>1.15 || (data.height||1)>2.1){this.ui?.toast('Этот объект слишком большой для переноски');return;}
    this.held=target.root; this.holdDistance=THREE.MathUtils.clamp(target.hit.distance,2.1,7);
    this.held.userData.held=true; this.held.userData.frozen=true; this.held.userData.physicsEnabled=false;
    this.ui?.toast('Объект взят. Колёсико меняет расстояние, E — отпустить');
  }
  release(){
    if(!this.held)return;
    this.held.userData.held=false; this.held.userData.frozen=false;
    this.held.userData.physicsEnabled=true; this.held.userData.velocity ||= new THREE.Vector3();
    this.held=null; this.ui?.toast('Объект отпущен');
  }
  togglePhysics(){
    const target=this.held || this.getTarget()?.root;
    if(!target){this.ui?.toast('Сначала наведи чертёж на объект');return;}
    const d=target.userData; d.physicsEnabled=!d.physicsEnabled; d.frozen=!d.physicsEnabled; d.velocity ||= new THREE.Vector3();
    if(!d.physicsEnabled)d.velocity.set(0,0,0);
    this.ui?.toast(d.physicsEnabled?'Физика включена':'Объект заморожен');
    this.ui?.updateToolDockState(d.physicsEnabled);
  }
  remove(){
    const target=this.getTarget(); if(!target){this.ui?.toast('Объект не выбран');return;}
    if(this.held===target.root)this.held=null;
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
  cancelDuplicate(){if(this.ghost)this.world.scene.remove(this.ghost);this.ghost=null;this.duplicateSource=null;this.duplicateRelative=false;this.ui?.setDuplicateControls(false);}
  update(){
    const forward=this.camera.getWorldDirection(new THREE.Vector3());
    if(this.held){
      const target=this.camera.position.clone().addScaledVector(forward,this.holdDistance);
      this.held.position.lerp(target,.42); this.held.position.y=Math.max(0,target.y-(this.held.userData.height||1)*.45);
      this.held.rotation.y=this.player.yaw;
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
