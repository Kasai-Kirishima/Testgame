export const APP = {
  name: 'ZeroBrick',
  version: '0.3.1',
  maps: {
    FlatGrass: { label: 'FlatGrass', texture: 'trava.jpg', preview: 'FlatGrass.jpg', fallback: 0x567d43, sky: 0x9bb9a1 },
    FlatSand:  { label: 'FlatSand',  texture: 'send.jpg',  preview: 'FlatSand.jpg',  fallback: 0xb69a68, sky: 0xb7b3a0 },
    FlatSnow:  { label: 'FlatSnow',  texture: 'sneg.avif', preview: 'FlatSnow.jpg', fallback: 0xd9e2e0, sky: 0xa9c1c5 }
  },
  assetRoot: './assets/',
  worldSize: 250,
  defaultSettings: {
    quality: 'medium', shadows: true, antialias: false,
    limitObjects: true, objectLimit: 300,
    sound: true, volume: 65, showFPS: false, showStats: false,
    physicsOnSpawn: false, maxNexbots: 25, cameraDistance: 5.8
  }
};

// Только модели из пользовательских архивов. Встроенные процедурные пропы удалены.
export const PROP_LIBRARY = [
  { key:'Bocka', label:'Бочка', category:'Улица', icon:'▣', texture:'bocka.jpg', scale:1.55 },
  { key:'Kanistra', label:'Канистра', category:'Улица', icon:'▤', texture:'metal4.jpg', scale:1.25 },
  { key:'Doska', label:'Доска', category:'Стройка', icon:'▰', texture:'Doaka.jpg', scale:1.7 },
  { key:'chertesh', label:'Чертёж', category:'Инструменты', icon:'▧', texture:'chertesh.jpg', scale:1.15 },
  { key:'protochel', label:'Манекен', category:'Персонажи', icon:'♙', texture:'metal.jpg', scale:1.25 },
  { key:'Kamen1', label:'Камень A', category:'Природа', icon:'◆', texture:'kamen.jpg', scale:1.85 },
  { key:'Kamen2', label:'Камень B', category:'Природа', icon:'◆', texture:'kamen.jpg', scale:1.45 },
  { key:'Kamen3', label:'Камень C', category:'Природа', icon:'◆', texture:'kamen.jpg', scale:1.9 },
  { key:'Kamen4', label:'Камень D', category:'Природа', icon:'◆', texture:'kamen.jpg', scale:1.8 },
  { key:'Znak', label:'Дорожный знак', category:'Улица', icon:'⚠', scale:1.7 },
  { key:'kirpich', label:'Кирпич', category:'Стройка', icon:'▰', texture:'kirpich.jpg', scale:0.9 },
  { key:'kvadroIshik', label:'Ящик', category:'Дом', icon:'▦', texture:'Beton.jpg', scale:1.1 },
  { key:'MeshokCementa', label:'Мешок цемента', category:'Стройка', icon:'▤', texture:'meshok.png', scale:1.25 },
  { key:'palkaraz', label:'Деревянный столб', category:'Стройка', icon:'┃', texture:'derevo.jpg', scale:1.6 },
  { key:'podon', label:'Поддон', category:'Стройка', icon:'▥', texture:'Doski.jpg', scale:1.8 },
  { key:'pokriska', label:'Покрышка', category:'Улица', icon:'◉', texture:'shuna.jpg', scale:1.55 },
  { key:'StylGorizont', label:'Стальной элемент', category:'Стройка', icon:'━', texture:'Metal2.jpg', scale:1.55 },
  { key:'Urna', label:'Урна', category:'Улица', icon:'▤', texture:'Metal2.jpg', scale:1.35 },
  { key:'Vedro', label:'Ведро', category:'Улица', icon:'▥', texture:'metal4.jpg', scale:1.05 },
  { key:'zagrasdienei', label:'Заграждение', category:'Улица', icon:'╫', texture:'Metal2.jpg', scale:1.9 },
  { key:'Tabytretfulkrep', label:'Табурет', category:'Мебель', icon:'▤', format:'fbx', path:'source_models/Tabytretfulkrep.fbx', texture:'Doski.jpg', seat:true, scale:1.3 }
];

export const HUMAN_MODEL = {
  url: 'https://models.vinish.dev/animations/mannequin-man.glb',
  credit: 'Mannequin Man by vinish.dev — CC BY 4.0 — https://vinish.dev/free-3d-models/character-animations'
};
