import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read=(p)=>readFile(new URL(p,import.meta.url),'utf8');

test('v0.3.31 hard caps rendered frames at 300 even when old settings differ',async()=>{
  const app=await read('../src/core/App.js');
  const config=await read('../src/config.js');
  const ui=await read('../src/ui/UIManager.js');
  assert.match(app,/const fpsCap=300/);
  assert.match(app,/const renderInterval=1000\/fpsCap/);
  assert.match(config,/fpsLimit:300/);
  assert.match(ui,/FPS: \$\{fps\} \/ 300/);
});

test('object and Nexbot counters occupy the separate upper-right HUD region',async()=>{
  const ui=await read('../src/ui/UIManager.js');
  const css=await read('../styles.css');
  assert.match(ui,/Объекты: \$\{objects\}<br>Персонажи: \$\{nexbots\}/);
  assert.match(css,/#stats-readout\.diag-readout\.stats\{[\s\S]*?top:48px!important;right:12px!important;left:auto!important/);
  assert.match(css,/\.health-widget/);
});

test('spawn menu is centered on desktop and touch screens with the category rail on the left',async()=>{
  const css=await read('../styles.css');
  const ui=await read('../src/ui/UIManager.js');
  assert.match(css,/#spawn-panel\.overlay-panel\{[\s\S]*?left:50%!important;right:auto!important;top:50%!important/);
  assert.match(css,/#spawn-panel \.prop-browser-layout\{[\s\S]*?grid-template-columns:minmax\(86px,108px\) minmax\(0,1fr\)/);
  assert.match(ui,/layout\.append\(rail,grid\)/);
});

test('mouse wheel inversely adjusts held and duplicated prop distance',async()=>{
  const tools=await read('../src/systems/ToolSystem.js');
  assert.match(tools,/holdDistance-delta\*\.002/);
  assert.match(tools,/lastDuplicateOffset\.length\(\)-delta\*\.006/);
  assert.match(tools,/updateDuplicateDistance\(-delta\*\.006\)/);
});

test('mouse aim and shooting are bound directly to left and right pointer buttons',async()=>{
  const app=await read('../src/core/App.js');
  const input=await read('../src/player/InputController.js');
  const block=app.slice(app.indexOf('gameSurface.addEventListener(\'pointerdown\''),app.indexOf('// Aim is a toggle'));
  assert.match(block,/e\.button===0&&this\.weapon\.equipped/);
  assert.match(block,/e\.button===2&&this\.weapon\.equipped/);
  assert.doesNotMatch(block,/pointerLocked/);
  assert.match(input,/this\.canvas\.requestPointerLock\?\.\(\)/);
});

test('spawn menu releases pointer lock and closing it safely restores mouse look',async()=>{
  const app=await read('../src/core/App.js');
  const ui=await read('../src/ui/UIManager.js');
  assert.match(app,/onSpawnOpenChange:\(open\)=>\{if\(open\)\{if\(document\.pointerLockElement\)document\.exitPointerLock/);
  assert.match(app,/requestPointerLock\?\.\(\);lock\?\.catch\?\.\(\(\)=>\{\}\)/);
  assert.match(ui,/this\.callbacks\.onSpawnOpenChange\?\.\(open\)/);
});

test('mouse cursor wheel / placement can rotate held prop and lower it below ground',async()=>{
  const tools=await read('../src/systems/ToolSystem.js');
  const world=await read('../src/world/WorldManager.js');
  assert.match(tools,/rotateHeld\(axis='y'/);
  assert.match(tools,/moveHeldVertically\(amount=0\.25\)/);
  assert.match(tools,/heldVerticalOffset=THREE\.MathUtils\.clamp\(this\.heldVerticalOffset\+amount,-24,24\)/);
  assert.match(tools,/const buried=bounds\.max\.y<-\.02/);
  assert.match(world,/allowUnderGround\?Number\(position\.y\):Math\.max\(0,Number\(position\.y\)\)/);
});

test('sun, fog, time range and point lights are configurable with device-aware limits',async()=>{
  const world=await read('../src/world/WorldManager.js');
  const ui=await read('../src/ui/UIManager.js');
  assert.match(world,/this\.sunDisc\.visible=!!this\.environment\.sunVisible/);
  assert.match(world,/this\.setPointLightCount\(this\.environment\.pointLights\?\?0\)/);
  assert.match(world,/coarse\?8:32/);
  assert.match(world,/dayLengthMinutes\)\|\|25,5,120/);
  assert.match(world,/this\.environment\.fog===false\)/);
  assert.match(ui,/id="world-sun"/);
  assert.match(ui,/id="fog-density"/);
  assert.match(ui,/id="day-length"/);
  assert.match(ui,/max="32"/);
});

test('FlatGrass uses a neutral blue and warm sky palette rather than green haze',async()=>{
  const world=await read('../src/world/WorldManager.js');
  assert.match(world,/FlatGrass:\{top:0x628bb8,horizon:0xe2b794,bottom:0x65717d\}/);
});

test('industrial spawner skin has a material fallback and failed setup removes its temporary prop',async()=>{
  const app=await read('../src/core/App.js');
  assert.match(app,/getTexture\('maetal3\.avif',\.72\)/);
  assert.match(app,/color\?\.setHex\(spawnerTexture\?0xb7c1c4:0x59676b\)/);
  assert.match(app,/catch\(error\)\{if\(block\)this\.world\.removeProp\(block\)/);
});

test('3D thumbnails are actual transparent model renders and legacy preview PNGs are not precached',async()=>{
  const ui=await read('../src/ui/UIManager.js');
  const sw=await read('../sw.js');
  assert.match(ui,/this\.callbacks\.onPropPreview\?\.\(key\)/);
  assert.match(ui,/new THREE\.WebGLRenderer\([\s\S]*?alpha:true/);
  assert.match(ui,/this\.previewRenderer\.render\(this\.previewScene,this\.previewCamera\)/);
  assert.doesNotMatch(ui,/assets\/previews\/props\/\$\{p\.key\}\.png/);
  assert.doesNotMatch(sw,/assets\/previews\/props\//);
  assert.match(sw,/zerobrick-static-v36/);
});

test('desktop tool dock sits on the right in two columns while irrelevant actions are hidden',async()=>{
  const css=await read('../styles.css');
  const ui=await read('../src/ui/UIManager.js');
  assert.match(css,/#tool-dock\.tool-dock:not\(\.hidden\)\{[\s\S]*?right:12px!important;top:50%!important/);
  assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
  assert.match(ui,/visibleByMode=\{move:/);
  assert.match(ui,/button\.classList\.toggle\('hidden',!allowed\.has\(button\.dataset\.toolAction\)\)/);
});

test('weapon and blueprint models are only listed in the weapon library, not spawnable props',async()=>{
  const config=await read('../src/config.js');
  const props=config.split('export const PROP_LIBRARY = [')[1].split('\n];')[0];
  const weapons=config.split('export const WEAPON_LIBRARY = [')[1].split('\n];')[0];
  assert.doesNotMatch(props,/key:'vintar'/);
  assert.doesNotMatch(props,/key:'chertesh'/);
  assert.match(weapons,/key:'vintar'/);
  assert.match(weapons,/key:'chertesh'/);
});
