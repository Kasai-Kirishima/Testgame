import {getCharacter} from '../data/characters.js';
import {getNpcLocation} from './life.js';
import {talkToCharacter} from './gm.js';
import {addFeed} from './store.js';

function pushDialogue(state,characterId,from,text) {
  state.dialogues ||= {};
  state.dialogues[characterId] ||= [];
  state.dialogues[characterId].push({from,text:String(text).slice(0,700),day:state.world.day,minute:state.world.minute});
  state.dialogues[characterId]=state.dialogues[characterId].slice(-40);
}

/** Transfer one gift only to an unlocked character who is physically present. */
export function giveGiftToCharacter(state,characterId,itemId) {
  const character=getCharacter(characterId);
  const item=state?.inventory?.find(entry=>entry.id===itemId && entry.qty>0);
  if (!character || !state?.unlocked?.includes(characterId)) return {ok:false,message:'Этот персонаж сейчас недоступен.'};
  if (!item || item.kind!=='gift') return {ok:false,message:'Подарок не найден в сумке.'};
  if (getNpcLocation(state,characterId)!==state.world.location) {
    const pronoun=character.gender==='male'?'его':'её';
    return {ok:false,message:`${character.name} сейчас не рядом. Отправляйся в локацию, где находится ${pronoun}, и передай подарок лично.`};
  }
  // The dialogue engine owns gift consumption and applies relationship effects.
  // Pass the exact inventory id so the same gift is not deducted twice.
  state.ui ||= {};
  state.ui.pendingGiftId=itemId;

  state.metCharacters ||= [];
  if (!state.metCharacters.includes(characterId)) state.metCharacters.push(characterId);
  state.meetingHistory ||= {};
  state.meetingHistory[characterId] ||= {firstDay:state.world.day,firstLocation:state.world.location,firstMinute:state.world.minute};
  state.giftHistory ||= {};
  state.giftHistory[characterId] ||= [];
  state.giftHistory[characterId].unshift({name:item.name,day:state.world.day,price:item.price||0});
  state.giftHistory[characterId]=state.giftHistory[characterId].slice(0,30);

  const playerText=`Дарю тебе ${item.name}. Надеюсь, пригодится.`;
  pushDialogue(state,characterId,'player',playerText);
  const response=talkToCharacter(state,character,playerText);
  state.ui.pendingGiftId=null;
  if (!response || state.inventory.some(entry=>entry.id===itemId && entry.qty>0)) {
    const stillOwned=state.inventory.find(entry=>entry.id===itemId && entry.qty>0);
    if (stillOwned && response?.kind!=='gift') return {ok:false,message:'Персонаж не смог принять подарок: предмет остался в сумке.'};
  }
  pushDialogue(state,characterId,'npc',response.reply);
  addFeed(state,`${state.player.name} передал(а) ${character.name} подарок: ${item.name}.`);
  return {ok:true,character,item,message:`${item.name} передан(а) ${character.name}.`,reply:response.reply};
}
