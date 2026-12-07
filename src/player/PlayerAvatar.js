import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { APP } from '../config.js';

export class PlayerAvatar {
  constructor(world,player,ui){
    this.world=world;this.player=player;this.ui=ui;this.loader=new GLTFLoader();
    this.visible=false;this.blueprintVisible=true;this.weaponVisible=false;
    this.root=new THREE.Group();this.root.name='ZeroBrick_Player';
    this.body=new THREE.Group();this.root.add(this.body);this.world.scene.add(this.root);
    this.rightHand=null;this.weaponThird=null;this.blueprintThird=null;this.muzzle=null;
    this.fpRig=new THREE.Group();this.fpRig.name='FirstPersonHands';
    this.world.scene.add(this.player.camera);
    this.player.camera.add(this.fpRig);
    this.buildBody();this.buildFirstPersonArms();
    this.fpRig.visible=false;this.root.visible=false;
    this.loadHeldItems();
  }
  material(color,roughness=.82){return new THREE.MeshStandardMaterial({color,roughness,metalness:.04});}
  mesh(geometry,material,parent,position){const o=new THREE.Mesh(geometry,material);o.position.set(...position);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
  buildBody(){
    const jacket=this.material(0x435b3d),pants=this.material(0x303d31),boots=this.material(0x171d18),skin=this.material(0xb98d6a),belt=this.material(0x242b22);
    this.mesh(new THREE.BoxGeometry(.48,.72,.30),jacket,this.body,[0,1.23,0]);
    this.mesh(new THREE.BoxGeometry(.46,.20,.31),belt,this.body,[0,.83,0]);
    const head=this.mesh(new THREE.SphereGeometry(.19,12,10),skin,this.body,[0,1.80,0]);head.scale.set(.88,1.08,.92);
    this.mesh(new THREE.BoxGeometry(.24,.10,.23),jacket,this.body,[0,2.00,0]);
    this.leftArm=new THREE.Group();this.rightArm=new THREE.Group();this.leftLeg=new THREE.Group();this.rightLeg=new THREE.Group();
    this.body.add(this.leftArm,this.rightArm,this.leftLeg,this.rightLeg);
    this.mesh(new THREE.CapsuleGeometry(.105,.43,3,7),jacket,this.leftArm,[0,-.25,0]);
    this.mesh(new THREE.CapsuleGeometry(.105,.43,3,7),jacket,this.rightArm,[0,-.25,0]);
    this.mesh(new THREE.SphereGeometry(.105,10,8),skin,this.leftArm,[0,-.53,-.015]);
    this.mesh(new THREE.SphereGeometry(.105,10,8),skin,this.rightArm,[0,-.53,-.015]);
    this.leftArm.position.set(-.31,1.48,0);this.rightArm.position.set(.31,1.48,0);
    this.mesh(new THREE.CapsuleGeometry(.125,.50,3,7),pants,this.leftLeg,[0,-.35,0]);
    this.mesh(new THREE.CapsuleGeometry(.125,.50,3,7),pants,this.rightLeg,[0,-.35,0]);
    this.mesh(new THREE.BoxGeometry(.25,.13,.42),boots,this.leftLeg,[0,-.68,-.07]);
    this.mesh(new THREE.BoxGeometry(.25,.13,.42),boots,this.rightLeg,[0,-.68,-.07]);
    this.leftLeg.position.set(-.14,.72,0);this.rightLeg.position.set(.14,.72,0);
    this.rightHand=new THREE.Group();this.rightHand.position.set(.0,-.53,-.02);this.rightArm.add(this.rightHand);
    this.weaponThird=new THREE.Group();this.weaponThird.position.set(.02,-.08,-.10);this.weaponThird.rotation.set(0,Math.PI,0);this.rightHand.add(this.weaponThird);
    this.blueprintThird=this.makeBlueprint();this.blueprintThird.position.set(.08,-.10,-.07);this.rightHand.add(this.blueprintThird);
  }
  buildFirstPersonArms(){
    const sleeve=this.material(0x40593b),skin=this.material(0xb98d6a),seam=this.material(0x263525);
    this.fpRig.position.set(0,0,0);
    const makeArm=(x,y,z,rot)=>{
      const g=new THREE.Group();g.position.set(x,y,z);g.rotation.z=rot;this.fpRig.add(g);
      const upper=this.mesh(new THREE.CapsuleGeometry(.064,.28,3,8),sleeve,g,[0,-.02,0]);upper.rotation.z=.18;
      this.mesh(new THREE.CylinderGeometry(.065,.065,.065,10),seam,g,[0,-.205,0]);
      const hand=this.mesh(new THREE.SphereGeometry(.059,10,8),skin,g,[0,-.275,-.05]);hand.scale.set(1,.82,1.12);
      return g;
    };
    this.fpLeftArm=makeArm(-.265,-.30,-.43,.32);
    this.fpRightArm=makeArm(.265,-.30,-.40,-.30);
    this.fpWeaponMount=new THREE.Group();this.fpWeaponMount.position.set(.18,-.29,-.70);this.fpWeaponMount.rotation.set(0,0,0);this.fpRig.add(this.fpWeaponMount);
    this.fpBlueprint=this.makeBlueprint();this.fpBlueprint.position.set(-.34,-.27,-.72);this.fpBlueprint.rotation.set(.05,.12,-.10);this.fpRig.add(this.fpBlueprint);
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
    item.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=true;}});
    return item;
  }
  async loadHeldItems(){
    if(this.heldItemsLoading)return;this.heldItemsLoading=true;
    try{
      const gltf=await this.loader.loadAsync(`${APP.assetRoot}models/vintar.glb`);
      const first=this.fitItem(gltf.scene,.62),third=first.clone(true);
      first.rotation.set(0,Math.PI,0);third.rotation.set(0,0,0);
      this.fpWeaponMount.add(first);this.weaponThird.add(third);
      this.muzzle=new THREE.Object3D();this.muzzle.position.set(0,0,.34);first.add(this.muzzle);
    }catch(error){console.warn('User Vintar asset unavailable:',error);}
    try{
      const gltf=await this.loader.loadAsync(`${APP.assetRoot}models/chertesh.glb`);
      const first=this.fitItem(gltf.scene,.34),third=first.clone(true);
      first.position.set(0,0,0);first.rotation.set(.1,.05,-.12);
      third.position.set(0,0,0);third.rotation.set(Math.PI/2,0,Math.PI/2);
      this.fpBlueprint.add(first);this.blueprintThird.add(third);
    }catch(error){console.warn('Blueprint model unavailable; using simple in-game blueprint.',error);this.addFallbackBlueprint(this.fpBlueprint);this.addFallbackBlueprint(this.blueprintThird);}
    this.syncHeldVisibility();this.heldItemsLoading=false;
  }
  syncHeldVisibility(){
    const first=this.player.cameraMode==='first';
    const showWeapon=this.visible&&this.weaponVisible;
    const showBlueprint=this.visible&&this.blueprintVisible&&!this.weaponVisible;
    // Only one held-item rig is visible at a time: camera rig in 1P, body rig in 3P.
    this.fpWeaponMount.visible=first&&showWeapon;
    this.fpBlueprint.visible=first&&showBlueprint;
    this.weaponThird.visible=!first&&showWeapon;
    this.blueprintThird.visible=!first&&showBlueprint;
  }
  setVisible(value){this.visible=!!value;this.root.visible=this.visible;this.syncViewMode();}
  setBlueprintVisible(value){this.blueprintVisible=!!value;this.syncHeldVisibility();}
  setWeaponVisible(value){this.weaponVisible=!!value;this.syncHeldVisibility();}
  syncViewMode(){
    const first=this.player.cameraMode==='first';
    this.body.visible=this.visible&&!first;
    this.fpRig.visible=this.visible&&first;
    this.syncHeldVisibility();
  }
  getMuzzlePosition(out=new THREE.Vector3()){
    if(this.muzzle){this.player.camera.updateMatrixWorld(true);return this.muzzle.getWorldPosition(out);}
    return out.copy(this.player.position).add(new THREE.Vector3(0,1.35,0));
  }
  update(dt,player,move){
    if(!this.visible)return;
    this.root.position.copy(player.position);this.root.rotation.y=player.yaw+Math.PI;
    const moving=Math.min(1,Math.abs(move.x)+Math.abs(move.z));
    const swing=moving*Math.sin(performance.now()*.009)*(move.sprint?.78:.38);
    if(this.leftLeg)this.leftLeg.rotation.x=swing;
    if(this.rightLeg)this.rightLeg.rotation.x=-swing;
    if(this.leftArm)this.leftArm.rotation.x=-swing*.65;
    if(this.rightArm)this.rightArm.rotation.x=swing*.65;
    if(player.sitting){this.leftLeg.rotation.x=-1.15;this.rightLeg.rotation.x=-1.15;}
    this.syncViewMode();
  }
}
