import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createInitialState,normalizeState} from '../src/core/store.js';
import {CHARACTERS} from '../src/data/characters.js';
import {talkToCharacter,npcOpeningLine,performConversationAction} from '../src/core/gm.js';
import {getNpcContextOpening,maybeQueueNpcInitiative} from '../src/core/ai-director.js';
import {renderView} from '../src/ui/render.js';
import {getLocation} from '../src/data/world.js';

const hinata=CHARACTERS.find(item=>item.id==='hinata');
const haku=CHARACTERS.find(item=>item.id==='haku');
assert.equal(haku.gender,'male','Haku is explicitly marked as a male NPC');
assert.equal(hinata.gender,'female','female NPCs have explicit voice metadata');

// The local AI can store more than one kind of voluntarily shared player fact.
const factState=createInitialState({name:'Аой',gender:'female',age:20});
for (const [text,key] of [
  ['Я увлекаюсь каллиграфией.','hobby'],
  ['У меня хорошо получается чинить экипировку.','skill'],
  ['Меня беспокоит предстоящая миссия.','worry'],
  ['Моя любимая книга — Путь шиноби.','favorite']
]) {
  talkToCharacter(factState,hinata,text);
  assert.ok(factState.dialogueMeta.hinata.playerFacts[key],`local AI should remember ${key}`);
}
assert.equal(factState.ai.version,2,'AI state is upgraded and versioned');

// Character dossiers expose saved conversation facts, not only internal state.
factState.unlocked.push('hinata');
factState.metCharacters=['hinata'];
factState.ui.view='profile';
factState.ui.targetId='hinata';
const profile=renderView(factState);
assert.match(profile,/Что она помнит о тебе/);
assert.match(profile,/каллиграфией/);
assert.match(profile,/предстоящая миссия/);

// Player- and NPC-gendered lines use the correct grammatical forms.
const femaleTired=createInitialState({name:'Аой',gender:'female'});
femaleTired.player.stats.stamina=10;
femaleTired.bonds.hinata={friendship:45,trust:30,respect:10,irritation:0,meetings:3,stage:'Хороший знакомый'};
const femaleOpening=getNpcContextOpening(femaleTired,hinata,femaleTired.bonds.hinata,{});
assert.doesNotMatch(femaleOpening,/уставшим|ты успел/,'female player should not receive masculine forms');
const hakuState=createInitialState({name:'Аой',gender:'female'});
hakuState.dialogueMeta.haku={recent:[{kind:'conflict',day:1}]};
const hakuContext=getNpcContextOpening(hakuState,haku,{friendship:30,trust:24,irritation:0},hakuState.dialogueMeta.haku);
assert.match(hakuContext,/вспоминал/);
assert.doesNotMatch(hakuContext,/вспоминала/);
const hakuAction=performConversationAction(hakuState,haku,'wave');
assert.match(hakuAction.reply,/Он/);
assert.doesNotMatch(hakuAction.reply,/Она/);

// Rain and late hours steer invitations indoors. Only one initiative is created per day.
let rainyInvite=null;
for (let seed=0;seed<500&&!rainyInvite;seed++) {
  const state=createInitialState({name:'Аой',gender:'female'});
  state.unlocked=['haku','hinata'];
  state.metCharacters=['haku','hinata'];
  for (const id of ['haku','hinata']) state.bonds[id]={friendship:50,trust:35,respect:20,irritation:0,meetings:4,stage:'Хороший знакомый'};
  state.npcShuffle=seed;
  state.world.weather='rain';
  state.world.minute=12*60+5;
  rainyInvite=maybeQueueNpcInitiative(state,1,11*60+55);
  if (rainyInvite) {
    assert.match(rainyInvite.activityLabel,/чай|тёплом помещении/,'rain should steer an outdoor invitation to an indoor activity');
    assert.equal(state.ai.lastInitiativeDay,1);
    const alreadyInvited=rainyInvite.characterId;
    rainyInvite.status='answered';
    const otherId=alreadyInvited==='haku'?'hinata':'haku';
    assert.equal(state.ai.lastInitiativeByCharacter[otherId]||0,0,'another eligible NPC remains available for the daily-cap check');
    state.world.minute=18*60+5;
    assert.equal(maybeQueueNpcInitiative(state,1,17*60+55),null,'the AI should not queue a second unsolicited message on the same day');
  }
}
assert.ok(rainyInvite,'deterministic seeds should produce a social invitation');

// Migration retains older AI data and upgrades missing v2 fields safely.
const migrated=normalizeState({player:{name:'Старое сохранение'},ai:{version:1,turns:9,inbox:[],characterContext:{hinata:{turnCount:2}}}});
assert.equal(migrated.ai.version,2);
assert.equal(migrated.ai.turns,9);
assert.equal(migrated.ai.lastInitiativeDay,0);
assert.ok(migrated.ai.lastOpeningByCharacter);

// The new environment is locally bundled and assigned to the Academy map location.
assert.ok(fs.existsSync(new URL('../assets/backgrounds/academy-courtyard.webp',import.meta.url)));
assert.ok(fs.existsSync(new URL('../assets/backgrounds/academy-training-courtyard.webp',import.meta.url)));
assert.equal(getLocation('dojo').bg,'assets/backgrounds/academy-training-courtyard.webp');
assert.equal(getLocation('academy').bg,'assets/backgrounds/academy-courtyard.webp');
const manifest=JSON.parse(fs.readFileSync(new URL('../assets/scene-manifest.json',import.meta.url),'utf8'));
assert.equal(manifest.backgrounds['academy-training-courtyard'],'assets/backgrounds/academy-training-courtyard.webp');

console.log('v1.5.8 local AI memory, gendered dialogue, weather-aware NPC initiatives, once-per-day limits, legacy migration, dossier memory UI, and new Academy art passed.');
