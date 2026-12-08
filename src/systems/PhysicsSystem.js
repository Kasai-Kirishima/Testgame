import * as THREE from 'three';

// Fixed-step arcade prop physics with a spatial hash broadphase.
// This keeps collision work local as worlds grow toward future online sessions.
export class PhysicsSystem {
  constructor(world,settings){this.world=world;this.settings=settings;this.gravity=9.81;this.mobile=matchMedia('(pointer: coarse)').matches;this.maxObjectsPerStep=this.mobile?80:120;this.stepSize=this.mobile?1/60:1/90;this.maxSubsteps=this.mobile?8:12;this.accumulator=0;this.cellSize=6;this.scanTimer=.016;this.hasAwakeDynamic=false;this.boxPool=[];}
  update(dt){
    const frameDt=Math.min(Math.max(dt,0),.12);
    this.scanTimer+=frameDt;
    if(this.scanTimer>=.016){
      this.scanTimer=0;
      this.hasAwakeDynamic=this.world.props.some(o=>{const d=o.userData;return d?.physicsEnabled&&!d.frozen&&!d.held&&!d.ghost&&!d.sleeping;});
    }
    if(!this.hasAwakeDynamic){this.accumulator=0;return;}
    this.accumulator=Math.min(this.accumulator+frameDt,.20);
    let steps=0;
    while(this.accumulator>=this.stepSize&&steps<this.maxSubsteps){this.step(this.stepSize);this.accumulator-=this.stepSize;steps++;}
    // Keep only a small remainder when a tab resumes after a long stall. Rendering
    // remains requestAnimationFrame-driven and is not capped by this physics clock.
    if(steps===this.maxSubsteps)this.accumulator=Math.min(this.accumulator,this.stepSize*.5);
  }
  step(step){
    const props=this.world.props;
    const dynamic=props.filter(o=>{const d=o.userData;return d?.physicsEnabled&&!d.frozen&&!d.held&&!d.ghost&&!d.sleeping;});
    if(!dynamic.length)return;
    const boxes=new Map(),grid=new Map();
    const cell=(v)=>Math.floor(v/this.cellSize),key=(x,z)=>`${x},${z}`;
    // Reuse Box3 instances per physics step and cache each object's bounds/matrix.
    // Static props therefore avoid both mesh traversal and per-frame Box3 allocations.
    let poolIndex=0;
    for(const obj of props){
      const d=obj.userData;if(!d||d.ghost||d.held)continue;
      obj.updateMatrixWorld(true);
      const matrix=obj.matrixWorld.elements;
      if(!d._physicsMatrix||d._physicsMatrix.length!==16)d._physicsMatrix=new Float32Array(16);
      if(!d._physicsBox)d._physicsBox=new THREE.Box3();
      let changed=false;
      for(let mi=0;mi<16;mi++){if(Math.abs(matrix[mi]-d._physicsMatrix[mi])>1e-6){changed=true;break;}}
      const box=this.boxPool[poolIndex]||(this.boxPool[poolIndex]=new THREE.Box3());poolIndex++;
      if(changed||d._physicsBox.isEmpty()){
        box.setFromObject(obj);d._physicsBox.copy(box);
        for(let mi=0;mi<16;mi++)d._physicsMatrix[mi]=matrix[mi];
      }else box.copy(d._physicsBox);
      boxes.set(obj,box);
      const minX=cell(box.min.x),maxX=cell(box.max.x),minZ=cell(box.min.z),maxZ=cell(box.max.z);
      for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++){const k=key(x,z);let bucket=grid.get(k);if(!bucket)grid.set(k,bucket=[]);bucket.push(obj);}
    }
    for(const obj of dynamic){
      const d=obj.userData;let box=boxes.get(obj);if(!box)continue;
      if(!(d.velocity instanceof THREE.Vector3))d.velocity=new THREE.Vector3();
      if(!(d.angularVelocity instanceof THREE.Vector3))d.angularVelocity=new THREE.Vector3();
      const mass=THREE.MathUtils.clamp(Number(d.mass)||10,.2,500);
      d.angularVelocity.x=THREE.MathUtils.clamp(d.angularVelocity.x,-3.4,3.4);
      d.angularVelocity.y=THREE.MathUtils.clamp(d.angularVelocity.y,-4.2,4.2);
      d.angularVelocity.z=THREE.MathUtils.clamp(d.angularVelocity.z,-3.4,3.4);
      const previousBottom=box.min.y,previousTop=box.max.y;
      d.velocity.y-=this.gravity*step;obj.position.addScaledVector(d.velocity,step);
      // Rotation is deliberately unrestricted so long walls and panels can be tipped fully over.
      obj.rotation.x+=d.angularVelocity.x*step;
      obj.rotation.y+=d.angularVelocity.y*step;
      obj.rotation.z+=d.angularVelocity.z*step;
      obj.updateMatrixWorld(true);box.setFromObject(obj);let grounded=false;
      if(box.min.y<0&&!d.allowUnderGround){obj.position.y-=box.min.y;obj.updateMatrixWorld(true);box.setFromObject(obj);grounded=true;if(d.velocity.y<-.7)d.velocity.y=-d.velocity.y*THREE.MathUtils.clamp(1.45/mass,.025,.18);else d.velocity.y=0;d.velocity.x*=Math.exp(-3.8*step);d.velocity.z*=Math.exp(-3.8*step);d.angularVelocity.multiplyScalar(Math.exp(-.48*step));}
      const half=this.world.worldHalf;
      if(box.min.x < -half){obj.position.x+=-half-box.min.x;d.velocity.x=Math.max(0,d.velocity.x)*.12;}
      if(box.max.x > half){obj.position.x-=box.max.x-half;d.velocity.x=Math.min(0,d.velocity.x)*.12;}
      if(box.min.z < -half){obj.position.z+=-half-box.min.z;d.velocity.z=Math.max(0,d.velocity.z)*.12;}
      if(box.max.z > half){obj.position.z-=box.max.z-half;d.velocity.z=Math.min(0,d.velocity.z)*.12;}
      obj.updateMatrixWorld(true);box.setFromObject(obj);
      const candidates=new Set();
      const minX=cell(box.min.x),maxX=cell(box.max.x),minZ=cell(box.min.z),maxZ=cell(box.max.z);
      for(let x=minX;x<=maxX;x++)for(let z=minZ;z<=maxZ;z++)for(const other of (grid.get(key(x,z))||[]))if(other!==obj)candidates.add(other);
      let contacts=0;
      for(const other of candidates){
        if(contacts>=this.maxObjectsPerStep)break;
        const od=other.userData;if(!od||od.ghost||od.held)continue;
        const ob=boxes.get(other);if(!ob)continue;
        if(!box.intersectsBox(ob))continue;
        const px=Math.min(box.max.x-ob.min.x,ob.max.x-box.min.x),py=Math.min(box.max.y-ob.min.y,ob.max.y-box.min.y),pz=Math.min(box.max.z-ob.min.z,ob.max.z-box.min.z);
        const movingOther=!!od.physicsEnabled&&!od.frozen&&!od.held;
        if(py<=px&&py<=pz&&obj.position.y>=other.position.y){
          obj.position.y+=py+.003;grounded=true;
          if(d.velocity.y < -1.1)d.velocity.y=-d.velocity.y*THREE.MathUtils.clamp(1.0/mass,.02,.13);else d.velocity.y=0;
          d.velocity.x*=.88;d.velocity.z*=.88;d.angularVelocity.multiplyScalar(.94);
          if(movingOther){od.velocity||=new THREE.Vector3();od.angularVelocity||=new THREE.Vector3();od.sleeping=false;od.velocity.y-=Math.min(1.8,Math.abs(d.velocity.y)*.15);}
        }else{
          const axis=px<=pz?'x':'z',dir=Math.sign(obj.position[axis]-other.position[axis])||1,penetration=axis==='x'?px:pz;
          obj.position[axis]+=dir*(penetration+.003);
          if(d.velocity[axis]*dir<0){const restitution=THREE.MathUtils.clamp(2.6/mass,.035,.25);d.velocity[axis]=-d.velocity[axis]*restitution;}
          const spin=Math.min(2.6,Math.abs(d.velocity[axis])*.22);
          d.angularVelocity[axis==='x'?'z':'x']+=dir*spin;
          if(movingOther){od.velocity||=new THREE.Vector3();od.angularVelocity||=new THREE.Vector3();od.sleeping=false;const otherMass=Math.max(.2,Number(od.mass)||10);const impulse=Math.min(5,Math.abs(d.velocity[axis])*(mass/(mass+otherMass)));od.velocity[axis]-=dir*impulse*.48;od.angularVelocity[axis==='x'?'z':'x']-=dir*impulse*.11;}
        }
        contacts++;obj.updateMatrixWorld(true);box.setFromObject(obj);
      }
      d.velocity.x*=Math.exp(-1.05*step);d.velocity.z*=Math.exp(-1.05*step);d.velocity.y*=Math.exp(-.015*step);d.angularVelocity.multiplyScalar(Math.exp(-.34*step));
      if(Math.abs(d.velocity.x)<.012)d.velocity.x=0;if(Math.abs(d.velocity.y)<.018)d.velocity.y=0;if(Math.abs(d.velocity.z)<.012)d.velocity.z=0;
      // Tall, narrow panels should not become perfectly balanced on an edge. Gravity
      // creates a small instability torque while they are tilted and touching ground.
      const w=Math.max(.08,Math.min((d.halfX||.5)*2,(d.halfZ||.5)*2)),h=Math.max(.12,d.height||1);
      const uprightness=Math.abs(Math.cos(obj.rotation.x)*Math.cos(obj.rotation.z));
      if(grounded&&!d.allowUnderGround&&h/w>1.35&&uprightness>.06&&uprightness<.995){
        const lever=THREE.MathUtils.clamp(this.gravity/Math.max(h*.5,.35),.5,7);
        const tx=Math.sin(obj.rotation.x),tz=Math.sin(obj.rotation.z);
        if(Math.abs(tx)>.008)d.angularVelocity.x+=tx*lever*.72*step;
        if(Math.abs(tz)>.008)d.angularVelocity.z+=tz*lever*.72*step;
      }
      if(grounded&&d.velocity.lengthSq()<.0009&&d.angularVelocity.lengthSq()<.0004){d._stableTimer=(d._stableTimer||0)+step;if(d._stableTimer>1.55){d.velocity.set(0,0,0);d.angularVelocity.set(0,0,0);d.sleeping=true;}}else d._stableTimer=0;
      if(!Number.isFinite(obj.position.x+obj.position.y+obj.position.z)||(!d.allowUnderGround&&obj.position.y < -20)){obj.updateMatrixWorld(true);const resetBox=new THREE.Box3().setFromObject(obj);obj.position.y-=resetBox.min.y;d.velocity.set(0,0,0);d.angularVelocity.set(0,0,0);d.sleeping=true;}
      obj.updateMatrixWorld(true);const matrix=obj.matrixWorld.elements;for(let mi=0;mi<16;mi++)d._physicsMatrix[mi]=matrix[mi];d._physicsBox.copy(box);
    }
  }
  setSettings(settings){this.settings=settings;}
}
