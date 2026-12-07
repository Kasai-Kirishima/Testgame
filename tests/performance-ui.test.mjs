import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read=(p)=>readFile(new URL(p,import.meta.url),'utf8');

test('mobile renderer starts at reduced DPR and can adapt down',async()=>{
  const app=await read('../src/core/App.js');
  const world=await read('../src/world/WorldManager.js');
  assert.match(app,/isCoarseInput \? \.62 : 1\.0/);
  assert.match(app,/this\.adaptiveScale=this\.isCoarseInput \? \.88 : 1/);
  assert.match(world,/tier==='low'\?\.50:\.62/);
  assert.match(world,/shadows=!coarse/);
});

test('clouds use an instanced batch and mobile weather is reduced',async()=>{
  const world=await read('../src/world/WorldManager.js');
  assert.match(world,/new THREE\.InstancedMesh/);
  assert.match(world,/coarse\?18:36/);
  assert.match(world,/next==='rain'\?42:32/);
});

test('physics uses fixed step and spatial broadphase',async()=>{
  const physics=await read('../src/systems/PhysicsSystem.js');
  assert.match(physics,/stepSize=1\/30/);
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
  assert.match(sw,/zerobrick-static-v27/);
  assert.match(sw,/MoonSurface\.jpg/);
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
  assert.match(nexbot,/depthTest:true,depthWrite:false/);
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
  assert.match(player,/this\.world\.getSeatSurfaceY\(seat,seatBox\)/);
});

test('preview renderer preserves transparent output and draws a fallback model',async()=>{
  const ui=await read('../src/ui/UIManager.js');
  assert.match(ui,/preserveDrawingBuffer:true/);
  assert.match(ui,/alpha:true/);
  assert.match(ui,/createPreviewFallback\(key\)/);
  assert.match(ui,/object=this\.createPreviewFallback\(key\)/);
});

test('all world renders are uncapped and wall rotation is unrestricted',async()=>{
  const app=await read('../src/core/App.js');
  const physics=await read('../src/systems/PhysicsSystem.js');
  assert.doesNotMatch(app,/renderInterval|nextRenderAt/);
  assert.match(app,/if\(!hidden\)\{/);
  assert.doesNotMatch(physics,/MathUtils\.clamp\(obj\.rotation\.[xz]/);
  assert.match(physics,/obj\.rotation\.x\+=d\.angularVelocity\.x\*step/);
});

test('health bar is red, stamina HUD is removed, and aim hides HUD buttons',async()=>{
  const css=await read('../styles.css');
  const html=await read('../index.html');
  assert.match(css,/health-track span\{background:linear-gradient\(90deg,#9e1717,#e33b35/);
  assert.doesNotMatch(html,/id="stamina-widget"/);
  assert.match(css,/#game-screen\.aim-active \.hud-top-center/);
  assert.match(css,/#game-screen\.aim-active \.mobile-actions/);
  assert.match(css,/#game-screen\.aim-active #mobile-combat \.aim-btn/);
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
