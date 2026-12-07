import * as THREE from 'three';

export class PhysicsSystem {
  constructor(world, settings) { this.world=world; this.settings=settings; this.gravity=9.8; }
  update(dt) {
    const step=Math.min(dt,.04);
    for(const obj of this.world.props){
      const data=obj.userData;
      if(!data?.physicsEnabled || data.frozen || data.held || data.ghost) continue;
      if(!(data.velocity instanceof THREE.Vector3)) data.velocity=new THREE.Vector3();
      data.velocity.y-=this.gravity*step;
      obj.position.addScaledVector(data.velocity,step);
      if(obj.position.y<=0){obj.position.y=0;data.velocity.y=Math.max(0,-data.velocity.y*.14);data.velocity.x*=.84;data.velocity.z*=.84;if(Math.abs(data.velocity.y)<.22)data.velocity.y=0;}
      // Простая защита от застревания пропов внутри стартовой площадки.
      const max=this.world.worldHalf-1;
      obj.position.x=THREE.MathUtils.clamp(obj.position.x,-max,max);
      obj.position.z=THREE.MathUtils.clamp(obj.position.z,-max,max);
    }
  }
  setSettings(settings){this.settings=settings;}
}
