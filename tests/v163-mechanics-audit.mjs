import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOCATIONS,getLocation} from '../src/data/world.js';
import {LOCATION_INSPECTIONS,getLocationsMissingInspection} from '../src/data/inspections.js';
import {getLocationsMissingAliases,classifyWorldInput,findMovementLocations,isLocationInspection} from '../src/core/world-input.js';
import {createInitialState,normalizeState,addItem} from '../src/core/store.js';
import {inspectCurrentLocation,doActivity} from '../src/core/life.js';
import {PETS,PET_SUPPLIES} from '../src/data/pets.js';
import {buyPetSupply,usePetSupply,careForPet} from '../src/core/pet-care.js';
import {giveGiftToCharacter} from '../src/core/gifts.js';
import {CHARACTERS,getCharacter} from '../src/data/characters.js';
import {renderView} from '../src/ui/render.js';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');

// World map and inspection must stay fully location-bound.
assert.equal(LOCATIONS.length,26);
assert.deepEqual(getLocationsMissingAliases(),[]);
assert.deepEqual(getLocationsMissingInspection(),[]);
assert.equal(Object.keys(LOCATION_INSPECTIONS).length,26);
for(const location of LOCATIONS) assert.ok(fs.existsSync(path.join(root,location.bg)),`missing location background: ${location.id}`);
assert.equal(isLocationInspection('Ищу пропавшую сумку'),true,'Russian inflections in search phrases should be recognized');
assert.equal(isLocationInspection('Ищу закладку у старого указателя'),true);
assert.equal(classifyWorldInput('Ищу пропавшую сумку',{hasSceneCharacter:true}),'inspection');
assert.deepEqual(findMovementLocations('Ищу пропавшую сумку'),[],'search must not create a travel route');

const state=createInitialState({name:'Рэн'});
const beforeItems=state.inventory.reduce((sum,item)=>sum+item.qty,0);
const beforeXp=state.skills.fieldcraft.xp;
const firstInspection=inspectCurrentLocation(state,'Осматриваюсь вокруг');
assert.match(firstInspection,/Главная улица/);
assert.ok(state.skills.fieldcraft.xp>=beforeXp+5,'first inspection gives fieldcraft experience');
const firstDayRewards=state.inventory.reduce((sum,item)=>sum+item.qty,0)-beforeItems;
assert.equal(firstDayRewards,1,'one local discovery is granted on the first inspection');
const repeatInspection=inspectCurrentLocation(state,'Осматриваюсь вокруг');
assert.match(repeatInspection,/уже внимательно осматривал/);
assert.equal(state.inventory.reduce((sum,item)=>sum+item.qty,0)-beforeItems,1,'repeat inspection does not duplicate loot');

state.world.location='market';
const secondPlaceInspection=inspectCurrentLocation(state,'Проверяю товары на прилавке');
assert.match(secondPlaceInspection,/Рынок/);
assert.equal(state.inventory.reduce((sum,item)=>sum+item.qty,0)-beforeItems,2,'a different location can grant its own daily discovery');

// A lost-item incident remains findable even after that location has already been inspected.
state.world.location='main-street';
const lost={id:'test-lost',kind:'lost',item:'ключ от кладовой',location:'main-street',day:state.world.day,resolved:false};
state.world.incidents=[lost];
state.scroll.push({id:'test-lost',title:'Найти ключ',desc:'Осмотреть улицу',kind:'incident',done:false,incidentId:'test-lost'});
const lostResult=inspectCurrentLocation(state,'Ищу пропавший ключ');
assert.match(lostResult,/ключ от кладовой/);
assert.equal(lost.resolved,true);
assert.equal(state.scroll.find(item=>item.id==='test-lost').done,true);

// The old global random-search action is disabled; only the place inspection handles search.
const lifeSource=fs.readFileSync(path.join(root,'src/core/life.js'),'utf8');
const rewardsBlock=lifeSource.match(/const INSPECTION_REWARDS = \{([\s\S]*?)\n\};/)?.[1]||'';
const rewardIds=[...rewardsBlock.matchAll(/^\s*(?:'([^']+)'|([a-z][\w-]*))\s*:/gm)].map(match=>match[1]||match[2]);
assert.equal(rewardIds.length,26,'every location should have a contextual first-scan reward');
assert.deepEqual(LOCATIONS.map(location=>location.id).filter(id=>!rewardIds.includes(id)),[],'no location may fall back to a generic random reward');

const searchState=createInitialState({name:'Рэн'});
const searchInventory=searchState.inventory.reduce((sum,item)=>sum+item.qty,0);
const searchActions=searchState.world.actions;
assert.match(doActivity(searchState,'search'),/Осмотр привязан к месту/);
assert.equal(searchState.inventory.reduce((sum,item)=>sum+item.qty,0),searchInventory);
assert.equal(searchState.world.actions,searchActions,'rejected generic search must not spend time');

// Pet supplies are purchasable and consumable; all routes use the same guarded care logic.
const petState=createInitialState({name:'Рэн'});
petState.world.location='home';
const coins=petState.player.stats.coins;
assert.equal(buyPetSupply(petState,'pet-food').ok,false,'pet supplies must not be purchasable away from the market');
assert.equal(petState.player.stats.coins,coins);
petState.world.location='market';
assert.equal(buyPetSupply(petState,'pet-food').ok,true);
assert.equal(buyPetSupply(petState,'pet-toy').ok,true);
assert.equal(buyPetSupply(petState,'pet-brush').ok,true);
petState.pets=[{...PETS.find(item=>item.id==='black-cat-companion'),uid:'test-pet',name:'Куро',hunger:40,energy:5,mood:50,affection:10}];
const food=usePetSupply(petState,'test-pet','pet-food');
assert.equal(food.ok,true);
assert.equal(petState.pets[0].hunger,0);
assert.equal(petState.inventory.find(item=>item.id==='pet-food'),undefined,'consumed pet food is removed from inventory');
const tiredActions=petState.world.actions;
const tiredPlay=careForPet(petState,'test-pet','play');
assert.equal(tiredPlay.ok,false,'tired pets cannot be forced to play');
assert.equal(petState.world.actions,tiredActions,'a rejected pet action does not spend time');
assert.equal(petState.inventory.some(item=>item.id==='pet-toy'&&item.qty===1),true);
petState.pets[0].energy=40;
assert.equal(usePetSupply(petState,'test-pet','pet-toy').ok,true,'a toy can be used when the pet has enough energy');
assert.equal(petState.pets[0].energy,32);
assert.equal(usePetSupply(petState,'test-pet','pet-brush').ok,true,'grooming tools can be used as well as food and toys');
assert.equal(petState.inventory.some(item=>item.id==='pet-brush'),false);
assert.equal(PET_SUPPLIES.length,3);
const petPage=renderView({...petState,ui:{...petState.ui,view:'pets'}});
for(const supply of PET_SUPPLIES) assert.ok(petPage.includes(supply.id),`pet UI omits supply action: ${supply.id}`);
assert.match(petPage,/Уход и товары/);

// A gift is consumed exactly once and can only be handed to a present, unlocked NPC.
const giftState=createInitialState({name:'Рэн'});
giftState.unlocked=[...giftState.unlocked];
giftState.world.location='main-street';
giftState.npcPeriod='test-period';
giftState.npcLocations={};
for(const character of CHARACTERS) giftState.npcLocations[character.id]='market';
giftState.npcLocations.hinata='main-street';
const teaBefore=giftState.inventory.find(item=>item.id==='tea').qty;
const remoteGift=giveGiftToCharacter(giftState,'sakura','tea');
assert.equal(remoteGift.ok,false,'gifts cannot be sent through the local handover flow to a remote NPC');
assert.equal(giftState.inventory.find(item=>item.id==='tea').qty,teaBefore);
const localGift=giveGiftToCharacter(giftState,'hinata','tea');
assert.equal(localGift.ok,true);
assert.equal(giftState.inventory.find(item=>item.id==='tea').qty,teaBefore-1,'one gift is removed exactly once');
assert.equal(giftState.giftHistory.hinata[0].name,'Зелёный чай');

// Old saves migrate the inspection ledger without discarding other systems.
const legacy=normalizeState({version:2,player:{name:'Старое сохранение'},world:{location:'home'},pets:[{uid:'legacy-pet',name:'Мару'}],inventory:[{id:'tea',name:'Чай',qty:1,kind:'gift'}]});
assert.deepEqual(legacy.world.inspections,{});
assert.equal(legacy.pets[0].name,'Мару');
assert.equal(legacy.inventory[0].qty,1);

// Every UI action emitted by the shared renderer has a corresponding event handler.
const renderSource=fs.readFileSync(path.join(root,'src/ui/render.js'),'utf8');
const mainSource=fs.readFileSync(path.join(root,'src/main.js'),'utf8');
const uiActions=[...new Set([...renderSource.matchAll(/data-action=["']([^"']+)["']/g)].map(match=>match[1]))];
const handled=new Set([...mainSource.matchAll(/case ['"]([^'"]+)['"]/g)].map(match=>match[1]));
for(const action of uiActions) assert.ok(handled.has(action),`unhandled UI action: ${action}`);

console.log('v1.6.3 mechanics audit passed: 26 location inspections, anti-duplicate search, lost-item resolution, pet store and care, local gift consumption, legacy migration, and every rendered UI action has a handler.');
