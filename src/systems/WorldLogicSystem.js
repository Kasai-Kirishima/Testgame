import * as THREE from 'three';

const clamp=(value,min,max)=>THREE.MathUtils.clamp(Number(value)||0,min,max);
const KEY_AXIS=new THREE.Vector3(0,1,0);

/** Runtime logic for configurable trigger volumes and crate-based object spawners. */
export class WorldLogicSystem {
  constructor(world,player,nexbots,ui,getSettings=()=>({})){
    this.world=world;this.player=player;this.nexbots=nexbots;this.ui=ui;this.getSettings=getSettings;this.zones=[];
    this._playerBox=new THREE.Box3();this._entityBox=new THREE.Box3();this._spawnCounts=new Map();this._spawners=[];
    this._triggerClock=0;this._spawnerClock=0;this._cleanupClock=0;
  }
  createTrigger(config={},quiet=false){
    const size={x:clamp(config.size?.x??config.width??4,.5,60),y:clamp(config.size?.y??config.height??3,.5,40),z:clamp(config.size?.z??config.depth??4,.5,60)};
    const forward=this.player.getForward(new THREE.Vector3());
    const position=config.position?new THREE.Vector3(config.position.x,config.position.y,config.position.z):this.player.position.clone().addScaledVector(forward,5).add(new THREE.Vector3(0,size.y*.5,0));
    const geometry=new THREE.BoxGeometry(size.x,size.y,size.z);
    const material=new THREE.MeshBasicMaterial({color:config.effect==='kill'?0xff4545:0xffb347,transparent:true,opacity:.13,depthWrite:false,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(geometry,material);mesh.position.copy(position);mesh.name='TriggerZone';mesh.renderOrder=3;mesh.userData={kind:'logic-trigger'};
    const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geometry),new THREE.LineBasicMaterial({color:config.effect==='kill'?0xff5555:0xffca70,transparent:true,opacity:.85,depthWrite:false}));mesh.add(edges);
    this.world.scene.add(mesh);
    const zone={id:config.id||globalThis.crypto?.randomUUID?.()||`${Date.now()}_${Math.random()}`,mesh,size,sizeVector:new THREE.Vector3(size.x,size.y,size.z),box:new THREE.Box3(),reactTo:['player','nexbots','props','all'].includes(config.reactTo)?config.reactTo:'player',effect:config.effect==='kill'?'kill':'damage',damagePerSecond:clamp(config.damagePerSecond??12,1,250),accumulators:new Map()};
    zone.box.setFromCenterAndSize(mesh.position,zone.sizeVector);
    this.zones.push(zone);if(!quiet)this.ui?.toast(zone.effect==='kill'?'Зона уничтожения создана':'Зона постепенного урона создана');return zone;
  }
  removeTrigger(zone){
    if(!zone)return;this.world.scene.remove(zone.mesh);zone.mesh.geometry?.dispose?.();zone.mesh.material?.dispose?.();
    for(const child of zone.mesh.children){child.geometry?.dispose?.();child.material?.dispose?.();}
    zone.accumulators.clear();this.zones=this.zones.filter(z=>z!==zone);
  }
  update(dt){
    const step=Math.min(Math.max(Number(dt)||0,0),.1);
    if(!step)return;
    // Trigger checks at 10 Hz; damage still uses elapsed simulation time.
    this._triggerClock+=step;
    if(this._triggerClock>=.1){const elapsed=this._triggerClock;this._triggerClock=0;this.updateTriggers(elapsed);}
    // Spawners tick at 4 Hz rather than scanning the whole world every rendered frame.
    this._spawnerClock+=step;
    if(this._spawnerClock>=.25){const elapsed=this._spawnerClock;this._spawnerClock=0;this.updateSpawners(elapsed);}
  }
  updateTriggers(dt){
    if(!this.zones.length)return;
    this._cleanupClock+=dt;
    for(const zone of this.zones){
      const {mesh,size}=zone;zone.box.setFromCenterAndSize(mesh.position,zone.sizeVector);
      let activeCount=0;
      if(zone.reactTo==='player'||zone.reactTo==='all'){
        const feet=this.player.position,r=this.player.radius;
        this._playerBox.min.set(feet.x-r,feet.y,feet.z-r);this._playerBox.max.set(feet.x+r,feet.y+this.player.height,feet.z+r);
        if(zone.box.intersectsBox(this._playerBox)){activeCount++;this.applyZoneEffect(zone,this.player,'player','player',dt);}
      }
      if(zone.reactTo==='nexbots'||zone.reactTo==='all'){
        for(const bot of this.nexbots.items){const d=bot.userData;if(d.disabled||!bot.visible)continue;this._entityBox.setFromObject(bot);if(zone.box.intersectsBox(this._entityBox)){activeCount++;this.applyZoneEffect(zone,bot,'nexbot',`n:${d.id}`,dt);}}
      }
      if(zone.reactTo==='props'||zone.reactTo==='all'){
        for(let i=this.world.props.length-1;i>=0;i--){const prop=this.world.props[i],d=prop.userData;if(d?.isSpawner||d?.kind!=='prop')continue;const box=this.world.getPropBounds(prop,this._entityBox);if(zone.box.intersectsBox(box)){activeCount++;this.applyZoneEffect(zone,prop,'prop',`p:${d.id}`,dt);}}
      }
      if(this._cleanupClock>=10&&zone.accumulators.size>256){
        // Accumulators are only meaningful while an entity remains inside this volume.
        // Clear in one operation to keep long-running sandbox sessions bounded.
        zone.accumulators.clear();
      }
      if(activeCount===0&&zone.accumulators.size>128)zone.accumulators.clear();
    }
    if(this._cleanupClock>=10)this._cleanupClock=0;
  }
  applyZoneEffect(zone,entity,kind,key,dt){
    if(zone.effect==='kill'){
      if(kind==='player')entity.applyDamage(entity.maxHealth+1);
      else if(kind==='nexbot')this.nexbots.applyArcadeDamage(entity,entity.userData.hp||entity.userData.maxHp||100);
      else this.world.removeProp(entity);
      return;
    }
    const amount=zone.damagePerSecond*dt+(zone.accumulators.get(key)||0);
    if(amount<1){zone.accumulators.set(key,amount);return;}
    const applied=Math.floor(amount);zone.accumulators.set(key,amount-applied);
    if(kind==='player')entity.applyDamage(applied);
    else if(kind==='nexbot')this.nexbots.applyArcadeDamage(entity,applied);
    else{const d=entity.userData;d.logicHealth=(d.logicHealth??100)-applied;if(d.logicHealth<=0)this.world.removeProp(entity);}
  }
  updateSpawners(dt){
    if(!this.world.props.length)return;
    this._spawnCounts.clear();this._spawners.length=0;
    const settings=this.getSettings?.()||{};const objectLimitEnabled=settings.limitObjects!==false;const objectLimit=clamp(settings.objectLimit??300,1,2000);
    for(const prop of this.world.props){const d=prop.userData||{};if(d.spawnConfig)this._spawners.push(prop);const source=d.spawnSourceId;if(source)this._spawnCounts.set(source,(this._spawnCounts.get(source)||0)+1);}
    if(!this._spawners.length)return;
    for(const bot of this.nexbots.items){const source=bot.userData?.spawnSourceId;if(source&&!bot.userData.disabled)this._spawnCounts.set(source,(this._spawnCounts.get(source)||0)+1);}
    for(const spawner of this._spawners){
      const d=spawner.userData,config=d?.spawnConfig;if(!config||d.spawnPending||!spawner.visible)continue;
      d.spawnTimer=(d.spawnTimer||0)+dt;
      const interval=clamp(config.interval,1,120),limit=clamp(config.maxAlive??5,1,50);
      if((this._spawnCounts.get(d.id)||0)>=limit||d.spawnTimer<interval)continue;
      if(config.type!=='nexbot'&&objectLimitEnabled&&this.world.props.length>=objectLimit){if(!d.limitNotified){this.ui?.toast(`Спавнер остановлен: лимит объектов ${objectLimit}`);d.limitNotified=true;}d.spawnTimer=interval;continue;}
      d.limitNotified=false;d.spawnTimer=0;d.spawnPending=true;
      this.spawnFrom(spawner,config).catch(error=>{console.warn('Spawner failed:',error);this.ui?.toast('Спавнер не смог создать объект');}).finally(()=>{d.spawnPending=false;});
    }
  }
  async spawnFrom(spawner,config){
    const direction=new THREE.Vector3(0,0,1).applyAxisAngle(KEY_AXIS,spawner.rotation.y).normalize();
    const position=spawner.position.clone().addScaledVector(direction,clamp(config.offset??2.5,1,10));
    position.y=this.world.getGroundHeightAt(position.x,position.z,.35,Infinity);
    if(config.type==='nexbot'){
      await this.nexbots.add({name:config.name||'Нексбот',mode:config.mode||'stand',hp:config.hp||100,maxHp:config.hp||100,size:config.size||1,position:{x:position.x,y:position.y,z:position.z},spawnSourceId:spawner.userData.id});
    }else{
      await this.world.addProp(config.modelKey||'kirpich',{x:position.x,y:position.y,z:position.z},{physicsEnabled:!!config.physicsEnabled,spawnSourceId:spawner.userData.id});
    }
  }
  serialize(){return this.zones.map(z=>({kind:'trigger',id:z.id,position:{x:z.mesh.position.x,y:z.mesh.position.y,z:z.mesh.position.z},size:{...z.size},reactTo:z.reactTo,effect:z.effect,damagePerSecond:z.damagePerSecond}));}
  restore(items=[]){this.clear();for(const item of items)if(item?.kind==='trigger')this.createTrigger(item,true);}
  clear(){for(const zone of [...this.zones])this.removeTrigger(zone);this._triggerClock=0;this._spawnerClock=0;this._cleanupClock=0;this._spawnCounts.clear();this._spawners.length=0;}
}
