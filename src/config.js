export const APP = {
  name: 'ZeroBrick',
  version: '0.3.12',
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
    physicsOnSpawn: false, maxNexbots: 25, cameraDistance: 5.2, cameraSensitivity: 1.15,
    keyBindings: { moveForward:'KeyW', moveBackward:'KeyS', moveLeft:'KeyA', moveRight:'KeyD', jump:'Space', sprint:'ShiftLeft', crouch:'ControlLeft', interact:'Mouse0', sit:'KeyF', spawn:'KeyI', pause:'Escape', blueprint:'Digit1', weapon:'Digit2', reload:'KeyR', hands:'Digit3' }
  }
};

// Только модели из пользовательских архивов. Встроенные процедурные пропы удалены.
export const PROP_LIBRARY = [
  { key:'Bocka', label:'Бочка', category:'Улица', icon:'▣', texture:'bocka.jpg', scale:1.55, mass:18 },
  { key:'Kanistra', label:'Канистра', category:'Улица', icon:'▤', texture:'zelplastik.jpg', scale:0.70, mass:4 },
  { key:'Doska', label:'Доска', category:'Стройка', icon:'▰', texture:'Doaka.jpg', scale:1.7, mass:2 },
  { key:'chertesh', label:'Чертёж', category:'Инструменты', icon:'▧', texture:'chertesh.jpg', scale:1.15, mass:0.2 },
  { key:'protochel', label:'Манекен', category:'Персонажи', icon:'♙', texture:'maetal3.avif', scale:1.62, mass:30 },
  { key:'Kamen1', label:'Камень A', category:'Природа', icon:'◆', texture:'kamen.jpg', scale:1.85, mass:48 },
  { key:'Kamen2', label:'Камень B', category:'Природа', icon:'◆', texture:'kamen.jpg', scale:1.45, mass:30 },
  { key:'Kamen3', label:'Камень C', category:'Природа', icon:'◆', texture:'kamen.jpg', scale:1.9, mass:52 },
  { key:'Kamen4', label:'Камень D', category:'Природа', icon:'◆', texture:'kamen.jpg', scale:1.8, mass:45 },
  { key:'Znak', label:'Дорожный знак', category:'Улица', icon:'⚠', scale:1.7, mass:16 },
  { key:'kirpich', label:'Кирпич', category:'Стройка', icon:'▰', texture:'kirpich.jpg', scale:0.9, mass:3 },
  { key:'kvadroIshik', label:'Ящик', category:'Дом', icon:'▦', texture:'8640003215_50cc68f8cf_b.jpg', scale:1.1, mass:10 },
  { key:'MeshokCementa', label:'Мешок цемента', category:'Стройка', icon:'▤', texture:'meshok.png', scale:1.25, mass:24 },
  { key:'palkaraz', label:'Деревянный столб', category:'Стройка', icon:'┃', texture:'derevo.jpg', scale:1.6, mass:13 },
  { key:'podon', label:'Поддон', category:'Стройка', icon:'▥', texture:'Doski.jpg', scale:1.8, mass:15 },
  { key:'pokriska', label:'Покрышка', category:'Улица', icon:'◉', texture:'shuna.jpg', scale:1.55, mass:8 },
  { key:'StylGorizont', label:'Стальной стул', category:'Мебель', icon:'▤', texture:'Metal2.jpg', scale:1.55, mass:21, seat:true, seatTopRatio:.76 },
  { key:'Vedro', label:'Ведро', category:'Улица', icon:'▥', texture:'metal4.jpg', scale:1.05, mass:2 },
  { key:'zagrasdienei', label:'Деревянное заграждение', category:'Улица', icon:'╫', texture:'derevo.jpg', scale:1.9, mass:35 },
  { key:'Tabytretfulkrep', label:'Табурет', category:'Мебель', icon:'▤', format:'fbx', path:'source_models/Tabytretfulkrep.fbx', texture:'Doski.jpg', seat:true, scale:1.3, mass:4 },
  { key:'vintar', label:'Винтарь', category:'Оружие', icon:'⌁', scale:1.05, mass:3 },
  { key:'SpawnPoint', label:'Место спавна', category:'Разное', icon:'◎', special:'spawnpoint', scale:1, mass:0 }
];

