import { APP, PROP_LIBRARY } from '../config.js';

export class UIManager {
  constructor(saveSystem){this.saves=saveSystem;this.callbacks={};this.settings=this.saves.getSettings(APP.defaultSettings);this.profile=this.saves.getProfile();this.activeScreen='main-menu';this.spawnTab='props';this.spawnCategory='Все';this.toastTimer=null;this.bindBase();this.syncProfile();this.syncSettings();}
  setCallbacks(callbacks){this.callbacks=callbacks;}
  byId(id){return document.getElementById(id);}
  showScreen(id){document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));this.byId(id)?.classList.add('active');this.activeScreen=id;}
  isGameActive(){return this.activeScreen==='game-screen'&&this.byId('pause-overlay')?.classList.contains('hidden')&&this.byId('game-settings-overlay')?.classList.contains('hidden');}
  showGame(mapKey){this.byId('hud-map-name').textContent=mapKey;this.showScreen('game-screen');this.setSpawnOpen(false);this.hideModal('pause-overlay');this.hideModal('game-settings-overlay');}
  showMain(){this.showScreen('main-menu');}
  showSingle(){this.renderSaves();this.showScreen('single-menu');}
  openSettings(){this.syncSettings();this.showScreen('settings-screen');}
  showPause(){this.showModal('pause-overlay');this.byId('spawn-panel').classList.add('hidden');this.byId('tool-dock').classList.add('hidden');}
  hidePause(){this.hideModal('pause-overlay');}
  showModal(id){this.byId(id)?.classList.remove('hidden');}
  hideModal(id){this.byId(id)?.classList.add('hidden');}
  toast(message){const el=this.byId('toast');el.textContent=message;el.classList.remove('hidden');clearTimeout(this.toastTimer);this.toastTimer=setTimeout(()=>el.classList.add('hidden'),2600);}
  setToolName(name){this.byId('hud-tool-name').textContent=name;}
  setToolDockVisible(v){this.toolDockEnabled=v;this.syncToolDock();}
  syncToolDock(){const duplicateOpen=!this.byId('dup-controls').classList.contains('hidden');this.byId('tool-dock').classList.toggle('hidden',!this.toolDockEnabled||duplicateOpen);}
  setDuplicateControls(v){this.byId('dup-controls').classList.toggle('hidden',!v);this.syncToolDock();}
  setDuplicateDistance(value){this.byId('dup-distance').value=String(value);this.byId('dup-distance-value').textContent=`${Number(value).toFixed(1)} м`;}
  setDuplicateAxis(axis){this.byId('dup-controls').querySelectorAll('[data-axis]').forEach(b=>b.classList.toggle('active',b.dataset.axis===axis));}
  updateToolDockState(physicsEnabled){this.byId('tool-freeze').textContent=physicsEnabled?'Заморозить':'Включить физику';}
  setSpawnOpen(open){this.byId('spawn-panel').classList.toggle('hidden',!open);if(open){this.renderSpawnTab(this.spawnTab);}}
  setFps(fps){this.byId('fps-readout').textContent=`FPS: ${fps}`;this.byId('fps-readout').classList.toggle('hidden',!this.settings.showFPS);}
  setStats({objects=0,map='FlatGrass',nexbots=0}){this.byId('stats-readout').innerHTML=`Объекты: ${objects}<br>Персонажи: ${nexbots}<br>Карта: ${map}`;this.byId('stats-readout').classList.toggle('hidden',!this.settings.showStats);}

  bindBase(){
    this.byId('single-game-btn').addEventListener('click',()=>this.showSingle());
    this.byId('settings-btn').addEventListener('click',()=>this.openSettings());
    this.byId('multiplayer-btn').addEventListener('click',()=>this.showModal('multiplayer-modal'));
    this.byId('close-multiplayer').addEventListener('click',()=>this.hideModal('multiplayer-modal'));
    this.byId('exit-btn').addEventListener('click',()=>this.showModal('exit-modal'));
    this.byId('close-exit-modal').addEventListener('click',()=>this.hideModal('exit-modal'));
    document.querySelectorAll('[data-back="main"]').forEach(b=>b.addEventListener('click',()=>this.showMain()));
    document.querySelectorAll('.map-card').forEach(b=>b.addEventListener('click',()=>this.callbacks.onStartMap?.(b.dataset.map)));
    this.byId('load-saves-btn').addEventListener('click',()=>{this.renderSaves();this.showModal('saves-overlay');});
    document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>this.hideModal(b.dataset.close)));
    this.byId('edit-account').addEventListener('click',()=>this.openProfile());
    this.byId('save-profile-btn').addEventListener('click',()=>this.saveProfileFromForm());
    this.byId('avatar-upload').addEventListener('change',e=>this.previewAvatar(e.target.files?.[0]));
    this.byId('pause-btn').addEventListener('click',()=>this.callbacks.onPause?.());
    this.byId('resume-btn').addEventListener('click',()=>this.callbacks.onResume?.());
    this.byId('save-game-btn').addEventListener('click',()=>this.callbacks.onSave?.());
    this.byId('return-maps-btn').addEventListener('click',()=>this.callbacks.onReturnToMaps?.());
    this.byId('pause-settings-btn').addEventListener('click',()=>this.showModal('game-settings-overlay'));
    this.byId('close-game-settings').addEventListener('click',()=>this.hideModal('game-settings-overlay'));
    this.byId('back-to-pause').addEventListener('click',()=>this.hideModal('game-settings-overlay'));
    this.byId('open-spawn-btn').addEventListener('click',()=>this.setSpawnOpen(!this.isSpawnOpen()));
    this.byId('close-spawn-btn').addEventListener('click',()=>this.setSpawnOpen(false));
    document.querySelectorAll('.spawn-tab').forEach(b=>b.addEventListener('click',()=>{this.spawnTab=b.dataset.tab;document.querySelectorAll('.spawn-tab').forEach(x=>x.classList.toggle('active',x===b));this.renderSpawnTab(this.spawnTab);}));
    this.byId('fullscreen-btn').addEventListener('click',()=>this.toggleFullscreen());
    this.byId('minimize-btn').addEventListener('click',()=>this.minimizeFullscreen());
    this.byId('blueprint-btn').addEventListener('click',()=>{this.callbacks.onToolMode?.('blueprint');this.selectToolButton('blueprint-btn');});
    this.byId('scan-btn').addEventListener('click',()=>{this.callbacks.onToolMode?.('scanner');this.selectToolButton('scan-btn');this.callbacks.onToolAction?.('scan');});
    this.byId('tool-grab').addEventListener('click',()=>this.callbacks.onToolAction?.('grab'));
    this.byId('tool-freeze').addEventListener('click',()=>this.callbacks.onToolAction?.('freeze'));
    this.byId('tool-duplicate').addEventListener('click',()=>this.callbacks.onToolAction?.('duplicate'));
    this.byId('tool-delete').addEventListener('click',()=>this.callbacks.onToolAction?.('delete'));
    this.byId('tool-release').addEventListener('click',()=>this.callbacks.onToolAction?.('release'));
    this.byId('dup-cancel').addEventListener('click',()=>this.callbacks.onDuplicate?.('cancel'));
    this.byId('dup-confirm').addEventListener('click',()=>this.callbacks.onDuplicate?.('confirm'));
    this.byId('dup-controls').querySelectorAll('[data-axis]').forEach(b=>b.addEventListener('click',()=>this.callbacks.onDuplicate?.('axis',b.dataset.axis)));
    this.byId('dup-distance').addEventListener('input',e=>this.callbacks.onDuplicate?.('distance',Number(e.target.value)));
    this.byId('scan-btn').addEventListener('dblclick',e=>e.preventDefault());
    this.byId('mobile-jump').addEventListener('contextmenu',e=>e.preventDefault());
    ['graphics-quality','shadows-toggle','antialias-toggle','object-limit-toggle','object-limit','sound-toggle','sound-volume','fps-toggle','stats-toggle'].forEach(id=>this.byId(id).addEventListener('change',()=>this.updateSettingsFromForm()));
    ['quick-quality','quick-shadows','quick-antialias','quick-sound','quick-volume','quick-limit-enabled','quick-object-limit','quick-fps','quick-stats'].forEach(id=>this.byId(id).addEventListener('change',()=>this.updateQuickSettings()));
    this.byId('spawn-content').addEventListener('click',e=>this.handleSpawnClick(e));
    this.byId('spawn-content').addEventListener('change',e=>this.handleSpawnChange(e));
    this.byId('spawn-content').addEventListener('input',e=>this.handleWorldInput(e));
    window.addEventListener('resize',()=>this.callbacks.onResize?.());
  }

  isSpawnOpen(){return !this.byId('spawn-panel').classList.contains('hidden');}
  selectToolButton(id){this.byId('blueprint-btn').classList.toggle('selected',id==='blueprint-btn');this.byId('scan-btn').classList.toggle('selected',id==='scan-btn');}
  async toggleFullscreen(){try{if(!document.fullscreenElement){await document.documentElement.requestFullscreen?.();try{await screen.orientation?.lock?.('landscape');}catch{}}else await document.exitFullscreen?.();}catch(e){this.toast('Полный экран недоступен в этом браузере');}}
  async minimizeFullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else this.toast('Сверни приложение системным жестом телефона или кнопкой окна');}catch{}}

  syncProfile(){this.byId('account-name').textContent=this.profile.nickname||'Игрок';this.byId('account-id').textContent=this.profile.id;this.byId('account-avatar').src=this.profile.avatar||'./icons/avatar.svg';}
  openProfile(){this.byId('nickname-input').value=this.profile.nickname||'Игрок';this.byId('profile-id-text').textContent=this.profile.id;this.byId('profile-preview-img').src=this.profile.avatar||'./icons/avatar.svg';this.showModal('profile-overlay');}
  previewAvatar(file){if(!file)return;if(file.size>5_000_000){this.toast('Исходное изображение должно быть меньше 5 МБ');return;}const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');const scale=Math.min(1,256/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);this.profile.avatar=canvas.toDataURL('image/jpeg',.8);this.byId('profile-preview-img').src=this.profile.avatar;};img.src=reader.result;};reader.readAsDataURL(file);}
  saveProfileFromForm(){this.profile.nickname=(this.byId('nickname-input').value||'Игрок').trim().slice(0,22);this.saves.saveProfile(this.profile);this.syncProfile();this.hideModal('profile-overlay');this.toast('Профиль сохранён');}

  readSettings(){return {
    quality:this.byId('graphics-quality').value,shadows:this.byId('shadows-toggle').checked,antialias:this.byId('antialias-toggle').checked,
    limitObjects:this.byId('object-limit-toggle').checked,objectLimit:Number(this.byId('object-limit').value),
    sound:this.byId('sound-toggle').checked,volume:Number(this.byId('sound-volume').value),
    showFPS:this.byId('fps-toggle').checked,showStats:this.byId('stats-toggle').checked,
    physicsOnSpawn:this.settings.physicsOnSpawn??false
  };}
  syncSettings(){
    this.byId('graphics-quality').value=this.settings.quality;this.byId('shadows-toggle').checked=this.settings.shadows;this.byId('antialias-toggle').checked=this.settings.antialias;
    this.byId('object-limit-toggle').checked=this.settings.limitObjects;this.byId('object-limit').value=String(this.settings.objectLimit);
    this.byId('sound-toggle').checked=this.settings.sound;this.byId('sound-volume').value=this.settings.volume;
    this.byId('fps-toggle').checked=this.settings.showFPS;this.byId('stats-toggle').checked=this.settings.showStats;
    this.byId('object-limit-row').style.opacity=this.settings.limitObjects?'1':'.4';
    this.byId('quick-quality').value=this.settings.quality;this.byId('quick-shadows').checked=this.settings.shadows;this.byId('quick-antialias').checked=this.settings.antialias;this.byId('quick-sound').checked=this.settings.sound;this.byId('quick-volume').value=this.settings.volume;this.byId('quick-limit-enabled').checked=this.settings.limitObjects;this.byId('quick-object-limit').value=String(this.settings.objectLimit);this.byId('quick-fps').checked=this.settings.showFPS;this.byId('quick-stats').checked=this.settings.showStats;
    this.byId('fps-readout').classList.toggle('hidden',!this.settings.showFPS);this.byId('stats-readout').classList.toggle('hidden',!this.settings.showStats);
  }
  updateSettingsFromForm(){this.settings={...this.settings,...this.readSettings()};this.saves.saveSettings(this.settings);this.syncSettings();this.callbacks.onSettingsChange?.(this.settings);}
  updateQuickSettings(){this.settings={...this.settings,quality:this.byId('quick-quality').value,shadows:this.byId('quick-shadows').checked,antialias:this.byId('quick-antialias').checked,sound:this.byId('quick-sound').checked,volume:Number(this.byId('quick-volume').value),limitObjects:this.byId('quick-limit-enabled').checked,objectLimit:Number(this.byId('quick-object-limit').value),showFPS:this.byId('quick-fps').checked,showStats:this.byId('quick-stats').checked};this.saves.saveSettings(this.settings);this.syncSettings();this.callbacks.onSettingsChange?.(this.settings);}

  renderSaves(){
    const list=this.saves.list();const root=this.byId('saves-list');root.innerHTML='';
    if(!list.length){root.innerHTML='<div class="spawn-note">Пока нет сохранений. Запусти карту и нажми «Сохранить прогресс» в меню паузы.</div>';return;}
    for(const save of list){
      const row=document.createElement('div');row.className='save-row';
      const thumb=document.createElement('div');thumb.className='save-thumb';thumb.style.background=save.mapKey==='FlatSnow'?'linear-gradient(140deg,#eaf0eb,#839d9a)':save.mapKey==='FlatSand'?'linear-gradient(140deg,#d9c18e,#8d744b)':'linear-gradient(140deg,#76a453,#304e32)';
      const meta=document.createElement('div');meta.className='save-meta';const title=document.createElement('b');title.textContent=save.name;const details=document.createElement('small');details.textContent=`${save.mapKey} · ${new Date(save.createdAt).toLocaleString('ru-RU')} · ${save.objects?.length||0} объектов`;meta.append(title,details);
      const load=document.createElement('button');load.textContent='Загрузить';load.addEventListener('click',()=>{this.hideModal('saves-overlay');this.callbacks.onLoadSave?.(save.id);});
      const remove=document.createElement('button');remove.textContent='×';remove.title='Удалить сохранение';remove.addEventListener('click',()=>{if(confirm('Удалить это сохранение?')){this.saves.delete(save.id);this.renderSaves();}});
      row.append(thumb,meta,load,remove);root.append(row);
    }
  }

  renderSpawnTab(tab){const root=this.byId('spawn-content');root.innerHTML='';
    if(tab==='props'){
      const title=document.createElement('div');title.className='spawn-section-title';title.textContent='ВЫБЕРИ КАТЕГОРИЮ';root.append(title);
      const cats=['Все','Дом','Улица','Лес','Стройка'];const row=document.createElement('div');row.className='spawn-category-row';
      cats.forEach(cat=>{const b=document.createElement('button');b.className='category-pill'+(this.spawnCategory===cat?' active':'');b.textContent=cat;b.dataset.category=cat;row.append(b);});root.append(row);
      const grid=document.createElement('div');grid.className='prop-grid';
      PROP_LIBRARY.filter(p=>this.spawnCategory==='Все'||p.category===this.spawnCategory).forEach(p=>{const b=document.createElement('button');b.className='prop-card';b.dataset.spawnProp=p.key;b.innerHTML=`<span class="prop-icon">${p.icon}</span><span><b></b><small></small></span>`;b.querySelector('b').textContent=p.label;b.querySelector('small').textContent=p.description;grid.append(b);});root.append(grid);
      const note=document.createElement('div');note.className='spawn-note';note.textContent='Выбери объект — он появится перед игроком. Физику при создании можно включить ниже или в настройках мира.';root.append(note);
      const physics=document.createElement('label');physics.className='spawn-form check-row';physics.innerHTML='<span style="font-size:10px">Физика сразу после создания</span><input id="physics-on-spawn" type="checkbox">';physics.querySelector('input').checked=!!this.settings.physicsOnSpawn;physics.querySelector('input').addEventListener('change',e=>{this.settings.physicsOnSpawn=e.target.checked;this.saves.saveSettings(this.settings);this.callbacks.onSettingsChange?.(this.settings);});root.append(physics);
    }else if(tab==='nexbots'){
      root.innerHTML=`<div class="spawn-section-title">ДОБАВИТЬ ПЕРСОНАЖА</div><div class="spawn-form">
        <label>Название<input id="nexbot-name" type="text" maxlength="24" value="Нексбот"></label>
        <label>Картинка с устройства<input id="nexbot-image" type="file" accept="image/*"></label>
        <label>Поведение<select id="nexbot-mode"><option value="stand">Стоит на месте</option><option value="wander">Мирно блуждает</option><option value="follow">Следует и ставит метку касанием</option></select></label>
        <div class="spawn-note">Персонаж использует загруженную картинку как игровой спрайт. Система не наносит урон: при сближении может только показать уведомление о касании.</div>
        <button class="primary-btn" data-add-nexbot="1">Добавить на карту</button>
      </div>`;
    }else if(tab==='tools'){
      root.innerHTML=`<div class="spawn-section-title">ИНСТРУМЕНТЫ</div><div class="tool-list">
        <button class="tool-card" data-tool-mode="blueprint"><span>▤</span><span><b>Чертёж</b><small>Брать, переносить, замораживать, дублировать и удалять пропы</small></span></button>
        <button class="tool-card" data-tool-mode="scanner"><span>⌕</span><span><b>Сканер</b><small>Определяет объект под центральным прицелом</small></span></button>
      </div><div class="spawn-note">Для переноса используй кнопку «Взять». Колёсико мыши или жест прокрутки меняет расстояние. В режиме дублирования оси X/Y/Z переключаются кнопками или клавишами.</div>`;
    }else if(tab==='world'){
      root.innerHTML=`<div class="spawn-section-title">ОКРУЖЕНИЕ МИРА</div><div class="world-controls">
        <label class="check-row"><span>Смена дня и ночи</span><input id="day-cycle" type="checkbox" checked></label>
        <label>Время суток <span id="time-label">День</span><input id="world-time" type="range" min="0" max="1" step="0.01" value="0.35"></label>
        <label class="check-row"><span>Физика при создании пропов</span><input id="world-physics" type="checkbox"></label>
        <label class="check-row"><span>Туман горизонта</span><input id="world-fog" type="checkbox" checked></label>
        <button class="outline-btn" data-world-apply="1">Применить настройки мира</button>
      </div><div class="spawn-note">Небо использует плавный градиент без видимых границ куба или сферы. Изменения сохраняются вместе с картой.</div>`;
      const env=this.callbacks.getEnvironment?.()||{};
      this.byId('day-cycle').checked=env.dayCycle??true;this.byId('world-time').value=env.time??.35;this.byId('world-physics').checked=!!this.settings.physicsOnSpawn;this.byId('world-fog').checked=env.fog??true;this.updateTimeLabel();
    }
  }

  updateTimeLabel(){const el=this.byId('time-label');const t=Number(this.byId('world-time')?.value||.35);if(el)el.textContent=t<.22?'Ночь':t<.32?'Рассвет':t<.72?'День':t<.82?'Закат':'Ночь';}
  handleSpawnClick(e){
    const category=e.target.closest('[data-category]');if(category){this.spawnCategory=category.dataset.category;this.renderSpawnTab('props');return;}
    const prop=e.target.closest('[data-spawn-prop]');if(prop){this.callbacks.onSpawnProp?.(prop.dataset.spawnProp);return;}
    const tool=e.target.closest('[data-tool-mode]');if(tool){this.callbacks.onToolMode?.(tool.dataset.toolMode);this.setToolName(tool.dataset.toolMode==='scanner'?'Сканер':'Чертёж');this.setSpawnOpen(false);return;}
    if(e.target.closest('[data-add-nexbot]')){this.createNexbotFromForm();return;}
    if(e.target.closest('[data-world-apply]')){this.applyWorldSettings();return;}
  }
  handleSpawnChange(e){if(e.target.id==='world-time')this.updateTimeLabel();if(e.target.id==='world-physics'){this.settings.physicsOnSpawn=e.target.checked;this.saves.saveSettings(this.settings);this.callbacks.onSettingsChange?.(this.settings);}}
  handleWorldInput(e){if(e.target.id==='world-time')this.updateTimeLabel();}
  applyWorldSettings(){const values={dayCycle:this.byId('day-cycle').checked,time:Number(this.byId('world-time').value),fog:this.byId('world-fog').checked};this.settings.physicsOnSpawn=this.byId('world-physics').checked;this.saves.saveSettings(this.settings);this.callbacks.onWorldSettings?.(values);this.callbacks.onSettingsChange?.(this.settings);this.toast('Настройки мира применены');}
  async createNexbotFromForm(){const file=this.byId('nexbot-image')?.files?.[0];let imageData='';if(file){if(file.size>5_000_000){this.toast('Исходное изображение должно быть меньше 5 МБ');return;}imageData=await new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>{const img=new Image();img.onload=()=>{const canvas=document.createElement('canvas');const scale=Math.min(1,512/Math.max(img.width,img.height));canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);resolve(canvas.toDataURL('image/jpeg',.78));};img.onerror=()=>resolve('');img.src=reader.result;};reader.onerror=()=>resolve('');reader.readAsDataURL(file);});}this.callbacks.onAddNexbot?.({name:this.byId('nexbot-name')?.value||'Нексбот',imageData,mode:this.byId('nexbot-mode')?.value||'stand'});}
}
