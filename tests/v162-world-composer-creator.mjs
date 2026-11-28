import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOCATIONS,getLocation} from '../src/data/world.js';
import {ALL_EXPANDED_REPLY_BANK} from '../src/data/dialogue-expansion.js';
import {getLocationsMissingAliases,findMentionedLocations,findMovementLocations,classifyWorldInput} from '../src/core/world-input.js';
import {getLocationsMissingInspection,inspectLocation} from '../src/data/inspections.js';
import {analyzeText,talkToCharacter} from '../src/core/gm.js';
import {CHARACTERS} from '../src/data/characters.js';
import {CLOTHING,CLOTHING_SLOTS} from '../src/data/clothing.js';
import {createInitialState} from '../src/core/store.js';
import {getTravelMinutes,getLocationAccess} from '../src/core/life.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
assert.equal(LOCATIONS.length,26,'world should include the artisan workshop and Sakura grove');
assert.deepEqual(getLocationsMissingAliases(),[],'every location needs natural-language aliases');
assert.deepEqual(getLocationsMissingInspection(),[],'every location needs its own inspection text');
assert.equal(getLocation('craft-workshop').name,'Мастерская ремесленника');
assert.equal(getLocation('sakura-grove').name,'Сакуровая роща');
assert.ok(fs.existsSync(path.join(root,getLocation('sakura-grove').bg)),'Sakura grove must have its own background');
assert.equal(getTravelMinutes('garden','sakura-grove')>=5,true,'Sakura grove is connected to the travel map');
assert.equal(getLocationAccess(createInitialState({name:'Рэн'}),'sakura-grove').allowed,true,'Sakura grove is open from the start');
assert.deepEqual(findMentionedLocations('Отправляюсь в сакуровую рощу'),['sakura-grove']);
assert.match(inspectLocation('sakura-grove',0,{weather:'sunny',focus:'Осматриваю мостик'}),/мостике/,'Sakura grove inspection should react to the bridge focus');
assert.ok(fs.existsSync(path.join(root,getLocation('craft-workshop').bg)),'workshop must have a local, real background');
assert.ok(getTravelMinutes('market','craft-workshop')>=5,'workshop is connected to the travel map');
assert.equal(getLocationAccess(createInitialState({name:'Рэн'}),'craft-workshop').allowed,true,'workshop is available without a hidden unlock');

// Speech-only place references must not become route stops.
assert.deepEqual(findMovementLocations('Иду к Хинате и спрашиваю, нравится ли тебе библиотека?'),[]);
assert.deepEqual(findMovementLocations('Иду в библиотеку и спрашиваю, где найти справочник?'),['library']);
assert.deepEqual(findMentionedLocations('Иду в чайный домик'),['tea-house'],'tea-house alias must not collide with home');
assert.deepEqual(findMentionedLocations('Осматриваю витрину, затем захожу в цветочную лавку'),['flower-shop']);
assert.deepEqual(findMentionedLocations('Отправляюсь в мастерскую ремесленника'),['craft-workshop']);
assert.equal(classifyWorldInput('Поможешь с освоением?',{hasSceneCharacter:true}),'dialogue');
assert.equal(classifyWorldInput('Я случайно разбил чужую вазу.',{hasSceneCharacter:true}),'action','accidental damage must remain a world action even when an NPC is nearby');
assert.equal(classifyWorldInput('Я проверяю полку.',{hasSceneCharacter:true}),'inspection','location inspection must remain an inspection even when an NPC is nearby');
assert.equal(classifyWorldInput('Нахожу владельца и предлагаю возместить ущерб.',{hasSceneCharacter:true}),'action','repair incident resolution must stay a world action even near an NPC');
assert.equal(classifyWorldInput('Иду в библиотеку и спрашиваю, есть ли свободный стол?',{hasSceneCharacter:true}),'dialogue');
assert.equal(analyzeText('Поможешь с освоением?').kind,'learning');
assert.equal(analyzeText('Как ты предпочитаешь осваивать новое?').kind,'learning');

// Inspections differ by actual location and can describe a named object inside it.
const street=inspectLocation('main-street',0,{weather:'sunny'});
const workshop=inspectLocation('craft-workshop',0,{weather:'sunny'});
assert.notEqual(street,workshop,'inspection must be location-specific');
assert.match(inspectLocation('flower-shop',0,{focus:'Осматриваю витрину'}),/стекле витрины/i,'focused inspection should describe the object in the current location');
assert.match(inspectLocation('craft-workshop',0,{focus:'Проверяю верстак'}),/верстаке разложены инструменты/i);

// The actual generator now uses the existing full-body outfit assets in the creator.
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const main=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
const render=fs.readFileSync(path.join(root,'src/ui/render.js'),'utf8');
const css=fs.readFileSync(path.join(root,'assets/css/style.css'),'utf8');
assert.match(html,/id="creator-look-gallery"/);
assert.match(main,/CREATOR_LOOKS/);
assert.match(main,/data-creator-look/);
assert.match(main,/function chooseCreatorLook/);
for(const image of ['male-casual.png','male-formal.png','male-raincoat.png','male-shinobi.png','male-travel.png','male-work.png','female-festival.png','female-shinobi.png','female-travel.png']) {
  assert.ok(fs.existsSync(path.join(root,'assets/player/outfits',image)),`creator appearance image is missing: ${image}`);
  assert.ok(main.includes(image),`creator does not reference generated look: ${image}`);
}
assert.equal(CLOTHING_SLOTS.length,6,'creator should use all six equipment slots');
assert.equal(CLOTHING.length,49,'all current modular clothing pieces remain in the creator');
for(const item of CLOTHING) assert.ok(fs.existsSync(path.join(root,item.src)),`missing creator clothing layer: ${item.src}`);
assert.match(render,/rp-unified-composer/);
assert.match(render,/world-unified-input/);
assert.doesNotMatch(render,/world-dialogue-form|conversation-form/,'world actions and conversation dialogue must use the same field');
assert.equal((render.match(/id=\"world-action-form\"/g)||[]).length,1,'one shared composer template should serve world and conversation screens');
for(const topic of ['about','dreams','team','missions','village','clan','values','favorites','routine','feelings','friendship','learning','strategy','nature','festivals','books','music','food','travel','memories']) assert.ok(ALL_EXPANDED_REPLY_BANK[topic]?.length>=5,`${topic} needs at least five reply variants`);
assert.match(css,/rp-dialogue-log-list\{display:grid!important;grid-auto-flow:row!important/,'dialogue history must stay vertical and not clip horizontally');
assert.match(css,/rp-keyboard-mode \.bottom-nav/,'mobile keyboard mode should release space for the composer');

// Learning answers should have character-specific variation rather than the generic unknown-question fallback.
const learningReplies=new Set();
for(const character of CHARACTERS){
  const state=createInitialState({name:'Рэн'});
  state.bonds[character.id]={friendship:42,trust:32,respect:24,irritation:0,meetings:4,stage:'Знакомство'};
  state.knownNames[character.id]='Рэн';
  learningReplies.add(talkToCharacter(state,character,'Как ты предпочитаешь осваивать новое?').reply);
}
assert.ok(learningReplies.size>=10,'learning dialogue should vary by character style and interests');
console.log('v1.6.3 world/creator regression passed: 26 locations, no route leakage from speech, focus-aware inspection, one RP composer, 49 clothing layers, 9 generated looks, and character-specific learning replies.');
