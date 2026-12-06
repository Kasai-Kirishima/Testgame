import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const ui = {
  intro: $('intro-card'), start: $('start-button'), topbar: $('topbar'), subtitle: $('subtitle'),
  speaker: $('subtitle-speaker'), line: $('subtitle-line'), skip: $('skip-button'),
  interaction: $('interaction'), interactionLabel: $('interaction-label'), crosshair: $('crosshair'),
  controls: $('controls-hint'), objective: $('objective'), dialogue: $('dialogue-card'),
  dialogueName: $('dialogue-name'), dialogueText: $('dialogue-text'), closeDialogue: $('close-dialogue'), fade: $('fade')
};

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
$('game').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x747a75);
scene.fog = new THREE.FogExp2(0x747a75, 0.0105);
const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.08, 180);
camera.rotation.order = 'YXZ';

const mats = {};
function material(name, color, roughness = 0.86, metalness = 0.04, extra = {}) {
  if (!mats[name]) mats[name] = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  return mats[name];
}
const M = {
  ground: material('ground', 0x555b54), concrete: material('concrete', 0x666b63), darkConcrete: material('darkConcrete', 0x373c38),
  rail: material('rail', 0x444c4b, .32, .72), wood: material('wood', 0x493e30), woodLight: material('woodLight', 0x6b5940),
  paint: material('paint', 0x303b37), paintLight: material('paintLight', 0x46534b), cream: material('cream', 0x9b9680),
  metal: material('metal', 0x58615d, .38, .68), rust: material('rust', 0x734b35, .78, .28), black: material('black', 0x171c1b, .56, .25),
  glass: material('glass', 0x293d43, .2, .3, { emissive: 0x101d21, emissiveIntensity: .25 }),
  warm: material('warm', 0xffd28a, .28, .02, { emissive: 0xffb45d, emissiveIntensity: 1.15 }),
  red: material('red', 0x733f36), blue: material('blue', 0x3f555a), olive: material('olive', 0x505847),
  cloth: material('cloth', 0x4c463b), leather: material('leather', 0x3b3026), skin: material('skin', 0xb78d70),
};

function box(parent, x, y, z, sx, sy, sz, mat, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = opts.castShadow !== false;
  mesh.receiveShadow = opts.receiveShadow !== false;
  if (opts.rotation) mesh.rotation.set(...opts.rotation);
  if (opts.name) mesh.name = opts.name;
  parent.add(mesh);
  return mesh;
}
function cylinder(parent, x, y, z, rTop, rBottom, height, mat, axis = 'y', segments = 12) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, height, segments), mat);
  mesh.position.set(x, y, z);
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function sphere(parent, x, y, z, radius, mat, scale = [1, 1, 1]) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 12, 9), mat);
  mesh.position.set(x, y, z); mesh.scale.set(...scale); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}
function addTextTexture(text, opts = {}) {
  const canvas = document.createElement('canvas'); canvas.width = opts.width || 1024; canvas.height = opts.height || 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = opts.bg || '#26302b'; ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (opts.border !== false) { ctx.strokeStyle = opts.borderColor || '#b69b68'; ctx.lineWidth = 9; ctx.strokeRect(15, 15, canvas.width - 30, canvas.height - 30); }
  ctx.fillStyle = opts.color || '#e7dfc9'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `600 ${opts.fontSize || 76}px ${opts.font || 'Arial'}`;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 80);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; return texture;
}
function labelPlane(parent, text, w, h, pos, options = {}) {
  const mat = new THREE.MeshBasicMaterial({ map: addTextTexture(text, options), transparent: false, side: THREE.DoubleSide });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); plane.position.set(...pos); parent.add(plane); return plane;
}
function capsuleBetween(parent, start, end, radius, mat) {
  const a = new THREE.Vector3(...start), b = new THREE.Vector3(...end), d = new THREE.Vector3().subVectors(b, a);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * .83, radius, d.length(), 8), mat);
  mesh.position.copy(a).add(b).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh);
  sphere(parent, ...start, radius, mat, [1, .75, 1]); sphere(parent, ...end, radius, mat, [1, .75, 1]);
  return mesh;
}
function roundedBox(parent, x, y, z, sx, sy, sz, mat, radius = .08) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz, 1, 1, 1), mat);
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
}

// --- Exterior: the old station and the steam train ---
const exterior = new THREE.Group(); scene.add(exterior);
function makePlatform() {
  box(exterior, 5.1, -.32, 4, 15, .65, 72, M.ground);
  box(exterior, 5.1, .035, 4, 14.8, .07, 71.8, M.concrete, { castShadow: false });
  // Platform edge and warning strip
  box(exterior, 1.95, .11, 4, .22, .16, 72, M.cream, { castShadow: false });
  for (let z = -30; z <= 38; z += 2.5) {
    box(exterior, 1.82, .105, z, .13, .025, .17, M.woodLight, { castShadow: false });
  }
  // Track bed, sleepers and steel rails
  box(exterior, -.1, -.28, 4, 4.1, .22, 76, M.darkConcrete);
  for (let z = -32; z <= 40; z += 1.35) box(exterior, 0, -.12, z, 3.1, .2, .24, M.wood);
  for (const x of [-1.12, 1.12]) box(exterior, x, .01, 4, .13, .19, 76, M.rail);
  // Platform roof canopy
  box(exterior, 5.3, 6.2, 4, 12.5, .34, 64, M.paint);
  for (let z = -26; z <= 36; z += 8) {
    for (const x of [2.3, 8.4]) {
      box(exterior, x, 3.05, z, .22, 6.2, .22, M.metal);
      box(exterior, x, 5.8, z, .6, .18, .6, M.rust);
    }
    box(exterior, 5.3, 5.88, z, 12.2, .16, .14, M.metal);
  }
  // Station wall beyond platform
  box(exterior, 11.6, 4.2, 4, .5, 8.6, 60, M.paint);
  for (let z = -22; z <= 30; z += 10) {
    box(exterior, 11.31, 3.1, z, .08, 4.2, 5.3, M.wood);
    box(exterior, 11.23, 3.15, z, .08, 3.7, 4.6, M.glass);
    box(exterior, 11.08, 5.45, z, .25, .12, 5.6, M.rust);
  }
  // Sign and clock
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.15), new THREE.MeshBasicMaterial({ map: addTextTexture('ГОРОД  •  ПУТЬ НА ЗАПАД', { bg: '#26332d', color: '#e4d7b8', fontSize: 66 }) }));
  sign.position.set(11.25, 6.15, 5); sign.rotation.y = -Math.PI / 2; exterior.add(sign);
  const clock = new THREE.Group(); clock.position.set(10.95, 5.05, -7); exterior.add(clock);
  cylinder(clock, 0, 0, 0, .63, .63, .12, M.cream, 'x', 32);
  cylinder(clock, -.09, 0, 0, .53, .53, .04, M.black, 'x', 32);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; box(clock, -.125, Math.sin(a) * .4, Math.cos(a) * .4, .025, .07, .025, M.cream); }
  box(clock, -.16, .13, .02, .035, .25, .035, M.cream, { rotation: [0, 0, -.35] });
  box(clock, -.16, -.015, -.11, .035, .3, .035, M.cream, { rotation: [0, 0, .9] });
  // Benches, crates, old posters, lamps
  for (const z of [-18, -2, 15, 29]) {
    box(exterior, 6.3, .65, z, 2.9, .18, .68, M.woodLight);
    for (const x of [5.15, 7.45]) box(exterior, x, .28, z, .14, .58, .14, M.metal);
    box(exterior, 6.3, 1.28, z - .27, 2.9, .13, .13, M.wood);
  }
  for (const [x,z] of [[8.7,21],[7.8,22],[9.1,-11],[5.0,-25]]) {
    box(exterior, x, .48, z, .95, .9, .9, M.wood);
    box(exterior, x, .95, z, 1.0, .07, .94, M.rust);
    box(exterior, x - .25, .5, z - .46, .07, .7, .025, M.woodLight);
  }
  for (const z of [-23,-7,10,27]) {
    cylinder(exterior, 9.2, 5.3, z, .08, .08, 1.7, M.metal);
    box(exterior, 9.2, 4.46, z, .5, .12, .5, M.warm);
  }
  // Distant skyline and tree silhouettes
  for (let i = 0; i < 25; i++) {
    const z = -38 + i * 3.1;
    const h = 3 + (i % 5) * 1.1;
    box(exterior, 17.8 + (i%3)*1.8, h/2, z, 2.3, h, 2.3, i%3===0?M.darkConcrete:M.paint, {castShadow:false});
    if (i%4===0) for (let y=1.5;y<h-.5;y+=1.4) box(exterior, 16.62+(i%3)*1.8, y, z, .03, .45, .42, M.warm, {castShadow:false});
  }
}
function makeExteriorTrain() {
  const train = new THREE.Group(); exterior.add(train);
  // Main passenger carriage
  box(train, 0, 2.05, 7, 4.25, 3.45, 23, M.paintLight);
  box(train, 0, 3.73, 7, 4.0, .12, 22.7, M.rust);
  box(train, 0, .38, 7, 4.05, .3, 22.3, M.black);
  box(train, 0, 1.1, 7, 4.24, .25, 22.5, M.cream);
  for (let z=-3.5;z<=17.5;z+=4.1) {
    for (const x of [-2.135,2.135]) {
      box(train, x, 2.3, z, .08, 1.25, 2.35, M.glass);
      box(train, x*1.008, 2.3, z-1.23, .12, 1.38, .11, M.metal);
      box(train, x*1.008, 2.3, z+1.23, .12, 1.38, .11, M.metal);
      box(train, x*1.008, 2.3, z, .14, .1, 2.5, M.metal);
    }
  }
  // Wheel bogies and wheels
  for (const z of [-1.5, 14.5]) {
    box(train, 0, .55, z, 3.8, .25, 3.2, M.black);
    for (const x of [-1.65,1.65]) for (const dz of [-.95,.95]) cylinder(train,x,.48,z+dz,.48,.48,.2,M.rail,'x',16);
  }
  // Side door at the platform
  box(train, 2.14, 2.0, 7.2, .1, 2.65, 1.6, M.black);
  box(train, 2.2, 2.0, 7.2, .08, 2.43, 1.38, M.woodLight);
  box(train, 2.25, 1.95, 7.2, .05, 2.14, 1.08, M.paint);
  box(train, 2.3, 1.95, 6.6, .08, 2.25, .11, M.metal);
  // Locomotive behind the carriage
  const loco = new THREE.Group(); loco.position.set(0,0,-25); train.add(loco);
  box(loco, 0, .95, 0, 3.5, 1.2, 6.5, M.black);
  cylinder(loco, 0, 2.35, -.6, .95, .95, 5.2, M.black, 'z', 24);
  cylinder(loco, 0, 2.35, 2.1, .84, .84, .35, M.rust, 'z', 24);
  cylinder(loco, 0, 2.35, -3.3, .55, .65, .5, M.rail, 'z', 24);
  cylinder(loco, -.1, 3.52, -1.3, .3, .3, 1.1, M.black);
  cylinder(loco, -.1, 4.12, -1.3, .38, .38, .18, M.rust);
  box(loco, 0, 2.9, 2.8, 3.1, 2.5, 2.8, M.paint);
  box(loco, 0, 4.15, 2.8, 3.2, .18, 2.9, M.black);
  box(loco, 0, 3.0, 4.25, 1.4, 1.35, .08, M.glass);
  for (const x of [-1.3,1.3]) {
    cylinder(loco, x, .78, -2, .62, .62, .22, M.rail, 'x', 20);
    cylinder(loco, x, .78, 1.0, .62, .62, .22, M.rail, 'x', 20);
    cylinder(loco, x, .78, 3.0, .58, .58, .22, M.rail, 'x', 20);
    box(loco, x, 1.4, -.5, .12, 1.2, 4.2, M.rust);
  }
  box(loco, 0, 1.8, 4.55, 2.2, .2, .2, M.metal);
  return { train, loco };
}
makePlatform();
const exteriorTrain = makeExteriorTrain();

// --- Character builder: individual silhouettes, clothes, equipment ---
const people = [];
function makePerson(opts = {}) {
  const g = new THREE.Group();
  const skin = material(`person-skin-${opts.skinColor ?? 'default'}`, opts.skinColor ?? 0xb98f72, .91, 0);
  const coat = material(`person-coat-${opts.coatColor ?? 'default'}`, opts.coatColor ?? 0x4c5144, .92, 0);
  const pants = material(`person-pants-${opts.pantsColor ?? 'default'}`, opts.pantsColor ?? 0x292f2d, .92, 0);
  const hair = material(`person-hair-${opts.hairColor ?? 'default'}`, opts.hairColor ?? 0x3a3027, .95, 0);
  const boots = material(`person-boots-${opts.bootColor ?? 'default'}`, opts.bootColor ?? 0x252522, .65, .05);
  const scarf = material(`person-scarf-${opts.scarfColor ?? 'default'}`, opts.scarfColor ?? 0x77705d, .95, 0);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(opts.bodyRadius || .27, opts.bodyHeight || .53, 4, 9), coat);
  torso.position.y = 1.23; torso.castShadow = true; torso.receiveShadow = true; g.add(torso);
  box(g, 0, .91, 0, .43, .3, .28, pants);
  // Collar / scarf / layers
  if (opts.vest) box(g, 0, 1.25, .018, .43, .52, .32, material(`person-vest-${opts.vestColor ?? opts.vest}`, opts.vestColor || 0x5b513f));
  if (opts.scarf) {
    const sc = box(g, 0, 1.58, .02, .38, .13, .34, scarf);
    box(g, .14, 1.42, .08, .09, .34, .08, scarf, {rotation:[0,0,-.12]});
  }
  // Arms on pivots for idle / walk animation
  const armPivots = [];
  for (const side of [-1,1]) {
    const pivot = new THREE.Group(); pivot.position.set(side*.31, 1.42, 0); g.add(pivot); armPivots.push(pivot);
    capsuleBetween(pivot, [0,0,0], [side*.055,-.34,.015], .115, coat);
    capsuleBetween(pivot, [side*.055,-.34,.015], [side*.045,-.67,.035], .09, coat);
    sphere(pivot, side*.045, -.72, .04, .085, skin);
    if (opts.gloves) sphere(pivot, side*.045, -.72, .04, .09, boots);
  }
  const legPivots = [];
  for (const side of [-1,1]) {
    const pivot = new THREE.Group(); pivot.position.set(side*.13, .86, 0); g.add(pivot); legPivots.push(pivot);
    capsuleBetween(pivot, [0,0,0], [side*.015,-.39,0], .125, pants);
    capsuleBetween(pivot, [side*.015,-.39,0], [side*.02,-.77,.015], .09, pants);
    box(pivot, side*.02, -.84, .09, .21, .15, .39, boots);
  }
  // Neck and head
  cylinder(g, 0, 1.63, 0, .1, .11, .2, skin);
  sphere(g, 0, 1.91, 0, opts.headRadius || .19, skin, [1,.99,.95]);
  // Hair silhouette / cap
  if (opts.hat) {
    sphere(g, 0, 2.055, 0, .205, material(`person-hat-${opts.hatColor ?? opts.hat}`, opts.hatColor || 0x353a34), [1,.53,1]);
    cylinder(g, 0, 2.0, 0, .22, .22, .065, material(`person-hatbrim-${opts.hatColor ?? opts.hat}`, opts.hatColor || 0x353a34));
  } else {
    sphere(g, 0, 2.04, -.025, .19, hair, [1.03,.64,1.02]);
    if (opts.hairStyle === 'long') box(g, 0, 1.82, -.13, .28, .4, .17, hair);
    if (opts.hairStyle === 'bun') sphere(g, .02, 2.13, -.18, .095, hair);
    if (opts.hairStyle === 'short') box(g, 0, 2.035, -.07, .31, .1, .22, hair);
  }
  // Face details, subtle and readable
  const eyeMat = material('eyes', 0x252522, .6, 0);
  for (const side of [-1,1]) sphere(g, side*.066, 1.94, .166, .022, eyeMat, [1,.7,.5]);
  box(g, 0, 1.865, .183, .055, .02, .025, material('mouth', 0x795c4d));
  if (opts.beard) sphere(g, 0, 1.79, .08, .12, hair, [1,.8,.8]);
  // Distinct equipment
  if (opts.backpack) {
    box(g, 0, 1.16, -.25, .48, .62, .22, material(`person-pack-${opts.packColor ?? opts.backpack}`, opts.packColor || 0x514b3c));
    box(g, 0, 1.48, -.28, .34, .18, .25, M.woodLight);
  }
  if (opts.radio) {
    box(g, -.35, 1.35, -.05, .18, .3, .13, M.black);
    cylinder(g, -.34, 1.59, -.05, .015, .015, .27, M.metal);
  }
  if (opts.medical) {
    const bag = box(g, .37, .95, .02, .35, .28, .22, material('medbag', 0x4c625d));
    box(g, .37, .95, .137, .07, .17, .015, M.cream);
    box(g, .37, .95, .149, .18, .055, .015, M.red);
  }
  if (opts.toolbelt) {
    box(g, 0, 1.0, .04, .52, .12, .34, M.leather);
    box(g, -.2, .91, .19, .09, .25, .08, M.metal);
    box(g, .19, .92, .2, .1, .21, .07, M.rust);
  }
  if (opts.band) {
    box(g, .32, 1.35, .01, .09, .15, .31, M.red);
    box(g, .32, 1.35, .17, .09, .09, .03, M.cream);
  }
  if (opts.goggles) {
    for (const side of [-1,1]) sphere(g, side*.07, 2.0, .17, .055, M.black, [1, .68, .35]);
    box(g, 0, 2.0, .18, .06, .025, .025, M.metal);
  }
  if (opts.earphones) {
    sphere(g, -.19, 1.94, 0, .07, M.black); sphere(g, .19, 1.94, 0, .07, M.black);
    cylinder(g, 0, 2.14, 0, .018, .018, .39, M.black, 'x');
  }
  g.userData = { ...opts, armPivots, legPivots, phase: Math.random()*Math.PI*2, baseY: 0 };
  return g;
}

// Crowd on the station platform for the opening shot
const maxActor = makePerson({name:'Макс «Ловец»', coatColor:0x343c35, pantsColor:0x252b29, hairColor:0x302a24, hairStyle:'short', backpack:true, packColor:0x484333, scarf:false, bodyHeight:.55, skinColor:0xb9886d});
maxActor.position.set(6.5,0,24); exterior.add(maxActor);
const romanExterior = makePerson({name:'Роман «Гроб»', coatColor:0x4a483d, pantsColor:0x252b29, hairColor:0x332c28, hat:true, hatColor:0x333a34, scarf:true, scarfColor:0x645c4d, beard:true, backpack:true, packColor:0x514b3a});
romanExterior.position.set(4.5,0,8.5); exterior.add(romanExterior);
const platformPeople = [
  makePerson({coatColor:0x565140,pantsColor:0x2f342d,hat:true,hatColor:0x484638,backpack:true,packColor:0x514735}),
  makePerson({coatColor:0x3d4b4a,pantsColor:0x292f30,hairColor:0x625744,hairStyle:'long',scarf:true,scarfColor:0x75524a,medical:true}),
  makePerson({coatColor:0x59443a,pantsColor:0x34302d,hat:true,hatColor:0x42372f,toolbelt:true}),
];
platformPeople[0].position.set(7.7,0,-5); platformPeople[1].position.set(6.8,0,-16); platformPeople[2].position.set(8.4,0,28);
platformPeople.forEach(p=>exterior.add(p));

// --- Interior: the first carriage, warm, cramped and lived-in ---
const interior = new THREE.Group(); scene.add(interior); interior.visible = false;
function makeInterior() {
  // Carriage shell and floor
  box(interior, 0, -.18, 0, 4.95, .36, 20.2, material('floor',0x423d32));
  for (let z=-9.2;z<=9.2;z+=.72) box(interior, 0, .012, z, 4.8, .018, .025, material('floor-seam',0x675b47), {castShadow:false});
  box(interior, 0, 3.48, 0, 5.05, .24, 20.3, M.paint);
  // Side walls below/above windows, vertical ribs and panes
  for (const side of [-1,1]) {
    const x = side*2.42;
    box(interior, x, .72, 0, .18, 1.44, 20, M.paintLight);
    box(interior, x, 3.0, 0, .18, .8, 20, M.paint);
    for (let z=-8.15;z<=8.2;z+=3.25) {
      box(interior, x, 2.13, z, .12, .11, 2.75, M.metal);
      box(interior, x, 2.13, z, .035, 1.12, 2.5, M.glass, {castShadow:false});
      box(interior, x-side*.03, 2.13, z-1.32, .07, 1.29, .1, M.cream);
      box(interior, x-side*.03, 2.13, z+1.32, .07, 1.29, .1, M.cream);
      box(interior, x-side*.03, 2.78, z, .07, .1, 2.75, M.cream);
      box(interior, x-side*.03, 1.48, z, .07, .1, 2.75, M.cream);
      // Dirty outside silhouettes beyond the glass
      const outside = box(interior, side*2.72, 2.1, z-.6, .1, 1.0, 1.25, material(`outside-${side}-${z}`, (Math.abs(z)%2<1)?0x505c59:0x6a6958), {castShadow:false});
      box(interior, side*2.79, 1.55, z-.5, .12, .6, .18, M.darkConcrete, {castShadow:false});
    }
    for (let z=-9.2;z<=9.2;z+=3.25) {
      box(interior, x, 1.95, z, .22, 2.75, .18, M.rust);
      // Coat hooks and wall details
      cylinder(interior, side*2.28, 1.2, z+.55, .025,.025,.2,M.metal,'x',8);
    }
    // Luggage shelf
    box(interior, side*1.98, 2.9, 0, .72, .1, 18.8, M.wood);
    for (let z=-8.5;z<=8.5;z+=2.5) box(interior, side*1.98, 2.72, z, .65, .26, .08, M.metal);
  }
  // End partitions, vestibule doors
  box(interior, 0, 1.78, -9.85, 4.9, 3.4, .3, M.paint);
  box(interior, 0, 1.78, 9.85, 4.9, 3.4, .3, M.paint);
  for (const z of [-9.66,9.66]) {
    box(interior, 0, 1.78, z, 1.05, 2.5, .08, M.woodLight);
    box(interior, 0, 1.78, z+Math.sign(z)*.055, .78, 2.15, .05, M.paint);
    box(interior, 0, 2.0, z+Math.sign(z)*.09, .56, .78, .035, M.glass);
    cylinder(interior, .36, 1.7, z+Math.sign(z)*.13, .035,.035,.13,M.cream,'z',8);
  }
  // Benches and cushions along each wall
  for (const side of [-1,1]) {
    for (let z=-6.8;z<=6.9;z+=4.5) {
      box(interior, side*1.72, .74, z, 1.18, .22, 3.55, M.woodLight);
      box(interior, side*1.72, .89, z, 1.12, .12, 3.42, material(`seat-${side}-${z}`, side===-1?0x4c4a40:0x51443a));
      box(interior, side*1.96, 1.25, z, .18, .83, 3.52, M.wood);
      for (const dz of [-1.45,1.45]) for (const x of [side*1.34,side*2.05]) box(interior,x,.4,z+dz,.08,.7,.08,M.metal);
    }
  }
  // Central hanging poles and overhead pipes
  for (const z of [-8,-4,0,4,8]) {
    cylinder(interior, 0, 2.0, z, .035,.035,2.65,M.metal);
    cylinder(interior, 0, 3.3, z, .095,.095,.08,M.rust);
    box(interior, 0, 3.15, z, 1.6, .05, .06, M.metal);
  }
  for (const side of [-1,1]) {
    cylinder(interior, side*2.15, 3.21, 0, .055,.055,19,M.rust,'z');
    for (let z=-8;z<=8;z+=4) {
      box(interior, side*1.68, 3.24, z, .68, .12, .85, M.warm);
      box(interior, side*1.68, 3.13, z, .82, .08, 1.0, M.cream);
    }
  }
  // Baggage, personal clutter, crates and a water can
  const bagMat = material('canvas-bag',0x655943);
  box(interior, -1.85, 2.57, -7.9, .55, .35, .78, bagMat);
  box(interior, 1.9, 2.58, 5.9, .54, .42, .7, M.red);
  box(interior, 1.75, .48, -8.7, .6, .85, .65, M.wood);
  box(interior, 1.75, .94, -8.7, .64, .08, .69, M.rust);
  cylinder(interior, -1.0, .55, 8.65, .21,.21,.8,M.metal);
  cylinder(interior, -1.0, .99, 8.65, .12,.12,.08,M.black);
  // Wall poster and sign
  labelPlane(interior,'РЕЙД  /  ВАГОН 01',1.75,.42,[-2.28,2.65,-.7],{bg:'#29342f',fontSize:86});
  labelPlane(interior,'НЕ КУРИТЬ',.9,.24,[2.3,2.7,7.6],{bg:'#593c32',fontSize:85});
  labelPlane(interior,'МЕСТО СБОРА',1.2,.3,[0,2.75,-9.62],{bg:'#303a32',fontSize:80});
}
makeInterior();

// Interior crew: distinct silhouettes, colors and gear.
const crew = [];
function addCrew(opts, pos, rot = 0) {
  const p = makePerson(opts); p.position.set(...pos); p.rotation.y=rot; p.userData.baseRot=rot; p.userData.baseY=0; interior.add(p); crew.push(p); return p;
}
const roman = addCrew({name:'Роман «Гроб»', coatColor:0x49483e,pantsColor:0x242926,hat:true,hatColor:0x30362f,scarf:true,scarfColor:0x615848,beard:true,backpack:true,packColor:0x514735,bodyRadius:.29,bodyHeight:.6},[.8,0,5.15],Math.PI);
const lena = addCrew({name:'Лена Трофимович',coatColor:0x535c4a,pantsColor:0x30332d,hairColor:0x49362b,hairStyle:'long',scarf:true,scarfColor:0x8a5142,band:true,skinColor:0xc39a7b},[-.55,0,2.35],0);
const igor = addCrew({name:'Игорь Трофимович',coatColor:0x3b443d,pantsColor:0x272d2a,hat:true,hatColor:0x3b4138,beard:true,toolbelt:true,bodyRadius:.31,bodyHeight:.63,skinColor:0xa67e65},[.65,0,-1.35],Math.PI);
const masha = addCrew({name:'Маша «Малина»',coatColor:0x465552,pantsColor:0x2c3333,hairColor:0x4d392f,hairStyle:'bun',medical:true,band:true,scarf:true,scarfColor:0xb6b0a0,skinColor:0xc89e82},[-.65,0,-4.15],0);
const lev = addCrew({name:'Лёва «Сигнал»',coatColor:0x353f43,pantsColor:0x262d31,hat:true,hatColor:0x303a3e,radio:true,earphones:true,backpack:true,packColor:0x343e40,skinColor:0xb78e72},[.72,0,-6.7],Math.PI);
const semyon = addCrew({name:'Семён «Копач»',coatColor:0x303330,pantsColor:0x292b28,hat:true,hatColor:0x292d29,beard:true,toolbelt:true,gloves:true,skinColor:0xa97b5f},[-.73,0,6.45],0);
const dima = addCrew({name:'Дмитрий Романович',coatColor:0x654a39,pantsColor:0x35312b,hairColor:0x5c4b3b,hat:true,hatColor:0x544638,toolbelt:true,goggles:true,skinColor:0xb68c70},[.65,0,-3.0],Math.PI);
const bogdan = addCrew({name:'Богдан Григоров',coatColor:0x5a5849,pantsColor:0x363630,hairColor:0x302c27,hairStyle:'short',vest:true,vestColor:0x4b493c,backpack:true,packColor:0x5d5949,skinColor:0xc19778},[-.7,0,.1],0);
const sofia = addCrew({name:'София «Славна»',coatColor:0x58443e,pantsColor:0x302d2b,hairColor:0x44332d,hairStyle:'long',scarf:true,scarfColor:0x78605a,skinColor:0xc69b7d},[.62,0,1.2],Math.PI);
const gena = addCrew({name:'Гена «Тишь»',coatColor:0x424a3c,pantsColor:0x292f29,hat:true,hatColor:0x3b4437,beard:true,goggles:true,backpack:true,packColor:0x43483a,skinColor:0xa37d65},[.72,0,-8.1],Math.PI);

const dialogues = new Map([
  [roman,{name:'РОМАН «ГРОБ»',lines:['Ну что, Ловец, успел попрощаться с Городом?','Место у окна занял. Не благодари.','Говорят, дальше по ветке рельсы ещё целые. Говорят много чего.']}],
  [lena,{name:'ЛЕНА ТРОФИМОВИЧ',lines:['Отец просил проверить, все ли добрались. Пока вроде все на месте.','Не думала, что когда-нибудь уеду так далеко от Города.']}],
  [igor,{name:'ИГОРЬ ТРОФИМОВИЧ',lines:['Сбор окончен — значит, слушаем внимательно. Задание одно: идти на запад.','Пока приказ не отменён, поезд назад не разворачиваем.']}],
  [masha,{name:'МАША «МАЛИНА»',lines:['Аптечки проверены. Если у кого-то есть старые лекарства — несите ко мне.','Не геройствуй, Ловец. Мне потом вас всех латать.']}],
  [lev,{name:'ЛЁВА «СИГНАЛ»',lines:['Пока эфир чистый. Иногда ловлю короткие обрывки, но ничего понятного.','На западной частоте тишина. Даже слишком ровная.']}],
  [semyon,{name:'СЕМЁН «КОПАЧ»',lines:['Котёл капризный, но довезёт. Главное — не заставляйте меня гнать на сухом ходу.','Дрова сырые. Будет дымить так, что нас за километр увидят.']}],
  [dima,{name:'ДМИТРИЙ РОМАНОВИЧ',lines:['Если что-то заскрипит — не трогайте. Сначала позовите меня.','Половина деталей держится на честном слове и проволоке.']}],
  [bogdan,{name:'БОГДАН ГРИГОРОВ',lines:['Я закрепил ящики. Но после первой серьёзной тряски всё равно проверю.','В этом вагоне ещё можно кое-что улучшить. Если найдём материалы.']}],
  [sofia,{name:'СОФИЯ «СЛАВНА»',lines:['Все делают вид, что не боятся. Не верь им.','Главное — не потеряться, когда начнётся настоящее путешествие.']}],
  [gena,{name:'ГЕНА «ТИШЬ»',lines:['В окнах пока только станция. Дальше будет хуже видно.','Я предпочитаю смотреть вперёд. Назад там всё равно ничего нет.']}],
]);

// Character labels are subtle and only appear when the player is close.
function makeNameSprite(text) {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=100;
  const c=canvas.getContext('2d'); c.fillStyle='rgba(9,13,12,.73)'; c.fillRect(0,12,512,76);
  c.strokeStyle='rgba(214,179,106,.72)'; c.lineWidth=3; c.strokeRect(2,14,508,72);
  c.fillStyle='#e5dfcf'; c.font='600 31px Arial'; c.textAlign='center'; c.textBaseline='middle'; c.fillText(text.toUpperCase(),256,52,470);
  const tex=new THREE.CanvasTexture(canvas); tex.colorSpace=THREE.SRGBColorSpace;
  const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false})); spr.scale.set(1.9,.37,1); spr.position.set(0,2.38,0); spr.visible=false; return spr;
}
for (const p of crew) { p.userData.nameSprite=makeNameSprite(p.userData.name); p.add(p.userData.nameSprite); }

// Simple exterior smoke particles
const smoke = [];
for (let i=0;i<13;i++) {
  const s=sphere(exteriorTrain.loco,0,4.2+i*.13,-1.3-i*.05,.18+i*.012,material(`smoke-${i}`,0x777e79,.98,0,{transparent:true,opacity:.24,depthWrite:false}),[1.1,1,1.1]);
  smoke.push({mesh:s,phase:i*.47});
}

// --- Cutscene camera choreography ---
const cameraKeys = [
  {t:0,p:[12,5.5,27],l:[4.2,1.8,5]},
  {t:4,p:[10.7,4.6,19],l:[5.0,1.6,10]},
  {t:9,p:[8.2,3.1,14],l:[5.1,1.55,8]},
  {t:14,p:[7.0,2.7,10],l:[4.6,1.5,8]},
  {t:19,p:[5.5,2.6,8],l:[3.0,1.5,7]},
  {t:23,p:[4.5,2.4,5],l:[1.5,1.5,5]},
  {t:26,p:[2.5,2.0,2],l:[0,1.6,-3]},
];
const subtitleKeys = [
  {t:0,s:'',l:'13 июля. Полдень. Двадцать лет назад мир закончился так внезапно, что многие не успели понять — это уже история.'},
  {t:5,s:'',l:'Теперь Город держался на старых стенах, редких поставках и людях, которым больше некуда было отступать.'},
  {t:10,s:'',l:'На запад уходил паровоз, собранный из уцелевшего железа и чужих надежд. Местные прозвали его «Рейд в Никуда».'},
  {t:14,s:'МАКС «ЛОВЕЦ»',l:'Роман! Ты опять без рюкзака? Скажи, что это не весь твой багаж.'},
  {t:17,s:'РОМАН «ГРОБ»',l:'А ты опять бежишь так, будто поезд без тебя уедет.'},
  {t:20,s:'МАКС «ЛОВЕЦ»',l:'А он может. Пошли, пока нас не пересчитали дважды.'},
  {t:23,s:'РОМАН «ГРОБ»',l:'Место сбора в вагоне. И постарайся не наступить на чей-нибудь ящик.'},
  {t:26,s:'',l:'Экспедиция ещё не тронулась, а обратная дорога уже казалась далёкой.'},
];
let mode='menu', cutsceneStart=0, cutsceneTime=0, lastTime=performance.now(), dialogueIndex=0, activeDialogue=null;
let yaw=0, pitch=0, playerPos=new THREE.Vector3(0,1.67,7.7), pointerLocked=false;
const keys={};
function setSubtitle(s,l) { ui.speaker.textContent=s; ui.line.textContent=l; ui.subtitle.classList.remove('hidden'); }
function getKeyframe(keysArray,t) {
  if (t<=keysArray[0].t) return keysArray[0];
  for(let i=0;i<keysArray.length-1;i++) if(t<=keysArray[i+1].t){
    const a=keysArray[i],b=keysArray[i+1]; const u=THREE.MathUtils.smoothstep((t-a.t)/(b.t-a.t),0,1);
    return {p:a.p.map((v,j)=>THREE.MathUtils.lerp(v,b.p[j],u)),l:a.l.map((v,j)=>THREE.MathUtils.lerp(v,b.l[j],u))};
  }
  return keysArray[keysArray.length-1];
}
function updateCutscene(t) {
  cutsceneTime=t;
  const k=getKeyframe(cameraKeys,t);
  camera.position.set(...k.p); camera.lookAt(...k.l);
  let subtitle=subtitleKeys[0];
  for(const s of subtitleKeys) if(t>=s.t) subtitle=s;
  setSubtitle(subtitle.s,subtitle.l);
  // Max runs down the platform, then catches up to Roman.
  const runU=THREE.MathUtils.clamp((t-1.5)/11.5,0,1);
  maxActor.position.x=THREE.MathUtils.lerp(6.5,4.6,runU);
  maxActor.position.z=THREE.MathUtils.lerp(24,8.5,runU);
  const running=t>1.5&&t<13;
  animatePerson(maxActor,t,running?1:0);
  animatePerson(romanExterior,t,0);
  if(t>20){
    const u=THREE.MathUtils.clamp((t-20)/5,0,1);
    maxActor.position.x=THREE.MathUtils.lerp(4.6,2.7,u); maxActor.position.z=THREE.MathUtils.lerp(8.5,6.3,u);
    romanExterior.position.x=THREE.MathUtils.lerp(4.5,2.85,u); romanExterior.position.z=THREE.MathUtils.lerp(8.5,7.1,u);
  }
}
function animatePerson(p,t,amount=0) {
  const phase=t*8+(p.userData.phase||0);
  (p.userData.legPivots||[]).forEach((limb,i)=>{limb.rotation.x=Math.sin(phase+i*Math.PI)*.48*amount;});
  (p.userData.armPivots||[]).forEach((limb,i)=>{limb.rotation.x=Math.sin(phase+i*Math.PI+Math.PI)*.32*amount;});
  if(!amount){ p.rotation.z=Math.sin(t*1.4+(p.userData.phase||0))*.006; }
}
function beginCutscene(){
  mode='cutscene'; cutsceneStart=performance.now(); ui.intro.classList.add('hidden'); ui.topbar.classList.remove('hidden'); ui.skip.classList.remove('hidden');
  ui.subtitle.classList.remove('hidden'); ui.controls.classList.add('hidden'); ui.objective.classList.add('hidden');
  exterior.visible=true; interior.visible=false; updateCutscene(0);
}
function enterInterior(){
  ui.fade.classList.add('on'); mode='switching'; document.exitPointerLock?.();
  setTimeout(()=>{
    exterior.visible=false; interior.visible=true;
    playerPos.set(0,1.67,7.7); yaw=0; pitch=-.015;
    camera.position.copy(playerPos); camera.rotation.set(pitch,yaw,0,'YXZ');
    ui.speaker.textContent=''; ui.line.textContent='Ты в вагоне. Осмотрись и поговори с остальными.';
    ui.subtitle.classList.remove('hidden');
    ui.skip.classList.add('hidden'); ui.controls.classList.remove('hidden'); ui.crosshair.classList.remove('hidden'); ui.objective.classList.remove('hidden');
    mode='play';
    setTimeout(()=>ui.subtitle.classList.add('hidden'),5200);
    setTimeout(()=>ui.fade.classList.remove('on'),90);
  },850);
}
function skipCutscene(){ if(mode==='cutscene') enterInterior(); }
ui.start.addEventListener('click',beginCutscene);
ui.skip.addEventListener('click',skipCutscene);
window.addEventListener('keydown',(e)=>{
  keys[e.code]=true;
  if(mode==='cutscene'&&e.code==='Space'){e.preventDefault();skipCutscene();}
  if(mode==='play'&&e.code==='KeyE') interact();
  if(e.code==='Escape'&&activeDialogue) closeDialogue();
});
window.addEventListener('keyup',(e)=>{keys[e.code]=false;});
renderer.domElement.addEventListener('click',()=>{ if(mode==='play'&&!activeDialogue&&document.pointerLockElement!==renderer.domElement) renderer.domElement.requestPointerLock?.(); });
document.addEventListener('pointerlockchange',()=>{pointerLocked=document.pointerLockElement===renderer.domElement;});
document.addEventListener('mousemove',(e)=>{if(mode==='play'&&pointerLocked&&!activeDialogue){yaw-=e.movementX*.0023;pitch-=e.movementY*.0020;pitch=THREE.MathUtils.clamp(pitch,-1.25,1.25);}});
function closeDialogue(){ activeDialogue=null; ui.dialogue.classList.add('hidden'); }
ui.closeDialogue.addEventListener('click',closeDialogue);
function interact(){
  if(activeDialogue){
    dialogueIndex++;
    const lines=dialogues.get(activeDialogue).lines;
    if(dialogueIndex>=lines.length){closeDialogue();return;}
    ui.dialogueText.textContent=lines[dialogueIndex]; return;
  }
  let nearest=null, dist=2.45;
  for(const p of crew){const d=new THREE.Vector2(p.position.x-playerPos.x,p.position.z-playerPos.z).length(); if(d<dist){dist=d;nearest=p;}}
  if(nearest){activeDialogue=nearest;dialogueIndex=0;const d=dialogues.get(nearest);ui.dialogueName.textContent=d.name;ui.dialogueText.textContent=d.lines[0];ui.dialogue.classList.remove('hidden');document.exitPointerLock?.();}
}

function updatePlayer(dt){
  if(mode!=='play'||activeDialogue)return;
  const speed=(keys.ShiftLeft||keys.ShiftRight)?4.25:2.45;
  let f=(keys.KeyW?1:0)-(keys.KeyS?1:0),r=(keys.KeyD?1:0)-(keys.KeyA?1:0);
  if(!f&&!r)return;
  const len=Math.hypot(f,r); f/=len;r/=len;
  const forward=new THREE.Vector3(Math.sin(yaw),0,-Math.cos(yaw));
  const right=new THREE.Vector3(Math.cos(yaw),0,Math.sin(yaw));
  const delta=forward.multiplyScalar(f).add(right.multiplyScalar(r)).multiplyScalar(speed*dt);
  const nx=THREE.MathUtils.clamp(playerPos.x+delta.x,-2.05,2.05);
  const nz=THREE.MathUtils.clamp(playerPos.z+delta.z,-9.15,9.15);
  // Leave the bench zones passable only through the central aisle; approach NPCs from the aisle.
  playerPos.x=THREE.MathUtils.clamp(nx,-1.08,1.08); playerPos.z=nz;
  camera.position.copy(playerPos); camera.rotation.set(pitch,yaw,0,'YXZ');
}
function updateInteraction(){
  if(mode!=='play'||activeDialogue){ui.interaction.classList.add('hidden');crew.forEach(p=>p.userData.nameSprite.visible=false);return;}
  let nearest=null,dist=2.45;
  for(const p of crew){const d=Math.hypot(p.position.x-playerPos.x,p.position.z-playerPos.z);if(d<dist){dist=d;nearest=p;}}
  ui.interaction.classList.toggle('hidden',!nearest);
  ui.interactionLabel.textContent=nearest?`ПОГОВОРИТЬ · ${nearest.userData.name.toUpperCase()}`:'ПОГОВОРИТЬ';
  crew.forEach(p=>{p.userData.nameSprite.visible=p===nearest&&dist<2.1;});
}

function updateAmbient(time){
  smoke.forEach(({mesh,phase})=>{mesh.position.y=4.2+((time*.001+phase)%3)*.6;mesh.position.x=Math.sin(time*.0007+phase)*.22;mesh.material.opacity=.2*(1-(((time*.001+phase)%3)/3));mesh.scale.setScalar(.9+((time*.001+phase)%3)*.22);});
  crew.forEach((p,i)=>{ if(mode==='play') {p.position.y=p.userData.baseY+Math.sin(time*.0012+i)*.008; p.rotation.y=p.userData.baseRot+Math.sin(time*.0007+i)*.018;} });
}
const hemi=new THREE.HemisphereLight(0xc2c9c2,0x252a26,1.4);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe5bd,2.35);sun.position.set(-16,24,18);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-34;sun.shadow.camera.right=34;sun.shadow.camera.top=34;sun.shadow.camera.bottom=-34;sun.shadow.bias=-.00025;sun.shadow.autoUpdate=false;scene.add(sun);
const fill=new THREE.DirectionalLight(0x9eafb0,.75);fill.position.set(15,12,-25);scene.add(fill);
const interiorLamp=new THREE.PointLight(0xffc77f,1.5,11,2);interiorLamp.position.set(0,2.95,0);interior.add(interiorLamp);
for(const z of [-7,-3,1,5,8]){const l=new THREE.PointLight(0xffc77f,.65,7,2);l.position.set(0,2.9,z);interior.add(l);}

// A small platform ambience animation and clean camera state.
function tick(now){
  const dt=Math.min((now-lastTime)/1000,.04);lastTime=now;
  if(mode==='cutscene'){
    const t=(now-cutsceneStart)/1000;
    updateCutscene(t);
    if(t>=29) enterInterior();
  }
  updatePlayer(dt);
  updateInteraction();
  updateAmbient(now);
  if(mode==='play'&&!activeDialogue){camera.position.copy(playerPos);camera.rotation.set(pitch,yaw,0,'YXZ');}
  renderer.render(scene,camera);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
window.addEventListener('resize',()=>{
  camera.aspect=window.innerWidth/window.innerHeight;camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth,window.innerHeight);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.7));
});

// Start in the exterior scene with an atmospheric establishing frame.
camera.position.set(12,5.5,27);camera.lookAt(4.2,1.8,5);
