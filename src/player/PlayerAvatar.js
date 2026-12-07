import * as THREE from 'three';

export class PlayerAvatar {
  constructor(world,player,ui){
    this.world=world;this.player=player;this.ui=ui;
    this.visible=false;this.blueprintVisible=false;this.weaponVisible=false;this.activeItem='hands';
    this.root=new THREE.Group();this.root.name='ZeroBrick_Player';
    this.body=new THREE.Group();this.root.add(this.body); // third-person body is intentionally not added to the scene
    this.rightHand=null;this.weaponThird=null;this.blueprintThird=null;this.muzzle=null;
    this.fpRig=new THREE.Group();this.fpRig.name='FirstPersonHands';
    this.world.scene.add(this.player.camera);
    this.player.camera.add(this.fpRig);
    this.buildFirstPersonArms();
    this.fpRig.visible=false;this.root.visible=false;
    this.loadHeldItems();
  }
  material(color,roughness=.82){return new THREE.MeshStandardMaterial({color,roughness,metalness:.04});}
  mesh(geometry,material,parent,position){const o=new THREE.Mesh(geometry,material);o.position.set(...position);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
  buildFirstPersonArms(){
    // Arms are built as continuous sleeves from the lower screen edge to the item grip.
    // The elbow ends remain below the camera frame so no detached sleeve caps are visible.
    const sleeve=this.material(0x66765a),skin=this.material(0xc39a7a),cuff=this.material(0x3d4a36);
    for(const mat of [sleeve,skin,cuff]){mat.depthTest=false;mat.depthWrite=false;mat.side=THREE.DoubleSide;mat.toneMapped=false;}
    this.fpRig.position.set(0,0,0);this.fpRig.frustumCulled=false;this.fpRig.renderOrder=1000;
    const makeArm=(name)=>{
      const group=new THREE.Group();group.name=name;this.fpRig.add(group);
      const forearm=new THREE.Mesh(new THREE.CylinderGeometry(.132,.142,1,16,1,false),sleeve);
      forearm.castShadow=false;forearm.receiveShadow=false;forearm.frustumCulled=false;forearm.renderOrder=1000;group.add(forearm);
      const wristCuff=new THREE.Mesh(new THREE.CylinderGeometry(.139,.139,.082,16),cuff);wristCuff.frustumCulled=false;wristCuff.renderOrder=1000;group.add(wristCuff);
      const hand=new THREE.Mesh(new THREE.SphereGeometry(.122,16,12),skin);hand.scale.set(1,.82,1.18);hand.castShadow=false;hand.frustumCulled=false;hand.renderOrder=1000;group.add(hand);
      const thumb=new THREE.Mesh(new THREE.CapsuleGeometry(.031,.075,3,7),skin);thumb.position.set(.038,-.005,-.018);thumb.rotation.z=-.72;thumb.frustumCulled=false;thumb.renderOrder=1000;group.add(thumb);
      group.userData.parts={forearm,wristCuff,hand,thumb};
      return group;
    };
    this.fpLeftArm=makeArm('LeftForearm');
    this.fpRightArm=makeArm('RightForearm');
    this.fpWeaponMount=new THREE.Group();
    this.fpWeaponMount.name='VintarMount';
    this.fpWeaponMount.position.set(.015,-.305,-.80);
    this.reloadBase={position:this.fpWeaponMount.position.clone(),rotation:this.fpWeaponMount.rotation.clone()};
    this.fpRig.add(this.fpWeaponMount);
    this.fpBlueprint=new THREE.Group();this.fpBlueprint.name='BlueprintMount';
    this.fpBlueprint.position.set(0,-.34,-.82);
    this.fpRig.add(this.fpBlueprint);
  }
  placeArm(group,elbow,wrist){
    const parts=group?.userData?.parts;if(!parts)return;
    const a=new THREE.Vector3(...elbow),b=new THREE.Vector3(...wrist),delta=b.clone().sub(a),length=delta.length();
    parts.forearm.position.copy(a).add(b).multiplyScalar(.5);
    parts.forearm.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());
    parts.forearm.scale.set(1,length,1);
    parts.wristCuff.position.copy(b).addScaledVector(delta,-.028);
    parts.wristCuff.quaternion.copy(parts.forearm.quaternion);
    parts.hand.position.copy(b);
    parts.thumb.position.copy(b).add(new THREE.Vector3(group===this.fpLeftArm ? .035 : -.035,-.005,-.018));
    parts.thumb.quaternion.copy(parts.forearm.quaternion);
  }
  makeBlueprint(){
    const g=new THREE.Group();g.name='HandheldBlueprint';return g;
  }
  addFallbackBlueprint(group){
    const paper=new THREE.Mesh(new THREE.BoxGeometry(.27,.34,.018),new THREE.MeshStandardMaterial({color:0xb8c99a,roughness:.9}));paper.castShadow=true;group.add(paper);
    const lineMat=new THREE.MeshBasicMaterial({color:0x40583d});
    for(let i=0;i<4;i++){const line=new THREE.Mesh(new THREE.BoxGeometry(.17,.006,.003),lineMat);line.position.set(0,.09-i*.055,.012);group.add(line);}
  }
  fitItem(source,maxSize=.72){
    // Scale a wrapper so the model's centring offset is scaled too. Applying the
    // offset directly to the GLTF root leaves large source offsets unscaled and
    // can place a held model below the camera (notably vintar.glb).
    const item=new THREE.Group();item.name='HeldItemFit';
    const model=source.clone(true);model.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(model);
    if(box.isEmpty())return item;
    const size=box.getSize(new THREE.Vector3());const center=box.getCenter(new THREE.Vector3());
    model.position.sub(center);item.add(model);
    const max=Math.max(size.x,size.y,size.z,.001);item.scale.setScalar(maxSize/max);
    item.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;o.frustumCulled=false;o.renderOrder=1001;o.material=Array.isArray(o.material)?o.material.map(m=>m.clone()):o.material.clone();const mats=Array.isArray(o.material)?o.material:[o.material];for(const mat of mats){mat.depthTest=false;mat.depthWrite=false;mat.toneMapped=false;if(mat.map)mat.map.colorSpace=THREE.SRGBColorSpace;}}});
    return item;
  }
  async loadHeldItems(){
    if(this.heldItemsLoading)return;this.heldItemsLoading=true;
    try{
      const weaponModel=await this.world.getModel('vintar');
      const first=this.fitItem(weaponModel,.78);
      // In the supplied GLB the barrel/muzzle is on local -Z; keep the model unflipped so it points away from the camera.
      first.rotation.set(0,0,0);first.position.set(0,0,0);
      this.fpWeaponMount.add(first);
      this.reloadBase={position:this.fpWeaponMount.position.clone(),rotation:this.fpWeaponMount.rotation.clone()};
      this.muzzle=new THREE.Object3D();this.muzzle.position.set(0,0,-.17);first.add(this.muzzle);
    }catch(error){console.warn('User Vintar asset unavailable:',error);}
    try{
      const blueprintModel=await this.world.getModel('chertesh'); // uses the exact same texture/material path as the spawned prop
      const first=this.fitItem(blueprintModel,.70);
      first.position.set(0,0,0);first.rotation.set(.05,0,0);
      this.fpBlueprint.add(first);
    }catch(error){console.warn('Blueprint model unavailable; using simple in-game blueprint.',error);this.addFallbackBlueprint(this.fpBlueprint);}
    this.syncHeldVisibility();this.heldItemsLoading=false;
  }
  syncHeldVisibility(){
    const weapon=this.weaponVisible;
    const blueprint=this.blueprintVisible&&!weapon;
    this.fpWeaponMount.visible=this.visible&&weapon;
    this.fpBlueprint.visible=this.visible&&blueprint;
    if(this.fpLeftArm&&this.fpRightArm){
      // Empty hands are visible from the start. Sleeves begin below the view so
      // there are no cut-off arm ends; wrists sit close to the camera and body.
      this.fpLeftArm.visible=this.visible;this.fpRightArm.visible=this.visible;
      if(weapon){
        // Left hand supports the forward handguard; right hand stays at the rear grip.
        this.placeArm(this.fpLeftArm,[-.46,-.93,-.44],[-.16,-.405,-.96]);
        this.placeArm(this.fpRightArm,[.46,-.93,-.44],[.16,-.395,-.68]);
        this.weaponArmAnchors={leftElbow:[-.46,-.93,-.44],leftWrist:[-.16,-.405,-.96],rightElbow:[.46,-.93,-.44],rightWrist:[.16,-.395,-.68]};
      }else if(blueprint){
        // Palms touch the two side edges of the blueprint instead of pulling it apart.
        this.placeArm(this.fpLeftArm,[-.46,-.93,-.44],[-.30,-.42,-.94]);
        this.placeArm(this.fpRightArm,[.46,-.93,-.44],[.30,-.42,-.94]);
      }else{
        // Relaxed connected hands remain in the lower foreground in the opaque first-person layer.
        this.placeArm(this.fpLeftArm,[-.44,-.94,-.42],[-.19,-.43,-.78]);
        this.placeArm(this.fpRightArm,[.44,-.94,-.42],[.19,-.43,-.78]);
      }
    }
  }


  setReloadPose(progress=0){
    if(!this.reloadBase||!this.fpWeaponMount)return;
    const t=THREE.MathUtils.clamp(Number(progress)||0,0,1);
    const phase=Math.sin(Math.PI*t);
    this.fpWeaponMount.position.copy(this.reloadBase.position).add(new THREE.Vector3(.035*phase,-.17*phase,.07*phase));
    this.fpWeaponMount.rotation.copy(this.reloadBase.rotation);
    this.fpWeaponMount.rotation.x+=.36*phase;
    this.fpWeaponMount.rotation.z-=.10*phase;
    const a=this.weaponArmAnchors;
    if(a&&this.weaponVisible){
      const wrist=[a.rightWrist[0]+.10*phase,a.rightWrist[1]-.035*phase,a.rightWrist[2]+.055*phase];
      this.placeArm(this.fpLeftArm,a.leftElbow,a.leftWrist);
      this.placeArm(this.fpRightArm,a.rightElbow,wrist);
    }
  }

  setVisible(value){this.visible=!!value;this.root.visible=false;this.syncViewMode();}
  setEmptyHands(){this.activeItem='hands';this.weaponVisible=false;this.blueprintVisible=false;this.syncHeldVisibility();}
  setBlueprintVisible(value){this.activeItem=value?'blueprint':'hands';this.blueprintVisible=!!value;this.weaponVisible=false;this.syncHeldVisibility();}
  setWeaponVisible(value){this.activeItem=value?'weapon':'hands';this.weaponVisible=!!value;this.blueprintVisible=false;this.syncHeldVisibility();}
  syncViewMode(){
    this.body.visible=false;
    this.fpRig.visible=this.visible;
    this.syncHeldVisibility();
  }

  getMuzzlePosition(out=new THREE.Vector3()){
    if(this.muzzle){this.player.camera.updateMatrixWorld(true);return this.muzzle.getWorldPosition(out);}
    return out.copy(this.player.position).add(new THREE.Vector3(0,1.35,0));
  }
  update(){ /* First-person only: no per-frame third-person rig work. */ }
}
