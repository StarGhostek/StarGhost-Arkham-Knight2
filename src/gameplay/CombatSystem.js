// ============================================================
// COMBAT SYSTEM - Free-flow combat, enemies, AI
// ============================================================
import * as THREE from 'three';
import { MathUtils } from '../utils/Helpers.js';

const EnemyTypes = {
  THUG: 'thug',
  KNIFE: 'knife',
  SHIELD: 'shield',
  GUNNER: 'gunner',
  BRUTE: 'brute',
  BOSS: 'boss',
};

const EnemyStates = {
  IDLE: 'idle',
  PATROL: 'patrol',
  ALERT: 'alert',
  ATTACKING: 'attacking',
  STUNNED: 'stunned',
  DEFEATED: 'defeated',
};

class Enemy {
  constructor(type, position) {
    this.type = type;
    this.position = position.clone();
    this.velocity = new THREE.Vector3();
    this.health = this._getHealth(type);
    this.maxHealth = this.health;
    this.state = EnemyStates.PATROL;
    this.mesh = null;
    this.group = new THREE.Group();
    this.targetRotation = 0;
    this.attackCooldown = 0;
    this.stunTimer = 0;
    this.alertTimer = 0;
    this.patrolTarget = null;
    this.detectionRange = type === EnemyTypes.BOSS ? 30 : 20;
    this.attackRange = type === EnemyTypes.BRUTE ? 4 : 2.5;
    this.attackDamage = type === EnemyTypes.BOSS ? 25 : type === EnemyTypes.BRUTE ? 20 : 10;
    this.attackSpeed = type === EnemyTypes.KNIFE ? 0.8 : 1.5;
    this.moveSpeed = type === EnemyTypes.BRUTE ? 3 : type === EnemyTypes.BOSS ? 5 : 4;
    this.animTime = Math.random() * 10;
    this.isAlerted = false;
    this.seePlayer = false;
    this.lastKnownPlayerPos = null;
    this.bodyParts = {};
  }

  _getHealth(type) {
    switch (type) {
      case EnemyTypes.THUG: return 30;
      case EnemyTypes.KNIFE: return 25;
      case EnemyTypes.SHIELD: return 50;
      case EnemyTypes.GUNNER: return 20;
      case EnemyTypes.BRUTE: return 80;
      case EnemyTypes.BOSS: return 200;
      default: return 30;
    }
  }

  createMesh() {
    const colors = {
      [EnemyTypes.THUG]: 0x3a3a2a,
      [EnemyTypes.KNIFE]: 0x2a3a2a,
      [EnemyTypes.SHIELD]: 0x4a3a2a,
      [EnemyTypes.GUNNER]: 0x2a2a3a,
      [EnemyTypes.BRUTE]: 0x3a2a2a,
      [EnemyTypes.BOSS]: 0x4a1a1a,
    };

    const bodyMat = new THREE.MeshStandardMaterial({
      color: colors[this.type] || 0x3a3a2a,
      roughness: 0.8, metalness: 0.2,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0x8a7a6a, roughness: 0.7,
    });

    const scale = this.type === EnemyTypes.BRUTE ? 1.3 : this.type === EnemyTypes.BOSS ? 1.4 : 1.0;

    // Body
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.7 * scale, 1.0 * scale, 0.5 * scale), bodyMat);
    body.position.y = 1.2 * scale;
    body.castShadow = true;
    this.group.add(body);
    this.bodyParts.body = body;

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.35 * scale, 0.4 * scale, 0.35 * scale), headMat);
    head.position.y = 1.95 * scale;
    head.castShadow = true;
    this.group.add(head);
    this.bodyParts.head = head;

    // Arms
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2 * scale, 0.7 * scale, 0.2 * scale), bodyMat);
      arm.position.set(side * 0.5 * scale, 1.1 * scale, 0);
      this.group.add(arm);
      this.bodyParts[side === -1 ? 'leftArm' : 'rightArm'] = arm;
    }

    // Legs
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.25 * scale, 0.7 * scale, 0.25 * scale), bodyMat);
      leg.position.set(side * 0.2 * scale, 0.35 * scale, 0);
      this.group.add(leg);
      this.bodyParts[side === -1 ? 'leftLeg' : 'rightLeg'] = leg;
    }

    // Weapon
    if (this.type === EnemyTypes.KNIFE) {
      const knife = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.3, 0.05),
        new THREE.MeshStandardMaterial({ color: 0xaaaaaa, metalness: 0.9, roughness: 0.2 })
      );
      knife.position.set(0.5, 0.9, 0.2);
      this.group.add(knife);
    }
    if (this.type === EnemyTypes.SHIELD) {
      const shield = new THREE.Mesh(
        new THREE.BoxGeometry(0.6, 0.8, 0.1),
        new THREE.MeshStandardMaterial({ color: 0x555555, metalness: 0.7, roughness: 0.3 })
      );
      shield.position.set(-0.6, 1.1, 0.3);
      this.group.add(shield);
    }
    if (this.type === EnemyTypes.GUNNER) {
      const gun = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.08, 0.4),
        new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.3 })
      );
      gun.position.set(0.5, 1.1, 0.4);
      this.group.add(gun);
    }

    // Health bar (shown when damaged)
    const healthBarBg = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.1),
      new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: 0 })
    );
    healthBarBg.position.y = 2.5 * scale;
    this.group.add(healthBarBg);
    this.bodyParts.healthBarBg = healthBarBg;

    const healthBar = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 0.08),
      new THREE.MeshBasicMaterial({ color: 0xff3333, transparent: true, opacity: 0 })
    );
    healthBar.position.y = 2.5 * scale;
    healthBar.position.z = 0.01;
    this.group.add(healthBar);
    this.bodyParts.healthBar = healthBar;

    this.group.position.copy(this.position);
    return this.group;
  }

  update(dt, playerPos, time) {
    if (this.state === EnemyStates.DEFEATED) return;

    this.animTime += dt;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);

    const distToPlayer = this.position.distanceTo(playerPos);

    // Detection
    if (distToPlayer < this.detectionRange) {
      // Check line of sight (simplified)
      this.seePlayer = true;
      this.isAlerted = true;
      this.lastKnownPlayerPos = playerPos.clone();
    } else if (distToPlayer > this.detectionRange * 1.5) {
      this.seePlayer = false;
      this.alertTimer += dt;
      if (this.alertTimer > 5) {
        this.isAlerted = false;
        this.state = EnemyStates.PATROL;
      }
    }

    // State machine
    switch (this.state) {
      case EnemyStates.PATROL:
        this._patrol(dt);
        break;
      case EnemyStates.ALERT:
      case EnemyStates.ATTACKING:
        this._combat(dt, playerPos, distToPlayer);
        break;
      case EnemyStates.STUNNED:
        this.stunTimer -= dt;
        if (this.stunTimer <= 0) this.state = EnemyStates.ALERT;
        break;
    }

    // Face player when alerted
    if (this.isAlerted && this.state !== EnemyStates.STUNNED) {
      const dir = playerPos.clone().sub(this.position);
      this.targetRotation = Math.atan2(-dir.x, -dir.z);
    }

    // Apply movement
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    this.group.position.copy(this.position);
    this.group.rotation.y = this.targetRotation;

    // Update animations
    this._updateAnimation(dt);

    // Health bar
    const dmgRatio = this.health / this.maxHealth;
    if (this.bodyParts.healthBar) {
      const show = dmgRatio < 1;
      this.bodyParts.healthBar.material.opacity = show ? 0.8 : 0;
      this.bodyParts.healthBarBg.material.opacity = show ? 0.8 : 0;
      this.bodyParts.healthBar.scale.x = Math.max(0.01, dmgRatio);
      this.bodyParts.healthBar.position.x = -(1 - dmgRatio) * 0.5;
    }
  }

  _patrol(dt) {
    if (!this.patrolTarget || this.position.distanceTo(this.patrolTarget) < 2) {
      this.patrolTarget = this.position.clone().add(new THREE.Vector3(
        MathUtils.randomRange(-15, 15), 0, MathUtils.randomRange(-15, 15)
      ));
    }
    const dir = this.patrolTarget.clone().sub(this.position).normalize();
    this.velocity.x = dir.x * this.moveSpeed * 0.3;
    this.velocity.z = dir.z * this.moveSpeed * 0.3;
    this.targetRotation = Math.atan2(-dir.x, -dir.z);
  }

  _combat(dt, playerPos, distToPlayer) {
    this.state = EnemyStates.ALERT;
    
    if (distToPlayer < this.attackRange && this.attackCooldown <= 0) {
      // Attack
      this.state = EnemyStates.ATTACKING;
      this.attackCooldown = this.attackSpeed;
      this.velocity.set(0, 0, 0);
      
      // Signal attack to combat system
      setTimeout(() => {
        if (this.state !== EnemyStates.DEFEATED) {
          this._performAttack(playerPos);
        }
      }, 300);
    } else if (distToPlayer > this.attackRange) {
      // Move toward player
      const dir = playerPos.clone().sub(this.position).normalize();
      this.velocity.x = dir.x * this.moveSpeed;
      this.velocity.z = dir.z * this.moveSpeed;
    } else {
      this.velocity.set(0, 0, 0);
    }
  }

  _performAttack(playerPos) {
    if (playerPos.distanceTo(this.position) < this.attackRange + 1) {
      return { hit: true, damage: this.attackDamage };
    }
    return { hit: false };
  }

  takeDamage(amount, knockbackDir) {
    this.health -= amount;
    this.stunTimer = 0.5;
    this.state = EnemyStates.STUNNED;
    
    if (knockbackDir) {
      this.velocity.x = knockbackDir.x * 5;
      this.velocity.z = knockbackDir.z * 5;
    }

    if (this.health <= 0) {
      this.state = EnemyStates.DEFEATED;
      this.group.visible = false;
    }

    return this.health <= 0;
  }

  _updateAnimation(dt) {
    const t = this.animTime;
    const { bodyParts } = this;
    
    switch (this.state) {
      case EnemyStates.PATROL:
        if (bodyParts.leftLeg) bodyParts.leftLeg.rotation.x = Math.sin(t * 3) * 0.3;
        if (bodyParts.rightLeg) bodyParts.rightLeg.rotation.x = -Math.sin(t * 3) * 0.3;
        if (bodyParts.leftArm) bodyParts.leftArm.rotation.x = -Math.sin(t * 3) * 0.2;
        if (bodyParts.rightArm) bodyParts.rightArm.rotation.x = Math.sin(t * 3) * 0.2;
        break;

      case EnemyStates.ALERT:
        if (bodyParts.body) bodyParts.position.y = 1.2 + Math.sin(t * 8) * 0.02;
        // Combat stance
        if (bodyParts.rightArm) bodyParts.rightArm.rotation.x = -1.0;
        if (bodyParts.leftArm) bodyParts.leftArm.rotation.x = -0.5;
        break;

      case EnemyStates.ATTACKING:
        if (bodyParts.rightArm) {
          bodyParts.rightArm.rotation.x = -Math.sin(t * 10) * 1.5;
        }
        break;

      case EnemyStates.STUNNED:
        if (bodyParts.body) {
          bodyParts.rotation.z = Math.sin(t * 15) * 0.1;
        }
        break;
    }
  }
}

class CombatSystem {
  constructor() {
    this.engine = null;
    this.enemies = [];
    this.encounterZones = [];
    this.activeEncounter = null;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboDisplay = 0;
    this.freeFlowTimer = 0;
    this.attackEffects = [];
    this.particleEffects = [];
    this.totalDefeated = 0;
  }

  init(engine) {
    this.engine = engine;
    this._setupEncounterZones();
    this._setupEventListeners();
  }

  _setupEncounterZones() {
    // Create combat encounter zones throughout the city
    this.encounterZones = [
      { position: new THREE.Vector3(30, 0, 30), radius: 20, enemies: [EnemyTypes.THUG, EnemyTypes.THUG, EnemyTypes.THUG], active: false, spawned: false },
      { position: new THREE.Vector3(-50, 0, -40), radius: 20, enemies: [EnemyTypes.THUG, EnemyTypes.KNIFE, EnemyTypes.THUG], active: false, spawned: false },
      { position: new THREE.Vector3(80, 0, -60), radius: 25, enemies: [EnemyTypes.THUG, EnemyTypes.SHIELD, EnemyTypes.GUNNER, EnemyTypes.THUG], active: false, spawned: false },
      { position: new THREE.Vector3(-100, 0, 50), radius: 20, enemies: [EnemyTypes.KNIFE, EnemyTypes.KNIFE, EnemyTypes.THUG], active: false, spawned: false },
      { position: new THREE.Vector3(150, 0, 100), radius: 30, enemies: [EnemyTypes.BRUTE, EnemyTypes.THUG, EnemyTypes.THUG, EnemyTypes.GUNNER], active: false, spawned: false },
      { position: new THREE.Vector3(-30, 0, -120), radius: 20, enemies: [EnemyTypes.THUG, EnemyTypes.THUG], active: false, spawned: false },
      { position: new THREE.Vector3(200, 0, -50), radius: 25, enemies: [EnemyTypes.SHIELD, EnemyTypes.SHIELD, EnemyTypes.GUNNER, EnemyTypes.THUG, EnemyTypes.KNIFE], active: false, spawned: false },
      // Boss encounter
      { position: new THREE.Vector3(0, 0, -200), radius: 35, enemies: [EnemyTypes.BOSS, EnemyTypes.THUG, EnemyTypes.THUG], active: false, spawned: false, isBoss: true },
    ];
  }

  _setupEventListeners() {
    this.engine.eventBus.on('playerAttack', (data) => this._handlePlayerAttack(data));
    this.engine.eventBus.on('playerCounter', (data) => this._handlePlayerCounter(data));
    this.engine.eventBus.on('stealthTakedown', (data) => this._handleStealthTakedown(data));
    this.engine.eventBus.on('useGadget', (data) => this._handleGadget(data));
  }

  _handlePlayerAttack(data) {
    const { position, direction, combo, damage } = data;
    
    // Find nearest enemy in attack range
    let nearestEnemy = null;
    let nearestDist = 4;
    
    for (const enemy of this.enemies) {
      if (enemy.state === EnemyStates.DEFEATED) continue;
      const dist = enemy.position.distanceTo(position);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestEnemy = enemy;
      }
    }

    if (nearestEnemy) {
      const kb = direction.clone();
      const defeated = nearestEnemy.takeDamage(damage, kb);
      
      this.comboCount++;
      this.comboTimer = 3;
      this.freeFlowTimer = 1.5; // Time extension for free flow

      // Effects
      this._spawnHitEffect(nearestEnemy.position.clone());
      this.engine.eventBus.emit('screenShake', { intensity: 0.15 });
      this.engine.eventBus.emit('comboUpdate', { count: this.comboCount });

      if (defeated) {
        this.totalDefeated++;
        this.engine.eventBus.emit('enemyDefeated', { type: nearestEnemy.type, position: nearestEnemy.position });
      }
    }
  }

  _handlePlayerCounter(data) {
    // Counter attack - hit all nearby enemies
    const { position } = data;
    
    for (const enemy of this.enemies) {
      if (enemy.state === EnemyStates.DEFEATED) continue;
      const dist = enemy.position.distanceTo(position);
      if (dist < 5) {
        const kb = enemy.position.clone().sub(position).normalize();
        const defeated = enemy.takeDamage(20, kb);
        this._spawnHitEffect(enemy.position.clone());
        if (defeated) {
          this.totalDefeated++;
          this.engine.eventBus.emit('enemyDefeated', { type: enemy.type, position: enemy.position });
        }
      }
    }
    this.comboCount += 2;
    this.comboTimer = 3;
    this.engine.eventBus.emit('comboUpdate', { count: this.comboCount });
  }

  _handleStealthTakedown(data) {
    const { position, direction } = data;
    
    for (const enemy of this.enemies) {
      if (enemy.state === EnemyStates.DEFEATED) continue;
      const dist = enemy.position.distanceTo(position);
      const dot = direction.dot(enemy.position.clone().sub(position).normalize());
      if (dist < 3 && dot > 0.5) {
        enemy.takeDamage(999, direction);
        this._spawnHitEffect(enemy.position.clone());
        this.engine.eventBus.emit('enemyDefeated', { type: enemy.type, position: enemy.position, stealth: true });
        this.totalDefeated++;
        break;
      }
    }
  }

  _handleGadget(data) {
    const { gadget, position, direction } = data;
    
    switch (gadget) {
      case 'batarang':
        this._throwBatarang(position, direction);
        break;
      case 'smokeBomb':
        this._throwSmokeBomb(position);
        break;
      case 'explosiveGel':
        this._placeExplosiveGel(position, direction);
        break;
      case 'empDisruptor':
        this._useEMP(position);
        break;
    }
  }

  _throwBatarang(origin, direction) {
    const batarang = {
      position: origin.clone(),
      velocity: direction.clone().multiplyScalar(40).add(new THREE.Vector3(0, 5, 0)),
      lifetime: 3,
      mesh: null,
    };

    const geo = new THREE.BoxGeometry(0.5, 0.05, 0.15);
    const mat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.9, roughness: 0.2 });
    batarang.mesh = new THREE.Mesh(geo, mat);
    batarang.mesh.position.copy(batarang.position);
    this.engine.scene.add(batarang.mesh);
    this.attackEffects.push(batarang);
  }

  _throwSmokeBomb(origin) {
    // Create smoke cloud that stuns enemies
    for (const enemy of this.enemies) {
      if (enemy.state === EnemyStates.DEFEATED) continue;
      if (enemy.position.distanceTo(origin) < 10) {
        enemy.stunTimer = 3;
        enemy.state = EnemyStates.STUNNED;
      }
    }
    
    // Visual effect
    const smokeGeo = new THREE.SphereGeometry(5, 8, 6);
    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0x444444, transparent: true, opacity: 0.5,
    });
    const smoke = new THREE.Mesh(smokeGeo, smokeMat);
    smoke.position.copy(origin);
    this.engine.scene.add(smoke);
    this.particleEffects.push({ mesh: smoke, lifetime: 3, maxLifetime: 3 });
  }

  _placeExplosiveGel(origin, direction) {
    const gelPos = origin.clone().add(direction.clone().multiplyScalar(5));
    const gelGeo = new THREE.SphereGeometry(0.5);
    const gelMat = new THREE.MeshStandardMaterial({ color: 0x88aa00, emissive: 0x445500, emissiveIntensity: 0.5 });
    const gel = new THREE.Mesh(gelGeo, gelMat);
    gel.position.copy(gelPos);
    this.engine.scene.add(gel);

    // Explode after delay
    setTimeout(() => {
      this.engine.scene.remove(gel);
      // Damage nearby enemies
      for (const enemy of this.enemies) {
        if (enemy.state === EnemyStates.DEFEATED) continue;
        if (enemy.position.distanceTo(gelPos) < 8) {
          const kb = enemy.position.clone().sub(gelPos).normalize();
          enemy.takeDamage(40, kb);
        }
      }
      // Explosion effect
      const explGeo = new THREE.SphereGeometry(5, 8, 6);
      const explMat = new THREE.MeshBasicMaterial({ color: 0xff6600, transparent: true, opacity: 0.8 });
      const explosion = new THREE.Mesh(explGeo, explMat);
      explosion.position.copy(gelPos);
      this.engine.scene.add(explosion);
      this.particleEffects.push({ mesh: explosion, lifetime: 0.5, maxLifetime: 0.5 });
      this.engine.eventBus.emit('screenShake', { intensity: 0.5 });
    }, 2000);
  }

  _useEMP(origin) {
    // Stun all gunners in range
    for (const enemy of this.enemies) {
      if (enemy.state === EnemyStates.DEFEATED) continue;
      if (enemy.type === EnemyTypes.GUNNER && enemy.position.distanceTo(origin) < 20) {
        enemy.stunTimer = 5;
        enemy.state = EnemyStates.STUNNED;
      }
    }
    // Visual pulse
    const pulseGeo = new THREE.RingGeometry(1, 20, 16);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0x0088ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
    const pulse = new THREE.Mesh(pulseGeo, pulseMat);
    pulse.position.copy(origin);
    pulse.position.y = 0.5;
    pulse.rotation.x = -Math.PI / 2;
    this.engine.scene.add(pulse);
    this.particleEffects.push({ mesh: pulse, lifetime: 1, maxLifetime: 1 });
  }

  _spawnHitEffect(position) {
    const count = 8;
    const geo = new THREE.SphereGeometry(0.1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffaa00 });
    
    for (let i = 0; i < count; i++) {
      const particle = new THREE.Mesh(geo, mat);
      particle.position.copy(position);
      particle.position.y += 1;
      this.engine.scene.add(particle);
      
      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 8,
        Math.random() * 5,
        (Math.random() - 0.5) * 8
      );
      
      this.particleEffects.push({
        mesh: particle,
        velocity: vel,
        lifetime: 0.5,
        maxLifetime: 0.5,
        gravity: true,
      });
    }
  }

  update(dt, time) {
    const batman = this.engine.systems.find(s => s.constructor.name === 'Batman');
    if (!batman) return;
    const playerPos = batman.getPosition();

    // Check encounter zones
    for (const zone of this.encounterZones) {
      const dist = playerPos.distanceTo(zone.position);
      if (dist < zone.radius && !zone.spawned) {
        this._spawnEncounter(zone);
      }
    }

    // Update enemies
    for (const enemy of this.enemies) {
      if (enemy.state === EnemyStates.DEFEATED) continue;
      enemy.update(dt, playerPos, time);
      
      // Enemy attack hit detection
      if (enemy.state === EnemyStates.ATTACKING && enemy.attackCooldown > enemy.attackSpeed - 0.1) {
        if (enemy.position.distanceTo(playerPos) < enemy.attackRange + 1) {
          batman.takeDamage(enemy.attackDamage);
        }
      }
    }

    // Combo timer
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.comboCount = 0;
        this.engine.eventBus.emit('comboUpdate', { count: 0 });
      }
    }

    // Free flow timer (extends combo window when chaining attacks)
    if (this.freeFlowTimer > 0) {
      this.freeFlowTimer -= dt;
      this.comboTimer = Math.max(this.comboTimer, this.freeFlowTimer);
    }

    // Update effects
    this._updateEffects(dt);

    // Clean up defeated enemies after delay
    this.enemies = this.enemies.filter(e => {
      if (e.state === EnemyStates.DEFEATED) {
        if (!e.removeTimer) e.removeTimer = 5;
        e.removeTimer -= dt;
        if (e.removeTimer <= 0) {
          this.engine.scene.remove(e.group);
          return false;
        }
      }
      return true;
    });
  }

  _updateEffects(dt) {
    // Batarang
    for (let i = this.attackEffects.length - 1; i >= 0; i--) {
      const effect = this.attackEffects[i];
      effect.lifetime -= dt;
      effect.position.add(effect.velocity.clone().multiplyScalar(dt));
      effect.velocity.y -= 15 * dt;
      if (effect.mesh) {
        effect.mesh.position.copy(effect.position);
        effect.mesh.rotation.y += 20 * dt;
      }
      
      // Check hit
      for (const enemy of this.enemies) {
        if (enemy.state === EnemyStates.DEFEATED) continue;
        if (effect.position.distanceTo(enemy.position) < 2) {
          enemy.takeDamage(15, effect.velocity.clone().normalize());
          effect.lifetime = 0;
          this._spawnHitEffect(enemy.position.clone());
          break;
        }
      }

      if (effect.lifetime <= 0) {
        if (effect.mesh) this.engine.scene.remove(effect.mesh);
        this.attackEffects.splice(i, 1);
      }
    }

    // Particle effects
    for (let i = this.particleEffects.length - 1; i >= 0; i--) {
      const p = this.particleEffects[i];
      p.lifetime -= dt;
      
      if (p.velocity) {
        p.mesh.position.add(p.velocity.clone().multiplyScalar(dt));
        if (p.gravity) p.velocity.y -= 15 * dt;
      }
      
      // Fade out
      if (p.mesh.material.opacity !== undefined) {
        p.mesh.material.opacity = (p.lifetime / p.maxLifetime) * 0.8;
      }
      p.mesh.scale.setScalar(1 + (1 - p.lifetime / p.maxLifetime) * 2);

      if (p.lifetime <= 0) {
        this.engine.scene.remove(p.mesh);
        this.particleEffects.splice(i, 1);
      }
    }
  }

  _spawnEncounter(zone) {
    zone.spawned = true;
    zone.active = true;
    this.activeEncounter = zone;

    for (let i = 0; i < zone.enemies.length; i++) {
      const type = zone.enemies[i];
      const angle = (i / zone.enemies.length) * Math.PI * 2;
      const pos = zone.position.clone().add(new THREE.Vector3(
        Math.cos(angle) * 8,
        0,
        Math.sin(angle) * 8
      ));
      
      const enemy = new Enemy(type, pos);
      enemy.createMesh();
      this.engine.scene.add(enemy.group);
      this.enemies.push(enemy);
    }

    this.engine.eventBus.emit('encounterStarted', { zone, enemyCount: zone.enemies.length });
  }

  getEnemyCount() {
    return this.enemies.filter(e => e.state !== EnemyStates.DEFEATED).length;
  }

  getActiveEnemies() {
    return this.enemies.filter(e => e.state !== EnemyStates.DEFEATED);
  }
}

export { CombatSystem, Enemy, EnemyTypes, EnemyStates };
