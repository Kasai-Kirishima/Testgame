import {CHARACTERS} from '../data/characters.js';
import {getBond,addFeed} from './store.js';
import {getLocation} from '../data/world.js';

export const LOCAL_AI_VERSION = 2;
export const LOCAL_AI_LABEL = 'Локальный ИИ-мастер';

export function ensureAIState(state) {
  if (!state || typeof state !== 'object') return null;
  const current = state.ai && typeof state.ai === 'object' ? state.ai : {};
  current.version = LOCAL_AI_VERSION;
  current.enabled = current.enabled !== false;
  current.turns = Math.max(0, Number(current.turns) || 0);
  current.inbox = Array.isArray(current.inbox) ? current.inbox.slice(-20) : [];
  current.lastInitiativeByCharacter = current.lastInitiativeByCharacter && typeof current.lastInitiativeByCharacter === 'object' ? current.lastInitiativeByCharacter : {};
  current.characterContext = current.characterContext && typeof current.characterContext === 'object' ? current.characterContext : {};
  current.lastInitiativeDay = Math.max(0, Number(current.lastInitiativeDay) || 0);
  current.initiativeCount = Math.max(0, Number(current.initiativeCount) || 0);
  current.lastOpeningByCharacter = current.lastOpeningByCharacter && typeof current.lastOpeningByCharacter === 'object' ? current.lastOpeningByCharacter : {};
  state.ai = current;
  return current;
}

const hash = value => [...String(value)].reduce((n,ch)=>((n*31)+ch.charCodeAt(0))|0,17);
const dayPart = minute => {
  const hour = Math.floor((Number(minute) || 0) / 60) % 24;
  return hour < 5 ? 'ночью' : hour < 11 ? 'утром' : hour < 17 ? 'днём' : hour < 21 ? 'вечером' : 'поздно вечером';
};
const isFemale = value => (value?.gender || value?.player?.gender) !== 'male';
const playerForm = (state, feminine, masculine) => isFemale(state?.player) ? feminine : masculine;
const npcForm = (character, feminine, masculine) => isFemale(character) ? feminine : masculine;

export function getNpcContextOpening(state, character, bond, meta = {}) {
  if (!state || !character || state.settings?.localAI === false || state.ai?.enabled === false) return '';
  const stamina = Number(state.player?.stats?.stamina) || 0;
  const hour = Math.floor((Number(state.world?.minute) || 0) / 60) % 24;
  const weather = state.world?.weather || 'sunny';
  const place = getLocation(state.world?.location);
  const recent = (meta.recent || []).at(-1);
  const facts = meta.playerFacts || {};
  const seed = Math.abs(hash(`${character.id}:${state.world?.day}:${state.world?.minute}:${meta.turnCount || 0}:${bond?.friendship || 0}:${bond?.trust || 0}`));

  if ((bond.irritation || 0) >= 28) {
    return npcForm(character, 'Я не хочу давить на тебя. Если захочешь поговорить, я готова выслушать.', 'Я не хочу давить на тебя. Если захочешь поговорить, я готов выслушать.');
  }
  if (stamina <= 22 && (bond.friendship || 0) >= 18) {
    const tired = playerForm(state, 'уставшей', 'уставшим');
    const rested = playerForm(state, 'успела', 'успел');
    return [
      `Ты сегодня выглядишь ${tired}. Не загоняй себя — передышка тоже часть хорошей подготовки. Как самочувствие?`,
      `У тебя, кажется, выдался насыщенный день. Ты ${rested} хоть немного отдохнуть?`,
      `Судя по всему, сил осталось немного. Может, сначала найдём спокойное место и переведём дух?`
    ][seed % 3];
  }

  if (recent && recent.kind === 'conflict' && Number(state.world?.day) - Number(recent.day) <= 1) {
    return npcForm(character, 'Я ещё вспоминала наш прошлый разговор. Надеюсь, у тебя получилось немного разобраться в той ситуации. Как всё теперь?', 'Я ещё вспоминал наш прошлый разговор. Надеюсь, у тебя получилось немного разобраться в той ситуации. Как всё теперь?');
  }
  if (recent && ['danger','unexpected','news'].includes(recent.kind) && Number(state.world?.day) - Number(recent.day) <= 1) {
    return `Кстати, я помню, что ты ${playerForm(state,'рассказывала','рассказывал')} о недавнем происшествии. Появились какие-нибудь новости?`;
  }
  if ((bond.friendship || 0) >= 22 && Number(meta.lastFactMentionDay ?? -99) !== Number(state.world?.day)) {
    if (facts.goal) return `Как продвигается твоя цель — ${facts.goal}? Получилось сделать ещё один шаг?`;
    if (facts.worry) return `Ты недавно говорил о том, что тебя беспокоит: ${facts.worry}. Стало хоть немного легче?`;
    if (facts.skill) return `Я помню, что у тебя хорошо получается ${facts.skill}. Удалось применить это в последнее время?`;
    if (facts.favorite) return `Ты ${playerForm(state,'рассказывала','рассказывал')}, что особенно любишь ${facts.favorite}. Недавно ${playerForm(state,'находила','находил')} время для этого?`;
    if (facts.hobby) return `Как продвигается твоё увлечение — ${facts.hobby}? Всё ещё приносит удовольствие?`;
    if (facts.plan) return `Ты ${playerForm(state,'собиралась','собирался')} ${facts.plan}. Получилось продвинуться с этим планом?`;
    if (facts.pet) return `Как поживает твой питомец? Ты ${playerForm(state,'рассказывала','рассказывал')}, что у тебя есть ${facts.pet}.`;
    if (facts.work) return `Как сейчас дела на работе — ${facts.work}? Не стало слишком много забот?`;
    if (facts.home) return `Ты ${playerForm(state,'рассказывала','рассказывал')}, что родом из ${facts.home}. Часто вспоминаешь это место?`;
    if (facts.likes) return npcForm(character, `Я запомнила, что тебе нравится ${facts.likes}. Всё ещё увлекаешься этим?`, `Я запомнил, что тебе нравится ${facts.likes}. Всё ещё увлекаешься этим?`);
    if (facts.family) return `Как поживают твои близкие? Ты ${playerForm(state,'рассказывала','рассказывал')} мне о своей семье.`;
  }
  if (weather === 'rain' && !['home','hospital','library','hokage','ichiraku','tea-house'].includes(place.id)) {
    return npcForm(character, `Похоже, дождь сегодня не собирается прекращаться. Я бы не отказалась от горячего чая и спокойного разговора. А ты как переносишь такую погоду?`, `Похоже, дождь сегодня не собирается прекращаться. Я бы не отказался от горячего чая и спокойного разговора. А ты как переносишь такую погоду?`);
  }
  if (weather === 'snow' && ['main-street','market','gate','garden'].includes(place.id)) {
    return `Сегодня всё вокруг припорошило снегом. Красиво, но на дорожках нужно быть внимательнее. Ты уже ${playerForm(state,'успела','успел')} прогуляться?`;
  }
  if (hour >= 17 && hour < 22 && ['tea-house','garden','river','rooftop'].includes(place.id)) {
    return `Вечером здесь особенно спокойно. Я иногда прихожу сюда, чтобы привести мысли в порядок. А ты часто выбираешься сюда?`;
  }
  if (place.id === 'library' && (character.likes || []).some(item => /книг|истор|свитк|исслед/i.test(item))) {
    return `Я как раз присматривала здесь кое-что интересное. Ты ищешь конкретную книгу или просто решил заглянуть?`;
  }
  if (place.id === 'training' && (character.likes || []).some(item => /тренир|вызов|состязан/i.test(item))) {
    return `На площадке сегодня тихо. Есть желание немного потренироваться или ты пришёл по другому делу?`;
  }
  if (recent && Number(state.world?.day) - Number(recent.day) === 0 && recent.kind === 'interests') {
    return `Я всё ещё думаю о том, что ты рассказал о своих увлечениях. Здорово, когда у человека есть занятие, которое по-настоящему его захватывает.`;
  }
  return '';
}

function activityFromCharacter(character, state) {
  const likes = (character.likes || []).join(' ').toLocaleLowerCase('ru-RU');
  const weather = state?.world?.weather || 'sunny';
  const hour = Math.floor((Number(state?.world?.minute) || 0) / 60) % 24;
  const choices = [
    [/цвет|сад|растен/, {label:'прогулка по саду', place:'сад', indoor:false}],
    [/книг|истор|свитк|исслед/, {label:'поиск интересной книги', place:'библиотека', indoor:true}],
    [/чай|кулин|рамен|ед/, {label:'чай и спокойный разговор', place:'чайная', indoor:true}],
    [/тренир|вызов|состязан/, {label:'небольшая тренировка', place:'площадка', indoor:false}],
    [/музык|живопис|искусств/, {label:'музыка и творчество', place:'музыкальный зал', indoor:true}],
    [/рын|ремес|путешеств/, {label:'поход по торговому ряду', place:'рынок', indoor:false}]
  ];
  const matched = choices.find(([pattern]) => pattern.test(likes))?.[1];
  let activity = matched || {label:'небольшая прогулка', place:'главная улица', indoor:false};
  if (['rain','snow','fog'].includes(weather) && !activity.indoor) {
    activity = {label:'чай и разговор в тёплом помещении', place:'чайная', indoor:true};
  }
  if (hour >= 21 && !activity.indoor) {
    activity = {label:'спокойный разговор в чайном домике', place:'чайная', indoor:true};
  }
  return activity;
}

function initiativeText(character, activity, state) {
  const isF = character.gender !== 'male';
  const playerFree = playerForm(state, 'свободна', 'свободен');
  const lines = {
    playful: `Эй, у меня появилась идея: устроить ${activity.label}. Составишь компанию? Думаю, скучно не будет.`,
    bold: `Я собираюсь заняться делом: ${activity.label}. Если ты ${playerFree}, присоединяйся.`,
    quiet: `Я ${isF?'хотела':'хотел'} немного выбраться и ${activity.label}. Если тебе тоже хочется спокойной компании, буду ${isF?'рада':'рад'}.`,
    gentle: `Я подумал${isF?'а':''}, что нам обоим может быть полезно немного отвлечься. Не хочешь вместе устроить ${activity.label}?`,
    warm: `У меня наконец появилось свободное время. Может, вместе устроим ${activity.label}?`,
    bright: `У меня есть небольшой план: ${activity.label}! Как тебе идея провести время вместе?`,
    sharp: `Мне нужен второй взгляд на одну вещь. Предлагаю ${activity.label}. Найдёшь время?`,
    direct: `Предлагаю ${activity.label}. Если ты ${playerFree}, приходи.` ,
    formal: `У меня освободилось немного времени. Буду ${isF?'рада':'рад'}, если присоединишься: можно устроить ${activity.label}.`,
    wise: `Иногда полезно сменить обстановку. Я собираюсь на ${activity.label}. Может быть, это будет кстати и тебе?`,
    mysterious: `Кажется, сегодня подходящий день для небольшой вылазки. Я думаю про ${activity.label}. Рискнёшь составить компанию?`
  };
  return lines[character.style] || lines.warm;
}

export function maybeQueueNpcInitiative(state, oldDay, oldMinute) {
  if (!state || state.settings?.localAI === false) return null;
  const ai = ensureAIState(state);
  if (!ai?.enabled) return null;
  const day = Number(state.world?.day) || 1;
  const minute = Number(state.world?.minute) || 0;
  const crossedNoon = oldDay === day ? oldMinute < 12 * 60 && minute >= 12 * 60 : minute >= 12 * 60;
  const crossedEvening = oldDay === day ? oldMinute < 18 * 60 && minute >= 18 * 60 : minute >= 18 * 60;
  if (!crossedNoon && !crossedEvening) return null;
  if (ai.lastInitiativeDay === day) return null;
  if (ai.inbox.some(item => item.status === 'pending' || item.status === 'opened')) return null;

  const candidates = CHARACTERS.filter(character => {
    if (!state.unlocked?.includes(character.id)) return false;
    const bond = getBond(state, character.id);
    const lastDay = Number(ai.lastInitiativeByCharacter[character.id] || 0);
    const hasMet = (bond.meetings || 0) > 0 || state.metCharacters?.includes(character.id);
    return hasMet && (bond.friendship || 0) >= 28 && (bond.trust || 0) >= 16 && (lastDay === 0 || day - lastDay >= 2);
  });
  if (!candidates.length) return null;
  const roll = Math.abs(hash(`${state.npcShuffle || 0}:${day}:${state.world.actions || 0}:social`)) % 100;
  if (roll >= 38) return null;
  const pick = Math.abs(hash(`${day}:${state.world.actions || 0}:${state.world.location}:${candidates.map(item=>item.id).join('|')}`)) % candidates.length;
  const character = candidates[pick];
  const activity = activityFromCharacter(character, state);
  const message = {
    id: `ai-${day}-${character.id}-${state.world.minute}`,
    characterId: character.id,
    day,
    minute,
    status: 'pending',
    title: `Сообщение от ${character.name}`,
    text: initiativeText(character, activity, state),
    activityLabel: activity.label,
    placeHint: activity.place
  };
  ai.inbox.unshift(message);
  ai.inbox = ai.inbox.slice(0, 20);
  ai.lastInitiativeByCharacter[character.id] = day;
  ai.lastInitiativeDay = day;
  ai.initiativeCount += 1;
  addFeed(state, `${character.name} ${character.gender === 'male' ? 'сам' : 'сама'} написал${character.gender === 'male' ? '' : 'а'} тебе: «${message.text}»`);
  return message;
}

export function getPendingNpcMessages(state) {
  return (state?.ai?.inbox || []).filter(item => item.status === 'pending' || item.status === 'opened');
}

export function markNpcMessageOpened(state, messageId) {
  const ai = ensureAIState(state);
  const message = ai?.inbox.find(item => item.id === messageId);
  if (!message || message.status !== 'pending') return null;
  message.status = 'opened';
  return message;
}

export function resolveNpcMessage(state, characterId, status = 'answered') {
  const ai = ensureAIState(state);
  const message = ai?.inbox.find(item => item.characterId === characterId && (item.status === 'opened' || item.status === 'pending'));
  if (!message) return null;
  message.status = status;
  message.resolvedDay = state.world.day;
  return message;
}
