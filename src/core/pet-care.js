import {PET_SUPPLIES} from '../data/pets.js';
import {addFeed,removeItem} from './store.js';
import {tickAction} from './life.js';

const clamp=(value,min=0,max=100)=>Math.max(min,Math.min(max,Number(value)||0));

export function buyPetSupply(state,itemId) {
  const supply=PET_SUPPLIES.find(item=>item.id===itemId);
  if (!supply) return {ok:false,message:'Такого товара для питомцев нет.'};
  if (state.world.location!=='market') return {ok:false,message:'Корм, игрушки и средства ухода продаются на рынке.'};
  if ((state.player.stats.coins||0)<supply.price) return {ok:false,message:'Не хватает рё для покупки.'};
  state.player.stats.coins-=supply.price;
  const existing=state.inventory.find(item=>item.id===supply.id);
  if (existing) existing.qty+=1;
  else state.inventory.push({...supply,qty:1});
  addFeed(state,`Куплено для питомцев: ${supply.name}.`);
  return {ok:true,message:`Куплено: ${supply.name}.`};
}

export function usePetSupply(state,petUid,itemId) {
  const pet=state.pets?.find(entry=>entry.uid===petUid);
  const supply=PET_SUPPLIES.find(item=>item.id===itemId);
  const inventoryItem=state.inventory?.find(entry=>entry.id===itemId && entry.qty>0);
  if (!pet) return {ok:false,message:'Питомец не найден.'};
  if (!supply || !inventoryItem) return {ok:false,message:'Предмет для питомца не найден в сумке.'};
  if (supply.effect==='feed' && (pet.hunger??45)<=5) return {ok:false,message:`${pet.name} пока не голоден. Корм лучше оставить на потом.`};
  if (supply.effect==='play' && (pet.energy??80)<8) return {ok:false,message:`${pet.name} устал. Сначала дай ему отдохнуть.`};
  if (!removeItem(state,itemId,1)) return {ok:false,message:'Предмет уже использован.'};

  if (supply.effect==='feed') {
    pet.hunger=clamp((pet.hunger??45)-42);
    pet.mood=clamp((pet.mood??55)+5);
    pet.affection=clamp((pet.affection||0)+3);
  } else if (supply.effect==='play') {
    pet.mood=clamp((pet.mood??55)+22);
    pet.affection=clamp((pet.affection||0)+7);
    pet.energy=clamp((pet.energy??80)-8);
  } else if (supply.effect==='groom') {
    pet.mood=clamp((pet.mood??55)+9);
    pet.affection=clamp((pet.affection||0)+6);
  }
  tickAction(state,supply.minutes||8);
  addFeed(state,`${pet.name}: ${supply.useText}`);
  return {ok:true,message:`${pet.name}: ${supply.useText}`};
}

export function careForPet(state,petUid,action) {
  const pet=state.pets?.find(entry=>entry.uid===petUid);
  if (!pet) return {ok:false,message:'Питомец не найден.'};
  if (action==='feed') {
    if ((pet.hunger??45)<=5) return {ok:false,message:`${pet.name} пока не голоден.`};
    pet.hunger=clamp((pet.hunger??45)-35);
    pet.affection=clamp((pet.affection||0)+3);
    tickAction(state,8);
  } else if (action==='walk') {
    if ((pet.energy??80)<12) return {ok:false,message:`${pet.name} устал и пока не готов к прогулке.`};
    pet.energy=clamp((pet.energy??80)-12);
    pet.affection=clamp((pet.affection||0)+6);
    pet.mood=clamp((pet.mood??55)+4);
    tickAction(state,18);
  } else if (action==='play') {
    if ((pet.energy??80)<8) return {ok:false,message:`${pet.name} устал. Дай ему немного отдохнуть.`};
    pet.mood=clamp((pet.mood??55)+18);
    pet.affection=clamp((pet.affection||0)+8);
    pet.energy=clamp((pet.energy??80)-8);
    tickAction(state,12);
  } else return {ok:false,message:'Неизвестный способ ухода за питомцем.'};
  addFeed(state,`Ты позаботился о питомце ${pet.name}.`);
  return {ok:true,message:`${pet.name} рад вниманию.`};
}
