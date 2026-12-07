import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HUMAN_MODEL, APP } from '../config.js';

export class PlayerAvatar {
  constructor(world,player,ui){
    this.world=world;this.player=player;this.ui=ui;this.loader=new GLTFLoader();
    this.root=null;this.mixer=null;this.actions=new Map();this.activeAction=null;this.visible=false;this.modelGroundOffset=0;this.loadError=null;
    this.blueprintVisible=true;this.blueprint=null;this.weapon=null;this.muzzle=null;this.weaponVisible=false;this.load();
  }
  async load(){
    try{
      const gltf=await this.loader.loadAsync(HUMAN_MODEL.url);
      this.root=gltf.scene;this.root.name='PlayerRiggedAvatar';
      this.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=true;}});
      this.root.updateMatrixWorld(true);
      const bounds=new THREE.Box3().setFromObject(this.root);
      const height=bounds.max.y-bounds.min.y;
      if(height>0.05){const fit=1.78/height;this.root.scale.setScalar(fit);this.modelGroundOffset=-bounds.min.y*fit;}
      this.world.scene.add(this.root);
      this.root.position.set(this.player.position.x,this.player.position.y+this.modelGroundOffset,this.player.position.z);
      this.root.visible=this.visible;
      this.mixer=new THREE.AnimationMixer(this.root);
      for(const clip of gltf.animations||[]){this.actions.set(clip.name.toLowerCase(),this.mixer.clipAction(clip));}
      // The character is made visible immediately; optional held-item assets load independently.
      this.playState('idle');
      void this.attachBlueprint();
      void this.attachWeapon();
    }catch(error){
      console.warn('Player model could not be loaded; browser network/CORS may block it.',error);
      this.loadError=error;
      this.ui?.toast('Модель персонажа не загрузилась: проверь интернет');
    }
  }
  async attachBlueprint(){
    if(!this.root)return;
    const hand=this.findRightHand();if(!hand)return;
    try{
      const gltf=await this.loader.loadAsync(`${APP.assetRoot}models/chertesh.glb`);
      const item=gltf.scene;item.name='HeldBlueprint';item.scale.setScalar(.34);
      item.rotation.set(Math.PI/2,0,Math.PI/2);item.position.set(.035,.015,.055);
      item.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=true;}});
      hand.add(item);this.blueprint=item;item.visible=this.blueprintVisible;
    }catch(error){console.warn('Blueprint hand attachment failed:',error);}
  }

  async attachWeapon(){
    if(!this.root)return;
    const hand=this.findRightHand();if(!hand){console.warn('Right hand bone was not found; Vintar will stay in inventory.');return;}
    try{
      const gltf=await this.loader.loadAsync(`${APP.assetRoot}models/vintar.glb`);
      const item=gltf.scene;item.name='HeldVintar';
      item.updateMatrixWorld(true);
      const box=new THREE.Box3().setFromObject(item);
      const size=box.getSize(new THREE.Vector3());
      const center=box.getCenter(new THREE.Vector3());
      item.position.sub(center);
      const maxDimension=Math.max(size.x,size.y,size.z,0.001);
      item.scale.setScalar(.78/maxDimension);
      item.rotation.set(0,0,0);
      item.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=true;}});
      const holder=new THREE.Group();holder.name='VintarHandMount';
      holder.position.set(.045,.015,.045);
      holder.rotation.set(0,0,0);
      holder.add(item);
      const muzzle=new THREE.Object3D();muzzle.name='VintarMuzzle';muzzle.position.set(0,0,2.25);item.add(muzzle);
      hand.add(holder);this.weapon=holder;this.muzzle=muzzle;
      holder.visible=this.weaponVisible;
    }catch(error){console.warn('Vintar model load failed:',error);this.ui?.toast('Модель Винтаря не загрузилась');}
  }
  findRightHand(){
    let found=null;this.root?.traverse(o=>{if(!found&&/right.?hand$/i.test(o.name.replace(/[^a-z]/gi,'')))found=o;});
    if(found)return found;
    this.root?.traverse(o=>{if(!found&&/mixamorig.*right.?hand/i.test(o.name))found=o;});
    return found;
  }
  findAction(state){
    const names=[...this.actions.keys()];
    const patterns={idle:['idle'],walk:['walk'],run:['run'],jump:['jump'],crouch:['crouch'],sit:['sitting idle','sit','sitting']};
    for(const p of patterns[state]||[state]){const hit=names.find(n=>n===p||n.includes(p));if(hit)return this.actions.get(hit);}
    return null;
  }
  playState(state){
    const next=this.findAction(state)||this.findAction('idle');if(!next||next===this.activeAction)return;
    next.reset().fadeIn(.2).play();this.activeAction?.fadeOut(.2);this.activeAction=next;
  }
  setVisible(value){this.visible=!!value;if(this.root)this.root.visible=this.visible;}
  setBlueprintVisible(value){this.blueprintVisible=!!value;if(this.blueprint)this.blueprint.visible=this.blueprintVisible&&!this.weaponVisible;}
  setWeaponVisible(value){this.weaponVisible=!!value;if(this.weapon)this.weapon.visible=this.weaponVisible;if(this.blueprint)this.blueprint.visible=this.blueprintVisible&&!this.weaponVisible;}
  getMuzzlePosition(out=new THREE.Vector3()){if(this.muzzle){this.root?.updateMatrixWorld(true);return this.muzzle.getWorldPosition(out);}return out.copy(this.player.position).add(new THREE.Vector3(0,1.3,0));}
  update(dt,player,move){
    if(!this.root)return;
    this.root.visible=this.visible;if(!this.visible)return;
    this.root.position.copy(player.position);this.root.position.y=player.position.y+this.modelGroundOffset;
    this.root.rotation.y=player.yaw+Math.PI;
    if(player.sitting)this.playState('sit');
    else if(!player.grounded)this.playState('jump');
    else if(move.crouch)this.playState('crouch');
    else if(Math.abs(move.x)+Math.abs(move.z)>.08)this.playState(move.sprint?'run':'walk');
    else this.playState('idle');
    this.mixer?.update(dt);
  }
}
