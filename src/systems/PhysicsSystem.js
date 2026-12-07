import * as THREE from 'three';

// Lightweight arcade rigid-body approximation. It is deliberately game-like, not a real-world solver.
export class PhysicsSystem {
  constructor(world,settings){this.world=world;this.settings=settings;this.gravity=9.81;this.maxObjectsPerStep=180;}
  update(dt){
    const step=Math.min(Math.max(dt,0),.035);if(step<=0)return;
    const props=this.world.props;
    const dynamic=props.filter(o=>{const d=o.userData;return d?.physicsEnabled&&!d.frozen&&!d.held&&!d.ghost&&!d.sleeping;});
    for(const obj of dynamic){
      const d=obj.userData;
      if(!(d.velocity instanceof THREE.Vector3))d.velocity=new THREE.Vector3();
      if(!(d.angularVelocity instanceof THREE.Vector3))d.angularVelocity=new THREE.Vector3();
      const mass=THREE.MathUtils.clamp(Number(d.mass)||10,.2,500);
      // Keep imported props visually rigid: the lightweight solver may rotate bodies,
      // but never distorts their vertex data or allows unbounded angular spin.
      d.angularVelocity.x=THREE.MathUtils.clamp(d.angularVelocity.x,-3.4,3.4);
      d.angularVelocity.y=THREE.MathUtils.clamp(d.angularVelocity.y,-4.2,4.2);
      d.angularVelocity.z=THREE.MathUtils.clamp(d.angularVelocity.z,-3.4,3.4);
      obj.updateMatrixWorld(true);
      const previousBox=new THREE.Box3().setFromObject(obj);
      const previousBottom=previousBox.min.y,previousTop=previousBox.max.y;
      d.velocity.y-=this.gravity*step;
      obj.position.addScaledVector(d.velocity,step);
      obj.rotation.x=THREE.MathUtils.clamp(obj.rotation.x+d.angularVelocity.x*step,-Math.PI*.48,Math.PI*.48);
      obj.rotation.y+=d.angularVelocity.y*step;
      obj.rotation.z=THREE.MathUtils.clamp(obj.rotation.z+d.angularVelocity.z*step,-Math.PI*.48,Math.PI*.48);
      obj.updateMatrixWorld(true);
      let box=new THREE.Box3().setFromObject(obj),grounded=false;
      if(box.min.y<0){
        obj.position.y-=box.min.y;obj.updateMatrixWorld(true);box.setFromObject(obj);grounded=true;
        if(d.velocity.y<-.55)d.velocity.y=-d.velocity.y*THREE.MathUtils.clamp(1.25/mass,.025,.16);else d.velocity.y=0;
        d.velocity.x*=Math.exp(-5.2*step);d.velocity.z*=Math.exp(-5.2*step);d.angularVelocity.multiplyScalar(Math.exp(-2.1*step));
      }
      const half=this.world.worldHalf;
      if(box.min.x < -half){obj.position.x+=-half-box.min.x;d.velocity.x=Math.max(0,d.velocity.x)*.12;}
      if(box.max.x > half){obj.position.x-=box.max.x-half;d.velocity.x=Math.min(0,d.velocity.x)*.12;}
      if(box.min.z < -half){obj.position.z+=-half-box.min.z;d.velocity.z=Math.max(0,d.velocity.z)*.12;}
      if(box.max.z > half){obj.position.z-=box.max.z-half;d.velocity.z=Math.min(0,d.velocity.z)*.12;}
      obj.updateMatrixWorld(true);box.setFromObject(obj);
      let contacts=0;
      for(const other of props){
        if(other===obj||contacts>=this.maxObjectsPerStep)continue;
        const od=other.userData;if(!od||od.ghost||od.held)continue;
        if(Math.abs(obj.position.x-other.position.x)>10||Math.abs(obj.position.z-other.position.z)>10)continue;
        other.updateMatrixWorld(true);const ob=new THREE.Box3().setFromObject(other);
        const horizontalOverlap=box.max.x>ob.min.x&&box.min.x<ob.max.x&&box.max.z>ob.min.z&&box.min.z<ob.max.z;
        // Swept top collision: a fast-falling prop must not tunnel through a thin board or table.
        if(horizontalOverlap&&d.velocity.y>0&&previousTop<=ob.min.y+.025&&box.max.y>ob.min.y){
          obj.position.y-=box.max.y-ob.min.y+.003;obj.updateMatrixWorld(true);box.setFromObject(obj);
          const impact=Math.abs(d.velocity.y);d.velocity.y=-Math.min(.8,impact*.08);
          d.velocity.x*=.88;d.velocity.z*=.88;d.angularVelocity.multiplyScalar(.9);
          contacts++;continue;
        }
        if(horizontalOverlap&&d.velocity.y<0&&previousBottom>=ob.max.y-.025&&box.min.y<ob.max.y&&box.max.y>ob.min.y){
          obj.position.y+=ob.max.y-box.min.y+.003;obj.updateMatrixWorld(true);box.setFromObject(obj);grounded=true;
          const impact=Math.abs(d.velocity.y);d.velocity.y=impact>4?Math.min(1.05,impact*.035):0;
          d.velocity.x*=.82;d.velocity.z*=.82;d.angularVelocity.multiplyScalar(.84);
          if(od.physicsEnabled&&!od.frozen&&!od.held){od.velocity ||= new THREE.Vector3();od.angularVelocity ||= new THREE.Vector3();od.sleeping=false;od.velocity.y-=Math.min(1.2,impact*.05);}
          contacts++;continue;
        }
        if(!box.intersectsBox(ob))continue;contacts++;
        const px=Math.min(box.max.x-ob.min.x,ob.max.x-box.min.x);
        const py=Math.min(box.max.y-ob.min.y,ob.max.y-box.min.y);
        const pz=Math.min(box.max.z-ob.min.z,ob.max.z-box.min.z);
        const movingOther=!!od.physicsEnabled&&!od.frozen&&!od.held;
        if(py<=px&&py<=pz&&obj.position.y>=other.position.y){
          obj.position.y+=py+.003;grounded=true;
          if(d.velocity.y < -1.1)d.velocity.y=-d.velocity.y*THREE.MathUtils.clamp(1.0/mass,.02,.13);else d.velocity.y=0;
          d.velocity.x*=.8;d.velocity.z*=.8;d.angularVelocity.multiplyScalar(.86);
          if(movingOther){od.velocity ||= new THREE.Vector3();od.angularVelocity ||= new THREE.Vector3();od.sleeping=false;od.velocity.y-=Math.min(1.8,Math.abs(d.velocity.y)*.15);}
        }else{
          const axis=px<=pz?'x':'z';
          const dir=Math.sign(obj.position[axis]-other.position[axis])||1;
          const penetration=axis==='x'?px:pz;
          obj.position[axis]+=dir*(penetration+.003);
          if(d.velocity[axis]*dir<0){const restitution=THREE.MathUtils.clamp(2.6/mass,.035,.25);d.velocity[axis]=-d.velocity[axis]*restitution;}
          const tangent=axis==='x'?'z':'x';
          const spin=Math.min(2.6,Math.abs(d.velocity[axis])*.22);
          d.angularVelocity[axis==='x'?'z':'x']+=dir*spin*(axis==='x'?(obj.position.z>=other.position.z?1:-1):(obj.position.x>=other.position.x?-1:1));
          if(movingOther){
            od.velocity ||= new THREE.Vector3();od.angularVelocity ||= new THREE.Vector3();od.sleeping=false;
            const otherMass=Math.max(.2,Number(od.mass)||10);
            const impulse=Math.min(5,Math.abs(d.velocity[axis])*(mass/(mass+otherMass)));
            od.velocity[axis]-=dir*impulse*.48;
            od.angularVelocity[axis==='x'?'z':'x']-=dir*impulse*.11;
          }
        }
        obj.updateMatrixWorld(true);box.setFromObject(obj);
      }
      d.velocity.x*=Math.exp(-1.55*step);d.velocity.z*=Math.exp(-1.55*step);d.velocity.y*=Math.exp(-.025*step);
      d.angularVelocity.multiplyScalar(Math.exp(-1.12*step));
      if(Math.abs(d.velocity.x)<.025)d.velocity.x=0;if(Math.abs(d.velocity.y)<.045)d.velocity.y=0;if(Math.abs(d.velocity.z)<.025)d.velocity.z=0;
      if(d.angularVelocity.length()<.035)d.angularVelocity.set(0,0,0);
      if(grounded&&d.velocity.lengthSq()<.012&&d.angularVelocity.lengthSq()<.003){d.velocity.set(0,0,0);d.angularVelocity.set(0,0,0);d.sleeping=true;}
      if(!Number.isFinite(obj.position.x+obj.position.y+obj.position.z)||obj.position.y < -20){
        obj.updateMatrixWorld(true);const resetBox=new THREE.Box3().setFromObject(obj);obj.position.y-=resetBox.min.y;d.velocity.set(0,0,0);d.angularVelocity.set(0,0,0);d.sleeping=true;
      }
      obj.updateMatrixWorld(true);
    }
  }
  setSettings(settings){this.settings=settings;}
}
