import * as THREE from 'three';

const clamp=(value,min,max)=>THREE.MathUtils.clamp(Number(value)||0,min,max);
const KEY_AXIS=new THREE.Vector3(0,1,0);
const TRIGGER_TARGETS=new Set(['player','nexbots','props','all']);

/** Trigger volumes, signal routing and compact prop/Nexbot spawners. */
export class WorldLogicSystem {
  constructor(world,player,nexbots,ui,getSettings=()=>({})){
    this.world=world;this.player=player;this.nexbots=nexbots;this.ui=ui;this.getSettings=getSettings;
    this.zones=[];this.wires=[];this.wireMode=false;this.wireSelection=null;
    this._playerBox=new THREE.Box3();this._entityBox=new THREE.Box3();
    this._spawnCounts=new Map();this._spawners=[];this._triggerClock=0;this._spawnerClock=0;this._wireClock=0;this._cleanupClock=0;
    this._wireRaycaster=new THREE.Raycaster();this._wireNdc=new THREE.Vector2();this._wireTargets=[];
    this._wireBounds=new THREE.Box3();this._wireStart=new THREE.Vector3();this._wireEnd=new THREE.Vector3();
  }

  createTrigger(config={},quiet=false){
    const size={x:clamp(config.size?.x??config.width??4,.5,60),y:clamp(config.size?.y??config.height??3,.5,40),z:clamp(config.size?.z??config.depth??4,.5,60)};
    const forward=this.player.getForward(new THREE.Vector3());
    const position=config.position?new THREE.Vector3(config.position.x,config.position.y,config.position.z):this.player.position.clone().addScaledVector(forward,5).add(new THREE.Vector3(0,size.y*.5,0));
    const geometry=new THREE.BoxGeometry(size.x,size.y,size.z);
    const zoneEffect=config.effect==='signal'?'signal':config.effect==='kill'?'kill':'damage';
    const signalOnly=zoneEffect==='signal';
    const material=new THREE.MeshBasicMaterial({color:signalOnly?0x35cbe9:zoneEffect==='kill'?0xff4545:0xffb347,transparent:true,opacity:.13,depthWrite:false,side:THREE.DoubleSide});
    const mesh=new THREE.Mesh(geometry,material);mesh.position.copy(position);mesh.name='TriggerZone';mesh.renderOrder=3;
    const id=config.id||globalThis.crypto?.randomUUID?.()||`${Date.now()}_${Math.random()}`;
    mesh.userData={kind:'logic-trigger',id};
    const edges=new THREE.LineSegments(new THREE.EdgesGeometry(geometry),new THREE.LineBasicMaterial({color:signalOnly?0x48d9ff:zoneEffect==='kill'?0xff5555:0xffca70,transparent:true,opacity:.9,depthWrite:false}));mesh.add(edges);
    this.world.scene.add(mesh);
    const zone={
      id,mesh,size,sizeVector:new THREE.Vector3(size.x,size.y,size.z),box:new THREE.Box3(),
      reactTo:TRIGGER_TARGETS.has(config.reactTo)?config.reactTo:'player',
      effect:zoneEffect,
      damagePerSecond:clamp(config.damagePerSecond??12,1,250),
      signalEnabled:signalOnly||config.signalEnabled!==false,signalFlash:0,baseColor:signalOnly?0x35cbe9:zoneEffect==='kill'?0xff4545:0xffb347,
      signalMode:config.signalMode==='whileInside'?'whileInside':'onEnter',
      signalInterval:clamp(config.signalInterval??1,.25,10),signalCooldown:0,
      inside:new Set(),accumulators:new Map()
    };
    zone.box.setFromCenterAndSize(mesh.position,zone.sizeVector);this.zones.push(zone);
    if(!quiet)this.ui?.toast(zone.signalEnabled?'Триггер создан · выход сигнала включён':'Триггерная зона создана');
    return zone;
  }

  removeTrigger(zone){
    if(!zone)return;
    for(const wire of [...this.wires])if(wire.triggerId===zone.id)this.removeWire(wire);
    this.world.scene.remove(zone.mesh);zone.mesh.geometry?.dispose?.();zone.mesh.material?.dispose?.();
    for(const child of zone.mesh.children){child.geometry?.dispose?.();child.material?.dispose?.();}
    zone.accumulators.clear();zone.inside.clear();this.zones=this.zones.filter(z=>z!==zone);
  }

  beginWireMode(){
    if(!this.zones.length){this.ui?.toast('Сначала создай триггерную зону');return false;}
    if(!this.world.props.some(p=>p.userData?.isSpawner)){this.ui?.toast('Сначала создай спавнер');return false;}
    this.wireMode=true;this.wireSelection=null;
    this.ui?.toast('Провод: нажми на триггерную зону, затем на спавнер');
    return true;
  }

  cancelWireMode(message='Соединение отменено'){
    this.wireMode=false;this.wireSelection=null;if(message)this.ui?.toast(message);
  }

  handleWirePointer(event,camera,canvas){
    if(!this.wireMode||event?.button!==0)return false;
    const rect=canvas.getBoundingClientRect();
    if(!rect.width||!rect.height)return true;
    this._wireNdc.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);
    this._wireRaycaster.setFromCamera(this._wireNdc,camera);
    this._wireTargets.length=0;
    for(const zone of this.zones)this._wireTargets.push(zone.mesh);
    for(const prop of this.world.props)if(prop.userData?.isSpawner)this._wireTargets.push(prop);
    const hits=this._wireRaycaster.intersectObjects(this._wireTargets,true);
    let target=null;
    for(const hit of hits){let node=hit.object;while(node&&node!==this.world.scene&&!node.userData?.kind&&!node.userData?.isSpawner)node=node.parent;
      if(node?.userData?.kind==='logic-trigger'){target={type:'trigger',id:node.userData.id};break;}
      if(node?.userData?.isSpawner){target={type:'spawner',id:node.userData.id};break;}
    }
    if(!target){this.ui?.toast('Нажми на видимую зону или спавнер');return true;}
    if(!this.wireSelection){
      if(target.type!=='trigger'){this.ui?.toast('Сначала выбери триггерную зону');return true;}
      this.wireSelection=target;this.ui?.toast('Триггер выбран · теперь нажми на спавнер');return true;
    }
    if(target.type!=='spawner'){this.ui?.toast('Теперь выбери спавнер');return true;}
    const connected=this.connectWire(this.wireSelection.id,target.id);
    this.wireMode=false;this.wireSelection=null;
    return connected||true;
  }

  connectWire(triggerId,spawnerId,quiet=false){
    const zone=this.zones.find(z=>z.id===triggerId);
    const spawner=this.world.props.find(p=>p.userData?.id===spawnerId&&p.userData?.isSpawner);
    if(!zone||!spawner){if(!quiet)this.ui?.toast('Не найдена зона или спавнер');return false;}
    if(this.wires.some(w=>w.triggerId===triggerId&&w.spawnerId===spawnerId)){if(!quiet)this.ui?.toast('Эти устройства уже соединены');return false;}
    const geometry=new THREE.BufferGeometry();
    const segments=16;geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array((segments+1)*3),3));
    const material=new THREE.LineBasicMaterial({color:0x37d6ef,transparent:true,opacity:.92,depthTest:false,depthWrite:false});
    const line=new THREE.Line(geometry,material);line.name='TriggerSignalWire';line.frustumCulled=false;line.renderOrder=8;line.userData={kind:'logic-wire'};this.world.scene.add(line);
    const pulse=new THREE.Mesh(new THREE.SphereGeometry(.085,8,6),new THREE.MeshBasicMaterial({color:0xaaf5ff,transparent:true,opacity:1,depthTest:false,depthWrite:false}));pulse.name='SignalPulse';pulse.renderOrder=9;pulse.visible=false;this.world.scene.add(pulse);
    const wire={id:globalThis.crypto?.randomUUID?.()||`wire_${Date.now()}_${Math.random()}`,triggerId,spawnerId,line,pulse,segments,pulseActive:false,pulseProgress:0,pulseQueue:0};
    this.wires.push(wire);
    // A physical connection is itself an explicit request for a signal output.
    // Keep damage/kill effects intact: signal routing is an additional channel.
    zone.signalEnabled=true;
    const config=spawner.userData.spawnConfig||{};
    if(config.activation!=='both')config.activation='signal';
    spawner.userData.spawnConfig=config;
    spawner.userData.signalPending=spawner.userData.signalPending||0;
    this.updateWire(wire);
    if(!quiet)this.ui?.toast('Провод подключён · триггер передаёт сигнал спавнеру');
    return true;
  }

  updateWire(wire){
    const zone=this.zones.find(z=>z.id===wire.triggerId);
    const spawner=this.world.props.find(p=>p.userData?.id===wire.spawnerId&&p.userData?.isSpawner);
    if(!zone||!spawner)return false;
    // Anchor the cable to the visible top of the spawner model, not a fixed
    // world-space height (the housing is intentionally smaller in this build).
    const start=wire.startPoint||new THREE.Vector3();
    const end=wire.endPoint||new THREE.Vector3();
    start.copy(zone.mesh.position);start.y+=zone.size.y*.5;
    this.world.getPropBounds(spawner,this._wireBounds);
    this._wireBounds.getCenter(end);end.y=this._wireBounds.max.y+.025;
    wire.startPoint=start;wire.endPoint=end;
    const distance=start.distanceTo(end),sag=Math.min(1.35,distance*.075);
    const attr=wire.line.geometry.attributes.position;
    for(let i=0;i<=wire.segments;i++){
      const t=i/wire.segments;
      attr.setXYZ(i,
        THREE.MathUtils.lerp(start.x,end.x,t),
        THREE.MathUtils.lerp(start.y,end.y,t)-Math.sin(Math.PI*t)*sag,
        THREE.MathUtils.lerp(start.z,end.z,t));
    }
    attr.needsUpdate=true;wire.line.geometry.computeBoundingSphere();return true;
  }

  removeWire(wire){
    if(!wire)return;
    this.world.scene.remove(wire.line,wire.pulse);
    wire.line.geometry?.dispose?.();wire.line.material?.dispose?.();
    wire.pulse?.geometry?.dispose?.();wire.pulse?.material?.dispose?.();
    this.wires=this.wires.filter(w=>w!==wire);
    const stillConnected=this.wires.some(item=>item.spawnerId===wire.spawnerId);
    if(!stillConnected){
      const spawner=this.world.props.find(p=>p.userData?.id===wire.spawnerId&&p.userData?.isSpawner);
      const config=spawner?.userData?.spawnConfig;
      // Do not leave an orphaned signal-only spawner permanently disabled.
      if(config?.activation==='signal')config.activation='timer';
    }
  }

  emitSignal(zone,sourceKey='trigger'){
    if(!zone.signalEnabled)return 0;
    zone.signalFlash=Math.max(zone.signalFlash||0,.28);
    let delivered=0;
    for(const wire of this.wires){
      if(wire.triggerId!==zone.id)continue;
      const spawner=this.world.props.find(p=>p.userData?.id===wire.spawnerId&&p.userData?.isSpawner);
      if(!spawner)continue;
      const d=spawner.userData;d.signalPending=Math.min(12,(d.signalPending||0)+1);d.lastSignalSource=sourceKey;d.signalFlash=.22;wire.pulseQueue=Math.min(12,(wire.pulseQueue||0)+1);delivered++;
    }
    return delivered;
  }

  update(dt){
    const step=Math.min(Math.max(Number(dt)||0,0),.1);if(!step)return;
    this._triggerClock+=step;
    if(this._triggerClock>=.1){const elapsed=this._triggerClock;this._triggerClock=0;this.updateTriggers(elapsed);}
    this._spawnerClock+=step;
    if(this._spawnerClock>=.25){const elapsed=this._spawnerClock;this._spawnerClock=0;this.updateSpawners(elapsed);}
    this._wireClock+=step;
    for(const zone of this.zones){if(zone.signalFlash>0){zone.signalFlash=Math.max(0,zone.signalFlash-step);const strength=zone.signalFlash>0?0.52:0.13;zone.mesh.material.opacity=strength;}}
    if(this._wireClock>=.05){const elapsed=this._wireClock;this._wireClock=0;for(const wire of [...this.wires]){if(!this.updateWire(wire)){this.removeWire(wire);continue;}if(!wire.pulseActive&&(wire.pulseQueue||0)>0){wire.pulseActive=true;wire.pulseProgress=0;wire.pulseQueue--;}if(wire.pulseActive){wire.pulseProgress+=elapsed*2.2;if(wire.pulseProgress>=1){wire.pulseActive=false;wire.pulse.visible=false;}else{wire.pulse.visible=true;wire.pulse.position.lerpVectors(wire.startPoint,wire.endPoint,wire.pulseProgress);wire.pulse.material.opacity=.75+Math.sin(wire.pulseProgress*Math.PI)*.25;}}}}
  }

  updateTriggers(dt){
    if(!this.zones.length)return;
    this._cleanupClock+=dt;
    for(const zone of this.zones){
      zone.box.setFromCenterAndSize(zone.mesh.position,zone.sizeVector);
      zone.signalCooldown=Math.max(0,zone.signalCooldown-dt);
      let activeCount=0;const currentlyInside=new Set();
      const visit=(entity,kind,key,box)=>{
        if(!zone.box.intersectsBox(box))return;
        activeCount++;currentlyInside.add(key);
        if(zone.signalEnabled&&zone.signalMode==='onEnter'&&!zone.inside.has(key))this.emitSignal(zone,key);
        this.applyZoneEffect(zone,entity,kind,key,dt);
      };
      if(zone.reactTo==='player'||zone.reactTo==='all'){
        const feet=this.player.position,r=this.player.radius;
        this._playerBox.min.set(feet.x-r,feet.y,feet.z-r);this._playerBox.max.set(feet.x+r,feet.y+this.player.height,feet.z+r);
        visit(this.player,'player','player',this._playerBox);
      }
      if(zone.reactTo==='nexbots'||zone.reactTo==='all'){
        for(const bot of this.nexbots.items){const d=bot.userData;if(d.disabled||!bot.visible)continue;this._entityBox.setFromObject(bot);visit(bot,'nexbot',`n:${d.id}`,this._entityBox);}
      }
      if(zone.reactTo==='props'||zone.reactTo==='all'){
        for(let i=this.world.props.length-1;i>=0;i--){const prop=this.world.props[i],d=prop.userData;if(d?.isSpawner||d?.kind!=='prop')continue;const box=this.world.getPropBounds(prop,this._entityBox);visit(prop,'prop',`p:${d.id}`,box);}
      }
      if(zone.signalEnabled&&zone.signalMode==='whileInside'&&activeCount>0&&zone.signalCooldown<=0){this.emitSignal(zone,'active');zone.signalCooldown=zone.signalInterval;}
      zone.inside=currentlyInside;
      if(this._cleanupClock>=10&&zone.accumulators.size>256)zone.accumulators.clear();
      if(activeCount===0&&zone.accumulators.size>128)zone.accumulators.clear();
    }
    if(this._cleanupClock>=10)this._cleanupClock=0;
  }

  applyZoneEffect(zone,entity,kind,key,dt){
    if(zone.effect==='signal')return;
    if(zone.effect==='kill'){
      if(kind==='player'){if(!entity.downed)entity.applyDamage(entity.maxHealth+1);}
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
      if(d.signalFlash>0)d.signalFlash=Math.max(0,d.signalFlash-dt);
      const interval=clamp(config.interval,1,120),limit=clamp(config.maxAlive??5,1,50),activation=config.activation==='signal'?'signal':config.activation==='both'?'both':'timer';
      const timerReady=d.spawnTimer>=interval,signalReady=(d.signalPending||0)>0;
      const ready=activation==='signal'?signalReady:activation==='both'?(timerReady&&signalReady):timerReady;
      if((this._spawnCounts.get(d.id)||0)>=limit||!ready)continue;
      if(config.type!=='nexbot'&&objectLimitEnabled&&this.world.props.length>=objectLimit){if(!d.limitNotified){this.ui?.toast(`Спавнер остановлен: лимит объектов ${objectLimit}`);d.limitNotified=true;}d.spawnTimer=interval;continue;}
      d.limitNotified=false;d.spawnTimer=0;if(activation!=='timer')d.signalPending=Math.max(0,(d.signalPending||0)-1);d.spawnPending=true;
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

  serialize(){
    const zones=this.zones.map(z=>({kind:'trigger',id:z.id,position:{x:z.mesh.position.x,y:z.mesh.position.y,z:z.mesh.position.z},size:{...z.size},reactTo:z.reactTo,effect:z.effect,damagePerSecond:z.damagePerSecond,signalEnabled:z.signalEnabled,signalMode:z.signalMode,signalInterval:z.signalInterval}));
    const wires=this.wires.map(w=>({kind:'logic-wire',id:w.id,triggerId:w.triggerId,spawnerId:w.spawnerId}));
    return [...zones,...wires];
  }

  restore(items=[]){
    this.clear();
    for(const item of items)if(item?.kind==='trigger')this.createTrigger(item,true);
    for(const item of items)if(item?.kind==='logic-wire')this.connectWire(item.triggerId,item.spawnerId,true);
  }

  clear(){
    this.cancelWireMode(null);
    for(const wire of [...this.wires])this.removeWire(wire);
    for(const zone of [...this.zones])this.removeTrigger(zone);
    this._triggerClock=0;this._spawnerClock=0;this._wireClock=0;this._cleanupClock=0;this._spawnCounts.clear();this._spawners.length=0;
  }
}
