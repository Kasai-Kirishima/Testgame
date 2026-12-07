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
    // Arms are built as continuous sleeves from the lower screen edge to the item grip.
    // The elbow ends remain below the camera frame so no detached sleeve caps are visible.
    const sleeve=this.material(0x53634a),skin=this.material(0xb58a70),cuff=this.material(0x34412f);
    this.fpRig.position.set(0,0,0);
    const makeArm=(name)=>{
      const group=new THREE.Group();group.name=name;this.fpRig.add(group);
      const forearm=new THREE.Mesh(new THREE.CylinderGeometry(.082,.108,1,14,1,false),sleeve);
      forearm.castShadow=true;forearm.receiveShadow=true;group.add(forearm);
      const wristCuff=new THREE.Mesh(new THREE.CylinderGeometry(.083,.083,.06,14),cuff);group.add(wristCuff);
      const hand=new THREE.Mesh(new THREE.SphereGeometry(.078,14,10),skin);hand.scale.set(1,.82,1.22);hand.castShadow=true;group.add(hand);
      const thumb=new THREE.Mesh(new THREE.CapsuleGeometry(.019,.058,3,7),skin);thumb.position.set(.038,-.005,-.018);thumb.rotation.z=-.72;group.add(thumb);
      group.userData.parts={forearm,wristCuff,hand,thumb};
      return group;
    };
    this.fpLeftArm=makeArm('LeftForearm');
    this.fpRightArm=makeArm('RightForearm');
    this.fpWeaponMount=new THREE.Group();
    this.fpWeaponMount.name='VintarMount';
    this.fpWeaponMount.position.set(.065,-.335,-.66);
    this.fpRig.add(this.fpWeaponMount);
    this.fpBlueprint=new THREE.Group();this.fpBlueprint.name='BlueprintMount';
    this.fpBlueprint.position.set(0,-.355,-.69);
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
    item.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=true;}});
    return item;
  }
  async loadHeldItems(){
    if(this.heldItemsLoading)return;this.heldItemsLoading=true;
    try{
      const gltf=await this.loader.loadAsync(`${APP.assetRoot}models/vintar.glb`);
      const first=this.fitItem(gltf.scene,.78);
      // In the supplied GLB the barrel/muzzle is on local -Z; keep the model unflipped so it points away from the camera.
      first.rotation.set(0,0,0);first.position.set(0,0,0);
      this.fpWeaponMount.add(first);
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
        this.placeArm(this.fpLeftArm,[-.54,-1.16,-.28],[-.145,-.355,-.665]);
        this.placeArm(this.fpRightArm,[.54,-1.16,-.28],[.17,-.365,-.625]);
      }else if(blueprint){
        // Palms touch the two side edges of the blueprint instead of pulling it apart.
        this.placeArm(this.fpLeftArm,[-.56,-1.16,-.28],[-.305,-.37,-.72]);
        this.placeArm(this.fpRightArm,[.56,-1.16,-.28],[.305,-.37,-.72]);
      }else{
        // Relaxed fists in the lower foreground while no item is equipped.
        this.placeArm(this.fpLeftArm,[-.56,-1.16,-.28],[-.245,-.49,-.72]);
        this.placeArm(this.fpRightArm,[.56,-1.16,-.28],[.245,-.49,-.72]);
      }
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
