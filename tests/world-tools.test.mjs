import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read=(p)=>readFile(new URL(p,import.meta.url),'utf8');

test('blueprint tool modes are exclusive and switching modes clears stale grouping selection',async()=>{
  const tools=await read('../src/systems/ToolSystem.js');
  assert.match(tools,/const BLUEPRINT_ACTIONS=new Set\(\['move','delete','duplicate','group','ungroup'\]\)/);
  assert.match(tools,/this\.activeBlueprintAction=action/);
  assert.match(tools,/if\(action!=='group'&&this\.groupSelection\.size\)this\.clearGroupSelection\(\)/);
  assert.match(tools,/if\(this\.held\)this\.release\(\);if\(this\.ghost\)this\.cancelDuplicate\(\)/);
});

test('group move keeps relative offsets and rotates each member as one rigid selection',async()=>{
  const tools=await read('../src/systems/ToolSystem.js');
  assert.match(tools,/getGroupMembers\(root\).*return \[root,\.\.\.rest\]/s);
  assert.match(tools,/initialYaw/);
  assert.match(tools,/applyAxisAngle\(KEY_AXIS,yawDelta\)/);
  assert.match(tools,/item\.object\.rotation\.y=item\.rotation\.y\+yawDelta/);
  assert.match(tools,/commitGroup\(\)/);
});

test('ungroup detaches one selected prop and removes orphan group ids',async()=>{
  const tools=await read('../src/systems/ToolSystem.js');
  assert.match(tools,/target\.root\.userData\.groupId=null/);
  assert.match(tools,/remaining\.length===1\)remaining\[0\]\.userData\.groupId=null/);
});

test('trigger zones support custom dimensions, target filters, instant kill and gradual damage',async()=>{
  const logic=await read('../src/systems/WorldLogicSystem.js');
  assert.match(logic,/config\.size\?\.x\?\?config\.width/);
  for(const target of ['player','nexbots','props','all'])assert.ok(logic.includes(`'${target}'`),target);
  assert.match(logic,/effect==='kill'/);
  assert.match(logic,/damagePerSecond\*dt/);
  assert.match(logic,/entity\.applyDamage\(entity\.maxHealth\+1\)/);
  assert.match(logic,/applyArcadeDamage/);
});

test('trigger checks are throttled and reuse bounding boxes for mobile performance',async()=>{
  const logic=await read('../src/systems/WorldLogicSystem.js');
  assert.match(logic,/_triggerClock\+=step/);
  assert.match(logic,/_triggerClock>=\.1/);
  assert.match(logic,/_spawnerClock>=\.25/);
  assert.match(logic,/this\._playerBox=new THREE\.Box3\(\)/);
  assert.match(logic,/this\._entityBox=new THREE\.Box3\(\)/);
  assert.match(logic,/if\(!this\._spawners\.length\)return/);
  assert.doesNotMatch(logic,/for\(const prop of \[\.\.\.this\.world\.props\]/);
});

test('crate spawner can spawn either selected props or Nexbots and is persisted',async()=>{
  const app=await read('../src/core/App.js');
  const world=await read('../src/world/WorldManager.js');
  const logic=await read('../src/systems/WorldLogicSystem.js');
  const ui=await read('../src/ui/UIManager.js');
  assert.match(app,/addProp\('kvadroIshik'/);
  assert.match(app,/spawnConfig=\{type:config\.type==='nexbot'\?'nexbot':'prop'/);
  assert.match(logic,/config\.type==='nexbot'/);
  assert.match(logic,/config\.modelKey\|\|'kirpich'/);
  assert.match(logic,/objectLimitEnabled&&this\.world\.props\.length>=objectLimit/);
  assert.match(world,/spawnConfig:obj\.userData\.spawnConfig\|\|null/);
  assert.match(world,/spawnSourceId:obj\.userData\.spawnSourceId\|\|null/);
  assert.match(ui,/value="nexbot"/);
});

test('saved trigger zones restore through WorldLogicSystem rather than prop loading',async()=>{
  const app=await read('../src/core/App.js');
  const world=await read('../src/world/WorldManager.js');
  assert.match(app,/this\.logic\.restore\(\(save\.objects\|\|\[\]\)\.filter\(o=>o\.kind==='trigger'\)\)/);
  assert.match(world,/if\(item\.kind==='nexbot'\|\|item\.kind==='trigger'\)continue/);
  const logic=await read('../src/systems/WorldLogicSystem.js');
  assert.match(logic,/kind:'trigger'/);
});

test('spawn menu is centered and larger on touch screens; blueprint dock avoids touch control zones',async()=>{
  const css=await read('../styles.css');
  assert.match(css,/left:50%!important;right:auto!important;top:50%!important;bottom:auto!important;\s*transform:translate\(-50%,-50%\)!important;width:min\(96vw,760px\)!important/s);
  assert.match(css,/#tool-dock\.tool-dock:not\(\.hidden\)[\s\S]*left:8px!important;right:auto!important/);
  assert.match(css,/orientation:landscape\) and \(max-height:560px\) and \(pointer:coarse\)/);
});

test('main-menu fullscreen button is a standalone floating control separate from navigation',async()=>{
  const html=await read('../index.html');
  const css=await read('../styles.css');
  assert.match(html,/<nav class="main-actions">[\s\S]*?<\/nav>\s*<button id="menu-fullscreen-btn"/);
  assert.match(css,/#main-menu #menu-fullscreen-btn\.menu-fullscreen-fab[\s\S]*position:absolute!important/);
  assert.match(css,/#main-menu #menu-fullscreen-btn\.menu-fullscreen-fab[\s\S]*top:84px!important/);
});

test('world logic is included in the app loop and cleared between maps',async()=>{
  const app=await read('../src/core/App.js');
  const sw=await read('../sw.js');
  assert.match(app,/this\.logic=new WorldLogicSystem/);
  assert.match(app,/if\(action==='duplicate'\)this\.tools\.setBlueprintAction\('duplicate'\)/);
  assert.match(app,/if\(action==='delete'\)this\.tools\.setBlueprintAction\('delete'\)/);
  assert.match(app,/this\.logic\.update\(dt\)/);
  assert.match(app,/this\.logic\.clear\(\)/);
  assert.match(sw,/WorldLogicSystem\.js/);
});


test('mobile blueprint rail stays above the lower-left joystick and keeps landscape controls clear',async()=>{
  const css=await read('../styles.css');
  assert.match(css,/top:calc\(env\(--?safe-area-inset-top|top:calc\(env\(safe-area-inset-top,0px\) \+ 72px\)!important/);
  assert.match(css,/max-height:min\(56dvh,calc\(100dvh - 270px\)\)!important/);
  assert.match(css,/orientation:landscape\) and \(max-height:560px\) and \(pointer:coarse\)/);
  assert.match(css,/max-width:calc\(100vw - 170px\)!important/);
});

test('mobile menu title has its own safe region away from the fullscreen button',async()=>{
  const css=await read('../styles.css');
  assert.match(css,/#main-menu \.menu-copy\{left:8vw!important;top:34%!important;width:min\(560px,60vw\)!important/);
  assert.match(css,/#main-menu #menu-fullscreen-btn\.menu-fullscreen-fab\{top:calc\(env\(safe-area-inset-top,0px\) \+ 82px\)!important/);
  assert.match(css,/orientation:landscape\) and \(max-height:560px\)[\s\S]*#main-menu \.menu-copy\{left:8vw!important;top:38%!important/);
});

test('spawner updates reuse a collected spawner list instead of scanning all props twice',async()=>{
  const logic=await read('../src/systems/WorldLogicSystem.js');
  assert.match(logic,/this\._spawners\.length=0/);
  assert.match(logic,/if\(d\.spawnConfig\)this\._spawners\.push\(prop\)/);
  assert.match(logic,/for\(const spawner of this\._spawners\)/);
});

test('Nexbot motion update reuses a vector and avoids per-frame getWorldPosition allocation',async()=>{
  const bots=await read('../src/systems/NexbotSystem.js');
  assert.match(bots,/this\._delta=new THREE\.Vector3\(\)/);
  assert.match(bots,/this\._delta\.subVectors\(d\.target,bot\.position\)/);
  assert.doesNotMatch(bots,/getWorldPosition\(new THREE\.Vector3\(\)\)/);
});
