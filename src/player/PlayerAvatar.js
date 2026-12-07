import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { APP } from '../config.js';

export class PlayerAvatar {
  constructor(world,player,ui){
    this.world=world;this.player=player;this.ui=ui;this.loader=new GLTFLoader();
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
    const sleeve=this.material(0x40593b),skin=this.material(0xb98d6a),seam=this.material(0x263525);
    this.fpRig.position.set(0,0,0);
    const makeArm=(x,y,z,rot)=>{
      const g=new THREE.Group();g.position.set(x,y,z);g.rotation.z=rot;this.fpRig.add(g);
      const upper=this.mesh(new THREE.CapsuleGeometry(.052,.26,3,8),sleeve,g,[0,-.02,0]);upper.rotation.z=.18;
      this.mesh(new THREE.CylinderGeometry(.053,.053,.06,10),seam,g,[0,-.205,0]);
      const hand=this.mesh(new THREE.SphereGeometry(.048,10,8),skin,g,[0,-.275,-.05]);hand.scale.set(1,.82,1.12);
      return g;
    };
    this.fpLeftArm=makeArm(-.235,-.32,-.46,.20);
    this.fpRightArm=makeArm(.235,-.32,-.46,-.20);
    this.fpWeaponMount=new THREE.Group();this.fpWeaponMount.position.set(.055,-.365,-.72);this.fpWeaponMount.rotation.set(0,0,0);this.fpRig.add(this.fpWeaponMount);
    this.fpBlueprint=this.makeBlueprint();this.fpBlueprint.position.set(0,-.34,-.78);this.fpBlueprint.rotation.set(.02,0,0);this.fpBlueprint.scale.setScalar(1.48);this.fpRig.add(this.fpBlueprint);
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
      const first=this.fitItem(gltf.scene,.68);
      // In the supplied GLB the barrel/muzzle is on local -Z; keep the model unflipped so it points away from the camera.
      first.rotation.set(0,0,0);first.position.set(0,.015,0);
      this.fpWeaponMount.add(first);
      this.muzzle=new THREE.Object3D();this.muzzle.position.set(0,0,-.34);first.add(this.muzzle);
    }catch(error){console.warn('User Vintar asset unavailable:',error);}
    try{
      const blueprintModel=await this.world.getModel('chertesh'); // uses the exact same texture/material path as the spawned prop
      const first=this.fitItem(blueprintModel,.48);
      first.position.set(0,0,0);first.rotation.set(.1,.05,-.04);
      this.fpBlueprint.add(first);
    }catch(error){console.warn('Blueprint model unavailable; using simple in-game blueprint.',error);this.addFallbackBlueprint(this.fpBlueprint);}
    this.syncHeldVisibility();this.heldItemsLoading=false;
  }
  syncHeldVisibility(){
    this.fpWeaponMount.visible=this.visible&&this.weaponVisible;
    this.fpBlueprint.visible=this.visible&&this.blueprintVisible&&!this.weaponVisible;
    // Arms remain visible in the default empty-hands mode and support either held item.
    const weapon=this.weaponVisible,blueprint=this.blueprintVisible&&!weapon;
    if(this.fpLeftArm&&this.fpRightArm){
      // In weapon mode each forearm ends at a separate grip point on the rifle.
      // Arm-end hand meshes, rather than separate floating hand props, are aligned to the held item's two grip points.
      this.fpLeftArm.position.set(weapon?.09:blueprint?-.305:-.205,weapon?-.265:blueprint?-.267:-.32,weapon?-.82:blueprint?-.50:-.46);
      this.fpRightArm.position.set(weapon?-.01:blueprint?.305:.205,weapon?-.265:blueprint?-.267:-.32,weapon?-.55:blueprint?-.50:-.46);
      this.fpLeftArm.rotation.x=weapon?.86:blueprint?1.02:0;
      this.fpRightArm.rotation.x=weapon?.86:blueprint?1.02:0;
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
  update(dt,player,move){
    if(!this.visible)return;
    this.root.position.copy(player.position);this.root.rotation.y=player.yaw+Math.PI;
    const moving=Math.min(1,Math.abs(move.x)+Math.abs(move.z));
    const swing=moving*Math.sin(performance.now()*.009)*(move.sprint?.78:.38);
    if(this.leftLeg)this.leftLeg.rotation.x=swing;
    if(this.rightLeg)this.rightLeg.rotation.x=-swing;
    if(this.leftArm)this.leftArm.rotation.x=-swing*.65;
    if(this.rightArm)this.rightArm.rotation.x=swing*.65;
    if(player.sitting&&this.leftLeg&&this.rightLeg){this.leftLeg.rotation.x=-1.15;this.rightLeg.rotation.x=-1.15;}
    this.syncViewMode();
  }
}
