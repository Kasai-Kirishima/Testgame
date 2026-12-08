export const APP = {
  name: 'ZeroBrick',
  version: '0.3.31',
  maps: {
    FlatGrass: { label: 'FlatGrass', texture: 'trava.jpg', preview: 'FlatGrass.jpg', fallback: 0x567d43, sky: 0x78a9d6 },
    FlatSand:  { label: 'FlatSand',  texture: 'send.jpg',  preview: 'FlatSand.jpg',  fallback: 0xb69a68, sky: 0xb7b3a0 },
    FlatSnow:  { label: 'FlatSnow',  texture: 'sneg.avif', preview: 'FlatSnow.jpg', fallback: 0xd9e2e0, sky: 0xa9c1c5 },
    Moon:      { label: 'Moon',      texture: 'MoonSurface.jpg',    preview: 'Moon.jpg',      fallback: 0x777b7b, sky: 0x424a52 }
  },
  assetRoot: './assets/',
  worldSize: 250,
  defaultSettings: {
    quality: 'medium', shadows: false, antialias: false, adaptiveResolution: true, crouchToggle: false,
    limitObjects: true, objectLimit: 300,
    sound: true, volume: 65, showFPS: true, showStats: false, showCrosshair: true, fpsLimit:300,
    physicsOnSpawn: false, maxNexbots: 25, cameraDistance: 5.2, cameraSensitivity: 1.15, fov: 78,
    keyBindings: { moveForward:'KeyW', moveBackward:'KeyS', moveLeft:'KeyA', moveRight:'KeyD', jump:'Space', sprint:'ShiftLeft', crouch:'ControlLeft', interact:'KeyE', sit:'KeyF', spawn:'KeyI', pause:'Escape', blueprint:'Digit1', weapon:'Digit2', reload:'KeyR', hands:'Digit3', drop:'KeyQ' }
  }
};

// Только модели из пользовательских архивов. Встроенные процедурные пропы удалены.
export const PROP_LIBRARY = [
  { key:'Bocka', label:'Бочка', category:'Улица', icon:'🛢', texture:'bocka.jpg', textureRepeat:.34, scale:.94, mass:12 },
  { key:'Kanistra', label:'Канистра', category:'Улица', icon:'⛽', texture:'zelplastik.jpg', scale:0.70, mass:4 },
  { key:'Doska', label:'Доска', category:'Стройка', icon:'▱', texture:'Doaka.jpg', scale:1.7, mass:2 },
  { key:'protochel', label:'Манекен', category:'Персонажи', icon:'♟', texture:'derevo.jpg', textureRepeat:1.15, forcePlanarUV:true, scale:1.62, mass:30 },
  { key:'Kamen1', label:'Камень A', category:'Природа', icon:'🪨', texture:'kamen.jpg', scale:1.85, mass:48 },
  { key:'Kamen2', label:'Камень B', category:'Природа', icon:'💎', texture:'kamen.jpg', scale:1.45, mass:30 },
  { key:'Kamen3', label:'Камень C', category:'Природа', icon:'🗿', texture:'kamen.jpg', scale:1.9, mass:52 },
  { key:'Kamen4', label:'Камень D', category:'Природа', icon:'🪵', texture:'kamen.jpg', scale:1.8, mass:45 },
  { key:'Znak', label:'Дорожный знак', category:'Улица', icon:'⚠', scale:1.7, mass:16 },
  { key:'kirpich', label:'Кирпич', category:'Стройка', icon:'🧱', texture:'kirpich.jpg', scale:0.72, mass:3 },
  { key:'kvadroIshik', label:'Ящик деревянный', category:'Дом', icon:'📦', texture:'8640003215_50cc68f8cf_b.jpg', textureRepeat:1.15, forcePlanarUV:true, scale:1.1, mass:10 },
  { key:'MeshokCementa', label:'Мешок цемента', category:'Стройка', icon:'🛍', texture:'meshok.png', scale:1.58, mass:24 },
  { key:'palkaraz', label:'Деревянный столб', category:'Стройка', icon:'┃', texture:'derevo.jpg', scale:1.6, mass:13 },
  { key:'podon', label:'Поддон', category:'Стройка', icon:'▦', texture:'doski2.jpg', textureRepeat:.55, scale:2.12, mass:15 },
  { key:'Slab', label:'Плита бетонная', category:'Стройка', icon:'◼', modelFile:'plita.glb', texture:'Beton.jpg', textureRepeat:1.35, forceTexture:true, scale:2.65, mass:54 },
  { key:'Stena', label:'Стена бетонная', category:'Стройка', icon:'▤', modelFile:'stena.glb', texture:'Beton.jpg', textureRepeat:1.25, forceTexture:true, scale:3.2, mass:120 },
  { key:'SlabWood', label:'Плита деревянная', category:'Стройка', icon:'🪚', modelFile:'plita.glb', texture:'Doski.jpg', textureRepeat:.48, forceTexture:true, scale:2.65, mass:54 },
  { key:'SlabMetal', label:'Плита металлическая', category:'Стройка', icon:'▰', modelFile:'plita.glb', texture:'maetal3.avif', textureRepeat:.48, forceTexture:true, scale:2.65, mass:54 },
  { key:'StenaWood', label:'Стена деревянная', category:'Стройка', icon:'▨', modelFile:'stena.glb', texture:'derevo.jpg', textureRepeat:.48, forceTexture:true, scale:3.2, mass:120 },
  { key:'StenaRedWood', label:'Стена красное дерево', category:'Стройка', icon:'▧', modelFile:'stena.glb', texture:'krasnderevo.jpg', textureRepeat:.48, forceTexture:true, scale:3.2, mass:120 },
  { key:'StenaMetal', label:'Стена металлическая', category:'Стройка', icon:'▩', modelFile:'stena.glb', texture:'Metal2.jpg', textureRepeat:.48, forceTexture:true, scale:3.2, mass:120 },
  { key:'pokriska', label:'Покрышка', category:'Улица', icon:'◉', texture:'shuna.jpg', scale:1.55, mass:8 },
  { key:'StylGorizont', label:'Стул деревянный', category:'Мебель', icon:'🪑', texture:'derevo.jpg', textureRepeat:.65, forcePlanarUV:true, scale:1.45, mass:8, seat:true, seatType:'chair', seatTopRatio:.476 },
  { key:'Vedro', label:'Ведро', category:'Улица', icon:'🪣', texture:'metal4.jpg', scale:1.05, mass:2 },
  { key:'zagrasdienei', label:'Деревянное заграждение', category:'Улица', icon:'╫', texture:'derevo.jpg', scale:1.9, mass:35 },
  { key:'WoodStool', label:'Табурет деревянный', category:'Мебель', icon:'▣', special:'stool', texture:'derevo.jpg', scale:.85, mass:5, seat:true, seatType:'stool', seatTopRatio:1.0 },
  { key:'SpawnPoint', label:'Место спавна', category:'Разное', icon:'◎', special:'spawnpoint', scale:1, mass:0 }
];


// Equipment models are loaded by the avatar/weapon systems and never appear in the prop browser.
export const WEAPON_LIBRARY = [
  { key:'vintar', label:'Винтарь', path:'models/vintar.glb', modelFile:'vintar.glb', scale:1.05, mass:3 },
  { key:'chertesh', label:'Чертёж', path:'models/chertesh.glb', modelFile:'chertesh.glb', texture:'chertesh.jpg', scale:1.15, mass:.2 }
];
