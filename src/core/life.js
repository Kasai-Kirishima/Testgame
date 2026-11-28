import {WEATHER,SEASONS,LOCATIONS,getLocation} from '../data/world.js';
import {getBond,updateBond,addFeed,addItem,removeItem} from './store.js';
import {CHARACTERS} from '../data/characters.js';
import {ensureDailyBoard,recordDailyProgress,gainSkillXP} from './progression.js';
import {maybeQueueRelationshipInitiative} from './relationships.js';
import {maybeQueueNpcInitiative} from './ai-director.js';
import {inspectLocation} from '../data/inspections.js';

export function clockLabel(minute) {
  const h = Math.floor(minute / 60) % 24;
  const m = minute % 60;
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
}

export function timePeriod(minute) {
  const h = Math.floor(minute / 60) % 24;
  if (h >= 5 && h < 11) return 'Утро';
  if (h >= 11 && h < 17) return 'День';
  if (h >= 17 && h < 21) return 'Вечер';
  return 'Ночь';
}


const MAP_COORDS = {
  'main-street':[49,48],'ichiraku':[30,37],'flower-shop':[66,37],market:[80,48],training:[76,73],hospital:[44,82],hokage:[51,17],
  'tea-house':[28,56],river:[15,83],forest:[7,51],memorial:[14,18],gate:[50,5],library:[20,39],garden:[34,70],home:[56,64],'music-hall':[88,48],
  academy:[81,20],campsite:[6,83],bathhouse:[21,63],dojo:[89,76],archive:[19,29],residential:[64,55],rooftop:[69,22],greenhouse:[40,70],'craft-workshop':[92,39],'sakura-grove':[35,88]
};

export function getLocationAccess(state,id) {
  const place=getLocation(id);
  const renown=Number(state?.player?.stats?.renown)||0;
  if(id==='music-hall' && !state?.discoveredLocations?.includes('music-hall')) return {allowed:false,reason:'Эту площадку ещё не нашли в ходе RP-разговора.'};
  if(id==='archive' && renown<12 && state?.player?.jobId!=='library') return {allowed:false,reason:'Для доступа в архив нужен 12-й уровень репутации или работа в библиотеке.'};
  if(id==='hokage' && renown<6) return {allowed:false,reason:'В резиденцию Хокаге пускают по делу или с поручительством. Сначала заслужи доверие жителей.'};
  if(place.locked) return {allowed:false,reason:place.lockReason||'Эта зона сейчас закрыта.'};
  return {allowed:true,reason:''};
}

export function getTravelMinutes(fromId,toId) {
  const from=MAP_COORDS[fromId]||[50,50];
  const to=MAP_COORDS[toId]||[50,50];
  const distance=Math.hypot(from[0]-to[0],from[1]-to[1]);
  return Math.max(5,Math.min(32,Math.round(distance*.22)+5));
}

export function getWeather(state) { return WEATHER.find(item => item.id === state.world.weather) || WEATHER[0]; }
export function seasonLabel(state) { return SEASONS[state.world.season] || 'Весна'; }

function settleAssignments(state,day) {
  const pending = state.assignments.filter(item => !item.done && item.day < day);
  for (const assignment of pending) {
    assignment.done = true;
    const stats = state.player.stats;
    const reward = {
      cook: ['Приготовление еды', 'На кухне всё прошло спокойно. В доме теперь есть свежая еда.', () => { stats.stamina = Math.min(100,stats.stamina+8); addItem(state,{id:'bento',name:'Домашний бэнто',desc:'Свежий обед, приготовленный дома.',kind:'food',qty:1}); }],
      tidy: ['Уборка дома', 'В доме стало заметно уютнее и легче сосредоточиться.', () => { stats.focus = Math.min(100,stats.focus+6); }],
      shop: ['Покупки', 'Нужные продукты куплены. Расходы записаны в семейный список.', () => { stats.coins = Math.max(0,stats.coins-8); addItem(state,{id:'tea',name:'Зелёный чай',desc:'Ароматный чай для спокойного перерыва.',kind:'gift',qty:1}); }],
      study: ['Учёба', 'Вечером удалось разобрать несколько полезных заметок.', () => { stats.focus = Math.min(100,stats.focus+8); stats.chakra = Math.min(100,stats.chakra+3); }],
      train: ['Тренировка', 'Короткая тренировка улучшила контроль чакры.', () => { stats.chakra = Math.min(100,stats.chakra+7); stats.stamina = Math.max(0,stats.stamina-4); }],
      garden: ['Уход за садом', 'Растения политы, а на клумбе появились новые ростки.', () => { stats.renown = Math.min(100,stats.renown+1); addItem(state,{id:'flower',name:'Полевые цветы',desc:'Свежие цветы из сада.',kind:'gift',qty:1}); }],
      clinic: ['Помощь в больнице', 'Медицинскому корпусу стало немного легче после смены.', () => { stats.renown = Math.min(100,stats.renown+2); stats.focus = Math.min(100,stats.focus+3); }],
      rest: ['Отдых', 'Спокойный отдых помог восстановить силы.', () => { stats.stamina = Math.min(100,stats.stamina+14); }]
    }[assignment.task];
    if (reward) {
      reward[2]();
      addFeed(state,`${assignment.actorName}: ${reward[0]}. ${reward[1]}`);
      if (assignment.characterId) updateBond(state,assignment.characterId,{friendship:2,trust:2});
    }
  }
  state.assignments = state.assignments.filter(item => item.day >= day - 2);
}

export function advanceTime(state,minutes) {
  const oldDay = state.world.day;
  const oldMinute = state.world.minute;
  const safeMinutes=Math.max(0,Number.isFinite(Number(minutes))?Number(minutes):0);
  const currentMinute=Math.max(0,Number.isFinite(Number(state.world.minute))?Number(state.world.minute):0);
  let total = currentMinute + safeMinutes;
  while (total >= 1440) {
    total -= 1440;
    state.world.day += 1;
  }
  state.world.minute = total;
  if (state.world.day !== oldDay) {
    state.npcShuffle = Math.floor(Math.random()*1000000);
    settleAssignments(state,state.world.day);
    for (const pet of (state.pets || [])) { pet.hunger = Math.min(100,(pet.hunger ?? 45)+18); pet.mood = Math.max(0,(pet.mood ?? 55)-5); pet.energy = Math.min(100,(pet.energy ?? 80)+12); }
    if ((state.world.day - 1) % 7 === 0 && state.world.day > 1) {
      state.world.season = (state.world.season + 1) % 4;
      addFeed(state,`Сезон сменился: наступила ${SEASONS[state.world.season].toLowerCase()}.`);
    }
    state.world.weather = WEATHER[(state.world.day + state.world.season * 2) % WEATHER.length].id;
    ensureDailyBoard(state);
  } else if (Math.random() < 0.12) {
    let pool = WEATHER;
    if (state.world.season === 1) pool = WEATHER.filter(item => item.id !== 'snow');
    if (state.world.season === 3) pool = WEATHER.filter(item => item.id !== 'rain');
    state.world.weather = pool[Math.floor(Math.random() * pool.length)].id;
  }
  updateNpcPositions(state,false);
  maybeQueueRelationshipInitiative(state,oldDay,oldMinute);
  maybeQueueNpcInitiative(state,oldDay,oldMinute);
  return state;
}

const WORLD_EVENTS = [
  {id:'market-parcels',title:'Коробки у торгового ряда',desc:'Порыв ветра опрокинул коробки у прилавка. Торговец пытается удержать товар, а несколько свёртков уже катятся по улице.',place:'market',choices:[
    {id:'collect',label:'Помочь собрать коробки',outcome:'Вы вместе собрали товар. Торговец благодарит за быструю помощь.',effects:{renown:2,coins:8},skill:'support',xp:4},
    {id:'sort',label:'Разложить товар по местам',outcome:'Ты аккуратно рассортировал покупки. Торговец запомнил твою внимательность.',effects:{focus:5,renown:1},skill:'knowledge',xp:4}
  ]},
  {id:'garden-sapling',title:'Саженец после ливня',desc:'В саду молодой саженец накренился после дождя. Рядом лежат подпорки и небольшая лейка.',place:'garden',choices:[
    {id:'support',label:'Укрепить саженец',outcome:'Саженец выпрямлен и закреплён. Смотритель сада обещает присмотреть за ним.',effects:{renown:2,focus:3},item:{id:'flower',name:'Полевые цветы',desc:'Небольшой букет из общественного сада.',kind:'gift',qty:1},skill:'support',xp:5},
    {id:'water',label:'Полить соседние клумбы',outcome:'Ты полил соседние клумбы и убрал садовый инвентарь на место.',effects:{stamina:4,renown:1},skill:'support',xp:3}
  ]},
  {id:'training-target',title:'Сбившаяся мишень',desc:'На тренировочной площадке мишень перекосилась, а начинающий ученик не может понять, как правильно оценивать дистанцию.',place:'training',choices:[
    {id:'coach',label:'Объяснить принцип расчёта',outcome:'Ты спокойно объяснил, как оценивать расстояние и направление. Ученик благодарит за урок.',effects:{focus:6,renown:2},skill:'knowledge',xp:5},
    {id:'repair',label:'Починить крепление',outcome:'Мишень снова стоит ровно. Инструктор отмечает твою практичность.',effects:{stamina:-3,renown:2},skill:'fieldcraft',xp:5}
  ]},
  {id:'clinic-supplies',title:'Перепутанные медицинские свёртки',desc:'В больнице несколько коробок с перевязочными материалами оказались не на своих полках. Медсестра просит помочь с сортировкой.',place:'hospital',choices:[
    {id:'sort',label:'Рассортировать материалы',outcome:'Материалы разложены по подписям. Медперсоналу стало проще работать.',effects:{focus:5,renown:2},skill:'support',xp:6},
    {id:'donate',label:'Передать лечебную траву',outcome:'Ты передал лечебную траву в медицинский корпус. Её добавят в общий запас.',requires:{item:'herb',qty:1},effects:{renown:3,coins:4},skill:'support',xp:6}
  ]},
  {id:'forest-footprints',title:'Следы у старой беседки',desc:'После дождя у лесной тропы видны необычные следы. Рядом нет признаков опасности, но кажется, что кто-то потерял небольшой свёрток.',place:'forest',choices:[
    {id:'inspect',label:'Осмотреть тропу внимательно',outcome:'Ты нашёл свёрток с чистой бумагой и оставил его у сторожки, чтобы владелец мог забрать находку.',effects:{focus:4,renown:1},item:{id:'paper',name:'Качественная бумага',desc:'Бумага из найденного свёртка.',kind:'material',qty:1},skill:'fieldcraft',xp:6},
    {id:'mark',label:'Оставить отметку для патруля',outcome:'Ты отметил место на карте патруля. Следующая смена сможет проверить тропу.',effects:{renown:2,coins:5},skill:'fieldcraft',xp:5}
  ]},
  {id:'street-note',title:'Записка на скамье',desc:'На главной улице ты замечаешь записку с адресом. Похоже, её выронил кто-то из жителей.',place:'main-street',choices:[
    {id:'notice',label:'Отнести записку на доску находок',outcome:'Записка попала на доску находок. Владелец сможет её забрать.',effects:{renown:2,focus:2},skill:'support',xp:4},
    {id:'ask',label:'Спросить прохожих, кто её ищет',outcome:'Один из прохожих узнаёт почерк и обещает передать записку владельцу.',effects:{renown:1},skill:'social',xp:4}
  ]},
  {id:'library-book',title:'Книга без каталожного номера',desc:'В библиотеке обнаружилась старая книга без каталожной карточки. Библиотекарь не уверен, куда её вернуть.',place:'library',choices:[
    {id:'catalog',label:'Помочь найти раздел',outcome:'По оглавлению и теме ты определил подходящий раздел. Книга вернулась на полку.',effects:{focus:7,renown:1},skill:'knowledge',xp:7},
    {id:'copy',label:'Сделать заметку для каталога',outcome:'Ты составил краткую карточку, чтобы книгу было проще находить.',effects:{focus:5},item:{id:'paper',name:'Качественная бумага',desc:'Оставшийся лист для заметок.',kind:'material',qty:1},skill:'knowledge',xp:6}
  ]},
  {id:'river-lantern',title:'Фонарь у берега',desc:'У берега реки застрял бумажный фонарь с праздничной ленточкой. Он ещё цел, но течение может унести его дальше.',place:'river',choices:[
    {id:'retrieve',label:'Осторожно достать фонарь',outcome:'Ты достал фонарь и отнёс его к месту подготовки к празднику.',effects:{renown:2,stamina:-2},skill:'fieldcraft',xp:5},
    {id:'signal',label:'Позвать смотрителя берега',outcome:'Смотритель забрал фонарь специальным шестом и поблагодарил за внимательность.',effects:{renown:1,focus:2},skill:'support',xp:4}
  ]},
  {id:'ramen-order',title:'Перепутанный заказ в Ичираку',desc:'На стойке оказался лишний бэнто: похоже, два заказа перепутали. Повар пытается найти покупателя.',place:'ichiraku',choices:[
    {id:'check',label:'Помочь сверить заказы',outcome:'Вы нашли владельца заказа по записке. Повар угостил тебя чаем за помощь.',effects:{renown:1,stamina:5},item:{id:'tea',name:'Зелёный чай',desc:'Чай от повара Ичираку.',kind:'gift',qty:1},skill:'support',xp:4},
    {id:'wait',label:'Подождать, пока найдётся покупатель',outcome:'Покупатель вернулся сам. Ты не вмешивался, но помог сохранить порядок.',effects:{focus:3},skill:'social',xp:2}
  ]},
  {id:'tea-umbrella',title:'Забытый зонт',desc:'В чайном домике остался зонт. За окном начинается дождь, и хозяин не знает, кому он принадлежит.',place:'tea-house',choices:[
    {id:'register',label:'Оставить зонт у хозяина',outcome:'Хозяин записал находку в журнал забытых вещей.',effects:{renown:2},skill:'support',xp:4},
    {id:'dry',label:'Аккуратно просушить зонт',outcome:'Ты просушил зонт и оставил его у входа, чтобы владелец мог забрать вещь.',effects:{focus:4},skill:'craft',xp:3}
  ]},
  {id:'greenhouse-labels',title:'Перепутанные таблички',desc:'В теплице ветер перемешал таблички с названиями растений. Смотритель просит помочь восстановить порядок.',place:'greenhouse',choices:[
    {id:'identify',label:'Сверить растения по справочнику',outcome:'Ты сверил листья со справочником и вернул таблички на места.',effects:{focus:6,renown:2},skill:'knowledge',xp:6},
    {id:'organize',label:'Подготовить новые таблички',outcome:'Ты подготовил новые таблички и разложил их по грядкам.',effects:{renown:1},item:{id:'paper',name:'Качественная бумага',desc:'Остаток материала после табличек.',kind:'material',qty:1},skill:'craft',xp:5}
  ]},
  {id:'sakura-ribbons',title:'Ленты на ветках сакуры',desc:'После вечерней прогулки у мостика остались ленты с пожеланиями. Несколько уже зацепились за низкие ветви и мешают новым посетителям.',place:'sakura-grove',choices:[
    {id:'collect',label:'Аккуратно собрать старые ленты',outcome:'Ты снял ленты, не повредив ветви, и оставил их в коробке у смотрителя рощи.',effects:{renown:2,focus:3},skill:'support',xp:5},
    {id:'ask',label:'Уточнить у смотрителя, какие оставить',outcome:'Смотритель объяснил местную традицию и вместе с тобой отметил, какие пожелания ещё участвуют в сезонной церемонии.',effects:{trust:2,renown:1},skill:'social',xp:5}
  ]}
];

function maybeAddWorldEvent(state) {
  if (state.world.actions === 0 || state.world.actions % 4 !== 0) return;
  const pending = state.scroll.some(item => item.kind === 'situation' && !item.done && !item.cancelled);
  if (pending) return;
  const candidates = WORLD_EVENTS.filter(item => item.place === state.world.location);
  if (!candidates.length) return;
  const event = candidates[(state.world.day + state.world.actions + state.world.minute) % candidates.length];
  const entry={id:`situation-${event.id}-${state.world.day}-${state.world.actions}`,title:event.title,desc:event.desc,kind:'situation',scenarioId:event.id,choices:event.choices.map(choice=>({id:choice.id,label:choice.label})),done:false,optional:true,day:state.world.day};
  state.scroll.unshift(entry);
  addFeed(state,`Необычная ситуация: ${event.title}. В свитке появились варианты действий.`);
}

export function resolveWorldSituation(state,entryId,choiceId) {
  const entry=state.scroll.find(item=>item.id===entryId && item.kind==='situation');
  if (!entry || entry.done || entry.cancelled) return {ok:false,message:'Эта ситуация уже завершена или недоступна.'};
  const scenario=WORLD_EVENTS.find(item=>item.id===entry.scenarioId);
  const choice=scenario?.choices.find(item=>item.id===choiceId);
  if (!choice) return {ok:false,message:'Такого варианта нет.'};
  if (state.world.location!==scenario.place) return {ok:false,message:`Чтобы разобраться с этой ситуацией, вернись в «${getLocation(scenario.place).name}».`};
  if (choice.requires?.item && (state.inventory.find(item=>item.id===choice.requires.item)?.qty||0)<(choice.requires.qty||1)) return {ok:false,message:'Для этого решения не хватает нужного предмета.'};
  if (choice.requires?.item) removeItem(state,choice.requires.item,choice.requires.qty||1);
  const stats=state.player.stats;
  for (const [key,value] of Object.entries(choice.effects||{})) {
    if (!(key in stats)) continue;
    const max=key==='coins'?999999:100;
    stats[key]=Math.max(0,Math.min(max,(Number(stats[key])||0)+value));
  }
  if (choice.item) addItem(state,choice.item);
  if (choice.skill) gainSkillXP(state,choice.skill,choice.xp||3);
  entry.done=true;
  entry.completedDay=state.world.day;
  entry.outcome=choice.outcome;
  addFeed(state,`${entry.title}: ${choice.outcome}`);
  return {ok:true,message:choice.outcome};
}


const INSPECTION_REWARDS = {
  'main-street':{id:'tea',name:'Зелёный чай',desc:'Небольшой свёрток чая, оставленный у доски находок.',kind:'gift'},
  ichiraku:{id:'paper',name:'Качественная бумага',desc:'Чистые листы для заметок из коробки у стойки.',kind:'material'},
  'flower-shop':{id:'flower',name:'Полевые цветы',desc:'Свежие цветы, оставшиеся после сортировки букетов.',kind:'gift'},
  market:{id:'tea',name:'Зелёный чай',desc:'Небольшой образец чая с торгового ряда.',kind:'gift'},
  training:{id:'paper',name:'Качественная бумага',desc:'Лист с пометками о тренировке.',kind:'material'},
  hospital:{id:'herb',name:'Лечебная трава',desc:'Пучок травы для медицинского корпуса.',kind:'material'},
  hokage:{id:'paper',name:'Качественная бумага',desc:'Чистый лист из канцелярского запаса.',kind:'material'},
  'tea-house':{id:'tea',name:'Зелёный чай',desc:'Небольшая порция чайного сбора.',kind:'gift'},
  river:{id:'herb',name:'Лечебная трава',desc:'Пучок знакомых трав у берега.',kind:'material'},
  forest:{id:'herb',name:'Лечебная трава',desc:'Пучок безопасно собранных лечебных трав.',kind:'material'},
  memorial:{id:'flower',name:'Полевые цветы',desc:'Небольшой букет у дорожки.',kind:'gift'},
  gate:{id:'paper',name:'Качественная бумага',desc:'Чистый лист, обронённый у поста.',kind:'material'},
  library:{id:'paper',name:'Качественная бумага',desc:'Несколько чистых листов из общего запаса.',kind:'material'},
  garden:{id:'flower',name:'Полевые цветы',desc:'Небольшой букет из общественного сада.',kind:'gift'},
  'sakura-grove':{id:'flower',name:'Полевые цветы',desc:'Несколько аккуратно собранных цветов у пруда.',kind:'gift'},
  home:{id:'paper',name:'Качественная бумага',desc:'Чистые листы, найденные в домашнем ящике.',kind:'material'},
  academy:{id:'paper',name:'Качественная бумага',desc:'Чистый лист из учебного класса.',kind:'material'},
  campsite:{id:'herb',name:'Лечебная трава',desc:'Пучок трав, растущих у привала.',kind:'material'},
  bathhouse:{id:'tea',name:'Зелёный чай',desc:'Порция чая из комнаты отдыха.',kind:'gift'},
  dojo:{id:'paper',name:'Качественная бумага',desc:'Лист с заметками по стойкам и разминке.',kind:'material'},
  archive:{id:'paper',name:'Качественная бумага',desc:'Чистый лист для архивных пометок.',kind:'material'},
  residential:{id:'tea',name:'Зелёный чай',desc:'Пакет чая, оставленный на общей полке.',kind:'gift'},
  rooftop:{id:'paper',name:'Качественная бумага',desc:'Сложенный лист с заметками о видах деревни.',kind:'material'},
  'music-hall':{id:'paper',name:'Качественная бумага',desc:'Лист с программой музыкального вечера.',kind:'material'},
  greenhouse:{id:'herb',name:'Лечебная трава',desc:'Небольшой пучок полезных растений из оранжереи.',kind:'material'},
  'craft-workshop':{id:'paper',name:'Качественная бумага',desc:'Чистая бумага для чертежей и эскизов.',kind:'material'}
};

/** Inspect the current location, reward one meaningful search per place/day, and resolve local lost-item incidents. */
export function inspectCurrentLocation(state,focus='') {
  if (!state?.world) return 'Сейчас нечего осматривать.';
  const locationId=state.world.location;
  const place=getLocation(locationId);
  const day=Math.max(1,Number(state.world.day)||1);
  state.world.inspections ||= {};
  const dayKey=String(day);
  const inspectedToday=Array.isArray(state.world.inspections[dayKey])?state.world.inspections[dayKey]:[];
  const alreadyInspected=inspectedToday.includes(locationId);
  const nearbyNames=CHARACTERS
    .filter(character=>state.unlocked?.includes(character.id) && getNpcLocation(state,character.id)===locationId)
    .slice(0,3).map(character=>character.name);
  const seed=day*31+(Number(state.world.actions)||0)*7+Math.floor((Number(state.world.minute)||0)/30);
  let result=inspectLocation(locationId,seed,{weather:state.world.weather,nearbyNames,focus});

  // Lost-item incidents are checked on every visit, even if this place was already searched today.
  const lostIncident=(state.world.incidents||[]).find(item=>item.kind==='lost' && !item.resolved && item.location===locationId);
  if (lostIncident) {
    lostIncident.resolved=true;
    const quest=state.scroll?.find(item=>item.incidentId===lostIncident.id);
    if (quest) { quest.done=true; quest.completedDay=day; }
    result += ` После внимательного осмотра ты находишь пропавший предмет: ${lostIncident.item}. Запись в свитке закрыта.`;
    addFeed(state,`Найдена пропажа: ${lostIncident.item} в месте «${place.name}».`);
  }

  if (!alreadyInspected) {
    inspectedToday.push(locationId);
    state.world.inspections[dayKey]=inspectedToday;
    const reward=INSPECTION_REWARDS[locationId];
    if (reward && !lostIncident) {
      addItem(state,{...reward,qty:1});
      result += ` Среди деталей ты находишь: ${reward.name}. Предмет добавлен в сумку.`;
    }
    recordDailyProgress(state,'search',1);
    gainSkillXP(state,'fieldcraft',5);
  } else if (!lostIncident) {
    result += ' Ты уже внимательно осматривал это место сегодня; повторный осмотр не выдаёт ту же находку второй раз.';
  }

  // Keep a short inspection ledger in the save rather than growing it indefinitely.
  for (const key of Object.keys(state.world.inspections)) {
    if (Number(key)<day-7) delete state.world.inspections[key];
  }
  tickAction(state,8);
  return result;
}

export function tickAction(state,minutes=20) {
  state.world.actions += 1;
  advanceTime(state,minutes);
  maybeAddWorldEvent(state);
  updateNpcPositions(state,false);
  maybePhonePost(state);
  return state;
}

export function skipTime(state,hours=1) {
  const safeHours = Math.max(1,Math.min(12,Number(hours)||1));
  advanceTime(state,safeHours * 60);
  updateNpcPositions(state,false);
  addFeed(state,`Ты провёл время за своими делами. Сейчас ${timePeriod(state.world.minute)} · ${clockLabel(state.world.minute)}.`);
  return state;
}

export function sleepUntilMorning(state) {
  const minutes = (24 * 60 - state.world.minute) + 7 * 60;
  advanceTime(state,minutes);
  updateNpcPositions(state,false);
  state.player.stats.stamina = Math.min(100,state.player.stats.stamina + 32);
  state.player.stats.focus = Math.min(100,state.player.stats.focus + 16);
  addFeed(state,`Ты хорошо отдохнул. Начался новый день — ${clockLabel(state.world.minute)}.`);
  return state;
}

export function travelTo(state,id) {
  const place = getLocation(id);
  if (state.world.location === id) { state.ui.travelFailure='Ты уже находишься здесь.'; return false; }
  const access=getLocationAccess(state,id);
  if(!access.allowed) { state.ui.travelFailure=access.reason; return false; }
  const previousPlace=state.world.location;
  const travelMinutes=getTravelMinutes(previousPlace,id);
  const meetup=state.world.lastMeetup;
  if (meetup && meetup.day===state.world.day && meetup.location===previousPlace && (state.world.minute-(meetup.minute||state.world.minute))<=60) {
    const person=CHARACTERS.find(item=>item.id===meetup.characterId);
    if(person) {
      updateBond(state,person.id,{trust:-3,friendship:-1,irritation:2});
      addFeed(state,`Ты резко ушёл из «${getLocation(previousPlace).name}», не завершив встречу с ${person.name}. Она могла воспринять это как невнимательность.`);
    }
    state.world.lastMeetup=null;
  }
  state.world.location = id;
  tickAction(state,travelMinutes);
  state.ui.lastTravelMinutes=travelMinutes; state.ui.travelFailure='';
  addFeed(state,`Ты добрался до места «${place.name}» за ${travelMinutes} минут. ${place.desc}`);
  if (!Array.isArray(state.visitedLocations)) state.visitedLocations = [];
  if (!state.visitedLocations.includes(id)) {
    state.visitedLocations.push(id);
    recordDailyProgress(state,'visit',1);
    gainSkillXP(state,'fieldcraft',4);
    const walk = state.scroll.find(item => item.id === 'first-walk' && !item.done);
    if (walk) {
      walk.progress = Math.min(walk.target || 3,state.visitedLocations.length);
      if (walk.progress >= (walk.target || 3)) { walk.done = true; addFeed(state,'Поручение «Осмотреть Коноху» завершено: ты посетил три разных места. Репутация выросла.'); state.player.stats.renown = Math.min(100,state.player.stats.renown+3); }
    }
  }
  if (id === 'hospital') {
    const clinic = state.scroll.find(item => item.id === 'clinic-help' && !item.done);
    if (clinic) clinic.visited = true;
  }
  if (id === 'forest' && state.world.season === 3 && !state.unlocked.includes('haku')) {
    state.world.secretClue = true;
    const clue = state.scroll.find(item => item.id === 'secret-trail');
    if (clue) { clue.hidden = false; clue.desc = 'Ты заметил следы у старой беседки. Поговори о них с местными.'; }
    addFeed(state,'На снегу видны аккуратные следы. Кто-то недавно проходил по тропе.');
  }
  return true;
}

export function doActivity(state,type) {
  const stats = state.player.stats;
  // Searching is location-bound and must use inspectCurrentLocation so a generic
  // activity can never generate arbitrary loot anywhere in the world.
  if (type==='search') return 'Осмотр привязан к месту. Напиши «Осматриваюсь вокруг» или «Ищу следы», чтобы проверить именно текущую локацию.';
  const validTypes=new Set(['rest','meal','train','help','focus','barrier','cook','read','garden','clinic','tidy']);
  if (!validTypes.has(type)) return 'Неизвестное занятие.';
  if (type==='meal' && stats.coins<12) return 'Не хватает 12 рё на полноценный обед. Время и деньги не потрачены.';
  if (type==='barrier' && stats.chakra<8) return 'Чакры маловато для защитного упражнения. Время не потрачено.';
  if (['train','barrier'].includes(type) && stats.stamina<4) return 'Ты слишком устал для тренировки. Сначала отдохни.';
  tickAction(state,25);
  let line = '';
  const masteryBonus=skill=>Math.max(0,getSkillLevelSafe(state,skill)-1);
  switch (type) {
    case 'rest': stats.stamina = Math.min(100,stats.stamina+18); stats.focus = Math.min(100,stats.focus+7); line = 'Ты немного отдохнул. Силы восстановлены.'; recordDailyProgress(state,'rest'); gainSkillXP(state,'chakra',2); break;
    case 'meal': stats.coins -= 12; stats.stamina = Math.min(100,stats.stamina+24); line = 'Горячий обед восстановил силы. Потрачено 12 рё.'; break;
    case 'train': stats.stamina = Math.max(0,stats.stamina-10); stats.chakra = Math.min(100,stats.chakra+9+masteryBonus('chakra')); stats.focus = Math.min(100,stats.focus+5); stats.renown = Math.min(100,stats.renown+1); line = 'Ты выполнил тренировочное упражнение на контроль чакры. Навыки немного улучшились.'; recordDailyProgress(state,'train'); gainSkillXP(state,'chakra',8); break;
    case 'help': stats.renown = Math.min(100,stats.renown+2); stats.focus = Math.min(100,stats.focus+3); addItem(state,{id:'herb',name:'Лечебная трава',desc:'Полезная находка для медицинского корпуса.',kind:'material',qty:1}); line = 'Ты помог местным жителям. Репутация выросла, а в сумке появилась лечебная трава.'; recordDailyProgress(state,'help'); gainSkillXP(state,'support',7); break;
    case 'focus': stats.chakra = Math.min(100,stats.chakra+14); stats.focus = Math.min(100,stats.focus+8); line = 'Ты спокойно сосредоточился и восстановил контроль над чакрой.'; gainSkillXP(state,'chakra',5); break;
    case 'barrier': stats.chakra -= 8; stats.focus = Math.min(100,stats.focus+5); line = 'Ты потренировал защитный барьер и безопасную эвакуацию команды. Упражнение завершено.'; gainSkillXP(state,'chakra',7); break;
    case 'cook': addItem(state,{id:'bento',name:'Домашний бэнто',desc:'Простой обед, приготовленный дома.',kind:'food',qty:1}); stats.stamina = Math.min(100,stats.stamina+8); line = 'Ты приготовил бэнто. В сумке появился обед.'; gainSkillXP(state,'craft',5); break;
    case 'read': stats.focus = Math.min(100,stats.focus+10); stats.chakra = Math.min(100,stats.chakra+2); line = 'Чтение помогло отвлечься и узнать кое-что новое.'; recordDailyProgress(state,'study'); gainSkillXP(state,'knowledge',7); break;
    case 'garden': stats.focus = Math.min(100,stats.focus+5); addItem(state,{id:'flower',name:'Полевые цветы',desc:'Свежие цветы из общественного сада.',kind:'gift',qty:1}); line = 'Ты помог в саду и собрал несколько свежих цветов.'; recordDailyProgress(state,'garden'); gainSkillXP(state,'support',5); break;
    case 'clinic': {
      stats.renown = Math.min(100,stats.renown+2); stats.focus = Math.min(100,stats.focus+4);
      line = 'Ты помог медицинскому корпусу с повседневными делами.';
      recordDailyProgress(state,'help'); gainSkillXP(state,'support',7);
      const clinicQuest = state.scroll.find(item=>item.id==='clinic-help' && !item.done);
      if (clinicQuest && state.world.location==='hospital' && clinicQuest.visited) { clinicQuest.done=true; clinicQuest.completedDay=state.world.day; addFeed(state,'Поручение «Помощь медицинскому корпусу» выполнено: ты помог медикам на месте.'); }
      break;
    }
    case 'tidy': stats.focus = Math.min(100,stats.focus+7); line = 'Ты навёл порядок. Теперь дома приятнее находиться.'; gainSkillXP(state,'craft',3); break;
  }
  addFeed(state,line);
  return line;
}

function getSkillLevelSafe(state,skill) {
  return Math.max(1,Math.min(5,Number(state.skills?.[skill]?.level)||1));
}

export function assignDailyTask(state,actor,task) {
  const taskNames = {cook:'Приготовить еду',tidy:'Уборка дома',shop:'Сходить за покупками',study:'Заниматься в библиотеке',train:'Тренировка контроля чакры',garden:'Уход за садом',clinic:'Помочь в больнице',rest:'Отдых'};
  if (!taskNames[task]) return {ok:false,message:'Неизвестное занятие.'};
  const key = actor === 'player' ? 'player' : actor;
  if (key !== 'player' && !state.companions?.includes(key)) return {ok:false,message:'Поручать бытовые дела можно только спутницам, которые согласились войти в твой ближний круг.'};
  const already = state.assignments.find(item => item.day === state.world.day && item.actorId === key && !item.done);
  if (already) {
    already.task = task;
    updateNpcPositions(state,true);
    addFeed(state,`${already.actorName}: план на день изменён.`);
    return {ok:true,message:`План изменён: ${already.actorName}.`};
  }
  const character = CHARACTERS.find(item => item.id === actor);
  const actorName = actor === 'player' ? state.player.name : (character?.name || 'Участник команды');
  state.assignments.push({id:`plan-${state.world.day}-${key}`,day:state.world.day,actorId:key,actorName,characterId:character?.id || null,task,done:false});
  updateNpcPositions(state,true);
  addFeed(state,`${actorName}: план на день — ${taskNames[task].toLowerCase()}.`);
  return {ok:true,message:`План назначен: ${actorName} — ${taskNames[task]}. Он будет выполнен после завершения дня.`};
}


export function getWorldMood(state) {
  const weather = getWeather(state);
  return `${seasonLabel(state).toLowerCase()}, ${weather.label.toLowerCase()}. ${weather.effect}`;
}

const NPC_LIKE_LOCATIONS = {
  ramen:['ichiraku','market'], cooking:['ichiraku','home'], help:['hospital','home'], медицина:['hospital'],
  цветы:['flower-shop','garden'], мода:['market','flower-shop'], разговоры:['tea-house','main-street'],
  стратегия:['library','hokage','gate'], тишина:['garden','tea-house','memorial','sakura-grove'], чай:['tea-house','ichiraku'],
  книги:['library','tea-house'], исследования:['library','forest'], порядок:['hokage','library','home'],
  оригами:['library','tea-house'], сад:['garden','flower-shop'], природа:['forest','river','garden','sakura-grove'],
  семья:['home','ichiraku'], праздники:['market','festival'], документы:['hokage','library'],
  дипломатия:['hokage','tea-house'], тренировки:['training','academy'], долг:['hokage','gate'],
  история:['library','memorial'], свитки:['library','hokage'], живопись:['garden','river'], прогулки:['garden','river','main-street','sakura-grove'],
  цели:['academy','library'], музыка:['tea-house','market'], свобода:['river','forest'], состязания:['training','academy'],
  ветер:['gate','river'], ремесло:['market','academy'], путешествия:['gate','market'], спокойствие:['garden','tea-house'],
  забота:['hospital','home'], наблюдение:['memorial','garden','library'], розыгрыши:['market','training'], соревнования:['training','academy'],
  острая:['ichiraku','market'], вызовы:['training','gate'], честность:['tea-house','training'],
  умения:['academy','training'], красота:['flower-shop','market'], внимание:['library','garden'],
  ремеслен:['craft-workshop','market'], инструменты:['craft-workshop','training'], шитьё:['craft-workshop','market'],
  снежинки:['forest','river'], травы:['forest','hospital'],
};

function npcPeriod(minute) {
  const hour = Math.floor(minute / 60) % 24;
  if (hour >= 5 && hour < 10) return 'morning';
  if (hour >= 10 && hour < 16) return 'day';
  if (hour >= 16 && hour < 21) return 'evening';
  return 'night';
}

function locationChoicesFor(character,period,state) {
  const choices = [];
  const add = id => { if (id && LOCATIONS.some(place=>place.id===id) && !(LOCATIONS.find(place=>place.id===id)?.hidden && !state?.discoveredLocations?.includes(id)) && !choices.includes(id)) choices.push(id); };
  const assignment = state?.assignments?.find(item=>item.actorId===character.id && item.day===state.world.day && !item.done);
  const taskPlaces = {cook:['home','ichiraku'],tidy:['home'],shop:['market'],study:['library'],train:['training'],garden:['garden'],clinic:['hospital'],rest:['home','tea-house']};
  for (const id of (taskPlaces[assignment?.task] || [])) add(id);
  if (period === 'morning') add(character.startLocation);
  const likes = (character.likes || []).map(v=>String(v).toLowerCase());
  for (const like of likes) for (const id of (NPC_LIKE_LOCATIONS[like] || [])) add(id);
  if (period === 'day') add(character.startLocation);
  const temperamentSpots = {
    quiet:['garden','tea-house','library','memorial','sakura-grove'], warm:['ichiraku','flower-shop','garden','home','sakura-grove'],
    playful:['market','training','main-street','academy'], sharp:['training','gate','hokage','library'],
    direct:['hokage','training','hospital','gate'], wise:['library','memorial','tea-house','hokage'],
    formal:['hokage','library','hospital','academy'], bright:['flower-shop','market','garden','ichiraku'],
    gentle:['hospital','garden','tea-house','home'], mysterious:['forest','memorial','river','gate']
  };
  for (const id of (temperamentSpots[character.style] || [])) add(id);
  if (period === 'evening') {
    for (const id of ['ichiraku','tea-house','garden','river','market']) add(id);
    if (state?.discoveredLocations?.includes('music-hall')) add('music-hall');
  }
  if (period === 'night') {
    for (const id of ['home','tea-house','garden','ichiraku']) add(id);
    if (state?.discoveredLocations?.includes('music-hall')) add('music-hall');
  }
  for (const id of ['main-street','market','garden','tea-house','library','home','training','river','ichiraku','flower-shop','hospital','gate','academy','hokage','forest','memorial','campsite','bathhouse','dojo','archive','residential','rooftop','greenhouse','music-hall','craft-workshop','sakura-grove']) add(id);
  return choices;
}

/** Place at most one heroine/NPC in each location for the current schedule slot. */
export function updateNpcPositions(state,force=false) {
  if (!state) return {};
  const period = npcPeriod(state.world.minute);
  const stamp = `${state.world.day}:${period}`;
  if (!force && state.npcPeriod && state.npcPeriod !== stamp) state.npcShuffle = Math.floor(Math.random()*1000000);
  if (!force && state.npcPeriod === stamp && state.npcLocations && Object.keys(state.npcLocations).length) return state.npcLocations;
  const available = CHARACTERS.filter(character => state.unlocked?.includes(character.id));
  // Characters with a player-assigned plan get priority so their task can influence their actual location.
  const hasPlan = character => state.assignments?.some(item=>item.actorId===character.id && item.day===state.world.day && !item.done);
  const planned = available.filter(hasPlan);
  const unplanned = available.filter(character=>!hasPlan(character));
  // Rotate each group independently so randomization never pushes assigned plans behind background NPCs.
  const seedBase = (Number(state.npcShuffle)||0) + state.world.day * 3 + ['morning','day','evening','night'].indexOf(period) * 5;
  const rotate = (list,seed) => list.length ? [...list.slice(seed % list.length),...list.slice(0,seed % list.length)] : [];
  const ordered = [...rotate(planned,seedBase),...rotate(unplanned,seedBase + 7)];
  const occupied = new Set();
  const positions = {};
  for (const character of ordered) {
    const options = locationChoicesFor(character,period,state);
    const seed = ((Number(state.npcShuffle)||0) + state.world.day * 31 + state.world.minute + character.id.length * 17) % Math.max(1,options.length);
    const rotated = [...options.slice(seed),...options.slice(0,seed)];
    const assignment = state.assignments?.find(item=>item.actorId===character.id && item.day===state.world.day && !item.done);
    const taskPlaces = {cook:['home','ichiraku'],tidy:['home'],shop:['market'],study:['library'],train:['training'],garden:['garden'],clinic:['hospital'],rest:['home','tea-house']};
    const assignedPlace = (taskPlaces[assignment?.task] || []).find(id=>!occupied.has(id));
    const destination = assignedPlace || rotated.find(id=>!occupied.has(id));
    if (!destination) continue; // Others are busy elsewhere; nobody is duplicated.
    positions[character.id] = destination;
    occupied.add(destination);
  }
  state.npcLocations = positions;
  state.npcPeriod = stamp;
  return positions;
}

export function getNpcLocation(state,characterId) {
  const character = CHARACTERS.find(item=>item.id===characterId);
  if (!character) return '';
  if (!state.npcLocations || !state.npcPeriod) updateNpcPositions(state,true);
  return state.npcLocations?.[characterId] || '';
}

function maybePhonePost(state) {
  if (!state.phone) state.phone = {tab:'feed',posts:[],messages:[],lastPostAction:0};
  if (state.world.actions < 2 || state.world.actions - (state.phone.lastPostAction || 0) < 3) return;
  const present = CHARACTERS.filter(character => state.npcLocations?.[character.id]);
  if (!present.length) return;
  const character = present[(state.world.day + state.world.actions + state.world.minute) % present.length];
  const topics = character.likes || ['повседневные дела'];
  const topic = topics[Math.floor(Math.random()*topics.length)];
  const moodLines = {
    quiet:[`Наконец-то нашлось немного тишины. Иногда это лучше любого отдыха.`,`Сегодня хочется пройтись без спешки и никуда не опаздывать.`,`Оставлю здесь маленькую заметку о спокойном дне.`],
    warm:[`Кто-нибудь уже успел сегодня порадовать близкого человека? Маленькие вещи правда важны.`,`Увидела кое-что красивое по дороге. Захотелось поделиться.`,`Надеюсь, у всех сегодня найдётся время на хороший обед.`],
    playful:[`У меня есть план на вечер. Пока не скажу какой — пусть будет сюрприз.`,`Кажется, сегодня я кого-то обыграю на тренировке.`,`Коноха сегодня шумная. И это даже весело.`],
    sharp:[`Напоминание: не обещайте того, что не собираетесь выполнять.`,`Работы много, но порядок в делах многое решает.`,`Небольшой совет: сначала подумайте, потом действуйте.`],
    gentle:[`Пожалуйста, не забывайте отдыхать между делами.`,`Сегодня помогла одному человеку. Надеюсь, у него всё наладится.`,`Берегите себя и не пропускайте обед.`]
  };
  const lines = moodLines[character.style] || [`Сегодняшний день оказался насыщенным.`,`Небольшая пауза между делами — и снова за работу.`,`Кто-нибудь хочет обсудить ${topic}?`];
  const platform=Math.random()<.62?'konohagram':'shinobix';
  const postText=lines[Math.floor(Math.random()*lines.length)];
  state.phone.posts.unshift({id:`post-${state.world.day}-${state.world.actions}-${character.id}`,authorId:character.id,text:postText,platform,day:state.world.day,minute:state.world.minute,likes:Math.floor(Math.random()*17),liked:false,image:state.world.location==='main-street'?'assets/backgrounds/konoha-main.webp':getLocation(state.npcLocations[character.id]||'main-street').bg});
  state.phone.posts = state.phone.posts.slice(0,40);
  state.phone.lastPostAction = state.world.actions;
}

export function getLocationList() { return LOCATIONS; }
