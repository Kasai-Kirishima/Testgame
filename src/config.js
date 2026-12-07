export const APP = {
  name: 'ZeroBrick',
  version: '0.1.0',
  maps: {
    FlatGrass: { label: 'FlatGrass', texture: 'trava.jpg', fallback: 0x567d43, sky: 0x9bb9a1 },
    FlatSand: { label: 'FlatSand', texture: 'send.jpg', fallback: 0xb69a68, sky: 0xb7b3a0 },
    FlatSnow: { label: 'FlatSnow', texture: 'sneg.avif', fallback: 0xd9e2e0, sky: 0xa9c1c5 }
  },
  assetRoot: './assets/',
  worldSize: 250,
  defaultSettings: {
    quality: 'medium', shadows: true, antialias: true,
    limitObjects: true, objectLimit: 250,
    sound: true, volume: 65, showFPS: false, showStats: false,
    physicsOnSpawn: false, maxNexbots: 25
  }
};

export const PROP_LIBRARY = [
  { key:'Bocka', label:'Бочка', category:'Улица', icon:'▣', description:'Металлическая бочка' },
  { key:'Kanistra', label:'Канистра', category:'Улица', icon:'▤', description:'Небольшая канистра' },
  { key:'Doska', label:'Доска', category:'Стройка', icon:'▰', description:'Деревянная доска' },
  { key:'chertesh', label:'Чертёж', category:'Стройка', icon:'▧', description:'Плоский лист' },
  { key:'Kamen1', label:'Камень A', category:'Лес', icon:'◆', description:'Каменная глыба' },
  { key:'Kamen2', label:'Камень B', category:'Лес', icon:'◆', description:'Камень среднего размера' },
  { key:'Kamen3', label:'Камень C', category:'Лес', icon:'◆', description:'Крупная каменная глыба' },
  { key:'Kamen4', label:'Камень D', category:'Лес', icon:'◆', description:'Неровный валун' },
  { key:'Znak', label:'Дорожный знак', category:'Улица', icon:'⚠', description:'Знак из набора моделей' },
  { key:'simpleHouse', label:'Небольшой дом', category:'Дом', icon:'⌂', description:'Небольшая постройка с крышей', procedural:true },
  { key:'woodCrate', label:'Деревянный ящик', category:'Дом', icon:'▦', description:'Простой строительный ящик', procedural:true },
  { key:'pineTree', label:'Сосна', category:'Лес', icon:'♠', description:'Высокое хвойное дерево', procedural:true },
  { key:'stump', label:'Пень', category:'Лес', icon:'◉', description:'Короткий древесный пень', procedural:true },
  { key:'concreteBlock', label:'Бетонный блок', category:'Стройка', icon:'▰', description:'Тяжёлый блок', procedural:true },
  { key:'lamp', label:'Светильник', category:'Улица', icon:'☼', description:'Уличный фонарь', procedural:true }
];
