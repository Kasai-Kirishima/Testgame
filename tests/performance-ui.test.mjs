import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read=(p)=>readFile(new URL(p,import.meta.url),'utf8');

test('mobile renderer keeps native-pixel clarity with gentle adaptive scaling',async()=>{
  const app=await read('../src/core/App.js');
  const world=await read('../src/world/WorldManager.js');
  assert.match(app,/setPixelRatio\(Math\.min\(matchMedia\('\(pointer: coarse\)'\)\.matches\?1\.15:1\.0,window\.devicePixelRatio\|\|1\)\)/);
  assert.match(app,/this\.adaptiveScale=1/);
  assert.match(world,/tier==='high'\?1\.3:tier==='low'\?\.90:1\.15/);
  assert.match(world,/coarse\?\.90:\.70/);
  assert.match(world,/shadows=!coarse/);
});

test('clouds use an instanced batch and mobile weather is reduced',async()=>{
  const world=await read('../src/world/WorldManager.js');
  assert.match(world,/new THREE\.InstancedMesh/);
  assert.match(world,/coarse\?14:36/);
  assert.match(world,/next==='rain'\?30:22/);
});

test('physics uses fixed step and spatial broadphase',async()=>{
  const physics=await read('../src/systems/PhysicsSystem.js');
  assert.match(physics,/stepSize=this\.mobile\?1\/60:1\/90/);
  assert.match(physics,/maxSubsteps=this\.mobile\?8:12/);
  assert.match(physics,/const boxes=new Map\(\),grid=new Map\(\)/);
  assert.match(physics,/grid\.get\(key\(x,z\)\)/);
});

test('viewmodel hides when empty and uses opaque depth-tested arms and reload grip',async()=>{
  const avatar=await read('../src/player/PlayerAvatar.js');
  assert.match(avatar,/const showArms=this\.visible&&\(weapon\|\|blueprint\)/);
  assert.match(avatar,/mat.depthTest=true;mat.depthWrite=true/);
  assert.match(avatar,/mat.transparent=false;mat.opacity=1/);
  assert.match(avatar,/o.renderOrder=0/);
  assert.match(avatar,/setReloadPose\(progress=0\)/);
  assert.match(avatar,/weaponArmAnchors/);
});

test('props compare controls are removed and mobile spawn grid stays dense',async()=>{
  const ui=await read('../src/ui/UIManager.js');
  const css=await read('../styles.css');
  assert.doesNotMatch(ui,/Сравнить/);
  assert.match(css,/grid-template-columns:repeat\(auto-fill,minmax\(58px,1fr\)\)/);
});

test('world settings and quick settings remain scrollable on mobile',async()=>{
  const css=await read('../styles.css');
  assert.match(css,/#settings-screen\{height:100%;overflow-y:auto/);
  assert.match(css,/#game-settings-overlay \.game-settings-card\{[^}]*overflow-y:auto/s);
  assert.match(css,/#spawn-panel \.world-controls\{grid-template-columns:minmax\(0,1fr\)/);
});

test('toast text is removed and crosshair remains white above scope mask',async()=>{
  const css=await read('../styles.css');
  assert.match(css,/#toast\{display:none!important;\}/);
  assert.match(css,/#crosshair\{z-index:30!important;\}/);
  assert.match(css,/#crosshair i,#crosshair b\{background:#fff!important;/);
});

test('construction material variants use supplied models and textures',async()=>{
  const config=await read('../src/config.js');
  for(const key of ['SlabWood','SlabMetal','StenaWood','StenaRedWood','StenaMetal'])assert.ok(config.includes(`key:'${key}'`),key);
  assert.doesNotMatch(config,/key:'Platform(?:Wood|Metal)?'/);
  assert.match(config,/texture:'Doski\.jpg'/);
  assert.match(config,/texture:'krasnderevo\.jpg'/);
  assert.match(config,/texture:'maetal3\.avif'/);
});

test('jump impulse is reduced from the earlier high value',async()=>{
  const player=await read('../src/player/PlayerController.js');
  assert.match(player,/jumpPower=6\.45/);
  assert.doesNotMatch(player,/jumpPower=9\.1/);
});


test('construction variants reuse a shared source GLB cache',async()=>{
  const world=await read('../src/world/WorldManager.js');
  assert.match(world,/sourceModelCache=new Map\(\)/);
  assert.match(world,/sourceModelPromises=new Map\(\)/);
  assert.match(world,/async loadSourceModel\(meta,key\)/);
  assert.match(world,/gltf:\$\{meta\.modelFile\|\|`\$\{key\}\.glb`\}/);
  assert.match(world,/source\.clone\(true\)/);
});

test('player viewmodel reuses the cached weapon source instead of fetching a duplicate GLB',async()=>{
  const avatar=await read('../src/player/PlayerAvatar.js');
  assert.match(avatar,/this\.world\.getModel\('vintar'\)/);
  assert.doesNotMatch(avatar,/loadAsync\([^\n]*vintar\.glb/);
});


test('idle physics sleeps and active physics reuses pooled bounding boxes',async()=>{
  const physics=await read('../src/systems/PhysicsSystem.js');
  assert.match(physics,/if\(!this\.hasAwakeDynamic\)\{this\.accumulator=0;return;\}/);
  assert.match(physics,/this\.boxPool=\[\]/);
  assert.match(physics,/const box=this\.boxPool\[poolIndex\]/);
  assert.match(physics,/d\._physicsBox\.copy\(box\)/);
  assert.doesNotMatch(physics,/Array\.from\(obj\.matrixWorld\.elements\)/);
});

test('service worker cache version is bumped for the new optimized runtime',async()=>{
  const sw=await read('../sw.js');
  assert.match(sw,/zerobrick-static-v36/);
  assert.doesNotMatch(sw,/assets\/previews\/props\//);
  assert.match(sw,/MoonSurface\.jpg/);
  assert.match(sw,/src\/systems\/WorldLogicSystem\.js/);
});


test('Moon uses the sharpened surface texture and clouds remain disabled there',async()=>{
  const config=await read('../src/config.js');
  const world=await read('../src/world/WorldManager.js');
  assert.match(config,/Moon:[^\n]*texture: 'MoonSurface\.jpg'/);
  assert.match(world,/this\.mapKey!=='Moon'&&this\.environment\.clouds!==false/);
});

test('one health bar is kept and duplicated legacy bars are removed',async()=>{
  const html=await read('../index.html');
  const ui=await read('../src/ui/UIManager.js');
  assert.equal((html.match(/class="health-widget"/g)||[]).length,1);
  assert.match(ui,/querySelectorAll\('\.health-widget'\)/);
});

test('all physical props have a mass and the player mass affects pushing',async()=>{
  const config=await read('../src/config.js');
  const player=await read('../src/player/PlayerController.js');
  const library=config.match(/export const PROP_LIBRARY = \[([\s\S]*?)\n\];/)[1];
  const entries=library.split(/\n\s*\{/).slice(1);
  for(const entry of entries){
    if(entry.includes("special:'spawnpoint'"))continue;
    assert.match(entry,/mass:\s*\d+(?:\.\d+)?/,entry.slice(0,70));
  }
  assert.match(player,/this\.mass=78/);
  assert.match(player,/playerMass=this\.mass/);
});

test('floor platform is not spawnable; enlarged slab variants remain',async()=>{
  const config=await read('../src/config.js');
  assert.doesNotMatch(config,/key:'Platform(?:Wood|Metal)?'/);
  assert.match(config,/key:'Slab',[^\n]*scale:2\.65/);
  assert.match(config,/key:'SlabWood',[^\n]*scale:2\.65/);
  assert.match(config,/key:'SlabMetal',[^\n]*scale:2\.65/);
});

test('blueprint noclip bypasses held-prop collision checks',async()=>{
  const tool=await read('../src/systems/ToolSystem.js');
  const app=await read('../src/core/App.js');
  const html=await read('../index.html');
  assert.match(tool,/toggleNoclip\(\)/);
  assert.match(tool,/if\(!this\.noclipMode\)/);
  assert.match(app,/action==='noclip'/);
  assert.match(html,/id="tool-noclip"/);
});

test('all textured props use box-projected UV tiling while Vintar keeps embedded material maps',async()=>{
  const world=await read('../src/world/WorldManager.js');
  const glb=await (await import('node:fs/promises')).readFile(new URL('../assets/models/vintar.glb',import.meta.url));
  const jsonLength=glb.readUInt32LE(12);
  const doc=JSON.parse(glb.subarray(20,20+jsonLength).toString('utf8').trim());
  const maps=Object.fromEntries(doc.materials.map(m=>[m.name,m.pbrMetallicRoughness.baseColorTexture.index]));
  assert.deepEqual(maps,{metal:1,derevo:0});
  assert.match(world,/const shouldProject=meta\.boxProjectUV!==false&&\(!!meta\.texture\|\|meta\.forceTexture\|\|meta\.forcePlanarUV\)/);
});


test('Nexbots depth-test against opaque first-person arms and weapons',async()=>{
  const nexbot=await read('../src/systems/NexbotSystem.js');
  const avatar=await read('../src/player/PlayerAvatar.js');
  assert.match(nexbot,/depthTest:true,depthWrite:true,alphaTest:\.035/);
  assert.match(avatar,/mat.depthTest=true;mat.depthWrite=true/);
  assert.match(avatar,/mat.transparent=false;mat.opacity=1/);
});

test('mouse controls are left-click aim and right-click fire',async()=>{
  const app=await read('../src/core/App.js');
  assert.match(app,/e\.button===0&&this\.weapon\.equipped[^\n]*setAiming/);
  assert.match(app,/e\.button===2&&this\.weapon\.equipped[^\n]*weapon\.shoot/);
});

test('chair and stool are distinct supported seat types with shared surface lookup',async()=>{
  const config=await read('../src/config.js');
  const world=await read('../src/world/WorldManager.js');
  const player=await read('../src/player/PlayerController.js');
  assert.match(config,/key:'StylGorizont', label:'Стул деревянный'[^\n]*seatType:'chair'/);
  assert.match(config,/key:'WoodStool', label:'Табурет деревянный'[^\n]*seatType:'stool'/);
  assert.match(world,/getSeatSurfaceY\(seat,box=null\)/);
  assert.match(world,/seatType:meta\.seatType\|\|null/);
  assert.match(player,/this\.world\.getSeatFrame\?\.\(seat\)/);
  assert.match(player,/applySeatedPose\(\)/);
});

test('preview renderer creates transparent thumbnails from the actual loaded game model',async()=>{
  const ui=await read('../src/ui/UIManager.js');
  assert.match(ui,/preserveDrawingBuffer:true/);
  assert.match(ui,/alpha:true/);
  assert.match(ui,/this\.callbacks\.onPropPreview\?\.\(key\)/);
  assert.match(ui,/this\.previewRenderer\.render\(this\.previewScene,this\.previewCamera\)/);
  assert.doesNotMatch(ui,/createPreviewFallback/);
});

test('world renders are capped at 300 FPS and wall rotation remains unrestricted',async()=>{
  const app=await read('../src/core/App.js');
  const physics=await read('../src/systems/PhysicsSystem.js');
  assert.match(app,/const renderInterval=1000\/fpsCap/);
  assert.match(app,/const fpsCap=300/);
  assert.doesNotMatch(physics,/MathUtils\.clamp\(obj\.rotation\.[xz]/);
  assert.match(physics,/obj\.rotation\.x\+=d\.angularVelocity\.x\*step/);
});

test('health bar is red, stamina HUD is removed, and aim overlay has HUD stacking overrides',async()=>{
  const css=await read('../styles.css');
  const html=await read('../index.html');
  assert.match(css,/health-track span\{background:linear-gradient\(90deg,#9e1717,#e33b35/);
  assert.doesNotMatch(html,/id="stamina-widget"/);
  assert.match(css,/#game-screen\.aim-active \.hud-top-center/);
  assert.match(css,/#game-screen\.aim-active \.mobile-actions/);
  assert.match(css,/#game-screen\.aim-active #mobile-combat \.aim-btn/);
  assert.match(css,/#game-screen\.aim-active \.mobile-controls\{z-index:115/);
});

test('construction textures are less tiled and podon uses the corrected timber texture',async()=>{
  const config=await read('../src/config.js');
  assert.match(config,/key:'podon'[^\n]*texture:'doski2\.jpg'[^\n]*scale:2\.12/);
  for(const key of ['SlabWood','SlabMetal','StenaWood','StenaRedWood','StenaMetal']){
    const line=config.split('\n').find(x=>x.includes(`key:'${key}'`));
    assert.ok(line);assert.match(line,/textureRepeat:\.48/);
  }
  assert.match(config,/key:'kirpich'[^\n]*scale:0\.72/);
  assert.match(config,/key:'MeshokCementa'[^\n]*scale:1\.58/);
});


test('seat pose follows the actual transformed seat plane and locks camera while sitting',async()=>{
  const world=await read('../src/world/WorldManager.js');
  const player=await read('../src/player/PlayerController.js');
  assert.match(world,/getSeatFrame\(seat\)/);
  assert.match(world,/seat\.localToWorld\(new THREE\.Vector3\(0,localTop,0\)\)/);
  assert.match(world,/transformDirection\(seat\.matrixWorld\)/);
  assert.match(world,/obj\.worldToLocal\(torso\.clone\(\)\)/);
  assert.match(player,/this\.position\.copy\(frame\.point\)\.addScaledVector\(frame\.normal,-\.34\)/);
  assert.match(player,/this\.camera\.up\.copy\(this\.sitUp\)/);
  assert.match(player,/if\(!this\.sitting\)\{\s*const sensitivity/s);
});

test('ordinary hands only lift objects up to 40 kg and 1.35 m',async()=>{
  const tools=await read('../src/systems/ToolSystem.js');
  const app=await read('../src/core/App.js');
  assert.match(tools,/handCarryMass=40/);
  assert.match(tools,/handMaxDimension=1\.35/);
  assert.match(tools,/const handMode=mode==='hands'/);
  assert.match(tools,/const massLimit=handMode\?this\.handCarryMass/);
  assert.match(tools,/const dimensionLimit=handMode\?this\.handMaxDimension/);
  assert.match(app,/this\.tools\.grab\(this\.avatar\.activeItem==='hands'\?'hands':'blueprint'\)/);
});

test('viewmodel retracts before walls and is hidden while seated',async()=>{
  const avatar=await read('../src/player/PlayerAvatar.js');
  assert.match(avatar,/viewRaycaster=new THREE\.Raycaster\(\)/);
  assert.match(avatar,/intersectObjects\(colliders,true\)/);
  assert.match(avatar,/this\.fpRig\.position\.set\(0,0,this\.viewRetraction\)/);
  assert.match(avatar,/this\.fpRig\.visible=this\.visible&&!player\?\.sitting/);
});

test('pause overlay shows current prop count',async()=>{
  const html=await read('../index.html');
  const ui=await read('../src/ui/UIManager.js');
  const app=await read('../src/core/App.js');
  assert.match(html,/id="pause-prop-count"/);
  assert.match(ui,/showPause\(propCount=0\)/);
  assert.match(app,/showPause\(this\.world\.props\.length\)/);
});

test('prop icons keep unique symbols and map thumbnails are square and compact',async()=>{
  const config=await read('../src/config.js');
  const css=await read('../styles.css');
  const symbols=[...config.matchAll(/\{ key:'[^']+'[^\n]*?icon:'([^']+)'/g)].map(m=>m[1]);
  assert.equal(new Set(symbols).size,symbols.length);
  assert.match(css,/#spawn-panel\.overlay-panel\{[^}]*right:12px!important/s);
  assert.match(css,/aspect-ratio:1\/1/);
  assert.match(css,/#single-menu \.map-preview\{width:68px!important;height:68px!important/);
  assert.match(css,/#game-hud \.hud-bottom-left\{left:12px!important;top:calc\(50% - 64px\)!important/);
});

test('prop icon click immediately spawns without a 3D detail preview or create button',async()=>{
  const ui=await read('../src/ui/UIManager.js');
  const version=await read('../src/config.js');
  assert.match(version,/version: '0\.3\.31'/);
  assert.match(ui,/b\.dataset\.spawnProp=p\.key/);
  assert.ok(ui.includes('b.title=`Создать: ${p.label}`'));
  assert.match(ui,/this\.callbacks\.onSpawnProp\?\.\(key\)/);
  assert.doesNotMatch(ui,/big\.id='prop-live-preview'/);
  assert.doesNotMatch(ui,/create\.dataset\.spawnSelected/);
});

test('render loop remains requestAnimationFrame-driven and caps drawing at 300 FPS',async()=>{
  const app=await read('../src/core/App.js');
  assert.ok((app.match(/requestAnimationFrame\(this\.animate\)/g)||[]).length>=2);
  assert.match(app,/requestAnimationFrame\(this\.animate\)/);
  const config=await read('../src/config.js');
  assert.match(config,/fpsLimit:300/);
  assert.match(app,/const fpsCap=300/);
});


test('seat surfaces use calibrated model-specific heights for chair and stool',async()=>{
  const config=await read('../src/config.js');
  const world=await read('../src/world/WorldManager.js');
  assert.match(config,/seatType:'chair', seatTopRatio:\.476/);
  assert.match(config,/seatType:'stool', seatTopRatio:1\.0/);
  assert.match(world,/localToWorld\(new THREE\.Vector3\(0,localTop,0\)\)/);
  assert.match(world,/obj\.worldToLocal\(torso\.clone\(\)\)/);
});

test('viewmodel collision checks forearms, wrists, rifle muzzle, ground and cached prop bounds',async()=>{
  const avatar=await read('../src/player/PlayerAvatar.js');
  assert.match(avatar,/this\.viewProbes=\[new THREE\.Vector3/);
  assert.match(avatar,/this\.world\.ground\?\[this\.world\.ground,\.\.\.propColliders\]/);
  assert.match(avatar,/this\.world\.getPropBounds\(root,this\.viewBounds\)/);
  assert.match(avatar,/ray\.intersectBox/);
});


test('seated first-person eye height is visibly lower than standing eye height',async()=>{
  const player=await read('../src/player/PlayerController.js');
  assert.match(player,/addScaledVector\(this\.sitUp,1\.08\)/);
  assert.match(player,/if\(!this\.sitting\)\{/);
});


test('crouch can be configured as a persistent toggle for keyboard and touch',async()=>{
  const inputSource=await read('../src/player/InputController.js');
  const ui=await read('../src/ui/UIManager.js');
  const html=await read('../index.html');
  assert.match(inputSource,/setCrouchToggle\(value\)/);
  assert.match(inputSource,/this\.crouchToggled=!this\.crouchToggled/);
  assert.match(inputSource,/crouch:this\.crouch\|\|this\.crouchToggled/);
  assert.match(ui,/crouchToggle:Boolean\(this\.byId\('crouch-toggle'\)\?\.checked \?\? false\)/);
  assert.match(html,/id="crouch-toggle"/);
  assert.match(html,/id="quick-crouch-toggle"/);
});

test('black scope keeps mobile controls visible and uses a black centre reticle',async()=>{
  const css=await read('../styles.css');
  const ui=await read('../src/ui/UIManager.js');
  assert.match(css,/#game-screen\.aim-active \.mobile-controls\{z-index:115/);
  assert.match(css,/#game-screen\.aim-active #mobile-combat \.fire-btn/);
  assert.match(css,/#game-screen\.aim-active #crosshair i,[\s\S]*background:#050505/);
  assert.match(ui,/!this\.settings\.showCrosshair&&!value/);
});


test('mobile fire controls occupy a separate upper-right column from movement controls',async()=>{
  const css=await read('../styles.css');
  const html=await read('../index.html');
  assert.match(css,/#mobile-combat\{[\s\S]*top:calc\(env\(safe-area-inset-top,0px\) \+ 92px\)!important;[\s\S]*grid-template-columns:48px!important;[\s\S]*grid-template-rows:repeat\(3,48px\)!important/);
  assert.doesNotMatch(css,/#mobile-combat\{[^}]*display:grid!important/); // keep the hidden class effective when no weapon is equipped
  assert.match(css,/#mobile-combat \.aim-btn\{grid-column:2!important;grid-row:1!important;\}/); // short landscape uses a compact horizontal row
  assert.match(css,/#mobile-controls \.mobile-actions\{[\s\S]*bottom:calc\(env\(safe-area-inset-bottom,0px\) \+ 12px\)!important;[\s\S]*grid-template-columns:58px 58px!important;[\s\S]*grid-template-rows:58px 48px!important/);
  assert.match(css,/#mobile-crouch,#mobile-jump\{[\s\S]*width:58px!important;height:58px!important/);
  assert.match(css,/#mobile-crouch\{grid-column:1!important;grid-row:1!important;\}/);
  assert.match(css,/#mobile-jump\{grid-column:2!important;grid-row:1!important;\}/);
  assert.match(html,/id="mobile-fire"/);
  assert.match(html,/id="mobile-crouch"/);
  assert.match(html,/id="mobile-jump"/);
});

test('main menu has a working fullscreen toggle with browser support and state synchronization',async()=>{
  const html=await read('../index.html');
  const ui=await read('../src/ui/UIManager.js');
  assert.match(html,/id="menu-fullscreen-btn"/);
  assert.match(ui,/this\.byId\('menu-fullscreen-btn'\)\?\.addEventListener\('click',\(\)=>this\.toggleFullscreen\(\)\)/);
  assert.ok(ui.includes('root.requestFullscreen||root.webkitRequestFullscreen'));
  assert.ok(ui.includes('document.exitFullscreen||document.webkitExitFullscreen'));
  assert.match(ui,/menuButton\.setAttribute\('aria-pressed',String\(active\)\)/);
  assert.match(ui,/webkitfullscreenchange/);
});


test('spawn prop thumbnails are rendered from actual game models, not generated illustrations',async()=>{
  const ui=await read('../src/ui/UIManager.js');
  const config=await read('../src/config.js');
  assert.match(ui,/img\.dataset\.modelPreview=p\.key/);
  assert.match(ui,/this\.callbacks\.onPropPreview\?\.\(key\)/);
  assert.match(ui,/new THREE\.WebGLRenderer\([\s\S]*?alpha:true/);
  assert.match(ui,/this\.previewImageCache\.set\(cacheKey,dataUrl\)/);
  assert.match(ui,/observePropThumbnails\(root\)/);
  assert.match(ui,/rootMargin:'100px'/);
  assert.match(config,/version: '0\.3\.31'/);
  assert.doesNotMatch(ui,/img\.src=`\.\/assets\/previews\/props\/\$\{p\.key\}\.png`/);
});

test('3D preview queue supports both square image thumbnails and the weapon preview canvas',async()=>{
  const ui=await read('../src/ui/UIManager.js');
  assert.match(ui,/this\.previewQueue=\[\]/);
  assert.match(ui,/async processPreviewQueue\(\)/);
  assert.match(ui,/target\.tagName==='CANVAS'/);
  assert.match(ui,/this\.previewRenderer\.render\(this\.previewScene,this\.previewCamera\)/);
  assert.match(ui,/await new Promise\(resolve=>requestAnimationFrame/);
});


test('lazy thumbnail observer handles image elements without a src attribute',async()=>{
  const ui=await read('../src/ui/UIManager.js');
  assert.match(ui,/if\(!image\.hasAttribute\('src'\)\)this\.propPreviewObserver\.observe\(image\)/);
});
