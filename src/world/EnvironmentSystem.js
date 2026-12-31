// ============================================================
// ENVIRONMENT SYSTEM - NPCs, traffic, ambient life
// ============================================================
import * as THREE from 'three';
import { MathUtils } from '../utils/Helpers.js';

class EnvironmentSystem {
  constructor() {
    this.engine = null;
    this.pedestrians = [];
    this.trafficVehicles = [];
    this.pedestrianCount = 40;
    this.trafficCount = 15;
    this.events = [];
    this.policeUnits = [];
  }

  init(engine) {
    this.engine = engine;
    this._createPedestrians();
    this._createTraffic();
    this._createPoliceUnits();
    this._createAmbientEffects();
  }

  _createPedestrians() {
    const pedColors = [0x3a3a3a, 0x4a3a2a, 0x2a3a4a, 0x4a4a3a, 0x3a2a3a, 0x5a4a3a];
    
    for (let i = 0; i < this.pedestrianCount; i++) {
      const group = new THREE.Group();
      const color = pedColors[Math.floor(Math.random() * pedColors.length)];
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
      const skinMat = new THREE.MeshStandardMaterial({ color: 0xc4a882, roughness: 0.7 });
      
      // Simple humanoid
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.8, 0.3), mat);
      body.position.y = 1.1;
      body.castShadow = true;
      group.add(body);
      
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), skinMat);
      head.position.y = 1.7;
      group.add(head);
      
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.2), mat);
        leg.position.set(side * 0.12, 0.4, 0);
        group.add(leg);
      }

      // Position randomly on streets
      const x = MathUtils.randomRange(-350, 350);
      const z = MathUtils.randomRange(-350, 350);
      group.position.set(x, 0, z);
      
      this.engine.scene.add(group);
      
      this.pedestrians.push({
        mesh: group,
        position: group.position,
        velocity: new THREE.Vector3(MathUtils.randomRange(-1, 1), 0, MathUtils.randomRange(-1, 1)).normalize().multiplyScalar(MathUtils.randomRange(0.5, 1.5)),
        targetPos: null,
        animTime: Math.random() * 10,
        fleeing: false,
      });
    }
  }

  _createTraffic() {
    const vehicleColors = [0x2a2a3a, 0x3a2a1a, 0x1a2a2a, 0x3a3a1a, 0x4a2a2a, 0x1a1a1a, 0x5a5a5a];
    
    for (let i = 0; i < this.trafficCount; i++) {
      const group = new THREE.Group();
      const color = vehicleColors[Math.floor(Math.random() * vehicleColors.length)];
      const bodyMat = new THREE.MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.5 });
      
      // Simple car shape
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 4), bodyMat);
      body.position.y = 0.6;
      body.castShadow = true;
      group.add(body);
      
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2.2), bodyMat);
      roof.position.y = 1.2;
      roof.position.z = -0.3;
      group.add(roof);
      
      // Windows
      const windowMat = new THREE.MeshStandardMaterial({ color: 0x111122, roughness: 0.1, metalness: 0.3 });
      const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.5), windowMat);
      windshield.position.set(0, 1.1, 0.8);
      windshield.rotation.x = -0.3;
      group.add(windshield);
      
      // Headlights
      const hlMat = new THREE.MeshStandardMaterial({ color: 0xffffcc, emissive: 0xffffaa, emissiveIntensity: 0.5 });
      for (const side of [-0.6, 0.6]) {
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.15, 0.05), hlMat);
        hl.position.set(side, 0.5, 2.03);
        group.add(hl);
      }
      
      // Taillights
      const tlMat = new THREE.MeshStandardMaterial({ color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 0.3 });
      for (const side of [-0.6, 0.6]) {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.1, 0.05), tlMat);
        tl.position.set(side, 0.5, -2.03);
        group.add(tl);
      }

      // Position on roads
      const roadIndex = Math.floor(Math.random() * 6);
      let x, z, angle;
      switch (roadIndex) {
        case 0: x = MathUtils.randomRange(-300, 300); z = MathUtils.randomRange(-3, 3); angle = 0; break;
        case 1: x = MathUtils.randomRange(-3, 3); z = MathUtils.randomRange(-300, 300); angle = Math.PI / 2; break;
        default:
          const bx = MathUtils.randomInt(-5, 5);
          const bz = MathUtils.randomInt(-5, 5);
          const blockSize = 72;
          if (Math.random() > 0.5) {
            x = bx * blockSize + MathUtils.randomRange(-3, 3);
            z = MathUtils.randomRange(-300, 300);
            angle = Math.PI / 2;
          } else {
            x = MathUtils.randomRange(-300, 300);
            z = bz * blockSize + MathUtils.randomRange(-3, 3);
            angle = 0;
          }
      }
      
      group.position.set(x, 0, z);
      group.rotation.y = angle;
      this.engine.scene.add(group);
      
      const speed = MathUtils.randomRange(3, 8);
      const direction = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle)).multiplyScalar(speed * (Math.random() > 0.5 ? 1 : -1));
      
      this.trafficVehicles.push({
        mesh: group,
        position: group.position,
        direction,
        speed,
        angle,
      });
    }
  }

  _createPoliceUnits() {
    for (let i = 0; i < 3; i++) {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1a1a3a, roughness: 0.4, metalness: 0.5 });
      
      // Police car
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.8, 4.2), bodyMat);
      body.position.y = 0.6;
      body.castShadow = true;
      group.add(body);
      
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 2.2), bodyMat);
      roof.position.y = 1.2;
      group.add(roof);
      
      // Light bar
      const lightBar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.15, 0.3), new THREE.MeshStandardMaterial({
        color: 0x0044ff, emissive: 0x0044ff, emissiveIntensity: 1,
      }));
      lightBar.position.y = 1.55;
      group.add(lightBar);

      const x = MathUtils.randomRange(-200, 200);
      const z = MathUtils.randomRange(-200, 200);
      group.position.set(x, 0, z);
      this.engine.scene.add(group);
      
      this.policeUnits.push({
        mesh: group,
        position: group.position,
        speed: MathUtils.randomRange(2, 5),
        lightBar,
        lightTimer: Math.random() * 10,
        patrolTarget: new THREE.Vector3(MathUtils.randomRange(-200, 200), 0, MathUtils.randomRange(-200, 200)),
      });
    }
  }

  _createAmbientEffects() {
    // Steam vents
    this.steamVents = [];
    for (let i = 0; i < 8; i++) {
      const ventGeo = new THREE.BoxGeometry(0.8, 0.1, 0.8);
      const ventMat = new THREE.MeshStandardMaterial({ color: 0x333333, metalness: 0.8 });
      const vent = new THREE.Mesh(ventGeo, ventMat);
      vent.position.set(
        MathUtils.randomRange(-200, 200),
        0.05,
        MathUtils.randomRange(-200, 200)
      );
      this.engine.scene.add(vent);
      this.steamVents.push({
        mesh: vent,
        particles: [],
        timer: Math.random() * 5,
      });
    }

    // Trash/debris scattered
    const debrisGeo = new THREE.BoxGeometry(0.3, 0.1, 0.3);
    const debrisMat = new THREE.MeshStandardMaterial({ color: 0x2a2a1a, roughness: 0.9 });
    for (let i = 0; i < 50; i++) {
      const debris = new THREE.Mesh(debrisGeo, debrisMat);
      debris.position.set(
        MathUtils.randomRange(-300, 300),
        0.05,
        MathUtils.randomRange(-300, 300)
      );
      debris.rotation.y = Math.random() * Math.PI;
      debris.scale.setScalar(MathUtils.randomRange(0.5, 1.5));
      this.engine.scene.add(debris);
    }
  }

  update(dt, time) {
    const batman = this.engine.systems.find(s => s.constructor.name === 'Batman');
    const playerPos = batman ? batman.getPosition() : new THREE.Vector3();

    // Update pedestrians - only near player for performance
    for (const ped of this.pedestrians) {
      const dist = ped.position.distanceTo(playerPos);
      
      if (dist > 150) {
        ped.mesh.visible = false;
        continue;
      }
      ped.mesh.visible = true;
      ped.animTime += dt;

      // Flee from combat
      const combat = this.engine.systems.find(s => s.constructor.name === 'CombatSystem');
      if (combat && combat.getActiveEnemies().length > 0) {
        const nearestEnemy = combat.getActiveEnemies().reduce((nearest, enemy) => {
          const d = enemy.position.distanceTo(ped.position);
          return d < nearest.dist ? { enemy, dist: d } : nearest;
        }, { enemy: null, dist: 100 });
        
        if (nearestEnemy.dist < 15) {
          ped.fleeing = true;
          const fleeDir = ped.position.clone().sub(nearestEnemy.enemy.position).normalize();
          ped.velocity.copy(fleeDir.multiplyScalar(3));
        }
      }

      // Wander behavior
      if (!ped.fleeing) {
        if (!ped.targetPos || ped.position.distanceTo(ped.targetPos) < 2) {
          ped.targetPos = ped.position.clone().add(new THREE.Vector3(
            MathUtils.randomRange(-20, 20), 0, MathUtils.randomRange(-20, 20)
          ));
          const dir = ped.targetPos.clone().sub(ped.position).normalize();
          ped.velocity.copy(dir.multiplyScalar(MathUtils.randomRange(0.5, 1.5)));
        }
      }

      ped.position.add(ped.velocity.clone().multiplyScalar(dt));
      ped.mesh.position.copy(ped.position);
      
      // Face direction of movement
      if (ped.velocity.length() > 0.1) {
        ped.mesh.rotation.y = Math.atan2(ped.velocity.x, ped.velocity.z);
      }

      // Walking animation
      const legSwing = Math.sin(ped.animTime * 5) * 0.3;
      ped.mesh.children.forEach((child, idx) => {
        if (idx >= 2 && idx <= 3) { // legs
          child.rotation.x = idx === 2 ? legSwing : -legSwing;
        }
      });
    }

    // Update traffic
    for (const vehicle of this.trafficVehicles) {
      const dist = vehicle.position.distanceTo(playerPos);
      if (dist > 200) {
        vehicle.mesh.visible = false;
        continue;
      }
      vehicle.mesh.visible = true;
      
      vehicle.position.add(vehicle.direction.clone().multiplyScalar(dt));
      vehicle.mesh.position.copy(vehicle.position);
      
      // Wrap around
      if (vehicle.position.x > 350) vehicle.position.x = -350;
      if (vehicle.position.x < -350) vehicle.position.x = 350;
      if (vehicle.position.z > 350) vehicle.position.z = -350;
      if (vehicle.position.z < -350) vehicle.position.z = 350;
    }

    // Update police
    for (const unit of this.policeUnits) {
      const dist = unit.position.distanceTo(playerPos);
      if (dist > 250) {
        unit.mesh.visible = false;
        continue;
      }
      unit.mesh.visible = true;
      
      // Patrol
      const toTarget = unit.patrolTarget.clone().sub(unit.position);
      if (toTarget.length() < 5) {
        unit.patrolTarget = new THREE.Vector3(
          MathUtils.randomRange(-200, 200), 0, MathUtils.randomRange(-200, 200)
        );
      }
      toTarget.normalize();
      unit.position.add(toTarget.multiplyScalar(unit.speed * dt));
      unit.mesh.position.copy(unit.position);
      unit.mesh.rotation.y = Math.atan2(toTarget.x, toTarget.z);
      
      // Flashing lights
      unit.lightTimer += dt;
      const flash = Math.sin(unit.lightTimer * 5) > 0;
      unit.lightBar.material.color.setHex(flash ? 0xff0000 : 0x0044ff);
      unit.lightBar.material.emissive.setHex(flash ? 0xff0000 : 0x0044ff);
    }

    // Steam vents
    for (const vent of this.steamVents) {
      const dist = vent.mesh.position.distanceTo(playerPos);
      if (dist > 80) continue;
      
      vent.timer += dt;
      if (vent.timer > 5) {
        vent.timer = 0;
        // Create steam puff
        const steamGeo = new THREE.SphereGeometry(0.3);
        const steamMat = new THREE.MeshBasicMaterial({
          color: 0x666666, transparent: true, opacity: 0.3,
        });
        const steam = new THREE.Mesh(steamGeo, steamMat);
        steam.position.copy(vent.mesh.position);
        steam.position.y += 0.5;
        this.engine.scene.add(steam);
        vent.particles.push({
          mesh: steam,
          velocity: new THREE.Vector3(MathUtils.randomRange(-0.5, 0.5), 2, MathUtils.randomRange(-0.5, 0.5)),
          lifetime: 3,
        });
      }
      
      // Update steam particles
      for (let i = vent.particles.length - 1; i >= 0; i--) {
        const p = vent.particles[i];
        p.lifetime -= dt;
        p.mesh.position.add(p.velocity.clone().multiplyScalar(dt));
        p.velocity.y *= 0.98;
        p.mesh.scale.setScalar(1 + (3 - p.lifetime) * 0.5);
        p.mesh.material.opacity = p.lifetime / 3 * 0.3;
        
        if (p.lifetime <= 0) {
          this.engine.scene.remove(p.mesh);
          vent.particles.splice(i, 1);
        }
      }
    }
  }
}

export { EnvironmentSystem };
