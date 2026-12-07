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

test('viewmodel arms remain visible, render over props, and reload animates grip',async()=>{
  const avatar=await read('../src/player/PlayerAvatar.js');
  assert.match(avatar,/this\.fpLeftArm\.visible=this\.visible;this\.fpRightArm\.visible=this\.visible/);
  assert.match(avatar,/renderOrder=1000/);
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
  for(const key of ['PlatformWood','PlatformMetal','SlabWood','SlabMetal','StenaWood','StenaRedWood','StenaMetal'])assert.ok(config.includes(`key:'${key}'`),key);
  assert.match(config,/texture:'doski2\.jpg'/);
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
  assert.match(sw,/zerobrick-static-v24/);
});
