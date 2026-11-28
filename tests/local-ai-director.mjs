import assert from 'node:assert/strict';
import {createInitialState} from '../src/core/store.js';
import {CHARACTERS} from '../src/data/characters.js';
import {getNpcContextOpening,maybeQueueNpcInitiative,getPendingNpcMessages,markNpcMessageOpened,resolveNpcMessage} from '../src/core/ai-director.js';
import {npcOpeningLine,talkToCharacter} from '../src/core/gm.js';
import {renderView} from '../src/ui/render.js';
import {advanceTime} from '../src/core/life.js';

const hinata=CHARACTERS.find(item=>item.id==='hinata');
const base=createInitialState({name:'Рэн'});
base.bonds.hinata={friendship:46,trust:32,respect:12,irritation:0,meetings:4,stage:'Хороший знакомый'};
base.metCharacters=['hinata'];

// Context-aware local AI uses player energy, personal memory and the current scene.
base.player.stats.stamina=12;
const contextual=getNpcContextOpening(base,hinata,base.bonds.hinata,{});
assert.match(contextual,/устал|сил осталось|передышк/i);
const opening=npcOpeningLine(base,hinata);
assert.match(opening,/устал|сил осталось|передышк/i);

// The AI records the conversation turn and keeps voluntarily shared facts.
const memoryState=createInitialState({name:'Рэн'});
const memoryReply=talkToCharacter(memoryState,hinata,'Я планирую завтра зайти в библиотеку.');
assert.equal(memoryState.ai.turns,1);
assert.equal(memoryState.dialogueMeta.hinata.playerFacts.plan,'завтра зайти в библиотеку');
assert.equal(memoryState.ai.characterContext.hinata.lastTopic,'default');
assert.ok(memoryReply.reply.length>20);

// Daily NPC initiative is deterministic from the save's world seed and becomes an inbox message.
let invite=null;
for(let seed=0;seed<500&&!invite;seed++){
  const state=createInitialState({name:'Рэн'});
  state.bonds.hinata={friendship:46,trust:32,respect:12,irritation:0,meetings:4,stage:'Хороший знакомый'};
  state.metCharacters=['hinata'];
  state.npcShuffle=seed;
  state.world.minute=12*60+5;
  invite=maybeQueueNpcInitiative(state,1,11*60+55);
  if(invite){
    assert.equal(invite.characterId,'hinata');
    assert.equal(invite.status,'pending');
    assert.equal(getPendingNpcMessages(state).length,1);
    state.ui.view='world';
    assert.match(renderView(state),/ai-initiative-card/,'the RP screen should display an NPC initiative');
    const opened=markNpcMessageOpened(state,invite.id);
    assert.equal(opened.status,'opened');
    state.ui.view='conversation'; state.ui.targetId='hinata';
    const remoteChat=renderView(state);
    assert.match(remoteChat,/conversation-ai-banner/,'opened message should provide a remote reply thread');
    assert.match(remoteChat,/id=\"world-action-form\"/,'remote reply should use the shared world/dialogue composer');
    assert.match(remoteChat,/id=\"world-unified-input\"/,'remote reply should use the shared input field');
    assert.doesNotMatch(remoteChat,/conversation-form/,'the separate dialogue-only form should not exist');
    assert.equal(resolveNpcMessage(state,'hinata','answered').status,'answered');
    assert.equal(getPendingNpcMessages(state).length,0);
    state.ui.view='profile'; state.ui.targetId='hinata';
    assert.match(renderView(state),/Продолжить переписку/,'answered remote threads should remain reachable from the dossier');
  }
}
assert.ok(invite,'some world seeds should produce an NPC-led initiative');

// The time engine actually invokes the initiative director when the clock crosses noon.
let timeTriggered=false;
for(let seed=0;seed<500&&!timeTriggered;seed++){
  const state=createInitialState({name:'Рэн'});
  state.bonds.hinata={friendship:46,trust:32,respect:12,irritation:0,meetings:4,stage:'Хороший знакомый'};
  state.metCharacters=['hinata']; state.npcShuffle=seed; state.world.minute=11*60+55;
  advanceTime(state,10);
  timeTriggered=(state.ai.inbox||[]).some(item=>item.status==='pending');
}
assert.ok(timeTriggered,'crossing noon through the world clock can create an NPC initiative');

// Turning off the local AI disables contextual openings and spontaneous inbox invitations.
const disabled=createInitialState({name:'Рэн'});
disabled.settings.localAI=false;
disabled.player.stats.stamina=5;
assert.equal(getNpcContextOpening(disabled,hinata,{friendship:80,trust:80},{}),'');
disabled.bonds.hinata={friendship:80,trust:80,respect:20,irritation:0,meetings:8,stage:'Близкая знакомая'};
disabled.metCharacters=['hinata'];
disabled.world.minute=12*60+5;
assert.equal(maybeQueueNpcInitiative(disabled,1,11*60+55),null);

console.log('PASS: local AI context, player memory, proactive NPC inbox, message state transitions, and AI settings toggle verified.');
