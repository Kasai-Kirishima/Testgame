import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';
import { APP, PROP_LIBRARY } from '../config.js';

export class WorldManager {
  constructor(renderer, camera, sceneRoot) {
    this.renderer=renderer; this.camera=camera; this.sceneRoot=sceneRoot;
    this.scene=new THREE.Scene(); this.worldHalf=APP.worldSize/2;
    this.loader=new GLTFLoader(); this.fbxLoader=new FBXLoader();
    this.modelCache=new Map(); this.modelPromises=new Map(); this.textureCache=new Map();
    this.props=[]; this.nexbots=[]; this.mapKey='FlatGrass'; this.startRequest=0;
    this.environment={dayCycle:true,time:.35,sunIntensity:1,fog:true};
    this.textureLoader=new THREE.TextureLoader(); this.skyMaterial=null; this.sunLight=null; this.hemiLight=null; this.ground=null;
    this.scene.fog=new THREE.Fog(0x9ab19a,95,235);
    this.buildSky(); this.buildLights();
  }

  buildSky() {
    const geo=new THREE.SphereGeometry(650,32,20);
    this.skyMaterial=new THREE.ShaderMaterial({
      side:THREE.BackSide,depthWrite:false,
      uniforms:{topColor:{value:new THREE.Color(0x789b91)},horizonColor:{value:new THREE.Color(0xc3d0bd)},bottomColor:{value:new THREE.Color(0x64745b)},dayMix:{value:1}},
      vertexShader:`varying vec3 vWorld; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vWorld=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader:`uniform vec3 topColor; uniform vec3 horizonColor; uniform vec3 bottomColor; uniform float dayMix; varying vec3 vWorld; void main(){ float h=normalize(vWorld).y; float upper=smoothstep(-0.08,0.72,h); float lower=smoothstep(-0.55,0.02,h); vec3 base=mix(bottomColor,horizonColor,lower); base=mix(base,topColor,upper); vec3 night=mix(vec3(0.012,0.026,0.021),vec3(0.045,0.08,0.065),smoothstep(-0.2,0.8,h)); gl_FragColor=vec4(mix(night,base,dayMix),1.0); }`
    });
    const sky=new THREE.Mesh(geo,this.skyMaterial); sky.name='SmoothGradientSky'; this.scene.add(sky); this.sky=sky;
  }

  buildLights() {
    this.hemiLight=new THREE.HemisphereLight(0xddebd4,0x53644a,1.05); this.scene.add(this.hemiLight);
    this.sunLight=new THREE.DirectionalLight(0xfff0d6,1.35); this.sunLight.position.set(-55,90,35); this.sunLight.castShadow=true;
    this.sunLight.shadow.mapSize.set(768,768); this.sunLight.shadow.camera.left=-80; this.sunLight.shadow.camera.right=80;
    this.sunLight.shadow.camera.top=80; this.sunLight.shadow.camera.bottom=-80; this.sunLight.shadow.camera.near=1; this.sunLight.shadow.camera.far=220;
    this.sunLight.shadow.bias=-0.0004; this.scene.add(this.sunLight); this.scene.add(this.sunLight.target);
    this.scene.add(new THREE.AmbientLight(0xffffff,.22));
  }

  async start(mapKey='FlatGrass') {
    const requestId=++this.startRequest;
    this.mapKey=APP.maps[mapKey]?mapKey:'FlatGrass'; this.clearWorldObjects();
    if(this.ground){this.scene.remove(this.ground);this.ground.geometry.dispose();this.ground.material.dispose();this.ground=null;}
    const config=APP.maps[this.mapKey]; let mapTexture=null;
    try {
      mapTexture=await new Promise((resolve,reject)=>this.textureLoader.load(`${APP.assetRoot}textures/${config.texture}`,resolve,undefined,reject));
      mapTexture.wrapS=mapTexture.wrapT=THREE.RepeatWrapping; mapTexture.repeat.set(38,38);
      mapTexture.colorSpace=THREE.SRGBColorSpace; mapTexture.anisotropy=Math.min(6,this.renderer.capabilities.getMaxAnisotropy());
    } catch(e){console.warn('Ground texture fallback:',config.texture,e);}
    if(requestId!==this.startRequest){mapTexture?.dispose?.();return false;}
    const groundMat=mapTexture?new THREE.MeshStandardMaterial({map:mapTexture,roughness:1,metalness:0}):new THREE.MeshStandardMaterial({color:config.fallback,roughness:1});
    const floorGeometry=new THREE.PlaneGeometry(APP.worldSize,APP.worldSize,1,1); floorGeometry.rotateX(-Math.PI/2);
    this.ground=new THREE.Mesh(floorGeometry,groundMat); this.ground.receiveShadow=true; this.ground.name='TiledGround'; this.scene.add(this.ground);
    this.buildBoundaries(); this.fogColor=config.sky;
    this.scene.fog.color.setHex(config.sky); this.skyMaterial.uniforms.topColor.value.setHex(config.sky);
    this.skyMaterial.uniforms.horizonColor.value.setHex(config.sky).lerp(new THREE.Color(0xd5dfca),.26);
    this.setEnvironment(this.environment); return true;
  }

  buildBoundaries() {
    const wallMat=new THREE.MeshBasicMaterial({color:0x00ff00,transparent:true,opacity:0,depthWrite:false});
    const thick=3,height=18,size=APP.worldSize+thick*2;
    const walls=[[size,height,thick,0,height/2,-this.worldHalf-thick/2],[size,height,thick,0,height/2,this.worldHalf+thick/2],[thick,height,size,-this.worldHalf-thick/2,height/2,0],[thick,height,size,this.worldHalf+thick/2,height/2,0]];
    for(const [w,h,d,x,y,z] of walls){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),wallMat);m.position.set(x,y,z);m.userData.boundary=true;this.scene.add(m);}
  }

  clearWorldObjects() {
    for(const item of [...this.props,...this.nexbots]) this.scene.remove(item);
    this.props=[]; this.nexbots=[];
    for(const child of [...this.scene.children]) if(child.userData?.boundary)this.scene.remove(child);
  }

  async getTexture(file,repeat=2) {
    if(!file)return null;
    const cacheKey=`${file}:${repeat}`;
    if(this.textureCache.has(cacheKey))return this.textureCache.get(cacheKey);
    const texture=await new Promise((resolve,reject)=>this.textureLoader.load(`${APP.assetRoot}textures/${file}`,resolve,undefined,reject));
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping; texture.repeat.set(repeat,repeat);
    texture.colorSpace=THREE.SRGBColorSpace; texture.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());
    this.textureCache.set(cacheKey,texture); return texture;
  }

  createPlanarUV(geometry,repeat=2) {
    const pos=geometry.attributes.position; if(!pos)return;
    geometry.computeBoundingBox(); const size=geometry.boundingBox.getSize(new THREE.Vector3());
    const dims=[size.x,size.y,size.z]; const axes=[0,1,2].sort((a,b)=>dims[b]-dims[a]).slice(0,2);
    const min=[geometry.boundingBox.min.x,geometry.boundingBox.min.y,geometry.boundingBox.min.z];
    const uv=new Float32Array(pos.count*2);
    for(let i=0;i<pos.count;i++){
      const a=pos.getX(i),b=pos.getY(i),c=pos.getZ(i); const v=[a,b,c];
      uv[i*2]=((v[axes[0]]-min[axes[0]])/Math.max(dims[axes[0]],.001))*repeat;
      uv[i*2+1]=((v[axes[1]]-min[axes[1]])/Math.max(dims[axes[1]],.001))*repeat;
    }
    geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  }

  async applyUserTexture(object,key,meta) {
    if(!meta.texture)return;
    let texture;
    try{texture=await this.getTexture(meta.texture,meta.textureRepeat||2);}catch(e){console.warn('Prop texture fallback',key,e);return;}
    object.traverse(node=>{
      if(!node.isMesh)return;
      const source=Array.isArray(node.material)?node.material:[node.material];
      // Already textured mesh materials are preserved. Only untextured materials
      // on the same model receive the user-supplied texture.
      const hasOwnTexture=source.some(m=>m?.map||m?.normalMap||m?.roughnessMap||m?.metalnessMap||m?.bumpMap||m?.aoMap||m?.envMap);
      if(!hasOwnTexture){
        if(!node.geometry.attributes.uv)this.createPlanarUV(node.geometry,meta.textureRepeat||2);
        if((key.startsWith('Kamen')||key==='Doska') && node.geometry.attributes.position)node.geometry.computeVertexNormals();
      }
      if(key.startsWith('Kamen')||key==='Doska'){
        for(const material of source)if(material)material.side=THREE.DoubleSide;
      }
      const next=source.map(old=>{
        const material=(old?.clone?.()||new THREE.MeshStandardMaterial());
        const materialHasTexture=!!(old?.map||old?.normalMap||old?.roughnessMap||old?.metalnessMap||old?.bumpMap||old?.aoMap||old?.envMap);
        if(!materialHasTexture){
          material.map=texture;material.color?.set(0xffffff);
          material.roughness=Math.max(material.roughness??.7,.78);
          material.metalness=Math.min(material.metalness??0,.25);material.needsUpdate=true;
        }
        return material;
      });
      node.material=Array.isArray(node.material)?next:next[0];
    });
  }

  async getModel(key) {
    if(this.modelCache.has(key))return this.modelCache.get(key).clone(true);
    if(this.modelPromises.has(key)){
      const base=await this.modelPromises.get(key);return base.clone(true);
    }
    const meta=PROP_LIBRARY.find(p=>p.key===key); if(!meta)throw new Error(`Unknown model: ${key}`);
    const promise=(async()=>{
      let model;
      if(meta.format==='fbx')model=await this.fbxLoader.loadAsync(`${APP.assetRoot}${meta.path}`);
      else {const gltf=await this.loader.loadAsync(`${APP.assetRoot}models/${key}.glb`);model=gltf.scene;}
      await this.applyUserTexture(model,key,meta);
      model.traverse(node=>{if(node.isMesh){node.castShadow=true;node.receiveShadow=true;node.frustumCulled=true;}});
      this.modelCache.set(key,model); return model;
    })();
    this.modelPromises.set(key,promise);
    try{return (await promise).clone(true);}finally{this.modelPromises.delete(key);}
  }

  async addProp(key,position,options={}) {
    const meta=PROP_LIBRARY.find(p=>p.key===key); if(!meta)throw new Error(`Unknown prop: ${key}`);
    const model=await this.getModel(key); const root=new THREE.Group(); root.add(model); root.name=meta.label;
    root.updateMatrixWorld(true);
    const rawBox=new THREE.Box3().setFromObject(root); const rawSize=rawBox.getSize(new THREE.Vector3()); const center=rawBox.getCenter(new THREE.Vector3());
    model.position.x-=center.x; model.position.z-=center.z; model.position.y-=rawBox.min.y;
    const target=options.scale??meta.scale??1.1; model.scale.setScalar(target/(Math.max(rawSize.x,rawSize.y,rawSize.z)||1));
    root.position.set(position.x||0,position.y||0,position.z||0); root.rotation.set(options.rx||0,options.ry||0,options.rz||0);
    root.updateMatrixWorld(true);
    const finalBox=new THREE.Box3().setFromObject(root); const finalSize=finalBox.getSize(new THREE.Vector3());
    root.userData={
      id:options.id||crypto.randomUUID?.()||`${Date.now()}_${Math.random()}`,kind:'prop',modelKey:key,label:meta.label,
      physicsEnabled:options.physicsEnabled??false,frozen:options.frozen??!(options.physicsEnabled??false),velocity:new THREE.Vector3(),
      halfX:Math.max(.12,finalSize.x*.5),halfZ:Math.max(.12,finalSize.z*.5),height:Math.max(.12,finalSize.y),
      seat:!!meta.seat,seatTopY:meta.seat?Math.min(.95,Math.max(.35,finalSize.y*.72)):null,targetScale:target
    };
    this.scene.add(root); this.props.push(root); return root;
  }

  registerClone(clone,key,options={}) {
    const id=crypto.randomUUID?.()||`${Date.now()}_${Math.random()}`;
    clone.userData={...options,id,kind:'prop',modelKey:key,label:options.label||key,velocity:new THREE.Vector3(),physicsEnabled:!!options.physicsEnabled,frozen:!options.physicsEnabled};
    this.scene.add(clone);this.props.push(clone);return clone;
  }

  removeProp(root){const i=this.props.indexOf(root);if(i>=0)this.props.splice(i,1);this.scene.remove(root);}
  getProp(id){return this.props.find(p=>p.userData.id===id);}

  playerCollides(pos,radius,height) {
    for(const obj of this.props){
      const d=obj.userData;if(!d||d.kind!=='prop')continue;
      const minY=obj.position.y,maxY=minY+(d.height||1);
      if(pos.y+height<minY||pos.y>maxY)continue;
      if(Math.abs(pos.x-obj.position.x)<(d.halfX||.5)+radius&&Math.abs(pos.z-obj.position.z)<(d.halfZ||.5)+radius)return true;
    }
    return false;
  }

  findNearbySeat(pos,maxDistance=2.1) {
    let best=null,bestD=maxDistance;
    for(const obj of this.props){if(!obj.userData?.seat)continue;const d=Math.hypot(obj.position.x-pos.x,obj.position.z-pos.z);if(d<bestD){best=obj;bestD=d;}}
    return best;
  }

  setEnvironment(values={}) {
    this.environment={...this.environment,...values}; const t=this.environment.time??.35; const angle=t*Math.PI*2-Math.PI/2;
    const daylight=Math.max(0,Math.sin(angle)*.85+.15);
    if(this.environment.dayCycle){this.sunLight.position.set(Math.cos(angle)*90,Math.sin(angle)*100,35);this.sunLight.intensity=.12+daylight*1.5;this.hemiLight.intensity=.25+daylight*.9;this.skyMaterial.uniforms.dayMix.value=THREE.MathUtils.clamp(daylight*1.25,0,1);}
    else{this.sunLight.intensity=this.environment.sunIntensity??1.2;this.hemiLight.intensity=.85;this.skyMaterial.uniforms.dayMix.value=1;}
    this.sunLight.castShadow=this.environment.shadows??true;
    if(this.environment.fog===false)this.scene.fog=null;else if(!this.scene.fog)this.scene.fog=new THREE.Fog(this.fogColor,95,235);else this.scene.fog.color.setHex(this.fogColor);
  }

  update(dt) {
    if(this.environment.dayCycle){this.environment.time=(this.environment.time+dt/600)%1;this.setEnvironment({time:this.environment.time});}
    if(this.sky)this.sky.position.copy(this.camera.position);
  }

  applyQuality(settings) {
    const coarse=matchMedia('(pointer: coarse)').matches;
    const cap=settings.quality==='high'?(coarse?1.25:1.7):settings.quality==='low'?.85:(coarse?1.0:1.25);
    const dpr=Math.min(cap,window.devicePixelRatio||1);
    this.renderer.setPixelRatio(dpr);
    const shadows=!!settings.shadows&&settings.quality!=='low';
    this.renderer.shadowMap.enabled=shadows;this.sunLight.castShadow=shadows;
    this.sunLight.shadow.mapSize.set(settings.quality==='high'?1024:512,settings.quality==='high'?1024:512);
    this.renderer.setSize(window.innerWidth,window.innerHeight,false);
  }

  async restoreObjects(items=[]) {
    for(const item of items){if(item.kind==='nexbot')continue;try{await this.addProp(item.modelKey,{x:item.x,y:item.y,z:item.z},{id:item.id,rx:item.rx,ry:item.ry,rz:item.rz,scale:item.scale,physicsEnabled:item.physicsEnabled,frozen:item.frozen});}catch(e){console.warn('Skipped saved prop',item.modelKey,e);}}
  }

  serialize() {
    return this.props.map(obj=>({kind:'prop',id:obj.userData.id,modelKey:obj.userData.modelKey,x:obj.position.x,y:obj.position.y,z:obj.position.z,rx:obj.rotation.x,ry:obj.rotation.y,rz:obj.rotation.z,physicsEnabled:obj.userData.physicsEnabled,frozen:obj.userData.frozen,scale:obj.userData.targetScale||1}));
  }
}
