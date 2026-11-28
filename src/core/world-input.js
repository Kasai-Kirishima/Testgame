import {LOCATIONS} from '../data/world.js';

// Natural-language aliases are matched as whole phrases. This prevents "дом"
// from accidentally matching "чайный домик" and creating a wrong extra stop.
const ALIASES = {
  'main-street':['главную улицу','главной улице','главная улица','центральную улицу','центр деревни','центр конохи','главная площадь'],
  ichiraku:['ичираку','лапшичную','лапшичная','за раменом','стойка рамена'],
  'flower-shop':['цветочную лавку','цветочной лавке','цветочная лавка','цветочный магазин','за цветами','магазин цветов'],
  market:['на рынок','рынок','торговый квартал','магазины','торговые ряды'],
  training:['тренировочную площадку','тренировочной площадке','тренировочная площадка','полигон','на площадку','тренировочное поле'],
  hospital:['в больницу','больнице','больницу','больница','госпиталь','медицинский корпус','медкорпус'],
  hokage:['резиденцию хокаге','резиденции хокаге','кабинет хокаге','резиденция хокаге','к хокаге'],
  'tea-house':['чайный домик','чайном домике','чайную','чайная','домик у сада','чайный павильон'],
  river:['берег реки','на берегу реки','к реке','на реку','реку','набережную','речной берег'],
  forest:['лесную тропу','лесной тропе','лесная тропа','в лес','к лесу','лес','лесная опушка'],
  memorial:['мемориальный парк','мемориальном парке','парк памяти','мемориал'],
  gate:['главные ворота','главным воротам','к воротам','на ворота','ворота','вход в деревню'],
  library:['в библиотеку','библиотеку','библиотека','в библиотеке','читальный зал'],
  garden:['общественный сад','общественном саду','в сад','к саду','сад','садовую дорожку'],
  'sakura-grove':['сакуровую рощу','сакуровой роще','сакуровая роща','роща сакуры','роще сакуры','к сакуровой роще'],
  home:['домой','к себе домой','в свой дом','мой дом','дом','к себе'],
  academy:['в академию','академию','академия','учебный двор','во двор академии'],
  campsite:['лесной привал','лесном привале','к привалу','в лагерь','лагерь','стоянку','место для лагеря'],
  bathhouse:['термальный сад','термальном саду','горячие источники','купальни','термы'],
  dojo:['зал додзё','зал додзе','додзё','додзе','в зал для тренировок','крытый зал'],
  archive:['архив свитков','архиве свитков','в архив','старый архив','хранилище свитков'],
  residential:['жилой переулок','жилом переулке','в жилой квартал','жилой квартал','к домам'],
  rooftop:['крыши конохи','на крыши','крышах конохи','на крышу','крыша резиденции'],
  'music-hall':['музыкальный зал','лунный фонарь','музыкальном зале','концертный зал','зал лунный фонарь'],
  greenhouse:['оранжерею','оранжерее','оранжерея','теплицу','теплица','зелёную оранжерею','зеленую оранжерею'],
  'craft-workshop':['мастерскую ремесленника','в мастерскую ремесленника','мастерская ремесленника','мастерской ремесленника','ремесленную мастерскую','в мастерскую','мастерская','мастерской','мастерская инструментов']
};

const normalize = value => String(value||'')
  .toLocaleLowerCase('ru-RU')
  .replace(/ё/g,'е')
  .replace(/[^\p{L}\p{N}]+/gu,' ')
  .replace(/\s+/g,' ')
  .trim();

const phraseIndex = (haystack,needle) => {
  const text=` ${normalize(haystack)} `;
  const phrase=` ${normalize(needle)} `;
  const index=text.indexOf(phrase);
  return index<0?-1:index-1;
};

export const LOCATION_ALIASES = Object.entries(ALIASES)
  .flatMap(([id,aliases])=>aliases.map(alias=>({id,alias})))
  .sort((a,b)=>normalize(b.alias).length-normalize(a.alias).length);

export function findMentionedLocation(text) {
  const hits=LOCATION_ALIASES
    .map(entry=>({id:entry.id,index:phraseIndex(text,entry.alias),length:normalize(entry.alias).length}))
    .filter(entry=>entry.index>=0)
    .sort((a,b)=>a.index-b.index || b.length-a.length);
  return hits[0]?.id || '';
}

export function findMentionedLocations(text) {
  const hits=LOCATION_ALIASES
    .map(entry=>({id:entry.id,index:phraseIndex(text,entry.alias),length:normalize(entry.alias).length}))
    .filter(entry=>entry.index>=0)
    .sort((a,b)=>a.index-b.index || b.length-a.length);
  const unique=[];
  for (const hit of hits) {
    const previous=unique.find(item=>item.id===hit.id);
    if (!previous) unique.push({id:hit.id,index:hit.index,length:hit.length});
    else if (hit.index<previous.index || (hit.index===previous.index && hit.length>previous.length)) {
      previous.index=hit.index; previous.length=hit.length;
    }
  }
  return unique.sort((a,b)=>a.index-b.index).map(item=>item.id);
}

// Only places inside the movement clause become route stops. A location merely
// mentioned in the spoken part of a sentence must not move the player there.
export function findMovementLocations(text) {
  const raw=String(text||'');
  const speechStart=raw.search(/(?:^|[^а-яё])(?:спрашиваю|спросил(?:а)?|говорю|сказал(?:а)?|обращаюсь|рассказываю|объясняю|сообщаю)(?=$|[^а-яё])/i);
  const movementClause=speechStart>=0?raw.slice(0,speechStart):raw;
  return findMentionedLocations(movementClause);
}

const INSPECTION_RE = /(?:осмотр(?:еть|ю|ел|ела|елось|елаcь)?|осматр(?:иваю|ивал|ивала|еть)|огляд(?:еться|ываюсь|ывался|ывалась)|внимательно\s+смотрю|прислушиваюсь|изучаю\s+(?:это\s+)?место|исследую\s+(?:это\s+)?место|проверяю\s+обстановку|понаблюдаю|наблюдаю\s+за\s+прохожими|оглядываюсь\s+вокруг|смотрю\s+вокруг|разглядываю\s+(?:витрину|окрестности|помещение)|ищу\s+(?:следы|вещи|предметы|находки|улики|пропавш[а-яё]*|закладк[а-яё]*)|обыскиваю\s+(?:помещение|комнату|место|шкаф|ящик)|проверяю\s+(?:полку|шкаф|ящик|витрину|стол|верстак))/i;
const SPEECH_RE = /(?:^|[^а-яё])(?:говорю|сказал(?:а)?|спрашиваю|спросил(?:а)?|поговорить|поговорю|обращаюсь|здороваюсь|приветствую|поздоровал(?:а)?|привет|здравствуй|зову|отвечаю|передаю|предлагаю|приглашаю|дарю|рассказываю|объясняю|сообщаю|поможешь|помоги|помочь|можешь|можно|расскажешь|подскажешь|ответишь|научишь|покажешь)(?=$|[^а-яё])/i;
const DIRECT_UTTERANCE_RE = /^(?:слушай|привет|здравствуй|доброе\s+(?:утро|день|вечер)|как\s|что\s|почему\s|зачем\s|где\s|когда\s|кто\s|сколько\s|какой\s|какая\s|какие\s|можешь\s|поможешь\s|помоги\s|помочь\s|хочешь\s|давай\s|расскажи\s|объясни\s|подскажи\s|научи\s|покажи\s|спасибо|извини|прости|мне\s|я\s+(?:думаю|хотел|хотела|считаю|рад|рада|заметил|заметила)|ты\s|тебе\s|тебя\s|твой\s|твоя\s|твои\s|есть\s+ли\s|можно\s+ли\s)/i;
const MOVEMENT_RE = /(?:^|\s)(?:иду|идем|идём|пойду|пойти|схожу|сходить|пошел|пошёл|пошла|направляюсь|отправляюсь|отправился|отправилась|двигаюсь|возвращаюсь|захожу|зайду|зайти|перехожу|перемещаюсь|прогуляюсь|бегу|подхожу|выхожу|вышел|вышла|навещаю|встречаю|посещаю|посетить|отправься|направься)(?:\s|$)/i;
const ACTION_START_RE = /^(?:я\s+)?(?:(?:случайно\s+)?(?:разбил|разбила|сломал|сломала|уронил|уронила|обронил|обронила|обнаружил|обнаружила|нашёл|нашел|нашла|заметил|заметила|проверил|проверила|вспомнил|вспомнила)|иду|идем|идём|пойду|пойти|схожу|сходить|пошел|пошёл|пошла|направляюсь|отправляюсь|двигаюсь|возвращаюсь|захожу|зайду|зайти|перехожу|перемещаюсь|прогуляюсь|бегу|выхожу|вышел|вышла|осмотр|осматрива|оглядыва|прислушиваюсь|исследую|проверяю|понаблюдаю|наблюдаю|ищу|покупаю|куплю|заказываю|закажу|ем\b|готовлю|тренируюсь|тренирую|работаю|помогаю|собираю|использую|открываю|закрываю|сажусь|сижу|жду\b|ожидаю|отдыхаю|ложусь|сплю|стучу|звоню|краду|теряю|потерял|потеряла|ломаю|разбиваю|ремонтирую|беру\b|отдаю|дарю|обнимаю|обнял|обняла|машу|жму|пожимаю)(?=\s|$)/i;

export function isLocationInspection(text) { return INSPECTION_RE.test(String(text||'')); }
export function isWorldMovement(text) { return MOVEMENT_RE.test(String(text||'')); }

const PERSISTENT_ACTION_RE = /^(?:я\s+)?(?:нахожу\s+владельца|предлагаю\s+возместить(?:\s+ущерб)?|извиняюсь\s+за\s+поломку|признаюсь\s+владельцу|оплачиваю\s+ущерб)/i;

export function classifyWorldInput(text,{hasSceneCharacter=false,hasMentionedCharacter=false}={}) {
  const raw=String(text||'').trim();
  if(!raw) return 'empty';
  if(PERSISTENT_ACTION_RE.test(raw)) return 'action';
  const explicitSpeech=SPEECH_RE.test(raw);
  const hasQuestion=/[?？]/.test(raw);
  const movement=MOVEMENT_RE.test(raw);
  // A spoken clause has priority over navigation, so "иду к ... и спрашиваю";
  // remains one command that first moves, then talks to the named NPC.
  if (explicitSpeech) return 'dialogue';
  if (isLocationInspection(raw)) return 'inspection';
  if (movement && !hasQuestion) return 'action';
  if (hasQuestion) return hasSceneCharacter || hasMentionedCharacter ? 'dialogue' : 'question';
  if (hasSceneCharacter && !ACTION_START_RE.test(raw)) return 'dialogue';
  if ((hasSceneCharacter||hasMentionedCharacter) && DIRECT_UTTERANCE_RE.test(raw)) return 'dialogue';
  return 'action';
}

export function getLocationsMissingAliases() {
  const mapped=new Set(Object.keys(ALIASES));
  return LOCATIONS.filter(location=>!mapped.has(location.id)).map(location=>location.id);
}
