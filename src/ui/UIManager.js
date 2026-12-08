import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { APP, PROP_LIBRARY } from '../config.js';

export class UIManager {
  constructor(saveSystem){this.saves=saveSystem;this.callbacks={};this.settings=this.saves.getSettings(APP.defaultSettings);if(!this.settings._fpsHudMigrated){this.settings.showFPS=true;this.settings._fpsHudMigrated=true;this.saves.saveSettings(this.settings);}this.profile=this.saves.getProfile();this.activeScreen='main-menu';this.spawnTab='props';this.spawnCategory='Все';this.selectedProp='Bocka';this.selectedMap='FlatGrass';this.blueprintAction='move';this.blueprintSelectionCount=0;this.avatarBusy=false;this.avatarLoadToken=0;this.toastTimer=null;this.hitMarkerTimer=null;this.previewRenderer=null;this.previewScene=null;this.previewCamera=null;this.previewGroup=null;this.previewSurface=null;this.previewRequest=0;this.bindBase();document.querySelectorAll('.health-widget').forEach((el,i)=>{if(i>0)el.remove();});this.syncProfile();this.syncSettings();this.setVersionLabel();this.setKeyBindings(this.settings.keyBindings||{});}
  setCallbacks(callbacks){this.callbacks=callbacks;}
  byId(id){return document.getElementById(id);}
  showScreen(id){document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));this.byId(id)?.classList.add('active');this.activeScreen=id;}
  isGameActive(){return this.activeScreen==='game-screen'&&this.byId('pause-overlay')?.classList.contains('hidden')&&this.byId('game-settings-overlay')?.classList.contains('hidden')&&!this.isSpawnOpen();}
  showGame(mapKey){this.showScreen('game-screen');this.setSpawnOpen(false);this.hideModal('pause-overlay');this.hideModal('game-settings-overlay');}
  showMain(){this.showScreen('main-menu');}
  showSingle(){this.renderSaves();this.showScreen('single-menu');this.selectMap(this.selectedMap);}
  selectMap(mapKey){
    if(!APP.maps[mapKey])mapKey='FlatGrass';
    this.selectedMap=mapKey;
    document.querySelectorAll('.map-card').forEach(card=>{const selected=card.dataset.map===mapKey;card.classList.toggle('selected',selected);card.setAttribute('aria-pressed',String(selected));const marker=card.querySelector('.map-arrow');if(marker)marker.textContent=selected?'✓':'○';});
    const label=this.byId('selected-map-name');if(label)label.textContent=mapKey;
  }
  setVersionLabel(){const version=`v${APP.version}`;for(const id of ['app-version','footer-version']){const el=this.byId(id);if(el)el.textContent=version;}}
  openSettings(){this.syncSettings();this.showScreen('settings-screen');}
  showPause(propCount=0){const count=this.byId('pause-prop-count');if(count)count.textContent=`Пропов на карте: ${Math.max(0,Number(propCount)||0)}`;this.showModal('pause-overlay');this.byId('spawn-panel').classList.add('hidden');this.byId('tool-dock').classList.add('hidden');}
  hidePause(){this.hideModal('pause-overlay');this.syncToolDock();}
  showModal(id){this.byId(id)?.classList.remove('hidden');}
  hideModal(id){this.byId(id)?.classList.add('hidden');}
  toast(message){const el=this.byId('toast');el.textContent=message;el.classList.remove('hidden');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>el.classList.add('hidden'),2600);}
  setToolName(name){this.currentToolName=name;}
  setBlueprintAction(action,count=this.blueprintSelectionCount){this.blueprintAction=action;this.blueprintSelectionCount=count;document.querySelectorAll('[data-blueprint-action]').forEach(button=>button.classList.toggle('active',button.dataset.blueprintAction===action));const badge=this.byId('blueprint-selection-count');if(badge)badge.textContent=`Выбрано: ${count}`;const status=this.byId('blueprint-tool-status');if(status){const labels={move:'Перемещение / заморозка',delete:'Удаление',duplicate:'Дублирование',group:'Группировка',ungroup:'Отделение объекта'};status.textContent=`Активно: ${labels[action]||action}`;}const commit=this.byId('blueprint-group-commit');if(commit)commit.disabled=count<2;}
  setToolDockVisible(v){this.toolDockEnabled=v;this.syncToolDock();}
  syncToolDock(){
    const spawnOpen=!this.byId('spawn-panel').classList.contains('hidden');
    const pauseOpen=!this.byId('pause-overlay').classList.contains('hidden');
    this.byId('tool-dock').classList.toggle('hidden',!this.toolDockEnabled||spawnOpen||pauseOpen);
  }
  setDuplicateControls(v){this.byId('dup-controls').classList.toggle('hidden',!v);this.syncToolDock();}
  setDuplicateDistance(value){this.byId('dup-distance').value=String(value);this.byId('dup-distance-value').textContent=`${Number(value).toFixed(1)} м`;}
  setDuplicateAxis(axis){this.byId('dup-controls').querySelectorAll('[data-axis]').forEach(b=>b.classList.toggle('active',b.dataset.axis===axis));}
  updateToolDockState(physicsEnabled){const button=this.byId('tool-freeze');if(!button)return;const label=physicsEnabled?'Заморозить':'Включить физику';button.title=label;button.setAttribute('aria-label',label);button.classList.toggle('active',!!physicsEnabled);}
  setNoclipState(value){const button=this.byId('tool-noclip');if(!button)return;button.classList.toggle('active',!!value);button.setAttribute('aria-pressed',String(!!value));button.title=value?'Выключить режим без коллизии':'Включить режим без коллизии';button.setAttribute('aria-label',button.title);}
  setHealth(health,maxHealth=100){
    const value=this.byId('health-value'),fill=this.byId('health-fill'),widget=this.byId('health-widget');
    const amount=THREE.MathUtils.clamp(Number(health)||0,0,maxHealth),ratio=maxHealth>0?amount/maxHealth:0;
    if(value)value.textContent=String(Math.round(amount));
    if(fill)fill.style.width=`${ratio*100}%`;
    widget?.classList.toggle('low-health',ratio<=.3);
  }
  setStamina(){ /* Stamina remains a gameplay stat; its separate HUD bar is intentionally hidden. */ }
  setCrosshairVisible(value){
    const cross=this.byId('crosshair');if(cross)cross.classList.toggle('hidden',!value);
    this.settings.showCrosshair=!!value;
  }
  setSpawnOpen(open){this.byId('spawn-panel').classList.toggle('hidden',!open);if(open){this.renderSpawnTab(this.spawnTab);}this.syncToolDock();}
  setSitAvailability(available){const button=this.byId('mobile-interact');if(!button)return;button.classList.toggle('near-seat',!!available);button.title=available?'Сесть / встать (E)':'Взаимодействовать (E)';}
  setWeaponEquipped(value){
    this.byId('vintar-btn')?.classList.toggle('selected',!!value);
    this.byId('mobile-combat')?.classList.toggle('hidden',!value);
    this.byId('weapon-hud')?.classList.toggle('hidden',!value);
  }
  setHeldState(value){this.byId('held-throw-btn')?.classList.toggle('hidden',!value);this.byId('tool-throw')?.classList.toggle('hidden',!value);this.byId('weapon-inventory')?.classList.toggle('has-held',!!value);}
  setCameraMode(){return 'first';}
  setWeaponState({equipped=false,ammo=12,maxAmmo=12,state='ГОТОВ'}={}){
    this.setWeaponEquipped(equipped);
    const amount=this.byId('weapon-ammo'),label=this.byId('weapon-state');
    if(amount)amount.textContent=`${ammo} / ${maxAmmo}`;
    if(label)label.textContent=state;
  }
  setAimVisible(value){this.byId('aim-overlay')?.classList.toggle('hidden',!value);this.byId('game-screen')?.classList.toggle('aim-active',!!value);this.byId('crosshair')?.classList.toggle('aim-mode',!!value);this.byId('mobile-aim')?.classList.toggle('active',!!value);this.byId('crosshair')?.classList.toggle('hidden',!this.settings.showCrosshair&&!value);}
  isAimActive(){return !this.byId('aim-overlay')?.classList.contains('hidden');}
  showHitMarker(){const cross=this.byId('crosshair');if(!cross)return;cross.classList.add('hit');clearTimeout(this.hitMarkerTimer);this.hitMarkerTimer=setTimeout(()=>cross.classList.remove('hit'),130);}

  setFps(fps){this.byId('fps-readout').textContent=`FPS: ${fps}`;this.byId('fps-readout').classList.toggle('hidden',!this.settings.showFPS);}
  setStats({objects=0,map='FlatGrass',nexbots=0}){this.byId('stats-readout').innerHTML=`Объекты: ${objects}<br>Персонажи: ${nexbots}`;this.byId('stats-readout').classList.toggle('hidden',!this.settings.showStats);}

  bindBase(){
    this.byId('single-game-btn').addEventListener('click',()=>this.showSingle());
    this.byId('settings-btn').addEventListener('click',()=>this.openSettings());
    this.byId('multiplayer-btn').addEventListener('click',()=>this.showModal('multiplayer-modal'));
    this.byId('close-multiplayer').addEventListener('click',()=>this.hideModal('multiplayer-modal'));
    this.byId('exit-btn').addEventListener('click',()=>this.showModal('exit-modal'));
    this.byId('close-exit-modal').addEventListener('click',()=>this.hideModal('exit-modal'));
    document.querySelectorAll('[data-back="main"]').forEach(b=>b.addEventListener('click',()=>this.showMain()));
    document.querySelectorAll('.map-card').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();this.selectMap(b.dataset.map);}));
    this.byId('start-selected-map-btn')?.addEventListener('click',()=>this.callbacks.onStartMap?.(this.selectedMap));
    this.byId('load-saves-btn').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();this.renderSaves();this.showModal('saves-overlay');});
    document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>this.hideModal(b.dataset.close)));
    this.byId('save-profile-btn').addEventListener('click',()=>this.saveProfileFromForm());
    this.byId('avatar-upload')?.addEventListener('change',e=>{const file=e.target.files?.[0];e.target.value='';if(file)this.previewAvatar(file);});
    this.byId('menu-avatar-upload')?.addEventListener('change',e=>{const file=e.target.files?.[0];e.target.value='';if(file)this.previewAvatar(file);});
    this.byId('menu-save-profile-btn')?.addEventListener('click',()=>this.saveProfileFromMenu());
    this.byId('menu-nickname-input')?.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();this.saveProfileFromMenu();}});
    this.byId('weapon-inventory-toggle')?.addEventListener('click',()=>this.setInventoryOpen(this.byId('weapon-inventory-list').classList.contains('hidden')));
    this.byId('hands-btn')?.addEventListener('click',()=>{this.callbacks.onEquipHands?.();this.selectToolButton('hands-btn');});
    this.byId('pause-btn').addEventListener('click',()=>this.callbacks.onPause?.());
    this.byId('resume-btn').addEventListener('click',()=>this.callbacks.onResume?.());
    this.byId('respawn-btn')?.addEventListener('click',()=>this.callbacks.onRespawn?.());
    this.byId('save-game-btn').addEventListener('click',()=>this.callbacks.onSave?.());
    this.byId('return-maps-btn').addEventListener('click',()=>this.callbacks.onReturnToMaps?.());
    this.byId('pause-settings-btn').addEventListener('click',()=>this.showModal('game-settings-overlay'));
    this.byId('close-game-settings').addEventListener('click',()=>this.hideModal('game-settings-overlay'));
    this.byId('back-to-pause').addEventListener('click',()=>this.hideModal('game-settings-overlay'));
    this.byId('open-spawn-btn').addEventListener('click',()=>this.setSpawnOpen(!this.isSpawnOpen()));
    this.byId('close-spawn-btn').addEventListener('click',()=>this.setSpawnOpen(false));
    document.querySelectorAll('.spawn-tab').forEach(b=>b.addEventListener('click',()=>{this.spawnTab=b.dataset.tab;document.querySelectorAll('.spawn-tab').forEach(x=>x.classList.toggle('active',x===b));this.renderSpawnTab(this.spawnTab);}));
    this.byId('fullscreen-btn').addEventListener('click',()=>this.toggleFullscreen());
    this.byId('menu-fullscreen-btn')?.addEventListener('click',()=>this.toggleFullscreen());
    document.addEventListener('fullscreenchange',()=>this.syncFullscreenButton());
    document.addEventListener('webkitfullscreenchange',()=>this.syncFullscreenButton());
    this.syncFullscreenButton();
    this.byId('blueprint-btn').addEventListener('click',()=>{this.callbacks.onToolMode?.('blueprint');this.selectToolButton('blueprint-btn');});
    this.byId('vintar-btn').addEventListener('click',()=>this.callbacks.onEquipWeapon?.());
    this.byId('tool-grab').addEventListener('click',()=>this.callbacks.onToolAction?.('grab'));
    this.byId('tool-noclip')?.addEventListener('click',()=>this.callbacks.onToolAction?.('noclip'));
    this.byId('tool-freeze').addEventListener('click',()=>this.callbacks.onToolAction?.('freeze'));
    this.byId('tool-duplicate').addEventListener('click',()=>this.callbacks.onToolAction?.('duplicate'));
    this.byId('tool-delete').addEventListener('click',()=>this.callbacks.onToolAction?.('delete'));
    this.byId('tool-release').addEventListener('click',()=>this.callbacks.onToolAction?.('release'));
    this.byId('tool-throw')?.addEventListener('click',()=>this.callbacks.onToolAction?.('throw'));
    this.byId('held-throw-btn')?.addEventListener('click',()=>this.callbacks.onToolAction?.('throw'));
    this.setHeldState(false);
    this.byId('dup-cancel').addEventListener('click',()=>this.callbacks.onDuplicate?.('cancel'));
    this.byId('dup-confirm').addEventListener('click',()=>this.callbacks.onDuplicate?.('confirm'));
    this.byId('dup-controls').querySelectorAll('[data-axis]').forEach(b=>b.addEventListener('click',()=>this.callbacks.onDuplicate?.('axis',b.dataset.axis)));
    this.byId('dup-distance').addEventListener('input',e=>this.callbacks.onDuplicate?.('distance',Number(e.target.value)));
    this.byId('keybindings-list')?.addEventListener('click',e=>{const b=e.target.closest('[data-binding]');if(b)this.callbacks.onRebind?.(b.dataset.binding);});
    this.byId('reset-bindings-btn')?.addEventListener('click',()=>this.callbacks.onResetBindings?.());
    this.byId('mobile-jump').addEventListener('contextmenu',e=>e.preventDefault());
    ['graphics-quality','shadows-toggle','antialias-toggle','adaptive-resolution-toggle','object-limit-toggle','object-limit','sound-toggle','sound-volume','fps-toggle','stats-toggle','crosshair-toggle','camera-sensitivity','fov-range','crouch-toggle'].forEach(id=>{const el=this.byId(id);['change','input'].forEach(type=>el.addEventListener(type,()=>this.updateSettingsFromForm()));});
    ['quick-quality','quick-shadows','quick-antialias','quick-adaptive-resolution','quick-sound','quick-volume','quick-limit-enabled','quick-object-limit','quick-fps','quick-stats','quick-fov','quick-crouch-toggle'].forEach(id=>{const el=this.byId(id);['change','input'].forEach(type=>el.addEventListener(type,()=>this.updateQuickSettings()));});
    this.byId('spawn-content').addEventListener('click',e=>this.handleSpawnClick(e));
    this.byId('spawn-content').addEventListener('change',e=>this.handleSpawnChange(e));
    this.byId('spawn-content').addEventListener('input',e=>this.handleWorldInput(e));
    this.byId('fov-range')?.addEventListener('input',e=>{this.byId('fov-value').textContent=`${e.target.value}°`;});
    this.byId('quick-fov')?.addEventListener('input',e=>{this.byId('quick-fov-value').textContent=`${e.target.value}°`;});
    window.addEventListener('resize',()=>this.callbacks.onResize?.());
  }

  isSpawnOpen(){return !this.byId('spawn-panel').classList.contains('hidden');}
  selectToolButton(id){this.byId('hands-btn')?.classList.toggle('selected',id==='hands-btn');this.byId('blueprint-btn')?.classList.toggle('selected',id==='blueprint-btn');this.byId('vintar-btn')?.classList.toggle('selected',id==='vintar-btn');this.setInventoryOpen(false);}
  setInventoryOpen(open){const panel=this.byId('weapon-inventory-list'),toggle=this.byId('weapon-inventory-toggle'),wrap=this.byId('weapon-inventory');if(!panel||!toggle)return;panel.classList.toggle('hidden',!open);toggle.setAttribute('aria-expanded',String(!!open));toggle.classList.toggle('open',!!open);wrap?.classList.toggle('expanded',!!open);}
  formatBinding(code){const labels={Space:'Пробел',ShiftLeft:'Shift',ShiftRight:'Shift',ControlLeft:'Ctrl',ControlRight:'Ctrl',AltLeft:'Alt',AltRight:'Alt',Escape:'Esc',Enter:'Enter',Backspace:'Backspace',Mouse0:'ЛКМ',Mouse1:'СКМ',Mouse2:'ПКМ',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'};return labels[code]||(/^Key[A-Z]$/.test(code)?code.slice(3):/^Digit[0-9]$/.test(code)?code.slice(5):/^Numpad/.test(code)?code.replace('Numpad','Num '):code||'—');}
  setKeyBindings(bindings={}){this.byId('keybindings-list')?.querySelectorAll('[data-binding]').forEach(b=>{const code=bindings[b.dataset.binding]||({moveForward:'KeyW',moveBackward:'KeyS',moveLeft:'KeyA',moveRight:'KeyD',jump:'Space',sprint:'ShiftLeft',crouch:'ControlLeft',interact:'KeyE',sit:'KeyF',spawn:'KeyI',pause:'Escape',blueprint:'Digit1',weapon:'Digit2',reload:'KeyR',hands:'Digit3',drop:'KeyQ'})[b.dataset.binding];b.textContent=this.formatBinding(code);});}
  syncFullscreenButton(){
    const button=this.byId('fullscreen-btn'),menuButton=this.byId('menu-fullscreen-btn');
    const active=!!(document.fullscreenElement||document.webkitFullscreenElement);
    if(button){button.innerHTML=active?'↙ <span>СВЕРНУТЬ</span>':'⛶ <span>РАЗВЕРНУТЬ</span>';button.title=active?'Свернуть полноэкранный режим':'Развернуть на весь экран';}
    if(menuButton){const label=menuButton.querySelector('b');if(label)label.textContent=active?'Оконный режим':'На весь экран';menuButton.title=active?'Выйти из полноэкранного режима':'Открыть игру на весь экран';menuButton.setAttribute('aria-pressed',String(active));}
  }
  async toggleFullscreen(){
    try{
      const active=!!(document.fullscreenElement||document.webkitFullscreenElement);
      if(!active){
        const root=document.documentElement,request=root.requestFullscreen||root.webkitRequestFullscreen;
        if(!request){this.toast('Полный экран не поддерживается этим браузером');return false;}
        await request.call(root);
        try{await screen.orientation?.lock?.('landscape');}catch{}
      }else{
        const exit=document.exitFullscreen||document.webkitExitFullscreen;
        if(exit)await exit.call(document);else{this.toast('Выход из полного экрана не поддерживается');return false;}
      }
      this.syncFullscreenButton();return true;
    }catch(e){this.toast('Полный экран недоступен в этом браузере');return false;}
  }

  syncProfile(){
    const nickname=(this.profile.nickname||'Игрок').trim()||'Игрок';
    const nameInput=this.byId('menu-nickname-input');if(nameInput&&document.activeElement!==nameInput)nameInput.value=nickname;
    const accountName=this.byId('account-name');if(accountName)accountName.textContent=nickname;
    this.byId('account-id').textContent=this.profile.id||'00000000';
    this.byId('account-avatar').src=this.profile.avatar||'./icons/avatar.svg';
    const avatarPreview=this.byId('profile-preview-img');if(avatarPreview)avatarPreview.src=this.profile.avatar||'./icons/avatar.svg';
  }
  openProfile(){
    this.profile=this.saves.getProfile();this.syncProfile();
    this.byId('nickname-input').value=this.profile.nickname||'Игрок';
    this.byId('profile-id-text').textContent=this.profile.id||'00000000';
    this.byId('profile-preview-img').src=this.profile.avatar||'./icons/avatar.svg';
    this.byId('save-profile-btn').disabled=false;
    this.showModal('profile-overlay');
  }
  async previewAvatar(file){
    if(!file)return;
    if(!file.type?.startsWith('image/')){this.toast('Выбери изображение');return;}
    if(file.size>8_000_000){this.toast('Изображение должно быть меньше 8 МБ');return;}
    const token=++this.avatarLoadToken;
    const button=this.byId('menu-save-profile-btn')||this.byId('save-profile-btn');
    this.avatarBusy=true;if(button)button.disabled=true;
    try{
      const dataUrl=await new Promise((resolve,reject)=>{
        const reader=new FileReader();reader.onerror=()=>reject(new Error('Не удалось прочитать файл'));
        reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file);
      });
      const image=await new Promise((resolve,reject)=>{
        const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(new Error('Формат изображения не поддерживается'));img.src=dataUrl;
      });
      if(token!==this.avatarLoadToken)return;
      const canvas=document.createElement('canvas');
      const side=192;canvas.width=side;canvas.height=side;
      const ctx=canvas.getContext('2d',{alpha:false});
      if(!ctx)throw new Error('Canvas недоступен');
      ctx.fillStyle='#18251b';ctx.fillRect(0,0,side,side);
      const scale=Math.max(side/image.width,side/image.height);
      const w=image.width*scale,h=image.height*scale;
      ctx.drawImage(image,(side-w)/2,(side-h)/2,w,h);
      const compressed=canvas.toDataURL('image/jpeg',.72);
      this.profile.avatar=compressed;
      const modalPreview=this.byId('profile-preview-img');if(modalPreview)modalPreview.src=compressed;
      const menuPreview=this.byId('account-avatar');if(menuPreview)menuPreview.src=compressed;
      this.toast('Изображение добавлено');
    }catch(error){if(token===this.avatarLoadToken){console.warn('Avatar import failed:',error);this.toast('Не удалось загрузить изображение');}}
    finally{if(token===this.avatarLoadToken){this.avatarBusy=false;if(button)button.disabled=false;}}
  }
  saveProfileFromMenu(){
    if(this.avatarBusy){this.toast('Изображение ещё загружается');return;}
    const nickname=(this.byId('menu-nickname-input')?.value||'Игрок').trim().replace(/[\u0000-\u001f]/g,'').slice(0,22)||'Игрок';
    const next={...this.profile,nickname,updatedAt:Date.now()};
    const saved=this.saves.saveProfile(next);this.profile=next;this.syncProfile();
    this.toast(saved===false?'Профиль сохранён до закрытия вкладки':'Профиль сохранён');
  }
  saveProfileFromForm(){
    if(this.avatarBusy){this.toast('Изображение ещё загружается');return;}
    const nickname=(this.byId('nickname-input').value||'Игрок').trim().replace(/[\u0000-\u001f]/g,'').slice(0,22)||'Игрок';
    const next={...this.profile,nickname,updatedAt:Date.now()};
    const saved=this.saves.saveProfile(next);
    this.profile=next;
    if(saved===false)this.toast('Профиль сохранён до закрытия вкладки');
    else this.toast('Профиль сохранён');
    this.syncProfile();this.hideModal('profile-overlay');
  }
  readSettings(){return {
    quality:this.byId('graphics-quality').value,shadows:this.byId('shadows-toggle').checked,antialias:this.byId('antialias-toggle').checked,adaptiveResolution:this.byId('adaptive-resolution-toggle')?.checked??true,
    limitObjects:this.byId('object-limit-toggle').checked,objectLimit:Number(this.byId('object-limit').value),
    sound:this.byId('sound-toggle').checked,volume:Number(this.byId('sound-volume').value),
    showFPS:this.byId('fps-toggle').checked,showStats:this.byId('stats-toggle').checked,showCrosshair:this.byId('crosshair-toggle')?.checked??true,
    cameraSensitivity:Number(this.byId('camera-sensitivity')?.value||1.15),fov:Number(this.byId('fov-range')?.value||78),crouchToggle:Boolean(this.byId('crouch-toggle')?.checked ?? false),physicsOnSpawn:this.settings.physicsOnSpawn??false
  };}
  syncSettings(){
    this.byId('graphics-quality').value=this.settings.quality;this.byId('shadows-toggle').checked=this.settings.shadows;this.byId('antialias-toggle').checked=this.settings.antialias;if(this.byId('adaptive-resolution-toggle'))this.byId('adaptive-resolution-toggle').checked=this.settings.adaptiveResolution!==false;
    this.byId('object-limit-toggle').checked=this.settings.limitObjects;this.byId('object-limit').value=String(this.settings.objectLimit);
    this.byId('sound-toggle').checked=this.settings.sound;this.byId('sound-volume').value=this.settings.volume;
    this.byId('fps-toggle').checked=this.settings.showFPS;this.byId('stats-toggle').checked=this.settings.showStats;if(this.byId('crosshair-toggle'))this.byId('crosshair-toggle').checked=this.settings.showCrosshair??true;if(this.byId('crouch-toggle'))this.byId('crouch-toggle').checked=this.settings.crouchToggle===true;if(this.byId('quick-crouch-toggle'))this.byId('quick-crouch-toggle').checked=this.settings.crouchToggle===true;
    if(this.byId('camera-sensitivity'))this.byId('camera-sensitivity').value=String(this.settings.cameraSensitivity??1.15);
    if(this.byId('fov-range'))this.byId('fov-range').value=String(this.settings.fov??78);
    if(this.byId('fov-value'))this.byId('fov-value').textContent=`${this.settings.fov??78}°`;
    if(this.byId('quick-fov'))this.byId('quick-fov').value=String(this.settings.fov??78);
    if(this.byId('quick-fov-value'))this.byId('quick-fov-value').textContent=`${this.settings.fov??78}°`;
    this.byId('object-limit-row').style.opacity=this.settings.limitObjects?'1':'.4';
    this.byId('quick-quality').value=this.settings.quality;this.byId('quick-shadows').checked=this.settings.shadows;this.byId('quick-antialias').checked=this.settings.antialias;if(this.byId('quick-adaptive-resolution'))this.byId('quick-adaptive-resolution').checked=this.settings.adaptiveResolution!==false;
    this.byId('quick-sound').checked=this.settings.sound;this.byId('quick-volume').value=this.settings.volume;
    this.byId('quick-limit-enabled').checked=this.settings.limitObjects;this.byId('quick-object-limit').value=String(this.settings.objectLimit);
    this.byId('quick-fps').checked=this.settings.showFPS;this.byId('quick-stats').checked=this.settings.showStats;
    this.byId('object-limit-value').textContent=String(this.settings.objectLimit);
    this.byId('quick-object-limit-value').textContent=String(this.settings.objectLimit);
    this.byId('sound-volume-value').textContent=`${this.settings.volume}%`;
    if(this.byId('camera-sensitivity-value'))this.byId('camera-sensitivity-value').textContent=`${(this.settings.cameraSensitivity??1.15).toFixed(2)}×`;
    this.byId('fps-readout').classList.toggle('hidden',!this.settings.showFPS);this.byId('stats-readout').classList.toggle('hidden',!this.settings.showStats);this.setCrosshairVisible(this.settings.showCrosshair??true);
  }
  updateSettingsFromForm(){this.settings={...this.settings,...this.readSettings()};this.saves.saveSettings(this.settings);this.syncSettings();this.callbacks.onSettingsChange?.(this.settings);}
  updateQuickSettings(){this.settings={...this.settings,quality:this.byId('quick-quality').value,shadows:this.byId('quick-shadows').checked,antialias:this.byId('quick-antialias').checked,adaptiveResolution:this.byId('quick-adaptive-resolution')?.checked??true,sound:this.byId('quick-sound').checked,volume:Number(this.byId('quick-volume').value),limitObjects:this.byId('quick-limit-enabled').checked,objectLimit:Number(this.byId('quick-object-limit').value),showFPS:this.byId('quick-fps').checked,showStats:this.byId('quick-stats').checked,showCrosshair:this.settings.showCrosshair??true,crouchToggle:Boolean(this.byId('quick-crouch-toggle')?.checked ?? this.settings.crouchToggle ?? false),fov:Number(this.byId('quick-fov')?.value||78)};this.saves.saveSettings(this.settings);this.syncSettings();this.callbacks.onSettingsChange?.(this.settings);}

  renderSaves(){
    const list=this.saves.list();const root=this.byId('saves-list');root.innerHTML='';
    if(!list.length){root.innerHTML='<div class="spawn-note">Нет сохранений</div>';return;}
    for(const save of list){
      const row=document.createElement('div');row.className='save-row';
      const thumb=document.createElement('div');thumb.className='save-thumb';thumb.style.backgroundImage=`url(./assets/maps/${save.mapKey||'FlatGrass'}.jpg)`;thumb.style.backgroundSize='cover';thumb.style.backgroundPosition='center';
      const meta=document.createElement('div');meta.className='save-meta';const title=document.createElement('b');title.textContent=save.name;const details=document.createElement('small');details.textContent=`${save.mapKey} · ${new Date(save.createdAt).toLocaleString('ru-RU')} · ${save.objects?.length||0} объектов`;meta.append(title,details);
      const load=document.createElement('button');load.textContent='Загрузить';load.addEventListener('click',()=>{this.hideModal('saves-overlay');this.callbacks.onLoadSave?.(save.id);});
      const remove=document.createElement('button');remove.textContent='×';remove.title='Удалить сохранение';remove.addEventListener('click',()=>{if(confirm('Удалить это сохранение?')){this.saves.delete(save.id);this.renderSaves();}});
      row.append(thumb,meta,load,remove);root.append(row);
    }
  }

  renderSpawnTab(tab){
    const root=this.byId('spawn-content');root.innerHTML='';
    if(tab==='props'){
      const cats=['Все',...new Set(PROP_LIBRARY.map(p=>p.category))];
      const row=document.createElement('div');row.className='spawn-category-row';
      cats.forEach(cat=>{const b=document.createElement('button');b.className='category-pill'+(this.spawnCategory===cat?' active':'');b.textContent=cat;b.dataset.category=cat;row.append(b);});root.append(row);
      const layout=document.createElement('div');layout.className='prop-browser-layout';
      const grid=document.createElement('div');grid.className='prop-grid';
      const available=PROP_LIBRARY.filter(p=>this.spawnCategory==='Все'||p.category===this.spawnCategory);
      available.forEach(p=>{
        const b=document.createElement('button');b.type='button';b.className='prop-card';b.dataset.spawnProp=p.key;
        b.title=`Создать: ${p.label}`;b.setAttribute('aria-label',`Создать ${p.label}`);
        const frame=document.createElement('span');frame.className='prop-thumb-frame';
        const img=document.createElement('img');img.loading='lazy';img.alt='';img.src=`./assets/previews/props/${p.key}.png`;
        img.onerror=()=>{img.remove();frame.classList.add('no-preview');};
        frame.append(img);
        const symbol=document.createElement('span');symbol.className='prop-symbol';symbol.textContent=p.icon||'◇';symbol.setAttribute('aria-hidden','true');frame.append(symbol);
        b.append(frame);
        const name=document.createElement('b');name.textContent=p.label;b.append(name);grid.append(b);
      });
      layout.append(grid);root.append(layout);
      const physics=document.createElement('label');physics.className='physics-toggle';physics.innerHTML='<span>Физика при создании</span><input id="physics-on-spawn" type="checkbox">';
      physics.querySelector('input').checked=!!this.settings.physicsOnSpawn;
      physics.querySelector('input').addEventListener('change',e=>{this.settings.physicsOnSpawn=e.target.checked;this.saves.saveSettings(this.settings);this.callbacks.onSettingsChange?.(this.settings);});root.append(physics);
    }else if(tab==='weapons'){
      root.innerHTML=`<div class="weapon-select-card"><canvas id="vintar-preview" width="520" height="250"></canvas><div class="weapon-select-meta"><div><b>Винтарь</b><small>Аркадное оружие · магазин 8</small></div><div class="weapon-actions"><button class="primary-btn" data-equip-weapon="1">Взять в руки</button><button class="outline-btn" data-spawn-vintar-prop="1">Создать как проп</button></div></div></div>`;
      this.renderWeaponPreview(this.byId('vintar-preview'));
    }else if(tab==='nexbots'){
      root.innerHTML=`<div class="spawn-form nexbot-form">
        <label>Название<input id="nexbot-name" type="text" maxlength="24" value="Нексбот"></label>
        <label>Картинка<input id="nexbot-image" type="file" accept="image/*"></label>
        <label>Поведение<select id="nexbot-mode"><option value="stand">Стоит</option><option value="wander">Блуждает</option><option value="follow">Преследует и наносит урон</option></select></label>
        <label>Здоровье <output id="nexbot-hp-value">100 HP</output><input id="nexbot-hp" type="range" min="10" max="1000" step="10" value="100"></label>
        <label>Размер <output id="nexbot-size-value">1.0×</output><input id="nexbot-size" type="range" min="0.5" max="2.6" step="0.1" value="1"></label>
        <button class="primary-btn" data-add-nexbot="1">Добавить</button>
      </div>`;
    }else if(tab==='tools'){
      const models=PROP_LIBRARY.filter(p=>!p.special&&p.key!=='vintar');
      const modelOptions=models.map(p=>`<option value="${p.key}">${p.label}</option>`).join('');
      root.innerHTML=`
        <section class="tool-section"><div class="spawn-section-title">ИНСТРУМЕНТЫ ЧЕРТЕЖА</div>
          <div class="tool-list blueprint-tool-list">
            <button class="tool-card" data-blueprint-action="move"><span>✥</span><b>Перемещать / замораживать</b><small>Нажми на объект, чтобы взять; повторно — отпустить. Заморозка фиксирует объект на месте.</small></button>
            <button class="tool-card" data-blueprint-action="delete"><span>×</span><b>Удалять</b><small>Удаляет объект или всю его группу.</small></button>
            <button class="tool-card" data-blueprint-action="duplicate"><span>▣</span><b>Дублировать</b><small>Выбери объект, размести копию и подтверди нажатием.</small></button>
            <button class="tool-card" data-blueprint-action="group"><span>▦</span><b>Группировать</b><small>Выбери несколько объектов, затем создай общую группу.</small></button>
            <button class="tool-card" data-blueprint-action="ungroup"><span>↗</span><b>Отделить объект</b><small>Отсоединяет только выбранный объект, остальные остаются в группе.</small></button>
          </div>
          <div id="blueprint-tool-status" class="spawn-note">Активно: Перемещение / заморозка</div>
          <div class="blueprint-group-actions"><span id="blueprint-selection-count">Выбрано: 0</span><button id="blueprint-group-commit" class="primary-btn" data-blueprint-commit="group" disabled>Создать группу</button><button class="outline-btn" data-blueprint-commit="clear">Снять выделение</button><button class="outline-btn" data-blueprint-freeze="1">Заморозить / включить физику</button></div>
        </section>
        <section class="tool-section"><div class="spawn-section-title">ТРИГГЕРНАЯ ЗОНА</div>
          <div class="spawn-form">
            <div class="logic-size-grid"><label>Ширина X, м<input id="trigger-width" type="number" min="0.5" max="60" step="0.5" value="4"></label><label>Высота Y, м<input id="trigger-height" type="number" min="0.5" max="40" step="0.5" value="3"></label><label>Глубина Z, м<input id="trigger-depth" type="number" min="0.5" max="60" step="0.5" value="4"></label></div>
            <label>Реагирует на<select id="trigger-react"><option value="player">Игрока</option><option value="nexbots">Нексботов</option><option value="props">Предметы</option><option value="all">Всех</option></select></label>
            <label>Тип зоны<select id="trigger-effect"><option value="damage">Постепенный урон</option><option value="kill">Зона уничтожения</option></select></label>
            <label>Урон в секунду<input id="trigger-damage" type="number" min="1" max="250" step="1" value="12"></label>
            <button class="primary-btn" data-create-trigger="1">Создать триггерную зону</button>
          </div>
          <div class="spawn-note">Зона появится перед игроком. Её размер и реакцию можно задать до создания.</div>
        </section>
        <section class="tool-section"><div class="spawn-section-title">СПАВНЕР ОБЪЕКТОВ</div>
          <div class="spawn-form">
            <div class="spawn-note">В качестве корпуса используется твой кубический деревянный ящик <b>kvadroIshik.glb</b>.</div>
            <label>Что создавать<select id="spawner-type"><option value="prop">Предмет / проп</option><option value="nexbot">Нексбот</option></select></label>
            <label class="spawner-prop-field">Предмет<select id="spawner-model">${modelOptions}</select></label>
            <label class="spawner-nexbot-field hidden">Имя нексбота<input id="spawner-nexbot-name" type="text" maxlength="24" value="Нексбот"></label>
            <label class="spawner-nexbot-field hidden">Поведение нексбота<select id="spawner-nexbot-mode"><option value="stand">Стоит</option><option value="wander">Блуждает</option><option value="follow">Следует за игроком</option></select></label>
            <label>Интервал, секунд<input id="spawner-interval" type="number" min="1" max="120" step="1" value="5"></label>
            <label>Максимум одновременно<input id="spawner-limit" type="number" min="1" max="50" step="1" value="5"></label>
            <label>Дистанция появления<input id="spawner-offset" type="number" min="1" max="10" step="0.5" value="2.5"></label>
            <button class="primary-btn" data-create-spawner="1">Поставить спавнер</button>
          </div>
        </section>`;
      this.setBlueprintAction(this.blueprintAction||'move',this.blueprintSelectionCount||0);
    }else if(tab==='world'){
      root.innerHTML=`<div class="world-controls">
        <label class="check-row"><span>Автоматически менять время</span><input id="day-cycle" type="checkbox" checked></label>
        <label>Текущее время суток <output id="time-label">День</output><input id="world-time" type="range" min="0" max="1" step="0.01" value="0.35"></label>
        <label class="check-row"><span>Физика при создании</span><input id="world-physics" type="checkbox"></label>
        <label class="check-row"><span>Облака</span><input id="world-clouds" type="checkbox" checked></label>
        <label class="check-row"><span>Туман</span><input id="world-fog" type="checkbox" checked></label>
        <label>Погода<select id="world-weather"><option value="auto">Авто (по карте)</option><option value="clear">Ясно</option><option value="rain">Дождь</option><option value="snow">Снегопад</option></select></label>
        <button class="outline-btn" data-world-apply="1">Применить</button>
      </div>`;
      const env=this.callbacks.getEnvironment?.()||{};
      this.byId('day-cycle').checked=env.dayCycle??true;this.byId('world-time').value=env.time??.35;
      this.byId('world-physics').checked=!!this.settings.physicsOnSpawn;this.byId('world-fog').checked=env.fog??true;this.byId('world-clouds').checked=env.clouds??true;this.byId('world-weather').value=env.weatherMode||'auto';this.updateTimeLabel();
    }
  }

  ensurePreviewRenderer(){
    if(this.previewRenderer)return;
    this.previewSurface=document.createElement('canvas');this.previewSurface.width=420;this.previewSurface.height=280;
    this.previewRenderer=new THREE.WebGLRenderer({canvas:this.previewSurface,antialias:false,alpha:true,preserveDrawingBuffer:true,powerPreference:'low-power'});
    this.previewRenderer.setPixelRatio(1);this.previewRenderer.setSize(420,280,false);
    this.previewRenderer.outputColorSpace=THREE.SRGBColorSpace;this.previewRenderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.previewScene=new THREE.Scene();this.previewScene.background=null;this.previewRenderer.setClearColor(0x000000,0);
    this.previewScene.add(new THREE.HemisphereLight(0xe6f0dd,0x455443,2.1));
    const keyLight=new THREE.DirectionalLight(0xfff2d8,2.6);keyLight.position.set(3.5,5,4);this.previewScene.add(keyLight);
    const fill=new THREE.DirectionalLight(0x9fcb80,1.1);fill.position.set(-4,2,-3);this.previewScene.add(fill);
    this.previewCamera=new THREE.PerspectiveCamera(33,420/280,.01,200);
  }
  drawPreviewToCanvas(canvas){
    if(!canvas?.isConnected||!this.previewRenderer)return;
    const ctx=canvas.getContext('2d');if(!ctx)return;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    try{ctx.drawImage(this.previewSurface,0,0,canvas.width,canvas.height);}catch{}
  }
  createPreviewFallback(key){
    const group=new THREE.Group();
    const wood=new THREE.MeshStandardMaterial({color:0x765033,roughness:.9});
    const metal=new THREE.MeshStandardMaterial({color:0x69747a,metalness:.68,roughness:.42});
    const concrete=new THREE.MeshStandardMaterial({color:0x8c928d,roughness:1});
    const addBox=(w,h,d,mat,x=0,y=0,z=0)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;};
    if(key==='WoodStool'){
      addBox(.72,.09,.72,wood,0,.745,0);for(const x of [-.285,.285])for(const z of [-.285,.285])addBox(.085,.70,.085,wood,x,.35,z);
      for(const y of [.29,.42]){for(const z of [-.255,.255])addBox(.56,.055,.055,wood,0,y,z);for(const x of [-.255,.255]){const b=addBox(.56,.055,.055,wood,x,y,0);b.rotation.y=Math.PI/2;}}
    }else if(key==='podon'){
      for(let i=-2;i<=2;i++)addBox(.18,.10,1.18,wood,i*.2,.55,0);
      for(const x of [-.42,0,.42]){addBox(1.02,.12,.16,wood,x,.16,0);addBox(.16,.42,.16,wood,x,.34,0);}
    }else if(key==='kirpich')addBox(.9,.42,.46,concrete);
    else if(key==='MeshokCementa'){
      const sack=new THREE.Mesh(new THREE.CapsuleGeometry(.27,.55,6,12),new THREE.MeshStandardMaterial({color:0xb2b2a4,roughness:1}));sack.scale.set(1,.85,.8);sack.position.y=.42;group.add(sack);
    }else if(key==='SlabMetal'||key==='StenaMetal')addBox(key==='StenaMetal'?.28:1.25,key==='StenaMetal'?1.6:.15,1.15,metal);
    else if(key==='SlabWood'||key==='StenaWood'||key==='StenaRedWood')addBox(key==='StenaWood'||key==='StenaRedWood'?.28:1.25,key==='StenaWood'||key==='StenaRedWood'?1.6:.15,1.15,wood);
    else if(key==='vintar'){addBox(1.45,.12,.12,metal,0,0,0);addBox(.36,.18,.16,wood,-.35,-.12,.03);addBox(.38,.10,.12,wood,.42,-.08,0);}
    else addBox(.8,.8,.8,concrete);
    return group;
  }
  async renderLivePreview(key,canvas){
    const token=++this.previewRequest;
    let object;
    try{object=await this.callbacks.onPropPreview?.(key);if(!object)throw new Error('3D model is unavailable');}
    catch(error){console.warn('Using 3D preview fallback:',key,error);object=this.createPreviewFallback(key);}
    if(!object||!canvas?.isConnected||token!==this.previewRequest)return;
    try{
      this.ensurePreviewRenderer();
      if(token!==this.previewRequest)return;
      if(this.previewGroup)this.previewScene.remove(this.previewGroup);
      const group=new THREE.Group();group.add(object);this.previewGroup=group;this.previewScene.add(group);
      group.updateMatrixWorld(true);
      const box=new THREE.Box3().setFromObject(group);const center=box.getCenter(new THREE.Vector3());
      group.position.sub(center);group.rotation.y=-.48;group.updateMatrixWorld(true);
      const fitted=new THREE.Box3().setFromObject(group);const sphere=fitted.getBoundingSphere(new THREE.Sphere());
      const radius=Math.max(sphere.radius,.05);const distance=radius/Math.sin(THREE.MathUtils.degToRad(this.previewCamera.fov*.5))*1.18;
      this.previewCamera.position.set(distance*.86,distance*.54,distance*1.2);this.previewCamera.lookAt(0,0,0);
      this.previewRenderer.render(this.previewScene,this.previewCamera);this.drawPreviewToCanvas(canvas);
    }catch(error){console.warn('Preview render failed:',key,error);}
  }
  async renderWeaponPreview(canvas){return this.renderLivePreview('vintar',canvas);}

  updateTimeLabel(){const el=this.byId('time-label');const t=Number(this.byId('world-time')?.value||.35);if(el)el.textContent=t<.22?'Ночь':t<.32?'Рассвет':t<.72?'День':t<.82?'Закат':'Ночь';}
  handleSpawnClick(e){
    const category=e.target.closest('[data-category]');if(category){this.spawnCategory=category.dataset.category;this.renderSpawnTab('props');return;}
    const prop=e.target.closest('[data-spawn-prop]');if(prop){const key=prop.dataset.spawnProp;if(key)this.callbacks.onSpawnProp?.(key);return;}
    if(e.target.closest('[data-equip-weapon]')){this.callbacks.onEquipWeapon?.();this.selectToolButton('vintar-btn');this.setSpawnOpen(false);return;}
    if(e.target.closest('[data-spawn-vintar-prop]')){this.callbacks.onSpawnProp?.('vintar');this.setSpawnOpen(false);return;}
    const blueprint=e.target.closest('[data-blueprint-action]');if(blueprint){this.callbacks.onToolMode?.('blueprint');this.callbacks.onBlueprintAction?.(blueprint.dataset.blueprintAction);this.setToolName('Чертёж');this.setSpawnOpen(false);return;}
    if(e.target.closest('[data-blueprint-commit=\"group\"]')){this.callbacks.onBlueprintCommit?.('group');return;}
    if(e.target.closest('[data-blueprint-commit=\"clear\"]')){this.callbacks.onBlueprintCommit?.('clear');return;}
    if(e.target.closest('[data-blueprint-freeze]')){this.callbacks.onToolAction?.('freeze');return;}
    if(e.target.closest('[data-create-trigger]')){const values={width:Number(this.byId('trigger-width').value),height:Number(this.byId('trigger-height').value),depth:Number(this.byId('trigger-depth').value),reactTo:this.byId('trigger-react').value,effect:this.byId('trigger-effect').value,damagePerSecond:Number(this.byId('trigger-damage').value)};this.callbacks.onCreateTrigger?.(values);return;}
    if(e.target.closest('[data-create-spawner]')){const values={type:this.byId('spawner-type').value,modelKey:this.byId('spawner-model').value,name:this.byId('spawner-nexbot-name').value,mode:this.byId('spawner-nexbot-mode').value,interval:Number(this.byId('spawner-interval').value),maxAlive:Number(this.byId('spawner-limit').value),offset:Number(this.byId('spawner-offset').value)};this.callbacks.onCreateSpawner?.(values);return;}
    if(e.target.closest('[data-add-nexbot]')){this.createNexbotFromForm();return;}
    if(e.target.closest('[data-world-apply]')){this.applyWorldSettings();return;}
  }
  handleSpawnChange(e){if(e.target.id==='spawner-type'){document.querySelectorAll('.spawner-prop-field').forEach(el=>el.classList.toggle('hidden',e.target.value!=='prop'));document.querySelectorAll('.spawner-nexbot-field').forEach(el=>el.classList.toggle('hidden',e.target.value!=='nexbot'));}if(e.target.id==='world-time')this.updateTimeLabel();if(e.target.id==='nexbot-hp'){const out=this.byId('nexbot-hp-value');if(out)out.textContent=`${e.target.value} HP`;}if(e.target.id==='nexbot-size'){const out=this.byId('nexbot-size-value');if(out)out.textContent=`${Number(e.target.value).toFixed(1)}×`;}if(e.target.id==='world-physics'){this.settings.physicsOnSpawn=e.target.checked;this.saves.saveSettings(this.settings);this.callbacks.onSettingsChange?.(this.settings);}}
  handleWorldInput(e){if(e.target.id==='world-time')this.updateTimeLabel();if(e.target.id==='nexbot-hp'){const out=this.byId('nexbot-hp-value');if(out)out.textContent=`${e.target.value} HP`;}if(e.target.id==='nexbot-size'){const out=this.byId('nexbot-size-value');if(out)out.textContent=`${Number(e.target.value).toFixed(1)}×`;}}
  applyWorldSettings(){const values={dayCycle:this.byId('day-cycle').checked,time:Number(this.byId('world-time').value),fog:this.byId('world-fog').checked,clouds:this.byId('world-clouds')?.checked??true,weatherMode:this.byId('world-weather')?.value||'auto'};this.settings.physicsOnSpawn=this.byId('world-physics').checked;this.saves.saveSettings(this.settings);this.callbacks.onWorldSettings?.(values);this.callbacks.onSettingsChange?.(this.settings);this.toast('Настройки мира применены');}
  async createNexbotFromForm(){const file=this.byId('nexbot-image')?.files?.[0];let imageData='';if(file){if(file.size>5_000_000){this.toast('Исходное изображение должно быть меньше 5 МБ');return;}imageData=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');const scale=Math.min(1,512/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.78));};img.onerror=()=>resolve('');img.src=reader.result;};reader.onerror=()=>resolve('');reader.readAsDataURL(file);});}this.callbacks.onAddNexbot?.({name:this.byId('nexbot-name')?.value||'Нексбот',imageData,mode:this.byId('nexbot-mode')?.value||'stand',hp:Number(this.byId('nexbot-hp')?.value||100),maxHp:Number(this.byId('nexbot-hp')?.value||100),size:Number(this.byId('nexbot-size')?.value||1)});}
}
