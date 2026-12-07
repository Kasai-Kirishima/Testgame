import * as THREE from 'three';

export class NexbotSystem {
  constructor(world, player, ui){this.world=world;this.player=player;this.ui=ui;this.items=[];this.tagCooldown=0;}
  async add({name='Нексбот',imageData='',mode='stand',id=null}={}){
    if(this.items.length>=25){this.ui?.toast('Достигнут лимит персонажей для этой карты');return null;}
    let texture;
    if(imageData){
      texture=await new Promise((resolve,reject)=>new THREE.TextureLoader().load(imageData,resolve,undefined,reject));
    }else{
      const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const ctx=canvas.getContext('2d');
      const grad=ctx.createRadialGradient(128,90,12,128,128,150);grad.addColorStop(0,'#d2f1a3');grad.addColorStop(1,'#284a2b');ctx.fillStyle=grad;ctx.fillRect(0,0,256,256);ctx.fillStyle='#122016';ctx.font='bold 112px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('Z',128,132);
      texture=new THREE.CanvasTexture(canvas);
    }
    texture.colorSpace=THREE.SRGBColorSpace;
    const root=new THREE.Group();
    const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,side:THREE.DoubleSide,depthWrite:false});
    const plane=new THREE.Mesh(new THREE.PlaneGeometry(1.2,1.65),material);plane.position.y=.9;root.add(plane);
    const ring=new THREE.Mesh(new THREE.RingGeometry(.42,.5,32),new THREE.MeshBasicMaterial({color:0x9bc85a,transparent:true,opacity:.7,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.025;root.add(ring);
    const forward=this.player.getForward(new THREE.Vector3());
    root.position.copy(this.player.position).addScaledVector(forward,5);root.position.y=0;
    root.userData={id:id||crypto.randomUUID?.()||`${Date.now()}`,kind:'nexbot',name,imageData,mode,basePosition:root.position.clone(),target:root.position.clone(),speed:mode==='follow'?2.25:1.1,tagCooldown:0};
    this.world.scene.add(root);this.world.nexbots.push(root);this.items.push(root);
    this.ui?.toast(`${name} добавлен на карту`);return root;
  }
  update(dt){
    for(const bot of this.items){
      const d=bot.userData;
      if(d.mode==='wander'){
        if(bot.position.distanceTo(d.target)<.8 || !d.targetAt || performance.now()>d.targetAt){
          d.target=new THREE.Vector3(d.basePosition.x+(Math.random()-.5)*15,0,d.basePosition.z+(Math.random()-.5)*15);d.targetAt=performance.now()+2500+Math.random()*3500;
        }
      }else if(d.mode==='follow'){
        d.target.set(this.player.position.x,0,this.player.position.z);
        if(bot.position.distanceTo(d.target)<1.15 && d.tagCooldown<=0){this.ui?.toast(`${d.name}: коснулся игрока — метка!`);d.tagCooldown=5;}
      }
      if(d.tagCooldown>0)d.tagCooldown-=dt;
      if(d.mode!=='stand'){
        const delta=d.target.clone().sub(bot.position);delta.y=0;
        if(delta.length()>.3){delta.normalize();bot.position.addScaledVector(delta,(d.speed||1)*dt);}
      }
      const sprite=bot.children[0]; if(sprite){sprite.lookAt(this.player.position.x,sprite.getWorldPosition(new THREE.Vector3()).y,this.player.position.z);}
    }
  }
  serialize(){return this.items.map(b=>({kind:'nexbot',id:b.userData.id,name:b.userData.name,imageData:b.userData.imageData,mode:b.userData.mode,x:b.position.x,z:b.position.z}));}
  async restore(items=[]){for(const b of items){try{const root=await this.add({name:b.name,imageData:b.imageData,mode:b.mode,id:b.id});if(root){root.position.set(b.x||0,0,b.z||0);root.userData.basePosition=root.position.clone();}}catch(e){console.warn('Nexbot restore failed',e);}}}
  removeAll(){for(const b of this.items)this.world.scene.remove(b);this.items=[];this.world.nexbots=[];}
}
