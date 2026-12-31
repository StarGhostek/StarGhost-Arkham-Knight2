// ============================================================
// BATMOBILE - Vehicle physics, driving, combat mode
// ============================================================
import * as THREE from 'three';
import { MathUtils } from '../utils/Helpers.js';

const VehicleStates = {
  PARKED: 'parked',
  DRIVING: 'driving',
  COMBAT: 'combat',
  ENTERING: 'entering',
  EXITING: 'exiting',
};

class Batmobile {
  constructor() {
    this.engine = null;
    this.group = new THREE.Group();
    this.position = new THREE.Vector3(50, 0.5, 50);
    this.velocity = new THREE.Vector3();
    this.rotation = 0;
    this.speed = 0;
    this.maxSpeed = 45;
    this.acceleration = 20;
    this.braking = 30;
    this.turnSpeed = 2.5;
    this.driftFactor = 0;
    this.state = VehicleStates.PARKED;
    this.health = 100;
    this.boostCharge = 100;
    this.isBoosting = false;
    this.bodyParts = {};
    this.wheels = [];
    this.headlights = [];
    this.engineSound = null;
    this.enterTransition = 0;
    this.driverVisible = false;
    this.combatModeActive = false;
    this.turretAngle = 0;
    this.turretPitch = 0;
    this.lastPosition = this.position.clone();
    this.grappleWinch = null;
    this.grappleTarget = null;
    this.isWinching = false;
  }

  init(engine) {
    this.engine = engine;
    this._createVehicle();
    engine.scene.add(this.group);
    this.group.position.copy(this.position);
    
    engine.eventBus.on('tryEnterVehicle', (data) => this._tryEnter(data));
    engine.eventBus.on('exitVehicle', () => this._exit());
  }

  _createVehicle() {
    // Batmobile body - sleek, aggressive design
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x111115, roughness: 0.3, metalness: 0.7,
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a22, roughness: 0.4, metalness: 0.8,
    });
    const detailMat = new THREE.MeshStandardMaterial({
      color: 0x2a2a35, roughness: 0.2, metalness: 0.9,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a15, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.7,
    });
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0xccddff, emissiveIntensity: 2,
    });
    const tailLightMat = new THREE.MeshStandardMaterial({
      color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 1.5,
    });

    // Main body - lower
    const bodyLower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 5.5), bodyMat);
    bodyLower.position.y = 0.5;
    bodyLower.castShadow = true;
    this.group.add(bodyLower);
    this.bodyParts.bodyLower = bodyLower;

    // Main body - upper (tapered)
    const bodyUpper = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 4.0), armorMat);
    bodyUpper.position.y = 1.0;
    bodyUpper.position.z = -0.3;
    bodyUpper.castShadow = true;
    this.group.add(bodyUpper);

    // Cockpit/canopy
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 1.8), glassMat);
    canopy.position.set(0, 1.3, -0.5);
    this.group.add(canopy);

    // Front nose
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 1.5), bodyMat);
    nose.position.set(0, 0.6, 2.5);
    nose.castShadow = true;
    this.group.add(nose);

    // Front splitter
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.1, 0.8), detailMat);
    splitter.position.set(0, 0.2, 2.8);
    this.group.add(splitter);

    // Rear section
    const rear = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.8, 1.0), armorMat);
    rear.position.set(0, 0.7, -2.5);
    this.group.add(rear);

    // Rear diffuser
    const diffuser = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.3, 0.5), detailMat);
    diffuser.position.set(0, 0.2, -2.8);
    this.group.add(diffuser);

    // Side fins/aero
    for (const side of [-1, 1]) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 2.0), detailMat);
      fin.position.set(side * 1.15, 0.9, -0.5);
      this.group.add(fin);
      
      // Side armor panels
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 3.5), armorMat);
      panel.position.set(side * 1.1, 0.6, 0);
      this.group.add(panel);
    }

    // Wheels
    const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6, metalness: 0.3 });
    const rimGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.32, 8);
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x333340, roughness: 0.2, metalness: 0.9 });

    const wheelPositions = [
      { x: -1.1, z: 1.8 }, { x: 1.1, z: 1.8 },
      { x: -1.1, z: -1.8 }, { x: 1.1, z: -1.8 },
    ];

    for (const wp of wheelPositions) {
      const wheel = new THREE.Mesh(wheelGeo, wheelMat);
      wheel.position.set(wp.x, 0.35, wp.z);
      wheel.rotation.z = Math.PI / 2;
      wheel.castShadow = true;
      this.group.add(wheel);

      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.position.set(wp.x, 0.35, wp.z);
      rim.rotation.z = Math.PI / 2;
      this.group.add(rim);

      this.wheels.push({ mesh: wheel, rim, position: wp });
    }

    // Headlights
    for (const side of [-1, 1]) {
      const hlGeo = new THREE.BoxGeometry(0.3, 0.1, 0.05);
      const hl = new THREE.Mesh(hlGeo, lightMat);
      hl.position.set(side * 0.6, 0.6, 3.26);
      this.group.add(hl);
      
      const hlLight = new THREE.SpotLight(0xccddff, 2, 50, Math.PI / 6, 0.5);
      hlLight.position.set(side * 0.6, 0.6, 3.3);
      hlLight.target.position.set(side * 0.3, 0, 10);
      this.group.add(hlLight);
      this.group.add(hlLight.target);
      this.headlights.push(hlLight);
    }

    // Tail lights
    for (const side of [-1, 1]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.05), tailLightMat);
      tl.position.set(side * 0.5, 0.8, -2.95);
      this.group.add(tl);
    }

    // Turret (combat mode)
    this.turretBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.25, 0.2, 8),
      detailMat
    );
    this.turretBase.position.set(0, 1.3, -1.5);
    this.turretBase.visible = false;
    this.group.add(this.turretBase);

    this.turretBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.8, 6),
      detailMat
    );
    this.turretBarrel.position.set(0, 1.4, -1.1);
    this.turretBarrel.rotation.x = Math.PI / 2;
    this.turretBarrel.visible = false;
    this.group.add(this.turretBarrel);

    // Exhaust pipes
    for (const side of [-0.4, 0.4]) {
      const exhaust = new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.12, 0.3, 8),
        detailMat
      );
      exhaust.position.set(side, 0.4, -3.0);
      exhaust.rotation.x = Math.PI / 2;
      this.group.add(exhaust);
    }

    // Bat emblem on hood
    const emblem = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.01, 0.2),
      new THREE.MeshStandardMaterial({ color: 0x222230, metalness: 0.9, roughness: 0.1 })
    );
    emblem.position.set(0, 0.81, 1.5);
    this.group.add(emblem);
  }

  _tryEnter(data) {
    if (this.state !== VehicleStates.PARKED) return;
    const dist = data.position.distanceTo(this.position);
    if (dist < 5) {
      this.state = VehicleStates.ENTERING;
      this.enterTransition = 0;
      this.engine.eventBus.emit('enteredVehicle');
    }
  }

  _exit() {
    this.state = VehicleStates.EXITING;
    this.enterTransition = 0;
    this.engine.eventBus.emit('exitedVehicle');
    
    // Reset camera target back to batman
    const batman = this.engine.systems.find(s => s.constructor.name === 'Batman');
    const camera = this.engine.systems.find(s => s.constructor.name === 'ThirdPersonCamera');
    if (batman && camera) {
      camera.setTarget(batman.group);
    }
  }

  update(dt, time) {
    const input = this.engine.input;
    const batman = this.engine.systems.find(s => s.constructor.name === 'Batman');
    const city = this.engine.systems.find(s => s.constructor.name === 'CityGenerator');
    const camera = this.engine.systems.find(s => s.constructor.name === 'ThirdPersonCamera');

    switch (this.state) {
      case VehicleStates.PARKED:
        // Idle animation - headlights flicker
        break;

      case VehicleStates.ENTERING:
        this.enterTransition += dt * 2;
        if (this.enterTransition >= 1) {
          this.state = VehicleStates.DRIVING;
          if (batman) {
            batman.inVehicle = true;
            batman.currentVehicle = this;
            batman.group.visible = false;
          }
          if (camera) {
            camera.distance = 15;
            camera.height = 4;
          }
        }
        // Move batman to car
        if (batman) {
          batman.position.lerp(this.position, this.enterTransition);
        }
        break;

      case VehicleStates.EXITING:
        this.enterTransition += dt * 2;
        if (this.enterTransition >= 1) {
          this.state = VehicleStates.PARKED;
          this.speed = 0;
          if (batman) {
            batman.inVehicle = false;
            batman.currentVehicle = null;
            batman.group.visible = true;
            batman.position.copy(this.position).add(new THREE.Vector3(2.5, 0, 0));
          }
          if (camera) {
            camera.distance = 12;
            camera.height = 5;
          }
        }
        break;

      case VehicleStates.DRIVING:
        this._handleDriving(dt, input, city);
        break;

      case VehicleStates.COMBAT:
        this._handleCombatMode(dt, input);
        break;
    }

    // Toggle combat mode
    if (this.state === VehicleStates.DRIVING && input.isKeyPressed('KeyC')) {
      this.state = VehicleStates.COMBAT;
      this.combatModeActive = true;
      this.turretBase.visible = true;
      this.turretBarrel.visible = true;
    } else if (this.state === VehicleStates.COMBAT && input.isKeyPressed('KeyC')) {
      this.state = VehicleStates.DRIVING;
      this.combatModeActive = false;
      this.turretBase.visible = false;
      this.turretBarrel.visible = false;
    }

    // Exit vehicle
    if ((this.state === VehicleStates.DRIVING || this.state === VehicleStates.COMBAT) && input.isKeyPressed('KeyV')) {
      if (Math.abs(this.speed) < 5) {
        this._exit();
      }
    }

    // Update position
    if (this.state === VehicleStates.DRIVING || this.state === VehicleStates.COMBAT) {
      this.lastPosition.copy(this.position);
      
      const moveDir = new THREE.Vector3(
        Math.sin(this.rotation) * this.speed * dt,
        0,
        Math.cos(this.rotation) * this.speed * dt
      );
      this.position.add(moveDir);
      
      // Building collision
      if (city) {
        city.resolveCollision(this.position, this.velocity, 2);
      }

      // World bounds
      this.position.x = MathUtils.clamp(this.position.x, -400, 400);
      this.position.z = MathUtils.clamp(this.position.z, -400, 400);
    }

    // Apply transforms
    this.group.position.copy(this.position);
    this.group.rotation.y = this.rotation;

    // Wheel rotation
    if (this.state === VehicleStates.DRIVING || this.state === VehicleStates.COMBAT) {
      const wheelRot = this.speed * dt * 2;
      for (const wheel of this.wheels) {
        wheel.mesh.rotation.x += wheelRot;
        wheel.rim.rotation.x += wheelRot;
      }
    }

    // Update camera target
    if (batman && batman.inVehicle && camera) {
      camera.setTarget(this.group);
    }

    // Boost regen
    if (!this.isBoosting && this.boostCharge < 100) {
      this.boostCharge = Math.min(100, this.boostCharge + 10 * dt);
    }
  }

  _handleDriving(dt, input, city) {
    const movement = input.getMovementVector();
    
    // Acceleration
    if (movement.forward > 0) {
      const boostMult = this.isBoosting ? 1.5 : 1.0;
      this.speed += this.acceleration * boostMult * dt;
    } else if (movement.forward < 0) {
      this.speed -= this.braking * dt;
    } else {
      // Natural deceleration
      this.speed *= (1 - 2 * dt);
    }

    // Boost
    if (input.isKeyDown('ShiftLeft') && this.boostCharge > 0) {
      this.isBoosting = true;
      this.boostCharge = Math.max(0, this.boostCharge - 30 * dt);
    } else {
      this.isBoosting = false;
    }

    this.speed = MathUtils.clamp(this.speed, -this.maxSpeed * 0.3, this.maxSpeed * (this.isBoosting ? 1.5 : 1.0));

    // Steering
    if (Math.abs(this.speed) > 0.5) {
      const turnMult = Math.min(1, Math.abs(this.speed) / 10);
      this.rotation -= movement.right * this.turnSpeed * turnMult * dt * Math.sign(this.speed);
    }

    // Drift
    if (Math.abs(movement.right) > 0 && Math.abs(this.speed) > 15) {
      this.driftFactor = MathUtils.lerp(this.driftFactor, 0.3, dt * 2);
    } else {
      this.driftFactor = MathUtils.lerp(this.driftFactor, 0, dt * 3);
    }

    // Tilt when turning
    const tiltAmount = -movement.right * Math.min(0.05, Math.abs(this.speed) * 0.002);
    this.group.rotation.z = MathUtils.lerp(this.group.rotation.z, tiltAmount, dt * 5);

    // Destructible objects check (simplified - break small props)
    if (Math.abs(this.speed) > 20 && city) {
      // Would interact with destructible objects here
    }

    this.engine.eventBus.emit('vehicleUpdate', {
      speed: Math.abs(this.speed),
      maxSpeed: this.maxSpeed,
      health: this.health,
      boost: this.boostCharge,
    });
  }

  _handleCombatMode(dt, input) {
    // In combat mode, can still drive but slower, turret active
    this._handleDriving(dt, input, null);
    this.speed = Math.min(this.speed, this.maxSpeed * 0.5);

    // Turret aiming with mouse
    const mouseDelta = input.getMouseDelta();
    this.turretAngle -= mouseDelta.dx;
    this.turretPitch = MathUtils.clamp(this.turretPitch - mouseDelta.dy, -0.5, 0.3);
    
    this.turretBase.rotation.y = this.turretAngle;
    this.turretBarrel.rotation.y = this.turretAngle;
    this.turretBarrel.rotation.x = Math.PI / 2 + this.turretPitch;

    // Fire turret
    if (input.isMouseDown(0)) {
      this._fireTurret();
    }
  }

  _fireTurret() {
    if (!this._turretCooldown || this._turretCooldown <= 0) {
      this._turretCooldown = 0.2;
      
      // Create projectile
      const dir = new THREE.Vector3(
        Math.sin(this.rotation + this.turretAngle),
        this.turretPitch,
        Math.cos(this.rotation + this.turretAngle)
      ).normalize();

      const projectileGeo = new THREE.SphereGeometry(0.15);
      const projectileMat = new THREE.MeshBasicMaterial({ color: 0x00aaff });
      const projectile = new THREE.Mesh(projectileGeo, projectileMat);
      projectile.position.copy(this.position).add(new THREE.Vector3(0, 1.5, 0));
      this.engine.scene.add(projectile);

      // Store for update
      if (!this.projectiles) this.projectiles = [];
      this.projectiles.push({
        mesh: projectile,
        velocity: dir.multiplyScalar(80),
        lifetime: 3,
      });

      // Muzzle flash
      this.engine.eventBus.emit('screenShake', { intensity: 0.05 });

      // Hit detection against enemies
      const combat = this.engine.systems.find(s => s.constructor.name === 'CombatSystem');
      if (combat) {
        for (const enemy of combat.getActiveEnemies()) {
          const dist = enemy.position.distanceTo(projectile.position);
          if (dist < 5) {
            // Simple: check if enemy is in firing direction
            const toEnemy = enemy.position.clone().sub(projectile.position).normalize();
            if (dir.dot(toEnemy) > 0.7) {
              enemy.takeDamage(30, dir);
            }
          }
        }
      }
    } else {
      this._turretCooldown -= 0.016;
    }

    // Update projectiles
    if (this.projectiles) {
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.lifetime -= 0.016;
        p.mesh.position.add(p.velocity.clone().multiplyScalar(0.016));
        if (p.lifetime <= 0) {
          this.engine.scene.remove(p.mesh);
          this.projectiles.splice(i, 1);
        }
      }
    }
  }

  getPosition() { return this.position.clone(); }
}

export { Batmobile, VehicleStates };
