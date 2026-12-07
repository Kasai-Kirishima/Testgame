import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { APP, PROP_LIBRARY } from '../config.js';

export class WorldManager {
  constructor(renderer, camera, sceneRoot) {
    this.renderer = renderer; this.camera = camera; this.sceneRoot = sceneRoot;
    this.scene = new THREE.Scene();
    this.worldHalf = APP.worldSize / 2;
    this.loader = new GLTFLoader(); this.modelCache = new Map();
    this.props = []; this.nexbots = [];
    this.mapKey = 'FlatGrass'; this.fogColor=0x9ab19a; this.environment = { dayCycle:true, time:0.35, sunIntensity:1, fog:true };
    this.textureLoader = new THREE.TextureLoader();
    this.skyMaterial = null; this.sunLight = null; this.hemiLight = null; this.ground = null;
    this.scene.fog = new THREE.Fog(0x9ab19a, 95, 235);
    this.buildSky();
    this.buildLights();
  }

  buildSky() {
    const geo = new THREE.SphereGeometry(650, 48, 32);
    this.skyMaterial = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite:false,
      uniforms:{ topColor:{value:new THREE.Color(0x789b91)}, horizonColor:{value:new THREE.Color(0xc3d0bd)}, bottomColor:{value:new THREE.Color(0x64745b)}, dayMix:{value:1} },
      vertexShader:`varying vec3 vWorld; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vWorld=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader:`uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; uniform float dayMix; varying vec3 vWorld; void main(){ float h=normalize(vWorld).y; float upper=smoothstep(-0.08,0.72,h); float lower=smoothstep(-0.55,0.02,h); vec3 base=mix(bottomColor,horizonColor,lower); base=mix(base,topColor,upper); vec3 night=mix(vec3(0.012,0.026,0.021),vec3(0.045,0.08,0.065),smoothstep(-0.2,0.8,h)); gl_FragColor=vec4(mix(night,base,dayMix),1.0); }`
    });
    const sky = new THREE.Mesh(geo,this.skyMaterial); sky.name='SmoothGradientSky'; this.scene.add(sky);
  }

  buildLights() {
    this.hemiLight = new THREE.HemisphereLight(0xddebd4,0x53644a,1.05); this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight(0xfff0d6,1.35); this.sunLight.position.set(-55,90,35); this.sunLight.castShadow=true;
    this.sunLight.shadow.mapSize.set(1024,1024); this.sunLight.shadow.camera.left=-80; this.sunLight.shadow.camera.right=80; this.sunLight.shadow.camera.top=80; this.sunLight.shadow.camera.bottom=-80; this.sunLight.shadow.camera.near=1; this.sunLight.shadow.camera.far=220; this.sunLight.shadow.bias=-0.0004;
    this.scene.add(this.sunLight); this.scene.add(this.sunLight.target);
    this.scene.add(new THREE.AmbientLight(0xffffff,0.22));
  }

  async start(mapKey='FlatGrass') {
    this.mapKey = APP.maps[mapKey] ? mapKey : 'FlatGrass';
    this.clearWorldObjects();
    if (this.ground) { this.scene.remove(this.ground); this.ground.geometry.dispose(); this.ground.material.dispose(); this.ground=null; }
    const config = APP.maps[this.mapKey];
    let mapTexture = null;
    try {
      mapTexture = await new Promise((resolve,reject)=>this.textureLoader.load(`${APP.assetRoot}textures/${config.texture}`,resolve,undefined,reject));
      mapTexture.wrapS=mapTexture.wrapT=THREE.RepeatWrapping;
      mapTexture.repeat.set(38,38); mapTexture.colorSpace=THREE.SRGBColorSpace;
      mapTexture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
    } catch(e) { console.warn('Texture fallback:',config.texture,e); }
    const groundMat = mapTexture ? new THREE.MeshStandardMaterial({map:mapTexture,roughness:1,metalness:0}) : new THREE.MeshStandardMaterial({color:config.fallback,roughness:1});
    // Вертикальная панель XY поворачивается на -90° и становится полом XZ.
    const floorGeometry=new THREE.PlaneGeometry(APP.worldSize,APP.worldSize,1,1);
    floorGeometry.rotateX(-Math.PI/2);
    this.ground = new THREE.Mesh(floorGeometry,groundMat); this.ground.receiveShadow=true; this.ground.name='TiledGround'; this.scene.add(this.ground);
    this.buildBoundaries();
    this.fogColor=config.sky; this.scene.fog.color.setHex(config.sky); this.skyMaterial.uniforms.topColor.value.setHex(config.sky); this.skyMaterial.uniforms.horizonColor.value.setHex(config.sky).lerp(new THREE.Color(0xd5dfca),.26);
    this.setEnvironment(this.environment);
    return true;
  }

  buildBoundaries() {
    const wallMat = new THREE.MeshBasicMaterial({color:0x00ff00,transparent:true,opacity:0,depthWrite:false});
    const thick=3, height=18, size=APP.worldSize+thick*2;
    const walls=[
      [size,height,thick,0,height/2,-this.worldHalf-thick/2],
      [size,height,thick,0,height/2,this.worldHalf+thick/2],
      [thick,height,size,-this.worldHalf-thick/2,height/2,0],
      [thick,height,size,this.worldHalf+thick/2,height/2,0]
    ];
    for(const [w,h,d,x,y,z] of walls){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wallMat);m.position.set(x,y,z);m.userData.boundary=true;this.scene.add(m);}
  }

  clearWorldObjects() {
    for(const item of [...this.props,...this.nexbots]) this.scene.remove(item);
    this.props=[]; this.nexbots=[];
    for(const child of [...this.scene.children]) if(child.userData?.boundary) this.scene.remove(child);
  }

  async getModel(key) {
    if(this.modelCache.has(key)) return this.modelCache.get(key).clone(true);
    const url=`${APP.assetRoot}models/${key}.glb`;
    const gltf=await new Promise((resolve,reject)=>this.loader.load(url,resolve,undefined,reject));
    gltf.scene.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true;}});
    this.modelCache.set(key,gltf.scene);
    return gltf.scene.clone(true);
  }

  makeProcedural(key) {
    const root=new THREE.Group();
    if(key==='simpleHouse'){
      const wallMat=new THREE.MeshStandardMaterial({color:0x8b6b49,roughness:.92});const roofMat=new THREE.MeshStandardMaterial({color:0x3f4c36,roughness:.86});const trimMat=new THREE.MeshStandardMaterial({color:0x3e3023,roughness:.9});
      const walls=new THREE.Mesh(new THREE.BoxGeometry(3,2.25,3),wallMat);walls.position.y=1.125;walls.castShadow=true;walls.receiveShadow=true;root.add(walls);
      const roofL=new THREE.Mesh(new THREE.BoxGeometry(1.85,.16,3.35),roofMat);roofL.position.set(-.77,2.42,0);roofL.rotation.z=-.55;roofL.castShadow=true;root.add(roofL);
      const roofR=new THREE.Mesh(new THREE.BoxGeometry(1.85,.16,3.35),roofMat);roofR.position.set(.77,2.42,0);roofR.rotation.z=.55;roofR.castShadow=true;root.add(roofR);
      const door=new THREE.Mesh(new THREE.BoxGeometry(.72,1.65,.08),trimMat);door.position.set(0,.825,1.54);root.add(door);
      const windowMat=new THREE.MeshStandardMaterial({color:0x9fc2a4,emissive:0x243c2b,roughness:.3});for(const x of [-.9,.9]){const win=new THREE.Mesh(new THREE.BoxGeometry(.55,.58,.08),windowMat);win.position.set(x,1.35,1.54);root.add(win);}
    } else if(key==='pineTree'){
      const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.16,.24,1.65,10),new THREE.MeshStandardMaterial({color:0x65482e,roughness:1}));trunk.position.y=.82;trunk.castShadow=true;root.add(trunk);
      const green=new THREE.MeshStandardMaterial({color:0x365f36,roughness:1});for(const [y,r,h] of [[1.35,1.05,1.65],[2.1,.82,1.45],[2.75,.57,1.25]]){const crown=new THREE.Mesh(new THREE.ConeGeometry(r,h,10),green);crown.position.y=y+h*.22;crown.castShadow=true;root.add(crown);}
    } else if(key==='stump'){
      const stump=new THREE.Mesh(new THREE.CylinderGeometry(.52,.62,.7,12),new THREE.MeshStandardMaterial({color:0x795638,roughness:1}));stump.position.y=.35;stump.castShadow=true;root.add(stump);
      const top=new THREE.Mesh(new THREE.CylinderGeometry(.5,.52,.08,12),new THREE.MeshStandardMaterial({color:0xb18a5a,roughness:1}));top.position.y=.74;root.add(top);
    } else if(key==='woodCrate'){
      const body=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0x79583a,roughness:.9})); body.position.y=.5; body.castShadow=true; body.receiveShadow=true; root.add(body);
      const trimMat=new THREE.MeshStandardMaterial({color:0x4a3524,roughness:.9});
      for(const x of [-.37,.37]){const beam=new THREE.Mesh(new THREE.BoxGeometry(.09,1.05,.09),trimMat);beam.position.set(x,.52,.51);root.add(beam);}
      for(const y of [.22,.5,.78]){const slat=new THREE.Mesh(new THREE.BoxGeometry(.83,.13,.06),new THREE.MeshStandardMaterial({color:0x9b7449,roughness:.9}));slat.position.set(0,y,.53);root.add(slat);}
    } else if(key==='concreteBlock'){
      const mesh=new THREE.Mesh(new THREE.BoxGeometry(1.8,.8,.9),new THREE.MeshStandardMaterial({color:0x858b80,roughness:1})); mesh.position.y=.4;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
    } else if(key==='lamp'){
      const metal=new THREE.MeshStandardMaterial({color:0x394a3b,metalness:.65,roughness:.45});
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(.055,.08,3.6,10),metal);pole.position.y=1.8;pole.castShadow=true;root.add(pole);
      const arm=new THREE.Mesh(new THREE.BoxGeometry(.8,.08,.08),metal);arm.position.set(.34,3.48,0);root.add(arm);
      const bulb=new THREE.Mesh(new THREE.SphereGeometry(.18,12,8),new THREE.MeshStandardMaterial({color:0xcce6a2,emissive:0x789d3d,emissiveIntensity:.7}));bulb.position.set(.7,3.43,0);root.add(bulb);
      const light=new THREE.PointLight(0xc8e99b,1.1,12);light.position.copy(bulb.position);root.add(light);
    }
    return root;
  }

  async addProp(key, position, options={}) {
    const meta=PROP_LIBRARY.find(p=>p.key===key); if(!meta) throw new Error(`Unknown prop: ${key}`);
    let model;
    if(meta.procedural) model=this.makeProcedural(key); else model=await this.getModel(key);
    const root=new THREE.Group(); root.add(model); root.name=meta.label;
    const rawBox=new THREE.Box3().setFromObject(root); const rawSize=rawBox.getSize(new THREE.Vector3()); const center=rawBox.getCenter(new THREE.Vector3());
    model.position.x-=center.x; model.position.z-=center.z; model.position.y-=rawBox.min.y;
    const maxDim=Math.max(rawSize.x,rawSize.y,rawSize.z)||1;
    const target=options.scale ?? (key.startsWith('Kamen')?1.45:key==='simpleHouse'?4.7:key==='pineTree'?4.1:key==='stump'?1.2:1.08);
    model.scale.setScalar(target/maxDim);
    root.updateMatrixWorld(true);
    const localBox=new THREE.Box3().setFromObject(root); const localSize=localBox.getSize(new THREE.Vector3());
    root.position.set(position.x||0,position.y||0,position.z||0);
    root.rotation.set(options.rx||0,options.ry||0,options.rz||0);
    root.userData={
      id:options.id || crypto.randomUUID?.() || `${Date.now()}_${Math.random()}`,
      kind:'prop', modelKey:key, label:meta.label, physicsEnabled:options.physicsEnabled ?? false,
      frozen:options.frozen ?? !(options.physicsEnabled ?? false), velocity:new THREE.Vector3(),
      halfX:Math.max(.25,localSize.x*.5), halfZ:Math.max(.25,localSize.z*.5), height:Math.max(.2,localSize.y),
      procedural:!!meta.procedural, targetScale:target
    };
    this.scene.add(root); this.props.push(root);
    return root;
  }

  registerClone(clone, key, options={}) {
    const id=crypto.randomUUID?.() || `${Date.now()}_${Math.random()}`;
    clone.userData={...options, id, kind:'prop', modelKey:key, label:options.label||key, velocity:new THREE.Vector3(), physicsEnabled:!!options.physicsEnabled, frozen:!options.physicsEnabled};
    this.scene.add(clone); this.props.push(clone); return clone;
  }

  removeProp(root) { const i=this.props.indexOf(root); if(i>=0)this.props.splice(i,1); this.scene.remove(root); }
  getProp(id) { return this.props.find(p=>p.userData.id===id); }

  playerCollides(pos,radius,height) {
    for(const obj of this.props){
      const d=obj.userData; if(!d || d.kind!=='prop') continue;
      const minY=obj.position.y, maxY=minY+(d.height||1);
      if(pos.y+height<minY || pos.y>maxY) continue;
      if(Math.abs(pos.x-obj.position.x)<(d.halfX||.5)+radius && Math.abs(pos.z-obj.position.z)<(d.halfZ||.5)+radius) return true;
    }
    return false;
  }

  setEnvironment(values={}) {
    this.environment={...this.environment,...values};
    const t=this.environment.time ?? .35;
    const angle=(t*Math.PI*2)-Math.PI/2;
    const daylight=Math.max(0,Math.sin(angle)*.85+.15);
    if(this.environment.dayCycle) {
      this.sunLight.position.set(Math.cos(angle)*90,Math.sin(angle)*100,35);
      this.sunLight.intensity=.12+daylight*1.5;
      this.hemiLight.intensity=.25+daylight*.9;
      this.skyMaterial.uniforms.dayMix.value=THREE.MathUtils.clamp(daylight*1.25,0,1);
    } else {
      this.sunLight.intensity= this.environment.sunIntensity ?? 1.2;
      this.hemiLight.intensity=.85;
      this.skyMaterial.uniforms.dayMix.value=1;
    }
    this.sunLight.castShadow=this.environment.shadows ?? true;
    if(this.environment.fog===false)this.scene.fog=null;else if(!this.scene.fog)this.scene.fog=new THREE.Fog(this.fogColor,95,235);else this.scene.fog.color.setHex(this.fogColor);
  }

  update(dt) {
    if(this.environment.dayCycle){this.environment.time=(this.environment.time+dt/600)%1;this.setEnvironment({time:this.environment.time});}
    this.skyMaterial && (this.scene.children[0].position.copy(this.camera.position));
  }

  applyQuality(settings) {
    const dpr=settings.quality==='high'?Math.min(2,window.devicePixelRatio||1):settings.quality==='low'?Math.min(1,window.devicePixelRatio||1):Math.min(1.5,window.devicePixelRatio||1);
    this.renderer.setPixelRatio(dpr); this.renderer.shadowMap.enabled=!!settings.shadows; this.sunLight.castShadow=!!settings.shadows;
    this.renderer.setSize(window.innerWidth,window.innerHeight,false);
  }

  async restoreObjects(items=[]) {
    for(const item of items){
      if(item.kind==='nexbot') continue;
      try { await this.addProp(item.modelKey,{x:item.x,y:item.y,z:item.z},{id:item.id,rx:item.rx,ry:item.ry,rz:item.rz,scale:item.scale,physicsEnabled:item.physicsEnabled,frozen:item.frozen}); }
      catch(e){console.warn('Skipped saved prop',item.modelKey,e);}
    }
  }

  serialize() {
    return this.props.map(obj=>({kind:'prop',id:obj.userData.id,modelKey:obj.userData.modelKey,x:obj.position.x,y:obj.position.y,z:obj.position.z,rx:obj.rotation.x,ry:obj.rotation.y,rz:obj.rotation.z,physicsEnabled:obj.userData.physicsEnabled,frozen:obj.userData.frozen,scale:obj.userData.targetScale||1}));
  }
}
