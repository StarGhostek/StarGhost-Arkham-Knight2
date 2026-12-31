// ============================================================
// BATMAN CHARACTER - Full character controller with state machine
// ============================================================
import * as THREE from 'three';
import { MathUtils } from '../utils/Helpers.js';

const States = {
  IDLE: 'idle',
  WALKING: 'walking',
  RUNNING: 'running',
  SPRINTING: 'sprinting',
  JUMPING: 'jumping',
  FALLING: 'falling',
  GLIDING: 'gliding',
  GRAPPLING: 'grappling',
  COMBAT: 'combat',
  STEALTH: 'stealth',
  HANGING: 'hanging',
  ENTERING_VEHICLE: 'entering_vehicle',
  DRIVING: 'driving',
};

class Batman {
  constructor() {
    this.engine = null;
    this.group = new THREE.Group();
    this.mesh = null;
    this.cape = null;
    this.position = new THREE.Vector3(0, 1, 0);
    this.velocity = new THREE.Vector3();
    this.rotation = new THREE.Vector3();
    this.targetRotation = 0;
    this.state = States.IDLE;
    this.prevState = States.IDLE;
    this.health = 100;
    this.maxHealth = 100;
    this.focus = 100;
    this.maxFocus = 100;
    
    // Movement parameters
    this.walkSpeed = 5;
    this.runSpeed = 10;
    this.sprintSpeed = 16;
    this.jumpForce = 12;
    this.gravity = -25;
    this.groundCheck = true;
    this.isOnGround = true;
    this.canDoubleJump = true;
    
    // Combat
    this.comboCount = 0;
    this.comboTimer = 0;
    this.attackCooldown = 0;
    this.invincible = 0;
    this.lastAttackTime = 0;
    this.attackAnim = 0;
    
    // Grapple
    this.grappleTarget = null;
    this.grappleLine = null;
    this.isGrappling = false;
    this.grappleSpeed = 30;
    
    // Glide
    this.glideSpeed = 0;
    this.glideAngle = 0;
    this.verticalSpeed = 0;
    
    // Stealth
    this.isStealthy = false;
    this.detectionLevel = 0;
    
    // Animation
    this.animTime = 0;
    this.animBlend = 0;
    this.bodyParts = {};
    this.capeVertices = [];
    this.capeTargets = [];
    
    // Gadgets
    this.selectedGadget = 0;
    this.gadgets = ['batarang', 'smokeBomb', 'explosiveGel', 'empDisruptor'];
    
    // Vehicle
    this.inVehicle = false;
    this.currentVehicle = null;
  }

  init(engine) {
    this.engine = engine;
    this._createCharacterModel();
    this._createCapeSimulation();
    this._createGrappleLine();
    engine.scene.add(this.group);
    
    // Listen for events
    engine.eventBus.on('cityGenerated', () => {
      // Spawn in a clear area (road intersection)
      this.position.set(-6, 1, -6);
    });
    
    // Starting direction
    this.targetRotation = 0;
  }

  _createCharacterModel() {
    // Batman - dark armored figure
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x1a1a22, roughness: 0.6, metalness: 0.3,
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0x2a2a32, roughness: 0.4, metalness: 0.6,
    });
    const detailMat = new THREE.MeshStandardMaterial({
      color: 0x333340, roughness: 0.3, metalness: 0.7,
    });
    const eyeMat = new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0xcccccc, emissiveIntensity: 0.8,
    });
    const beltMat = new THREE.MeshStandardMaterial({
      color: 0x8B7500, roughness: 0.3, metalness: 0.8,
    });

    // Torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.2, 0.6), armorMat);
    torso.position.y = 1.4;
    torso.castShadow = true;
    this.group.add(torso);
    this.bodyParts.torso = torso;

    // Chest armor plates
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.15), detailMat);
    chestPlate.position.set(0, 1.6, 0.3);
    this.group.add(chestPlate);
    this.bodyParts.chestPlate = chestPlate;

    // Bat symbol on chest (simplified)
    const symbolGeo = new THREE.BoxGeometry(0.4, 0.15, 0.05);
    const symbol = new THREE.Mesh(symbolGeo, new THREE.MeshStandardMaterial({
      color: 0x111111, roughness: 0.5, metalness: 0.5,
    }));
    symbol.position.set(0, 1.65, 0.4);
    this.group.add(symbol);

    // Head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.5, 0.45), bodyMat);
    head.position.y = 2.25;
    head.castShadow = true;
    this.group.add(head);
    this.bodyParts.head = head;

    // Cowl
    const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.3, 0.48), bodyMat);
    cowl.position.y = 2.4;
    this.group.add(cowl);
    
    // Ears
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(
        new THREE.ConeGeometry(0.06, 0.25, 4),
        bodyMat
      );
      ear.position.set(side * 0.15, 2.6, 0);
      this.group.add(ear);
    }

    // Eyes (white slits)
    for (const side of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.05), eyeMat);
      eye.position.set(side * 0.1, 2.25, 0.23);
      this.group.add(eye);
    }

    // Cape attachment point marker
    this.capeAttach = new THREE.Vector3(0, 2.0, -0.3);

    // Arms
    for (const side of [-1, 1]) {
      const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.6, 0.25), armorMat);
      upperArm.position.set(side * 0.65, 1.5, 0);
      upperArm.castShadow = true;
      this.group.add(upperArm);

      const forearm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.22), bodyMat);
      forearm.position.set(side * 0.65, 0.95, 0);
      this.group.add(forearm);

      // Gauntlet fins
      for (let f = 0; f < 3; f++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.15, 0.3), detailMat);
        fin.position.set(side * 0.65 + side * 0.1, 0.9 + f * 0.12, -0.05);
        this.group.add(fin);
      }

      this.bodyParts[side === -1 ? 'leftUpperArm' : 'rightUpperArm'] = upperArm;
      this.bodyParts[side === -1 ? 'leftForearm' : 'rightForearm'] = forearm;
    }

    // Legs
    for (const side of [-1, 1]) {
      const upperLeg = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, 0.3), bodyMat);
      upperLeg.position.set(side * 0.22, 0.5, 0);
      upperLeg.castShadow = true;
      this.group.add(upperLeg);

      const lowerLeg = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.55, 0.26), armorMat);
      lowerLeg.position.set(side * 0.22, -0.05, 0);
      this.group.add(lowerLeg);

      // Boot
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.35), bodyMat);
      boot.position.set(side * 0.22, -0.35, 0.04);
      this.group.add(boot);

      this.bodyParts[side === -1 ? 'leftUpperLeg' : 'rightUpperLeg'] = upperLeg;
      this.bodyParts[side === -1 ? 'leftLowerLeg' : 'rightLowerLeg'] = lowerLeg;
    }

    // Utility belt
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.15, 0.55), beltMat);
    belt.position.y = 0.85;
    this.group.add(belt);
    
    // Belt pouches
    for (let i = -2; i <= 2; i++) {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.1), beltMat);
      pouch.position.set(i * 0.18, 0.85, 0.28);
      this.group.add(pouch);
    }

    // Cape mesh
    this._createCapeMesh(bodyMat);
  }

  _createCapeMesh(material) {
    // Dynamic cape using a grid of vertices
    const widthSegments = 12;
    const heightSegments = 16;
    const width = 1.8;
    const height = 2.2;

    this.capeGeometry = new THREE.PlaneGeometry(width, height, widthSegments, heightSegments);
    this.capeGeometry.translate(0, -height / 2, 0);

    const capeMat = new THREE.MeshStandardMaterial({
      color: 0x111118,
      roughness: 0.7,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });

    this.capeMesh = new THREE.Mesh(this.capeGeometry, capeMat);
    this.capeMesh.position.set(0, 2.0, -0.35);
    this.capeMesh.castShadow = true;
    this.group.add(this.capeMesh);

    // Initialize cape physics vertices
    const pos = this.capeGeometry.attributes.position;
    this.capeVelocities = new Float32Array(pos.count * 3);
    this.capePinned = new Array(pos.count).fill(false);
    
    // Pin top row (attached to shoulders)
    for (let i = 0; i <= widthSegments; i++) {
      this.capePinned[i] = true;
    }
  }

  _createCapeSimulation() {
    // Cape simulation parameters
    this.capeGravity = -15;
    this.capeDamping = 0.92;
    this.capeStiffness = 0.5;
    this.capeWindEffect = 0.3;
  }

  _createGrappleLine() {
    const lineMat = new THREE.LineBasicMaterial({
      color: 0x888888, linewidth: 2, transparent: true, opacity: 0.8,
    });
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(), new THREE.Vector3(),
    ]);
    this.grappleLine = new THREE.Line(lineGeo, lineMat);
    this.grappleLine.visible = false;
    this.engine.scene.add(this.grappleLine);
  }

  updateCape(dt, time) {
    const pos = this.capeGeometry.attributes.position;
    const widthSegments = 12;
    
    for (let i = 0; i < pos.count; i++) {
      if (this.capePinned[i]) continue;

      const idx = i * 3;
      // Apply gravity
      this.capeVelocities[idx + 1] += this.capeGravity * dt;
      
      // Apply wind
      this.capeVelocities[idx] += Math.sin(time * 2 + i * 0.3) * this.capeWindEffect * dt;
      this.capeVelocities[idx + 2] += Math.cos(time * 1.5 + i * 0.2) * this.capeWindEffect * dt * 0.5;
      
      // Movement influence - push cape back when moving forward
      if (this.velocity.length() > 1) {
        const moveDir = this.velocity.clone().normalize();
        this.capeVelocities[idx] -= moveDir.x * this.velocity.length() * 0.1 * dt;
        this.capeVelocities[idx + 2] -= moveDir.z * this.velocity.length() * 0.1 * dt;
      }

      // Gliding - spread cape wider
      if (this.state === States.GLIDING) {
        const spread = (i % (widthSegments + 1)) / widthSegments - 0.5;
        this.capeVelocities[idx] += spread * 5 * dt;
        this.capeVelocities[idx + 2] -= 2 * dt;
      }

      // Update position
      pos.array[idx] += this.capeVelocities[idx] * dt;
      pos.array[idx + 1] += this.capeVelocities[idx + 1] * dt;
      pos.array[idx + 2] += this.capeVelocities[idx + 2] * dt;

      // Damping
      this.capeVelocities[idx] *= this.capeDamping;
      this.capeVelocities[idx + 1] *= this.capeDamping;
      this.capeVelocities[idx + 2] *= this.capeDamping;

      // Constraints - keep within reasonable bounds
      pos.array[idx] = MathUtils.clamp(pos.array[idx], -1.5, 1.5);
      pos.array[idx + 1] = MathUtils.clamp(pos.array[idx + 1], -2.2, 0.5);
    }
    
    pos.needsUpdate = true;
    this.capeGeometry.computeVertexNormals();
  }

  update(dt, time) {
    if (this.inVehicle) return;
    if (!this.engine) return;
    
    const input = this.engine.input;
    const city = this.engine.systems.find(s => s.constructor.name === 'CityGenerator');
    
    this.animTime += dt;
    this._handleInput(input, dt);
    this._updatePhysics(dt, city);
    this._updateAnimation(dt, time);
    this.updateCape(dt, time);
    this._updateGrapple(dt, city);
    this._updateCombat(dt);
    this._updateStealth(dt);

    // Apply position
    this.group.position.copy(this.position);
    this.group.rotation.y = this.targetRotation;

    // Shadow light follows player
    const dirLight = this.engine.systems.find(s => s.constructor.name === 'WeatherSystem');
    if (dirLight && dirLight.directionalLight) {
      dirLight.directionalLight.target.position.copy(this.position);
      dirLight.directionalLight.target.updateMatrixWorld();
    }

    // Cooldowns
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // Focus regen
    if (this.state === States.IDLE || this.state === States.WALKING) {
      this.focus = Math.min(this.maxFocus, this.focus + 5 * dt);
    }
  }

  _handleInput(input, dt) {
    if (this.state === States.ENTERING_VEHICLE) return;
    
    const movement = input.getMovementVector();
    const isSprinting = input.isKeyDown('ShiftLeft');
    const isJump = input.isKeyPressed('Space');
    const isGrapple = input.isKeyPressed('KeyE');
    const isAttack = input.isMousePressed(0);
    const isCounter = input.isMousePressed(2);
    const isStealth = input.isKeyPressed('KeyQ');
    const isDetective = input.isKeyPressed('KeyF');
    const isVehicle = input.isKeyPressed('KeyV');
    const isGadget1 = input.isKeyPressed('Digit1');
    const isGadget2 = input.isKeyPressed('Digit2');
    const isGadget3 = input.isKeyPressed('Digit3');
    const isGadget4 = input.isKeyPressed('Digit4');

    // State transitions
    if (isDetective) {
      this.engine.eventBus.emit('toggleDetectiveMode');
    }
    
    if (isVehicle && !this.inVehicle) {
      this.engine.eventBus.emit('tryEnterVehicle', { position: this.position.clone() });
    }

    if (isGadget1) this.selectedGadget = 0;
    if (isGadget2) this.selectedGadget = 1;
    if (isGadget3) this.selectedGadget = 2;
    if (isGadget4) this.selectedGadget = 3;

    if (isGadget1 || isGadget2 || isGadget3 || isGadget4) {
      this.engine.eventBus.emit('useGadget', { 
        gadget: this.gadgets[this.selectedGadget],
        position: this.position.clone(),
        direction: new THREE.Vector3(
          -Math.sin(this.targetRotation),
          0,
          -Math.cos(this.targetRotation)
        ),
      });
    }

    // Grappling hook
    if (isGrapple && !this.isGrappling && !this.isOnGround === false) {
      this._startGrapple();
    }

    // Jump
    if (isJump) {
      if (this.isOnGround) {
        this.velocity.y = this.jumpForce;
        this.isOnGround = false;
        this.canDoubleJump = true;
        this.state = States.JUMPING;
      } else if (this.canDoubleJump && !this.isGrappling) {
        // Double jump into glide
        this.state = States.GLIDING;
        this.velocity.y = Math.max(this.velocity.y, 2);
        this.glideSpeed = this.runSpeed;
        this.canDoubleJump = false;
      }
    }

    // Combat
    if (isAttack && this.attackCooldown <= 0) {
      this.state = States.COMBAT;
      this.comboCount++;
      this.comboTimer = 2;
      this.attackCooldown = 0.25;
      this.attackAnim = 0.3;
      this.lastAttackTime = performance.now();
      this.engine.eventBus.emit('playerAttack', {
        position: this.position.clone(),
        direction: new THREE.Vector3(-Math.sin(this.targetRotation), 0, -Math.cos(this.targetRotation)),
        combo: this.comboCount,
        damage: 10 + this.comboCount * 2,
      });
    }

    if (isCounter) {
      this.engine.eventBus.emit('playerCounter', {
        position: this.position.clone(),
      });
      this.invincible = 0.5;
      this.engine.eventBus.emit('screenShake', { intensity: 0.1 });
    }

    // Stealth takedown
    if (isStealth && this.isStealthy) {
      this.engine.eventBus.emit('stealthTakedown', {
        position: this.position.clone(),
        direction: new THREE.Vector3(-Math.sin(this.targetRotation), 0, -Math.cos(this.targetRotation)),
      });
    }

    // Movement
    if (this.state !== States.GLIDING && this.state !== States.GRAPPLING && this.state !== States.COMBAT) {
      const speed = isSprinting ? this.sprintSpeed : 
                    movement.forward !== 0 || movement.right !== 0 ? this.runSpeed : 0;

      if (movement.forward !== 0 || movement.right !== 0) {
        const cam = this.engine.systems.find(s => s.constructor.name === 'ThirdPersonCamera');
        const camYaw = cam ? cam.yaw : 0;
        
        const moveAngle = Math.atan2(movement.right, movement.forward) + camYaw;
        this.targetRotation = MathUtils.angleLerp(this.targetRotation, moveAngle, dt * 10);
        
        const moveDir = new THREE.Vector3(
          -Math.sin(moveAngle),
          0,
          -Math.cos(moveAngle)
        );
        
        this.velocity.x = MathUtils.lerp(this.velocity.x, moveDir.x * speed, dt * 8);
        this.velocity.z = MathUtils.lerp(this.velocity.z, moveDir.z * speed, dt * 8);
        
        if (this.isOnGround) {
          this.state = isSprinting ? States.SPRINTING : 
                      speed > this.walkSpeed ? States.RUNNING : States.WALKING;
        }
      } else {
        this.velocity.x = MathUtils.lerp(this.velocity.x, 0, dt * 8);
        this.velocity.z = MathUtils.lerp(this.velocity.z, 0, dt * 8);
        if (this.isOnGround && !this.isGrappling) {
          this.state = States.IDLE;
        }
      }
    }

    // Glide control
    if (this.state === States.GLIDING) {
      const cam = this.engine.systems.find(s => s.constructor.name === 'ThirdPersonCamera');
      const camYaw = cam ? cam.yaw : 0;
      this.targetRotation = camYaw;
      
      if (movement.forward !== 0 || movement.right !== 0) {
        const moveAngle = Math.atan2(movement.right, movement.forward) + camYaw;
        this.targetRotation = MathUtils.angleLerp(this.targetRotation, moveAngle, dt * 3);
        this.glideSpeed = Math.min(25, this.glideSpeed + 5 * dt);
      }
      
      const glideDir = new THREE.Vector3(
        -Math.sin(this.targetRotation),
        0,
        -Math.cos(this.targetRotation)
      );
      
      this.velocity.x = glideDir.x * this.glideSpeed;
      this.velocity.z = glideDir.z * this.glideSpeed;
      this.velocity.y = Math.max(this.velocity.y, -5); // Slow descent while gliding
      this.verticalSpeed = this.velocity.y;

      if (this.isOnGround) {
        this.state = States.IDLE;
        this.glideSpeed = 0;
      }
    }
  }

  _updatePhysics(dt, city) {
    // Gravity
    if (!this.isOnGround && this.state !== States.GRAPPLING) {
      this.velocity.y += this.gravity * dt;
    }

    // Update position
    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;
    this.position.z += this.velocity.z * dt;

    // Ground check
    const groundHeight = this._getGroundHeight();
    if (this.position.y <= groundHeight) {
      this.position.y = groundHeight;
      this.velocity.y = 0;
      this.isOnGround = true;
      if (this.state === States.JUMPING || this.state === States.FALLING || this.state === States.GLIDING) {
        this.state = States.IDLE;
      }
      this.isGrappling = false;
      this.grappleLine.visible = false;
    } else {
      this.isOnGround = false;
      if (this.velocity.y < -2 && this.state !== States.GLIDING && this.state !== States.GRAPPLING) {
        this.state = States.FALLING;
      }
    }

    // Building collision
    if (city) {
      city.resolveCollision(this.position, this.velocity, 0.8);
      
      // Check if on top of a building
      for (const collider of city.colliders) {
        if (this.position.x > collider.min.x && this.position.x < collider.max.x &&
            this.position.z > collider.min.z && this.position.z < collider.max.z) {
          if (this.position.y >= collider.max.y - 0.5 && this.position.y <= collider.max.y + 1 &&
              this.velocity.y <= 0) {
            this.position.y = collider.max.y;
            this.velocity.y = 0;
            this.isOnGround = true;
          }
        }
      }
    }

    // World bounds
    const bound = 400;
    this.position.x = MathUtils.clamp(this.position.x, -bound, bound);
    this.position.z = MathUtils.clamp(this.position.z, -bound, bound);
  }

  _getGroundHeight() {
    // Base ground level
    return 0;
  }

  _startGrapple() {
    const city = this.engine.systems.find(s => s.constructor.name === 'CityGenerator');
    if (!city) return;
    
    const target = city.getNearestGrapplePoint(this.position, 80);
    if (target) {
      this.isGrappling = true;
      this.grappleTarget = target.clone();
      this.state = States.GRAPPLING;
      this.grappleLine.visible = true;
    }
  }

  _updateGrapple(dt, city) {
    if (!this.isGrappling || !this.grappleTarget) return;

    // Move toward grapple target
    const dir = this.grappleTarget.clone().sub(this.position);
    const dist = dir.length();
    
    if (dist < 3) {
      // Reached target
      this.position.copy(this.grappleTarget);
      this.position.y -= 1;
      this.velocity.set(0, 0, 0);
      this.isGrappling = false;
      this.isOnGround = true;
      this.state = States.IDLE;
      this.grappleLine.visible = false;
      return;
    }

    dir.normalize();
    const speed = this.grappleSpeed;
    this.velocity.copy(dir.multiplyScalar(speed));
    
    // Update grapple line visual
    const linePositions = this.grappleLine.geometry.attributes.position;
    linePositions.setXYZ(0, this.position.x, this.position.y + 1.5, this.position.z);
    linePositions.setXYZ(1, this.grappleTarget.x, this.grappleTarget.y, this.grappleTarget.z);
    linePositions.needsUpdate = true;
  }

  _updateCombat(dt) {
    if (this.attackAnim > 0) {
      this.attackAnim -= dt * 3;
    }
  }

  _updateStealth(dt) {
    // Check if in shadows (away from lights)
    this.isStealthy = this.position.y < 5 || Math.random() > 0.95;
  }

  _updateAnimation(dt, time) {
    const { bodyParts } = this;
    const t = this.animTime;
    
    switch (this.state) {
      case States.IDLE:
        // Subtle breathing
        if (bodyParts.torso) bodyParts.torso.position.y = 1.4 + Math.sin(t * 2) * 0.02;
        if (bodyParts.head) bodyParts.head.rotation.y = Math.sin(t * 0.5) * 0.05;
        break;

      case States.WALKING:
      case States.RUNNING:
      case States.SPRINTING: {
        const speed = this.state === States.SPRINTING ? 12 : this.state === States.RUNNING ? 8 : 5;
        const swing = this.state === States.SPRINTING ? 0.6 : 0.4;
        // Leg swing
        if (bodyParts.leftUpperLeg) bodyParts.leftUpperLeg.rotation.x = Math.sin(t * speed) * swing;
        if (bodyParts.rightUpperLeg) bodyParts.rightUpperLeg.rotation.x = -Math.sin(t * speed) * swing;
        if (bodyParts.leftLowerLeg) bodyParts.leftLowerLeg.rotation.x = Math.max(0, Math.sin(t * speed - 0.5)) * swing * 0.8;
        if (bodyParts.rightLowerLeg) bodyParts.rightLowerLeg.rotation.x = Math.max(0, -Math.sin(t * speed - 0.5)) * swing * 0.8;
        // Arm swing (opposite to legs)
        if (bodyParts.leftUpperArm) bodyParts.leftUpperArm.rotation.x = -Math.sin(t * speed) * swing * 0.6;
        if (bodyParts.rightUpperArm) bodyParts.rightUpperArm.rotation.x = Math.sin(t * speed) * swing * 0.6;
        // Body bob
        if (bodyParts.torso) bodyParts.torso.position.y = 1.4 + Math.abs(Math.sin(t * speed)) * 0.05;
        break;
      }

      case States.JUMPING:
        if (bodyParts.leftUpperArm) bodyParts.leftUpperArm.rotation.x = -0.5;
        if (bodyParts.rightUpperArm) bodyParts.rightUpperArm.rotation.x = -0.5;
        if (bodyParts.leftUpperLeg) bodyParts.leftUpperLeg.rotation.x = -0.3;
        if (bodyParts.rightUpperLeg) bodyParts.rightUpperLeg.rotation.x = 0.3;
        break;

      case States.GLIDING:
        // Arms spread
        if (bodyParts.leftUpperArm) {
          bodyParts.leftUpperArm.rotation.x = -1.2;
          bodyParts.leftUpperArm.rotation.z = -0.8;
        }
        if (bodyParts.rightUpperArm) {
          bodyParts.rightUpperArm.rotation.x = -1.2;
          bodyParts.rightUpperArm.rotation.z = 0.8;
        }
        // Legs together
        if (bodyParts.leftUpperLeg) bodyParts.leftUpperLeg.rotation.x = -0.2;
        if (bodyParts.rightUpperLeg) bodyParts.rightUpperLeg.rotation.x = -0.2;
        // Lean forward
        if (bodyParts.torso) bodyParts.torso.rotation.x = -0.3;
        break;

      case States.COMBAT:
        if (this.attackAnim > 0) {
          // Punch animation
          const punch = Math.sin(this.attackAnim * Math.PI);
          if (bodyParts.rightUpperArm) {
            bodyParts.rightUpperArm.rotation.x = -punch * 1.5;
          }
          if (bodyParts.rightForearm) {
            bodyParts.rightForearm.rotation.x = -punch * 0.5;
          }
        }
        break;

      case States.GRAPPLING:
        if (bodyParts.rightUpperArm) {
          bodyParts.rightUpperArm.rotation.x = -2.5;
          bodyParts.rightUpperArm.rotation.z = 0;
        }
        if (bodyParts.leftUpperArm) bodyParts.leftUpperArm.rotation.x = 0.3;
        break;

      default:
        // Reset
        for (const key in bodyParts) {
          if (bodyParts[key].rotation) {
            bodyParts[key].rotation.x *= 0.9;
            bodyParts[key].rotation.z *= 0.9;
          }
        }
    }
  }

  takeDamage(amount) {
    if (this.invincible > 0) return;
    this.health = Math.max(0, this.health - amount);
    this.invincible = 1.0;
    this.engine.eventBus.emit('playerDamaged', { health: this.health });
    this.engine.eventBus.emit('screenShake', { intensity: 0.3 });
    
    if (this.health <= 0) {
      this.engine.eventBus.emit('playerDeath');
    }
  }

  getPosition() { return this.position.clone(); }
  getState() { return this.state; }
}

export { Batman, States };
