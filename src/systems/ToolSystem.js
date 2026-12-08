import * as THREE from 'three';

const BLUEPRINT_ACTIONS=new Set(['move','delete','duplicate','group','ungroup']);
const KEY_AXIS=new THREE.Vector3(0,1,0);

export class ToolSystem {
  constructor(world,camera,player,ui){
    this.world=world;this.camera=camera;this.player=player;this.ui=ui;this.raycaster=new THREE.Raycaster();this.center=new THREE.Vector2(0,0);
    this.mode='blueprint';this.activeBlueprintAction='move';this.groupSelection=new Set();this.selectionHelpers=new Map();
    this.held=null;this.heldMembers=[];this.heldPhysicsState=null;this.holdDistance=3.2;this.heldRotationOffset=new THREE.Vector3();this.heldVerticalOffset=0;
    this.ghost=null;this.ghosts=[];this.duplicateSource=null;this.duplicateSources=[];this.duplicateDistance=1.6;this.duplicateAxis='free';this.lastDuplicateOffset=null;this.duplicateRelative=false;
    this.lastTarget=null;this.maxCarryMass=320;this.handCarryMass=40;this.handMaxDimension=1.35;this.lastHeldPosition=null;this.noclipMode=false;this._heldBox=new THREE.Box3();this._otherBox=new THREE.Box3();
  }
  setMode(){this.mode='blueprint';this.ui?.setToolName('Чертёж');this.ui?.setNoclipState(this.noclipMode);this.ui?.setToolDockVisible(true);this.setBlueprintAction(this.activeBlueprintAction);}
  setBlueprintAction(action='move'){
    if(!BLUEPRINT_ACTIONS.has(action))return false;
    if(this.held)this.release();if(this.ghost)this.cancelDuplicate();
    if(action!=='group'&&this.groupSelection.size)this.clearGroupSelection();
    this.activeBlueprintAction=action;this.ui?.setBlueprintAction?.(action,this.groupSelection.size);
    const labels={move:'Перемещение / заморозка',delete:'Удаление',duplicate:'Дублирование',group:'Группировка',ungroup:'Отделение из группы'};
    this.ui?.setToolName(labels[action]||'Чертёж');this.ui?.toast(`Инструмент: ${labels[action]}`);return true;
  }
  toggleNoclip(){this.noclipMode=!this.noclipMode;this.ui?.setNoclipState(this.noclipMode);this.ui?.toast(this.noclipMode?'Чертёж: без коллизии':'Чертёж: коллизия включена');return this.noclipMode;}
  getTarget(maxDistance=24){
    this.camera.updateMatrixWorld(true);for(const prop of this.world.props)prop.updateMatrixWorld(true);
    this.raycaster.near=0;this.raycaster.far=maxDistance;this.raycaster.setFromCamera(this.center,this.camera);
    const candidates=this.world.props.filter(p=>p.visible!==false&&p.userData?.kind==='prop'&&!p.userData?.ghost);
    const hits=this.raycaster.intersectObjects(candidates,true);
    for(const hit of hits){if(hit.distance>maxDistance)continue;let node=hit.object;while(node&&node!==this.world.scene&&!node.userData?.kind)node=node.parent;if(node?.userData?.kind==='prop'&&!node.userData.ghost)return {root:node,hit};}
    let best=null;const point=new THREE.Vector3();
    for(const root of candidates){root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root);const intersection=this.raycaster.ray.intersectBox(box,point);if(!intersection)continue;const distance=intersection.distanceTo(this.camera.position);if(distance<=maxDistance&&(!best||distance<best.hit.distance))best={root,hit:{distance,point:intersection.clone(),object:root}};}
    return best;
  }
  getGroupMembers(root){const groupId=root?.userData?.groupId;if(!root)return [];if(!groupId)return [root];const rest=this.world.props.filter(p=>p!==root&&p.userData?.groupId===groupId);return [root,...rest];}
  handlePointerAction(){
    const target=this.getTarget();
    if(this.activeBlueprintAction==='group'){
      if(!target){this.ui?.toast('Наведись на объект, чтобы добавить его в группу');return false;}
      const id=target.root.userData.id;if(this.groupSelection.has(id)){this.groupSelection.delete(id);this.removeSelectionHelper(target.root);}else{this.groupSelection.add(id);this.addSelectionHelper(target.root);}
      this.ui?.setBlueprintAction?.(this.activeBlueprintAction,this.groupSelection.size);this.ui?.toast(`Выбрано объектов: ${this.groupSelection.size}`);return true;
    }
    if(this.activeBlueprintAction==='ungroup'){
      if(!target){this.ui?.toast('Наведись на объект из группы');return false;}
      if(!target.root.userData.groupId){this.ui?.toast('Этот объект не входит в группу');return false;}
      const groupId=target.root.userData.groupId;target.root.userData.groupId=null;const remaining=this.world.props.filter(p=>p.userData?.groupId===groupId);if(remaining.length===1)remaining[0].userData.groupId=null;this.ui?.toast('Объект отделён от группы');return true;
    }
    if(this.activeBlueprintAction==='delete'){
      if(!target){this.ui?.toast('Объект не выбран');return false;}
      this.removeTargetGroup(target.root);return true;
    }
    if(this.activeBlueprintAction==='duplicate'){
      if(this.ghost){this.confirmDuplicate();return true;}
      if(!target){this.ui?.toast('Наведись на объект для копирования');return false;}
      return this.startDuplicate(target.root);
    }
    if(this.activeBlueprintAction==='move'){
      if(this.held){this.release();return true;}
      if(!target){this.ui?.toast('Наведись на объект для перемещения');return false;}
      return this.grab('blueprint',target);
    }
    return false;
  }
  activateAtCrosshair(){return this.handlePointerAction();}
  commitGroup(){
    const selected=this.world.props.filter(p=>this.groupSelection.has(p.userData.id));
    if(selected.length<2){this.ui?.toast('Выбери минимум два объекта');return false;}
    const groupId=globalThis.crypto?.randomUUID?.()||`group_${Date.now()}_${Math.random()}`;
    selected.forEach(p=>{p.userData.groupId=groupId;this.removeSelectionHelper(p);});this.groupSelection.clear();
    this.ui?.setBlueprintAction?.(this.activeBlueprintAction,0);this.ui?.toast(`Создана группа из ${selected.length} объектов`);return groupId;
  }
  clearGroupSelection(){for(const id of this.groupSelection){const obj=this.world.props.find(p=>p.userData.id===id);if(obj)this.removeSelectionHelper(obj);}this.groupSelection.clear();this.ui?.setBlueprintAction?.(this.activeBlueprintAction,0);}
  addSelectionHelper(root){if(this.selectionHelpers.has(root))return;const helper=new THREE.BoxHelper(root,0xb7df77);helper.material.depthTest=false;helper.renderOrder=20;this.world.scene.add(helper);this.selectionHelpers.set(root,helper);}
  removeSelectionHelper(root){const helper=this.selectionHelpers.get(root);if(helper){this.world.scene.remove(helper);helper.geometry?.dispose?.();helper.material?.dispose?.();this.selectionHelpers.delete(root);}}
  removeTargetGroup(root){const members=this.getGroupMembers(root);if(this.heldMembers.some(m=>members.includes(m.object)))this.release();for(const member of members){this.groupSelection.delete(member.userData.id);this.removeSelectionHelper(member);this.world.removeProp(member);}this.ui?.toast(members.length>1?`Удалена группа (${members.length})`:'Объект удалён');}
  grab(mode='blueprint',knownTarget=null){
    if(this.held){this.release();return true;}
    const target=knownTarget||this.getTarget();if(!target){this.ui?.toast('Наведись на предмет');return false;}
    const members=mode==='blueprint'?this.getGroupMembers(target.root):[target.root];
    const data=target.root.userData,bounds=this.world.getPropBounds(target.root,new THREE.Box3()),size=bounds.getSize(new THREE.Vector3()),maxDimension=Math.max(size.x,size.y,size.z);
    const handMode=mode==='hands';
    const massLimit=handMode?this.handCarryMass:this.maxCarryMass;
    const dimensionLimit=handMode?this.handMaxDimension:5.5;
    if((Number(data.mass)||10)>massLimit||maxDimension>dimensionLimit){this.ui?.toast(handMode?'Слишком тяжёлый или крупный предмет: руками до 40 кг':'Этот объект слишком большой для чертежа');return false;}
    this.held=target.root;this.holdDistance=THREE.MathUtils.clamp(target.hit.distance,2.1,7);this.heldRotationOffset.set(0,0,0);this.heldVerticalOffset=0;
    const initialYaw=target.root.rotation.y;this.heldMembers=members.map(object=>({object,offset:object.position.clone().sub(target.root.position),rotation:object.rotation.clone(),initialYaw,physicsEnabled:!!object.userData.physicsEnabled,frozen:!!object.userData.frozen}));
    this.heldPhysicsState=this.heldMembers[0];this.lastHeldPosition=target.root.position.clone();
    for(const member of members){const d=member.userData;d.held=true;d.sleeping=false;d.velocity||=new THREE.Vector3();d.velocity.set(0,0,0);}
    this.ui?.updateToolDockState(!!data.physicsEnabled);this.ui?.setHeldState(true);this.ui?.toast(members.length>1?`Взята группа · объектов: ${members.length}`:'Объект взят · нажми ещё раз для отпускания');return true;
  }
  release(){
    if(!this.held)return;
    for(const item of this.heldMembers){const d=item.object.userData;d.held=false;const bounds=this.world.getPropBounds(item.object,new THREE.Box3());const buried=bounds.max.y<-.02;d.allowUnderGround=buried;d.physicsEnabled=buried?false:!!item.physicsEnabled;d.frozen=buried?true:!!item.frozen;d.velocity||=new THREE.Vector3();d.angularVelocity||=new THREE.Vector3();if(!d.physicsEnabled||d.frozen){d.velocity.set(0,0,0);d.angularVelocity.set(0,0,0);d.sleeping=true;}else{d.sleeping=false;d._stableTimer=0;}}
    this.held=null;this.heldMembers=[];this.heldPhysicsState=null;this.lastHeldPosition=null;this.heldRotationOffset.set(0,0,0);this.heldVerticalOffset=0;this.ui?.setHeldState(false);this.ui?.toast('Объект отпущен');
  }
  throwHeld(){
    if(!this.held){this.ui?.toast('Сначала возьми предмет');return false;}
    const direction=this.camera.getWorldDirection(new THREE.Vector3()).normalize();
    for(const item of this.heldMembers){const data=item.object.userData;data.held=false;data.physicsEnabled=true;data.frozen=false;data.sleeping=false;data.velocity||=new THREE.Vector3();data.angularVelocity||=new THREE.Vector3();data.velocity.copy(direction).multiplyScalar(2.25);data.velocity.y+=.12;data.velocity.clampLength(0,3.6);data.angularVelocity.set((Math.random()-.5)*.16,0,(Math.random()-.5)*.16);data.angularVelocity.clampLength(0,.16);}
    this.held=null;this.heldMembers=[];this.heldPhysicsState=null;this.lastHeldPosition=null;this.heldRotationOffset.set(0,0,0);this.heldVerticalOffset=0;this.ui?.setHeldState(false);this.ui?.updateToolDockState(true);return true;
  }
  togglePhysics(){
    const target=this.held||this.getTarget()?.root;if(!target){this.ui?.toast('Сначала наведи чертёж на объект');return;}
    const members=this.getGroupMembers(target),enable=!target.userData.physicsEnabled;
    for(const object of members){const d=object.userData;d.velocity||=new THREE.Vector3();d.angularVelocity||=new THREE.Vector3();d.physicsEnabled=enable;d.frozen=!enable;if(!enable){d.velocity.set(0,0,0);d.angularVelocity.set(0,0,0);d.sleeping=true;}else d.sleeping=false;const item=this.heldMembers.find(m=>m.object===object);if(item){item.physicsEnabled=enable;item.frozen=!enable;}}
    this.ui?.toast(enable?'Физика включена':'Объект заморожен');this.ui?.updateToolDockState(enable);
  }
  remove(){const target=this.getTarget();if(!target){this.ui?.toast('Объект не выбран');return;}this.removeTargetGroup(target.root);}
  startDuplicate(source=null,automatic=false){
    if(this.ghost)this.cancelDuplicate();const target=source||this.getTarget()?.root;if(!target){this.ui?.toast('Наведись на объект для копирования');return false;}
    this.duplicateSources=this.getGroupMembers(target);this.duplicateSource=target;this.duplicateDistance=this.duplicateDistance||1.6;this.duplicateAxis='free';this.duplicateRelative=!!(automatic&&this.lastDuplicateOffset);this.ghosts=[];
    const anchor=target.position;
    for(const original of this.duplicateSources){const ghost=this.makeGhost(original);ghost.position.copy(anchor).add(original.position.clone().sub(anchor));if(this.duplicateRelative&&this.lastDuplicateOffset)ghost.position.add(this.lastDuplicateOffset);this.world.scene.add(ghost);this.ghosts.push(ghost);}
    this.ghost=this.ghosts[0]||null;this.ui?.setDuplicateControls(true);this.ui?.setDuplicateDistance(this.duplicateDistance);this.ui?.toast(automatic?'Копия создана. Можно ставить следующую':'Выбери положение копии');return true;
  }
  makeGhost(target){
    const ghost=target.clone(true);ghost.userData={...target.userData,ghost:true,kind:'ghost'};
    ghost.traverse(node=>{if(!node.isMesh)return;const ghostMat=()=>new THREE.MeshStandardMaterial({color:0x9bd65e,emissive:0x365b19,emissiveIntensity:.22,transparent:true,opacity:.34,depthWrite:false,roughness:.65,metalness:.05,side:THREE.DoubleSide});node.material=Array.isArray(node.material)?node.material.map(ghostMat):ghostMat();node.castShadow=false;node.receiveShadow=false;});return ghost;
  }
  setDuplicateAxis(axis){this.duplicateAxis=axis;this.ui?.setDuplicateAxis(axis);}
  setDuplicateDistance(value){this.duplicateDistance=THREE.MathUtils.clamp(Number(value)||1.6,.4,10);if(this.duplicateRelative&&this.lastDuplicateOffset)this.lastDuplicateOffset.normalize().multiplyScalar(this.duplicateDistance);this.ui?.setDuplicateDistance(this.duplicateDistance);}
  updateDuplicateDistance(delta){this.duplicateDistance=THREE.MathUtils.clamp(this.duplicateDistance+delta,.4,10);}
  confirmDuplicate(){
    if(!this.ghosts.length||!this.duplicateSources.length)return false;
    const source=this.duplicateSource,anchorPos=source.position.clone(),position=this.ghost.position.clone();this.lastDuplicateOffset=position.clone().sub(anchorPos);this.duplicateDistance=THREE.MathUtils.clamp(this.lastDuplicateOffset.length(),.4,10);
    const groupId=this.duplicateSources.length>1?(globalThis.crypto?.randomUUID?.()||`group_${Date.now()}`):null;const created=[];
    this.duplicateSources.forEach((original,index)=>{
      const offset=original.position.clone().sub(anchorPos),clone=original.clone(true),newPos=position.clone().add(offset);clone.position.copy(newPos);clone.rotation.copy(original.rotation);
      const data={...original.userData};delete data.ghost;delete data.held;delete data.velocity;delete data.angularVelocity;data.groupId=groupId;
      created.push(this.world.registerClone(clone,original.userData.modelKey,{...data,groupId,halfX:original.userData.halfX,halfZ:original.userData.halfZ,height:original.userData.height,label:original.userData.label}));
    });
    for(const ghost of this.ghosts)this.world.scene.remove(ghost);this.ghost=null;this.ghosts=[];
    this.startDuplicate(created[0],true);return created[0];
  }
  cancelDuplicate(){for(const ghost of this.ghosts.length?this.ghosts:[this.ghost])if(ghost)ghost.parent?.remove(ghost);this.ghost=null;this.ghosts=[];this.duplicateSource=null;this.duplicateSources=[];this.duplicateRelative=false;this.ui?.setDuplicateControls(false);}
  rotateHeld(axis='y',amount=Math.PI/12){
    if(!this.held){this.ui?.toast('Сначала возьми объект чертежом');return false;}
    if(!['x','y','z'].includes(axis))return false;
    this.heldRotationOffset[axis]=THREE.MathUtils.clamp(this.heldRotationOffset[axis]+amount,-Math.PI*4,Math.PI*4);
    this.held.updateMatrixWorld(true);this.ui?.toast('Поворот объекта');return true;
  }
  moveHeldVertically(amount=0.25){
    if(!this.held){this.ui?.toast('Сначала возьми объект чертежом');return false;}
    this.heldVerticalOffset=THREE.MathUtils.clamp(this.heldVerticalOffset+amount,-24,24);
    return true;
  }
  update(){
    if(!this.held&&!this.ghosts.length)return;
    const forward=this.camera.getWorldDirection(new THREE.Vector3());
    if(this.held){
      const target=this.camera.position.clone().addScaledVector(forward,this.holdDistance),data=this.held.userData;
      target.y=target.y-(data.height||1)*.45+this.heldVerticalOffset;target.x=THREE.MathUtils.clamp(target.x,-this.world.worldHalf+(data.halfX||.5),this.world.worldHalf-(data.halfX||.5));target.z=THREE.MathUtils.clamp(target.z,-this.world.worldHalf+(data.halfZ||.5),this.world.worldHalf-(data.halfZ||.5));
      const carryFactor=THREE.MathUtils.clamp(24/Math.max(8,data.mass||10),.35,1),previous=this.held.position.clone(),previousYaw=this.held.rotation.y;
      this.held.position.lerp(target,.48*carryFactor);
      const anchorState=this.heldMembers[0];this.held.rotation.set((anchorState?.rotation.x||0)+this.heldRotationOffset.x,this.player.yaw+this.heldRotationOffset.y,(anchorState?.rotation.z||0)+this.heldRotationOffset.z);this.held.updateMatrixWorld(true);
      const yawDelta=this.held.rotation.y-(anchorState?.initialYaw||0);
      for(const item of this.heldMembers){if(item.object===this.held)continue;item.object.position.copy(this.held.position).add(item.offset.clone().applyAxisAngle(KEY_AXIS,yawDelta));item.object.rotation.copy(item.rotation);item.object.rotation.x+=this.heldRotationOffset.x;item.object.rotation.y=item.rotation.y+yawDelta;item.object.rotation.z+=this.heldRotationOffset.z;item.object.updateMatrixWorld(true);}
      if(!this.noclipMode){const heldSet=new Set(this.heldMembers.map(m=>m.object));let blocked=false;for(const item of this.heldMembers){const heldBox=this.world.getPropBounds(item.object,this._heldBox);for(const other of this.world.props){if(heldSet.has(other)||other.userData?.ghost||other.userData?.held)continue;const otherBox=this.world.getPropBounds(other,this._otherBox);if(heldBox.intersectsBox(otherBox)){blocked=true;break;}}if(blocked)break;}if(blocked){this.held.position.copy(previous);this.held.rotation.y=previousYaw;const oldYawDelta=previousYaw-(this.heldMembers[0]?.initialYaw||0);for(const item of this.heldMembers){if(item.object===this.held)continue;item.object.position.copy(previous).add(item.offset.clone().applyAxisAngle(KEY_AXIS,oldYawDelta));item.object.rotation.copy(item.rotation);item.object.rotation.y=item.rotation.y+oldYawDelta;item.object.updateMatrixWorld(true);}this.held.updateMatrixWorld(true);}}
      this.lastHeldPosition?.copy(this.held.position);
    }
    if(this.ghosts.length&&this.duplicateSource){const sourcePos=this.duplicateSource.position;let desired;if(this.duplicateRelative&&this.lastDuplicateOffset)desired=sourcePos.clone().add(this.lastDuplicateOffset);else{desired=this.camera.position.clone().addScaledVector(forward,this.duplicateDistance);desired.y=Math.max(0,desired.y-(this.ghost.userData.height||1)*.5);}if(this.duplicateAxis==='x'){desired.y=sourcePos.y;desired.z=sourcePos.z;}if(this.duplicateAxis==='y'){desired.x=sourcePos.x;desired.z=sourcePos.z;}if(this.duplicateAxis==='z'){desired.x=sourcePos.x;desired.y=sourcePos.y;}desired.y=Math.max(0,desired.y);const delta=desired.clone().sub(this.ghost.position);this.ghost.position.lerp(desired,.45);for(let i=1;i<this.ghosts.length;i++)this.ghosts[i].position.lerp(this.ghost.position.clone().add(this.duplicateSources[i].position.clone().sub(sourcePos)),.45);}
    for(const [root,helper] of this.selectionHelpers)if(root.parent)helper.update();
  }
  handleWheel(delta){if(this.held)this.holdDistance=THREE.MathUtils.clamp(this.holdDistance-delta*.002,1.3,9);else if(this.ghosts.length){if(this.duplicateRelative&&this.lastDuplicateOffset){const length=THREE.MathUtils.clamp(this.lastDuplicateOffset.length()-delta*.004,.4,10);this.lastDuplicateOffset.normalize().multiplyScalar(length);this.duplicateDistance=length;}else this.updateDuplicateDistance(-delta*.004);}}
  getTargetInfo(){const t=this.getTarget();return t?{label:t.root.userData.label,key:t.root.userData.modelKey,physicsEnabled:t.root.userData.physicsEnabled}:null;}
}
