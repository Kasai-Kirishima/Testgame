import * as THREE from 'three';

// Полностью аркадная система выстрела: виртуальная энергия, попадания по игровым
// объектам и персонажам. Не моделирует реальные характеристики огнестрельного оружия.
export class WeaponSystem {
  constructor(world,camera,player,avatar,nexbots,ui,audio){
    this.world=world;this.camera=camera;this.player=player;this.avatar=avatar;
    this.nexbots=nexbots;this.ui=ui;this.audio=audio;
    this.raycaster=new THREE.Raycaster();this.center=new THREE.Vector2(0,0);
    this.capacity=8;this.ammo=this.capacity;this.range=90;this.damage=34;
    this.cooldown=0;this.fireInterval=.22;this.reloadDuration=1.15;this.reloadLeft=0;
    this.equipped=false;this.aiming=false;this.triggerHeld=false;this.effects=[];
    this.updateHud();
  }

  setEquipped(value){
    this.equipped=!!value;this.triggerHeld=false;
    if(!this.equipped)this.setAiming(false);
    this.avatar?.setWeaponVisible(this.equipped);
    this.avatar?.setBlueprintVisible(!this.equipped);
    this.ui?.setWeaponEquipped(this.equipped);
    this.updateHud();
  }

  setAiming(value){
    const next=!!value&&this.equipped&&!this.isReloading();
    this.aiming=next;this.player?.setAiming(next);this.ui?.setAimVisible(next);this.updateHud();
  }

  setTrigger(value){
    const next=!!value&&this.equipped&&!this.isReloading();
    if(next&&!this.triggerHeld){this.triggerHeld=true;this.shoot();return;}
    this.triggerHeld=next;
  }

  isReloading(){return this.reloadLeft>0;}

  reload(){
    if(!this.equipped||this.isReloading()||this.ammo>=this.capacity)return;
    this.triggerHeld=false;this.setAiming(false);this.reloadLeft=this.reloadDuration;
    this.audio?.play('reload');this.updateHud();
  }

  update(dt){
    this.cooldown=Math.max(0,this.cooldown-dt);
    if(this.reloadLeft>0){
      this.reloadLeft=Math.max(0,this.reloadLeft-dt);
      if(this.reloadLeft===0){this.ammo=this.capacity;this.audio?.play('success');this.ui?.toast('Винтарь заряжен');}
      this.updateHud();
    }else if(this.triggerHeld&&this.cooldown<=0){this.shoot();}
    for(let i=this.effects.length-1;i>=0;i--){
      const effect=this.effects[i];effect.life-=dt;
      const t=Math.max(0,effect.life/effect.duration);
      effect.material.opacity=t;
      if(effect.object.isMesh)effect.object.scale.setScalar(.55+(1-t)*1.4);
      if(effect.life<=0){
        this.world.scene.remove(effect.object);effect.object.geometry?.dispose();effect.material.dispose();
        this.effects.splice(i,1);
      }
    }
  }

  shoot(){
    if(!this.equipped||this.isReloading()||this.cooldown>0)return false;
    if(this.ammo<=0){this.triggerHeld=false;this.audio?.play('empty');this.ui?.toast('Магазин пуст — нажми R');return false;}
    this.ammo--;this.cooldown=this.fireInterval;this.player?.applyArcadeRecoil?.(this.aiming ? .008 : .018);
    this.raycaster.setFromCamera(this.center,this.camera);this.raycaster.far=this.range;
    const targets=[...this.world.props,...this.nexbots.items].filter(o=>o?.visible!==false);
    const hit=this.raycaster.intersectObjects(targets,true).find(h=>h.distance<=this.range);
    const end=hit?.point.clone();
    // Raycast сам по себе не отображается: визуальный лазер намеренно выключен.
    // Показываем только короткую отметку в точке попадания.
    if(hit){
      const root=this.findRoot(hit.object);
      if(root?.userData?.kind==='nexbot'){
        this.nexbots?.applyArcadeDamage(root,this.damage);
        this.createImpact(end);
        this.ui?.showHitMarker?.();
      }else if(root?.userData?.kind==='prop'){
        this.createImpact(end);
        this.ui?.showHitMarker?.();
      }
    }
    this.audio?.play('shoot');this.updateHud();return true;
  }

  findRoot(object){
    let node=object;
    while(node&&node!==this.world.scene){if(node.userData?.kind)return node;node=node.parent;}
    return null;
  }

  createImpact(position){
    const geometry=new THREE.SphereGeometry(.075,8,6);
    const material=new THREE.MeshBasicMaterial({color:0xcfff86,transparent:true,opacity:.95,depthWrite:false});
    const spark=new THREE.Mesh(geometry,material);spark.position.copy(position);this.world.scene.add(spark);
    this.effects.push({object:spark,material,life:.16,duration:.16});
  }

  updateHud(){
    const state=this.isReloading()?'ЗАРЯДКА':this.ammo===0?'НЕТ ЭНЕРГИИ':this.aiming?'ПРИЦЕЛ': 'ГОТОВ';
    this.ui?.setWeaponState({equipped:this.equipped,ammo:this.ammo,maxAmmo:this.capacity,state});
  }

  reset(){
    this.triggerHeld=false;this.setAiming(false);this.setEquipped(false);
    for(const e of this.effects){this.world.scene.remove(e.object);e.object.geometry?.dispose();e.material.dispose();}
    this.effects=[];this.ammo=this.capacity;this.reloadLeft=0;this.cooldown=0;this.updateHud();
  }

  dispose(){
    this.triggerHeld=false;this.setAiming(false);
    for(const e of this.effects){this.world.scene.remove(e.object);e.object.geometry?.dispose();e.material.dispose();}
    this.effects=[];
  }
}
