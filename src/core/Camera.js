// ============================================================
// THIRD-PERSON CAMERA - Follows player with smooth interpolation
// ============================================================
import * as THREE from 'three';
import { MathUtils } from '../utils/Helpers.js';

class ThirdPersonCamera {
  constructor() {
    this.camera = null;
    this.engine = null;
    this.target = null;
    this.distance = 12;
    this.height = 5;
    this.minDistance = 4;
    this.maxDistance = 25;
    this.yaw = 0;
    this.pitch = 0.3;
    this.minPitch = -0.5;
    this.maxPitch = 1.2;
    this.smoothSpeed = 8;
    this.currentPosition = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();
    this.offset = new THREE.Vector3(0, 2, 0);
    this.collisionRaycaster = new THREE.Raycaster();
    this.inCollision = false;
    this.shakeIntensity = 0;
    this.shakeDecay = 5;
  }

  init(engine) {
    this.engine = engine;
    this.camera = engine.camera;
    this.currentPosition.copy(this.camera.position);
  }

  setTarget(target) {
    this.target = target;
  }

  shake(intensity) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  update(dt) {
    if (!this.target) return;
    const input = this.engine.input;
    
    if (input.isLocked) {
      const mouseDelta = input.getMouseDelta();
      this.yaw -= mouseDelta.dx;
      this.pitch += mouseDelta.dy;
      this.pitch = MathUtils.clamp(this.pitch, this.minPitch, this.maxPitch);
    }

    // Zoom
    if (input.mouse.scrollDelta) {
      this.distance += input.mouse.scrollDelta * 0.01;
      this.distance = MathUtils.clamp(this.distance, this.minDistance, this.maxDistance);
    }

    // Calculate desired camera position
    const targetPos = this.target.position.clone().add(this.offset);
    const sinPitch = Math.sin(this.pitch);
    const cosPitch = Math.cos(this.pitch);
    const sinYaw = Math.sin(this.yaw);
    const cosYaw = Math.cos(this.yaw);

    let effectiveDistance = this.distance;
    const desiredDir = new THREE.Vector3(
      cosPitch * sinYaw,
      sinPitch,
      cosPitch * cosYaw
    );

    // Camera collision raycast - check if something is between target and camera
    const camRay = new THREE.Raycaster(targetPos, desiredDir.clone().negate());
    camRay.far = this.distance;
    
    try {
      const city = this.engine.systems.find(s => s.constructor && s.constructor.name === 'CityGenerator');
      if (city && city.colliders) {
        for (const c of city.colliders) {
          if (c.type === 'prop') continue; // Skip small props
          // Simple AABB vs ray check
          const box = new THREE.Box3(c.min.clone(), c.max.clone());
          const ray = new THREE.Ray(targetPos, desiredDir.clone().negate());
          const hitPoint = new THREE.Vector3();
          if (ray.intersectBox(box, hitPoint)) {
            const hitDist = targetPos.distanceTo(hitPoint);
            if (hitDist < effectiveDistance) {
              effectiveDistance = Math.max(this.minDistance, hitDist - 1);
            }
          }
        }
      }
    } catch(e) {
      // Silently continue if collision check fails
    }

    const desiredPos = new THREE.Vector3(
      targetPos.x + effectiveDistance * desiredDir.x,
      targetPos.y + effectiveDistance * desiredDir.y + this.height * 0.5,
      targetPos.z + effectiveDistance * desiredDir.z
    );

    const smoothFactor = 1 - Math.exp(-this.smoothSpeed * dt);
    this.currentPosition.lerp(desiredPos, smoothFactor);
    
    // Camera shake
    if (this.shakeIntensity > 0) {
      this.currentPosition.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.currentPosition.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity = Math.max(0, this.shakeIntensity - this.shakeDecay * dt);
    }

    this.camera.position.copy(this.currentPosition);
    
    const lookAtTarget = targetPos.clone();
    this.currentLookAt.lerp(lookAtTarget, smoothFactor);
    this.camera.lookAt(this.currentLookAt);
  }
}

export { ThirdPersonCamera };
