import * as THREE from 'three';
import { APP } from '../config.js';
import { WorldManager } from '../world/WorldManager.js';
import { InputController } from '../player/InputController.js';
import { PlayerController } from '../player/PlayerController.js';
import { PlayerAvatar } from '../player/PlayerAvatar.js';
import { PhysicsSystem } from '../systems/PhysicsSystem.js';
import { ToolSystem } from '../systems/ToolSystem.js';
import { NexbotSystem } from '../systems/NexbotSystem.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { SoundSystem } from '../systems/SoundSystem.js';
import { UIManager } from '../ui/UIManager.js';
import { WeaponSystem } from '../systems/WeaponSystem.js';

export class App {
  constructor() {
    this.root=document.getElementById('scene-root');
    this.saves=new SaveSystem();this.ui=new UIManager(this.saves);this.settings=this.ui.settings;
    this.antialiasApplied=!!this.settings.antialias;
    this.renderer=new THREE.WebGLRenderer({antialias:this.antialiasApplied,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));
    this.renderer.setSize(window.innerWidth,window.innerHeight,false);
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.0;
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.domElement.id='game-canvas';this.renderer.domElement.tabIndex=0;
    this.root.appendChild(this.renderer.domElement);
    this.camera=new THREE.PerspectiveCamera(75,window.innerWidth/window.innerHeight,.1,1000);
    this.camera.position.set(22,14,22);this.camera.lookAt(0,0,0);
    this.world=new WorldManager(this.renderer,this.camera,this.root);
    this.input=new InputController(this.renderer.domElement,this.ui);
    this.player=new PlayerController(this.camera,this.world,this.input);
    this.player.onHealthChange=(health,maxHealth)=>this.ui.setHealth(health,maxHealth);
    this.avatar=new PlayerAvatar(this.world,this.player,this.ui);
    this.physics=new PhysicsSystem(this.world,this.settings);this.audio=new SoundSystem(this.settings);
    this.tools=new ToolSystem(this.world,this.camera,this.player,this.ui);
    this.nexbots=new NexbotSystem(this.world,this.player,this.ui);this.weapon=new WeaponSystem(this.world,this.camera,this.player,this.avatar,this.nexbots,this.ui,this.audio);
    this.currentMap='FlatGrass';this.paused=false;this.gameReady=false;this.fpsFrames=0;this.fpsTimer=0;this.fps=0;this.lastFrame=performance.now();this.elapsed=0;this.lastSeatCheck=0;
    this.bindCallbacks();this.bindWorldInputs();this.applySettings();this.registerServiceWorker();
    this.world.start('FlatGrass').then(()=>{
      if(!this.gameReady && ['main-menu','single-menu'].includes(this.ui.activeScreen))return this.addMenuProps();
    }).catch(console.error);
    this.animate=this.animate.bind(this);requestAnimationFrame(this.animate);
  }


  bindCallbacks(){
    this.ui.setCallbacks({
      onStartMap:(map)=>this.startMap(map),
      onLoadSave:(id)=>this.loadSave(id),
      onPause:()=>this.pause(),onResume:()=>this.resume(),onSave:()=>this.saveCurrent(),
      onRespawn:()=>this.respawnPlayer(),
      onReturnToMaps:()=>this.returnToMaps(),
      onSettingsChange:(s)=>this.updateSettings(s),
      onWorldSettings:(e)=>this.world.setEnvironment(e),
      getEnvironment:()=>this.world.environment,
      onSpawnProp:(key)=>this.spawnProp(key),
      onPropPreview:(key)=>this.world.getModel(key),
      onAddNexbot:(data)=>this.nexbots.add(data),
      onEquipWeapon:()=>this.equipWeapon(),
      onToggleCamera:()=>this.toggleCamera(),
      onToolMode:(mode)=>this.setToolMode(mode),
      onToolAction:(action)=>this.toolAction(action),
      onDuplicate:(action,axis)=>this.duplicateAction(action,axis),
      onResize:()=>this.resize()
    });
    this.input.onMenu=()=>this.ui.setSpawnOpen(!this.ui.isSpawnOpen());
    this.input.onPause=()=>this.paused?this.resume():this.pause();
    this.input.onUse=()=>this.useAction();
    this.input.onSit=()=>this.toggleSit();
    this.input.onConfirm=()=>this.tools.confirmDuplicate();
    this.input.onCancel=()=>this.tools.cancelDuplicate();
    this.input.onAxis=(axis)=>this.tools.setDuplicateAxis(axis);
    this.input.onFireStart=()=>this.weapon.setTrigger(true);
    this.input.onFireStop=()=>this.weapon.setTrigger(false);
    this.input.onAim=(value)=>this.weapon.setAiming(value);
    this.input.onReload=()=>this.weapon.reload();
    this.input.onEquipWeapon=()=>this.equipWeapon();
    this.input.onBlueprint=()=>this.setToolMode('blueprint');
    this.input.onCameraToggle=()=>this.toggleCamera();
  }

  bindWorldInputs(){
    window.addEventListener('wheel',e=>{if(!this.ui.isGameActive())return;e.preventDefault();this.tools.handleWheel(e.deltaY);},{passive:false});
    const gameSurface=document.getElementById('game-screen');
    gameSurface.addEventListener('pointerdown',e=>{
      if(!this.ui.isGameActive() || e.target.closest('button,input,select,.overlay-panel,.modal-backdrop,.tool-dock,.dup-controls,#mobile-controls,.mobile-combat'))return;
      if(e.button===2 && this.weapon.equipped){this.weapon.setAiming(true);return;}
      if(e.button===0 && this.weapon.equipped){this.weapon.setTrigger(true);return;}
      if(e.button===0 && this.tools.ghost) this.tools.confirmDuplicate();
    });
    window.addEventListener('pointerup',e=>{
      if(e.button===0)this.weapon.setTrigger(false);
      if(e.button===2)this.weapon.setAiming(false);
    });
    window.addEventListener('contextmenu',e=>{if(this.ui.isGameActive())e.preventDefault();});
  }

  async addMenuProps(){
    const isMenu=()=>!this.gameReady && ['main-menu','single-menu'].includes(this.ui.activeScreen);
    const menuProps=[['Bocka',-1,0,0],['Kamen2',2,0,-1],['Doska',1,0,2],['Kanistra',-2,0,1]];
    for(const [key,x,y,z] of menuProps){
      if(!isMenu())return;
      try{
        const object=await this.world.addProp(key,{x,y,z},{physicsEnabled:false});
        // A menu prop that finishes loading after the game starts must not block the spawn point.
        if(!isMenu())this.world.removeProp(object);
      }catch(e){console.warn('Menu prop failed',key,e);}
    }
  }

  async startMap(mapKey='FlatGrass'){
    if(!['FlatGrass','FlatSand','FlatSnow'].includes(mapKey))mapKey='FlatGrass';
    this.stopPlayer();this.nexbots.removeAll();this.currentMap=mapKey;this.ui.showGame(mapKey);this.ui.toast('Загрузка карты…');
    try{
      const worldStarted=await this.world.start(mapKey);
      if(!worldStarted)return;
      this.world.setSpawnPoint({x:0,z:12});
      this.weapon.reset();this.player.reset(this.world.getSpawnPoint());this.player.setCameraMode(this.player.cameraMode||'first');this.player.setCameraDistance(this.settings.cameraDistance||5.2);this.player.setLookSensitivity(this.settings.cameraSensitivity||1.15);
      this.player.active=true;this.avatar.setVisible(true);this.ui.setCameraMode(this.player.cameraMode);this.avatar.setWeaponVisible(false);this.avatar.setBlueprintVisible(true);
      this.input.clear();this.input.setEnabled(true);this.paused=false;this.gameReady=true;
      this.player.updateCamera();this.resize();try{this.renderer.domElement.focus({preventScroll:true});}catch{this.renderer.domElement.focus?.();}
      this.tools.cancelDuplicate();this.tools.held=null;this.tools.setMode('blueprint');this.ui.selectToolButton('blueprint-btn');this.ui.setToolName('Чертёж');this.ui.setToolDockVisible(true);
      this.ui.setStats({objects:0,map:this.currentMap,nexbots:0});this.ui.toast(`${mapKey} готова`);
    }catch(error){
      console.error('Map load failed:',error);this.stopPlayer();this.ui.showSingle();this.ui.toast('Не удалось загрузить карту');
    }
  }

  async loadSave(id){
    const save=this.saves.get(id);if(!save)return;
    this.stopPlayer();this.nexbots.removeAll();this.currentMap=save.mapKey;this.ui.showGame(this.currentMap);this.ui.toast('Загрузка сохранения…');
    const worldStarted=await this.world.start(this.currentMap);if(!worldStarted)return;
    await this.world.restoreObjects(save.objects||[]);await this.nexbots.restore((save.objects||[]).filter(o=>o.kind==='nexbot'));this.weapon.reset();this.tools.setMode('blueprint');this.ui.setToolDockVisible(true);this.ui.selectToolButton('blueprint-btn');
    this.world.setSpawnPoint(save.spawnPoint||{x:0,z:12});
    if(save.environment)this.world.setEnvironment(save.environment);
    if(save.player){const savedX=save.player.x??0,savedZ=save.player.z??0,savedY=Math.max(0,save.player.y??0);const savedSupport=this.world.getGroundHeightAt(savedX,savedZ,this.player.radius,savedY+.45);const isOnSupport=Math.abs(savedY-savedSupport)<=.42;this.player.position.set(savedX,isOnSupport?savedSupport:savedY,savedZ);this.player.velocityY=0;this.player.grounded=isOnSupport;this.player.fallPeakY=this.player.position.y;this.player.fallStartY=this.player.position.y;this.player.restoreHealth();this.player.yaw=save.player.yaw??0;this.player.pitch=save.player.pitch??0;this.player.setCameraMode(save.player.cameraMode||'first');this.player.updateCamera();}else{this.player.reset(this.world.getSpawnPoint());this.player.setCameraMode(this.player.cameraMode||'first');this.player.setCameraDistance(this.settings.cameraDistance||5.2);}
    this.player.setLookSensitivity(this.settings.cameraSensitivity||1.15);this.ui.setCameraMode(this.player.cameraMode);
    this.player.active=true;this.avatar.setVisible(true);this.avatar.setWeaponVisible(false);this.avatar.setBlueprintVisible(true);this.input.clear();this.input.setEnabled(true);this.paused=false;this.gameReady=true;this.player.updateCamera();this.resize();this.ui.setStats({objects:this.world.props.length,map:this.currentMap,nexbots:this.nexbots.items.length});this.ui.toast(`Загружено: ${save.name}`);
  }

  async spawnProp(key){
    if(!this.gameReady||this.paused)return;
    if(key==='SpawnPoint'){
      const forward=this.player.getForward(new THREE.Vector3());
      const position=this.player.position.clone().addScaledVector(forward,4.5);
      position.y=this.world.getGroundHeightAt(position.x,position.z,.38,this.player.position.y+.8);
      this.world.setSpawnPoint(position);
      this.ui.toast('Место спавна установлено');
      return;
    }
    const worldRequest=this.world.startRequest;
    if(this.settings.limitObjects && this.world.props.length>=this.settings.objectLimit){this.ui.toast(`Лимит объектов: ${this.settings.objectLimit}`);return;}
    const forward=this.player.getForward(new THREE.Vector3());const pos=this.player.position.clone().addScaledVector(forward,5);pos.y=0;
    try{
      const object=await this.world.addProp(key,pos,{physicsEnabled:!!this.settings.physicsOnSpawn});
      // A prop requested just before a map switch must never leak into the next world.
      if(!this.gameReady||this.paused||worldRequest!==this.world.startRequest){this.world.removeProp(object);return;}
      // Align the model's real bottom with the ground and move only this prop out of the player's collider.
      const data=object.userData;
      // Keep the support height selected by WorldManager; do not reset the prop to y=0.
      const overlapsPlayer=()=>{
        const minY=object.position.y+(data.bottomOffset||0),maxY=minY+(data.height||1);
        const vertical=this.player.position.y+this.player.height>minY+.02&&this.player.position.y<maxY-.02;
        const horizontal=Math.abs(this.player.position.x-object.position.x)<(data.halfX||.5)+this.player.radius&&Math.abs(this.player.position.z-object.position.z)<(data.halfZ||.5)+this.player.radius;
        return vertical&&horizontal;
      };
      for(let attempt=0;attempt<10&&overlapsPlayer();attempt++){
        object.position.addScaledVector(forward,1.05);
        object.position.x=THREE.MathUtils.clamp(object.position.x,-this.world.worldHalf+(data.halfX||.5),this.world.worldHalf-(data.halfX||.5));
        object.position.z=THREE.MathUtils.clamp(object.position.z,-this.world.worldHalf+(data.halfZ||.5),this.world.worldHalf-(data.halfZ||.5));
      }
      if(overlapsPlayer()){this.world.removeProp(object);this.ui.toast('Не удалось найти свободное место для пропа');return;}
      const supportY=this.world.getSupportHeightForBox(object.position.x,object.position.z,data.halfX||.5,data.halfZ||.5,object);
      object.position.y=supportY-(data.bottomOffset||0);
      object.updateMatrixWorld(true);
      this.audio.play('spawn');this.ui.setStats({objects:this.world.props.length,map:this.currentMap,nexbots:this.nexbots.items.length});this.ui.toast('Объект добавлен');
    }
    catch(e){console.error(e);this.ui.toast('Не удалось загрузить модель');}
  }

  equipWeapon(){
    if(!this.gameReady||this.paused)return;
    this.tools.release();this.tools.cancelDuplicate();
    this.weapon.setEquipped(true);this.avatar.setBlueprintVisible(false);
    this.ui.setToolDockVisible(false);this.ui.setToolName('Винтарь');this.ui.selectToolButton('vintar-btn');
  }
  toggleCamera(){
    if(!this.gameReady||this.paused)return;
    const mode=this.player.toggleCameraMode();this.avatar.syncViewMode();this.ui.setCameraMode(mode);
  }

  setToolMode(){
    this.weapon.setEquipped(false);this.tools.setMode('blueprint');
    this.avatar.setWeaponVisible(false);this.avatar.setBlueprintVisible(true);
    this.ui.selectToolButton('blueprint-btn');this.ui.setToolDockVisible(true);
    this.ui.setToolName('Чертёж');
  }
  toolAction(action){
    if(action==='grab'){this.tools.grab();this.audio.play('grab');}
    if(action==='release')this.tools.release();
    if(action==='freeze')this.tools.togglePhysics();
    if(action==='duplicate')this.tools.startDuplicate();
    if(action==='delete'){this.tools.remove();this.audio.play('delete');}
    this.ui.setStats({objects:this.world.props.length,map:this.currentMap,nexbots:this.nexbots.items.length});
  }
  duplicateAction(action,value){if(action==='cancel')this.tools.cancelDuplicate();else if(action==='confirm')this.tools.confirmDuplicate();else if(action==='axis')this.tools.setDuplicateAxis(value);else if(action==='distance')this.tools.setDuplicateDistance(value);}
  toggleSit(){
    if(!this.gameReady||this.paused)return;
    const ok=this.player.toggleSit();
    if(!ok)this.ui.toast('Рядом нет стула');
    else this.ui.setSitAvailability(true);
  }

  useAction(){
    if(!this.ui.isGameActive())return;
    if(this.weapon.equipped){this.weapon.shoot();return;}
    this.tools.grab();
  }

  saveCurrent(){
    const objects=[...this.world.serialize(),...this.nexbots.serialize()];
    const player={x:this.player.position.x,y:this.player.position.y,z:this.player.position.z,yaw:this.player.yaw,pitch:this.player.pitch,cameraMode:this.player.cameraMode};
    let name=`${this.currentMap} — ${new Date().toLocaleString('ru-RU')}`;
    try{const chosen=prompt('Название сохранения:',name);if(chosen===null)return;name=chosen.trim()||name;}catch{}
    try{const saved=this.saves.createSave({mapKey:this.currentMap,name,objects,environment:this.world.environment,player,spawnPoint:{x:this.world.spawnPosition.x,y:this.world.spawnPosition.y,z:this.world.spawnPosition.z}});this.audio.play('success');this.ui.toast(`Сохранено: ${saved.name}`);}
    catch(e){console.error(e);this.ui.toast('Не удалось сохранить. Возможно, хранилище заполнено.');}
  }

  pause(){if(!this.gameReady||this.paused)return;this.paused=true;this.weapon.setTrigger(false);this.weapon.setAiming(false);this.audio.play('pause');this.player.active=false;this.input.setEnabled(false);this.tools.release();this.ui.showPause();}
  resume(){if(!this.gameReady)return;this.paused=false;this.audio.play('success');this.ui.hidePause();this.ui.hideModal('game-settings-overlay');this.player.active=true;this.input.setEnabled(true);}
  respawnPlayer(){
    if(!this.gameReady)return;
    this.weapon.reset();this.tools.cancelDuplicate();this.tools.release();this.tools.setMode('blueprint');
    this.player.reset(this.world.getSpawnPoint());this.player.setCameraMode('first');
    this.player.setCameraDistance(this.settings.cameraDistance||5.2);this.player.setLookSensitivity(this.settings.cameraSensitivity||1.15);
    this.player.active=true;this.avatar.setVisible(true);this.avatar.setWeaponVisible(false);this.avatar.setBlueprintVisible(true);
    this.ui.setCameraMode('first');this.ui.selectToolButton('blueprint-btn');this.ui.setToolDockVisible(true);
    this.paused=false;this.input.clear();this.input.setEnabled(true);this.ui.hidePause();this.ui.hideModal('game-settings-overlay');
    this.ui.toast('Возрождение');
  }
  stopPlayer(){this.player.active=false;this.input.setEnabled(false);this.input.clear();this.weapon?.reset();this.tools.cancelDuplicate();this.tools.release();this.gameReady=false;}
  returnToMaps(){
    this.stopPlayer();this.avatar.setVisible(false);this.paused=false;this.nexbots.removeAll();this.ui.showSingle();
    this.world.start('FlatGrass').then(()=>{
      if(!this.gameReady && this.ui.activeScreen==='single-menu')return this.addMenuProps();
    }).catch(console.error);
  }

  updateSettings(settings){
    this.settings=settings;this.player.setCameraDistance(settings.cameraDistance);this.player.setLookSensitivity(settings.cameraSensitivity||1.15);this.physics.setSettings(settings);this.audio.update(settings);this.world.applyQuality(settings);if(!!settings.antialias!==this.antialiasApplied)this.ui.toast('Сглаживание применится после перезапуска игры.');
    if(settings.showFPS)this.ui.setFps(this.fps);this.ui.setStats({objects:this.world.props.length,map:this.currentMap,nexbots:this.nexbots.items.length});
  }
  applySettings(){this.world.applyQuality(this.settings);this.physics.setSettings(this.settings);}
  resize(){const w=window.innerWidth,h=window.innerHeight;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.world.applyQuality(this.settings);}

  async registerServiceWorker(){if('serviceWorker' in navigator && location.protocol!=='file:'){try{await navigator.serviceWorker.register('./sw.js');}catch(e){console.warn('Service worker:',e);}}}

  animate(now){
    requestAnimationFrame(this.animate);
    const dt=Math.min(.05,Math.max(.001,(now-this.lastFrame)/1000));this.lastFrame=now;this.elapsed+=dt;
    if(this.gameReady&&!this.paused){this.player.update(dt);this.avatar.update(dt,this.player,this.input.getMovement());this.physics.update(dt);this.tools.update();this.nexbots.update(dt);this.weapon.update(dt);if(this.player.downed&&!this.paused){this.pause();this.ui.toast('Здоровье закончилось — возродись через паузу');}if(this.elapsed-this.lastSeatCheck>.25){this.lastSeatCheck=this.elapsed;this.ui.setSitAvailability(!!this.world.findNearbySeat(this.player.position,2.5)||this.player.sitting);}}
    else if(this.ui.activeScreen!=='game-screen'){}
    if(!this.paused)this.world.update(dt);
    if(this.ui.activeScreen==='main-menu'){
      const t=now*.00008;this.camera.position.set(Math.cos(t)*24,12,Math.sin(t)*24);this.camera.lookAt(0,.4,0);
    }
    this.renderer.render(this.world.scene,this.camera);
    this.fpsFrames++;this.fpsTimer+=dt;
    if(this.fpsTimer>=.5){this.fps=Math.round(this.fpsFrames/this.fpsTimer);this.fpsFrames=0;this.fpsTimer=0;if(this.settings.showFPS)this.ui.setFps(this.fps);if(this.settings.showStats)this.ui.setStats({objects:this.world.props.length,map:this.currentMap,nexbots:this.nexbots.items.length});}
  }
}
