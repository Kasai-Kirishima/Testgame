import * as THREE from 'three';
import { APP } from '../config.js';
import { WorldManager } from '../world/WorldManager.js';
import { InputController } from '../player/InputController.js';
import { PlayerController } from '../player/PlayerController.js';
import { PhysicsSystem } from '../systems/PhysicsSystem.js';
import { ToolSystem } from '../systems/ToolSystem.js';
import { NexbotSystem } from '../systems/NexbotSystem.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { SoundSystem } from '../systems/SoundSystem.js';
import { UIManager } from '../ui/UIManager.js';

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
    this.physics=new PhysicsSystem(this.world,this.settings);this.audio=new SoundSystem(this.settings);
    this.tools=new ToolSystem(this.world,this.camera,this.player,this.ui);
    this.nexbots=new NexbotSystem(this.world,this.player,this.ui);
    this.currentMap='FlatGrass';this.paused=false;this.gameReady=false;this.fpsFrames=0;this.fpsTimer=0;this.fps=0;this.lastFrame=performance.now();this.elapsed=0;
    this.buildHands();this.bindCallbacks();this.bindWorldInputs();this.applySettings();this.registerServiceWorker();
    this.world.start('FlatGrass').then(()=>this.addMenuProps()).catch(console.error);
    this.animate=this.animate.bind(this);requestAnimationFrame(this.animate);
  }

  buildHands(){
    const hands=new THREE.Group();hands.name='FirstPersonHands';
    const gloveMat=new THREE.MeshStandardMaterial({color:0x687c60,roughness:.85});
    const skinMat=new THREE.MeshStandardMaterial({color:0xc19b7a,roughness:.9});
    for(const side of [-1,1]){
      const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.075,.44,4,8),gloveMat);arm.position.set(side*.34,-.31,-.52);arm.rotation.z=side*.45;hands.add(arm);
      const palm=new THREE.Mesh(new THREE.SphereGeometry(.115,12,10),skinMat);palm.position.set(side*.38,-.22,-.72);palm.scale.set(1,.7,1.15);hands.add(palm);
      const knuckle=new THREE.Mesh(new THREE.SphereGeometry(.08,10,8),skinMat);knuckle.position.set(side*.38,-.15,-.79);hands.add(knuckle);
    }
    this.camera.add(hands);this.hands=hands;hands.visible=false;
    const tool=new THREE.Group();const frame=new THREE.Mesh(new THREE.BoxGeometry(.21,.28,.08),new THREE.MeshStandardMaterial({color:0x8bbd55,metalness:.25,roughness:.45,emissive:0x294717,emissiveIntensity:.3}));frame.position.set(.22,-.34,-.65);tool.add(frame);
    const screen=new THREE.Mesh(new THREE.PlaneGeometry(.15,.18),new THREE.MeshBasicMaterial({color:0xbde77d,side:THREE.DoubleSide}));screen.position.set(.22,-.34,-.603);tool.add(screen);this.camera.add(tool);this.blueprintVisual=tool;tool.visible=false;
  }

  bindCallbacks(){
    this.ui.setCallbacks({
      onStartMap:(map)=>this.startMap(map),
      onLoadSave:(id)=>this.loadSave(id),
      onPause:()=>this.pause(),onResume:()=>this.resume(),onSave:()=>this.saveCurrent(),
      onReturnToMaps:()=>this.returnToMaps(),
      onSettingsChange:(s)=>this.updateSettings(s),
      onWorldSettings:(e)=>this.world.setEnvironment(e),
      getEnvironment:()=>this.world.environment,
      onSpawnProp:(key)=>this.spawnProp(key),
      onAddNexbot:(data)=>this.nexbots.add(data),
      onToolMode:(mode)=>this.setToolMode(mode),
      onToolAction:(action)=>this.toolAction(action),
      onDuplicate:(action,axis)=>this.duplicateAction(action,axis),
      onResize:()=>this.resize()
    });
    this.input.onMenu=()=>this.ui.setSpawnOpen(!this.ui.isSpawnOpen());
    this.input.onPause=()=>this.paused?this.resume():this.pause();
    this.input.onUse=()=>this.useAction();
    this.input.onConfirm=()=>this.tools.confirmDuplicate();
    this.input.onCancel=()=>this.tools.cancelDuplicate();
    this.input.onAxis=(axis)=>this.tools.setDuplicateAxis(axis);
  }

  bindWorldInputs(){
    window.addEventListener('wheel',e=>{if(!this.ui.isGameActive())return;e.preventDefault();this.tools.handleWheel(e.deltaY);},{passive:false});
    const gameSurface=document.getElementById('game-screen');
    gameSurface.addEventListener('pointerdown',e=>{
      if(!this.ui.isGameActive() || e.target.closest('button,input,select,.overlay-panel,.modal-backdrop,.tool-dock,.dup-controls,#mobile-controls'))return;
      if(e.button===0 && this.tools.ghost) this.tools.confirmDuplicate();
      else if(e.button===0 && this.tools.mode==='scanner' && e.pointerType==='mouse') this.tools.scan();
    });
    window.addEventListener('contextmenu',e=>{if(this.ui.isGameActive())e.preventDefault();});
  }

  async addMenuProps(){
    const menuProps=[['Bocka',-1,0,0],['Kamen2',2,0,-1],['Doska',1,0,2],['Kanistra',-2,0,1]];
    for(const [key,x,y,z] of menuProps){try{await this.world.addProp(key,{x,y,z},{physicsEnabled:false});}catch(e){console.warn('Menu prop failed',key,e);}}
  }

  async startMap(mapKey='FlatGrass'){
    this.stopPlayer();this.nexbots.removeAll();this.currentMap=mapKey;this.ui.showGame(mapKey);this.ui.toast('Загрузка карты…');
    await this.world.start(mapKey);this.player.reset();this.player.active=true;this.hands.visible=true;this.blueprintVisual.visible=true;this.input.setEnabled(true);this.paused=false;this.gameReady=true;
    this.tools.cancelDuplicate();this.tools.held=null;this.tools.setMode('blueprint');this.ui.selectToolButton('blueprint-btn');this.ui.setToolName('Чертёж');this.ui.setToolDockVisible(true);
    this.ui.setStats({objects:0,map:this.currentMap,nexbots:0});this.ui.toast(`${mapKey} готова к строительству`);
  }

  async loadSave(id){
    const save=this.saves.get(id);if(!save)return;
    this.stopPlayer();this.nexbots.removeAll();this.currentMap=save.mapKey;this.ui.showGame(this.currentMap);this.ui.toast('Загрузка сохранения…');
    await this.world.start(this.currentMap);await this.world.restoreObjects(save.objects||[]);await this.nexbots.restore((save.objects||[]).filter(o=>o.kind==='nexbot'));this.tools.setMode('blueprint');this.ui.setToolDockVisible(true);this.ui.selectToolButton('blueprint-btn');
    if(save.environment)this.world.setEnvironment(save.environment);
    if(save.player){this.player.position.set(save.player.x||0,save.player.y||0,save.player.z||6);this.player.yaw=save.player.yaw||0;this.player.pitch=save.player.pitch||0;this.player.updateCamera();}
    this.player.active=true;this.hands.visible=true;this.blueprintVisual.visible=true;this.input.setEnabled(true);this.paused=false;this.gameReady=true;this.ui.setStats({objects:this.world.props.length,map:this.currentMap,nexbots:this.nexbots.items.length});this.ui.toast(`Загружено: ${save.name}`);
  }

  async spawnProp(key){
    if(this.settings.limitObjects && this.world.props.length>=this.settings.objectLimit){this.ui.toast(`Лимит объектов: ${this.settings.objectLimit}`);return;}
    const forward=this.player.getForward(new THREE.Vector3());const pos=this.player.position.clone().addScaledVector(forward,4.2);pos.y=0;
    try{await this.world.addProp(key,pos,{physicsEnabled:!!this.settings.physicsOnSpawn});this.audio.play('spawn');this.ui.setStats({objects:this.world.props.length,map:this.currentMap,nexbots:this.nexbots.items.length});this.ui.toast('Объект добавлен');}
    catch(e){console.error(e);this.ui.toast('Не удалось загрузить модель');}
  }

  setToolMode(mode){this.tools.setMode(mode);this.blueprintVisual.visible=mode==='blueprint';this.ui.selectToolButton(mode==='scanner'?'scan-btn':'blueprint-btn');if(mode==='scanner')this.ui.setToolDockVisible(false);}
  toolAction(action){
    if(action==='scan'){this.tools.scan();}
    if(action==='grab'){this.tools.grab();this.audio.play('grab');}
    if(action==='release')this.tools.release();
    if(action==='freeze')this.tools.togglePhysics();
    if(action==='duplicate')this.tools.startDuplicate();
    if(action==='delete'){this.tools.remove();this.audio.play('delete');}
    this.ui.setStats({objects:this.world.props.length,map:this.currentMap,nexbots:this.nexbots.items.length});
  }
  duplicateAction(action,value){if(action==='cancel')this.tools.cancelDuplicate();else if(action==='confirm')this.tools.confirmDuplicate();else if(action==='axis')this.tools.setDuplicateAxis(value);else if(action==='distance')this.tools.setDuplicateDistance(value);}
  useAction(){
    if(!this.ui.isGameActive())return;
    if(this.tools.mode==='scanner')this.tools.scan();else this.tools.grab();
  }

  saveCurrent(){
    const objects=[...this.world.serialize(),...this.nexbots.serialize()];
    const player={x:this.player.position.x,y:this.player.position.y,z:this.player.position.z,yaw:this.player.yaw,pitch:this.player.pitch};
    let name=`${this.currentMap} — ${new Date().toLocaleString('ru-RU')}`;
    try{const chosen=prompt('Название сохранения:',name);if(chosen===null)return;name=chosen.trim()||name;}catch{}
    try{const saved=this.saves.createSave({mapKey:this.currentMap,name,objects,environment:this.world.environment,player});this.audio.play('success');this.ui.toast(`Сохранено: ${saved.name}`);}
    catch(e){console.error(e);this.ui.toast('Не удалось сохранить. Возможно, хранилище заполнено.');}
  }

  pause(){if(!this.gameReady||this.paused)return;this.paused=true;this.audio.play('pause');this.player.active=false;this.input.setEnabled(false);this.tools.release();this.ui.showPause();}
  resume(){if(!this.gameReady)return;this.paused=false;this.audio.play('success');this.ui.hidePause();this.ui.hideModal('game-settings-overlay');this.player.active=true;this.input.setEnabled(true);}
  stopPlayer(){this.player.active=false;this.input.setEnabled(false);this.input.clear();this.tools.cancelDuplicate();this.tools.release();this.gameReady=false;}
  returnToMaps(){this.stopPlayer();this.hands.visible=false;this.blueprintVisual.visible=false;this.paused=false;this.nexbots.removeAll();this.ui.showSingle();this.world.start('FlatGrass').then(()=>this.addMenuProps());}

  updateSettings(settings){
    this.settings=settings;this.physics.setSettings(settings);this.audio.update(settings);this.world.applyQuality(settings);if(!!settings.antialias!==this.antialiasApplied)this.ui.toast('Сглаживание применится после перезапуска игры.');
    if(settings.showFPS)this.ui.setFps(this.fps);this.ui.setStats({objects:this.world.props.length,map:this.currentMap,nexbots:this.nexbots.items.length});
  }
  applySettings(){this.world.applyQuality(this.settings);this.physics.setSettings(this.settings);}
  resize(){const w=window.innerWidth,h=window.innerHeight;this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);this.world.applyQuality(this.settings);}

  async registerServiceWorker(){if('serviceWorker' in navigator && location.protocol!=='file:'){try{await navigator.serviceWorker.register('./sw.js');}catch(e){console.warn('Service worker:',e);}}}

  animate(now){
    requestAnimationFrame(this.animate);
    const dt=Math.min(.05,Math.max(.001,(now-this.lastFrame)/1000));this.lastFrame=now;this.elapsed+=dt;
    if(this.gameReady&&!this.paused){this.player.update(dt);this.physics.update(dt);this.tools.update();this.nexbots.update(dt);}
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
