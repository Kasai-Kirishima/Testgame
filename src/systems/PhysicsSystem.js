import * as THREE from 'three';

export class PhysicsSystem {
  constructor(world, settings) {
    this.world = world;
    this.settings = settings;
    this.gravity = 9.8;
  }

  update(dt) {
    const step = Math.min(dt, 0.04);
    const props = this.world.props;

    for (const obj of props) {
      const data = obj.userData;
      if (!data?.physicsEnabled || data.frozen || data.held || data.ghost) continue;
      if (!(data.velocity instanceof THREE.Vector3)) data.velocity = new THREE.Vector3();

      const previousBottom = obj.position.y + (data.bottomOffset || 0);
      data.velocity.y -= this.gravity * step;
      obj.position.addScaledVector(data.velocity, step);

      // A lightweight stacking check: falling props may land on a frozen/static prop.
      let supportTop = 0;
      const bottom = obj.position.y + (data.bottomOffset || 0);
      for (const other of props) {
        if (other === obj) continue;
        const od = other.userData;
        if (!od || od.ghost || od.held) continue;
        const overlapsXZ = Math.abs(obj.position.x - other.position.x) < (data.halfX || 0.5) + (od.halfX || 0.5) - 0.025 &&
          Math.abs(obj.position.z - other.position.z) < (data.halfZ || 0.5) + (od.halfZ || 0.5) - 0.025;
        if (!overlapsXZ) continue;
        const top = other.position.y + (od.bottomOffset || 0) + (od.height || 1);
        if (previousBottom >= top - 0.12 && bottom <= top + 0.08) supportTop = Math.max(supportTop, top);
      }

      if (bottom <= supportTop + 0.015) {
        obj.position.y = supportTop - (data.bottomOffset || 0);
        const restitution = THREE.MathUtils.clamp(2.2 / Math.max(2, data.mass || 10), 0.035, 0.18);
        data.velocity.y = Math.abs(data.velocity.y) > 1.3 ? Math.abs(data.velocity.y) * restitution : 0;
        data.velocity.x *= 0.72;
        data.velocity.z *= 0.72;
      }
      if (Math.abs(data.velocity.y) < 0.12 && obj.position.y <= supportTop + 0.02) data.velocity.y = 0;

      const maxX = this.world.worldHalf - (data.halfX || 0.5) - 0.2;
      const maxZ = this.world.worldHalf - (data.halfZ || 0.5) - 0.2;
      obj.position.x = THREE.MathUtils.clamp(obj.position.x, -maxX, maxX);
      obj.position.z = THREE.MathUtils.clamp(obj.position.z, -maxZ, maxZ);
      data.velocity.x *= Math.exp(-2.4*step);
      data.velocity.z *= Math.exp(-2.4*step);
      if(Math.abs(data.velocity.x)<.025)data.velocity.x=0;
      if(Math.abs(data.velocity.z)<.025)data.velocity.z=0;
      if (!Number.isFinite(obj.position.y) || obj.position.y < -20) {
        obj.position.y = -(data.bottomOffset || 0);
        data.velocity.set(0, 0, 0);
      }
      obj.updateMatrixWorld(true);
    }
  }

  setSettings(settings) { this.settings = settings; }
}
