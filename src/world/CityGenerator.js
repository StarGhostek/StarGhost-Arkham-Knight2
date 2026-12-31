// ============================================================
// GOTHAM CITY GENERATOR - Procedural open world city
// ============================================================
import * as THREE from 'three';
import { MathUtils } from '../utils/Helpers.js';

// Material cache for performance
const materialCache = {};

function getCachedMaterial(key, createFn) {
  if (!materialCache[key]) materialCache[key] = createFn();
  return materialCache[key];
}

// PBR-style material creation
function createBuildingMaterials() {
  return {
    concrete: getCachedMaterial('concrete', () => new THREE.MeshStandardMaterial({
      color: 0x2a2a32, roughness: 0.9, metalness: 0.0,
    })),
    concreteDark: getCachedMaterial('concreteDark', () => new THREE.MeshStandardMaterial({
      color: 0x1a1a22, roughness: 0.95, metalness: 0.0,
    })),
    brick: getCachedMaterial('brick', () => new THREE.MeshStandardMaterial({
      color: 0x3d2b1f, roughness: 0.85, metalness: 0.0,
    })),
    brickDark: getCachedMaterial('brickDark', () => new THREE.MeshStandardMaterial({
      color: 0x2a1d14, roughness: 0.9, metalness: 0.0,
    })),
    metal: getCachedMaterial('metal', () => new THREE.MeshStandardMaterial({
      color: 0x3a3a42, roughness: 0.4, metalness: 0.8,
    })),
    glass: getCachedMaterial('glass', () => new THREE.MeshStandardMaterial({
      color: 0x1a2a3a, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.6,
    })),
    glassLit: getCachedMaterial('glassLit', () => new THREE.MeshStandardMaterial({
      color: 0xffcc66, roughness: 0.2, metalness: 0.1,
      emissive: 0xffaa33, emissiveIntensity: 0.5,
    })),
    road: getCachedMaterial('road', () => new THREE.MeshStandardMaterial({
      color: 0x1a1a1e, roughness: 0.7, metalness: 0.1,
    })),
    sidewalk: getCachedMaterial('sidewalk', () => new THREE.MeshStandardMaterial({
      color: 0x2a2a2e, roughness: 0.85, metalness: 0.05,
    })),
    neon: getCachedMaterial('neon', () => new THREE.MeshStandardMaterial({
      color: 0xff0044, emissive: 0xff0044, emissiveIntensity: 2.0,
    })),
    neonBlue: getCachedMaterial('neonBlue', () => new THREE.MeshStandardMaterial({
      color: 0x0088ff, emissive: 0x0088ff, emissiveIntensity: 2.0,
    })),
    neonGreen: getCachedMaterial('neonGreen', () => new THREE.MeshStandardMaterial({
      color: 0x00ff66, emissive: 0x00ff66, emissiveIntensity: 1.5,
    })),
    neonPurple: getCachedMaterial('neonPurple', () => new THREE.MeshStandardMaterial({
      color: 0x8800ff, emissive: 0x8800ff, emissiveIntensity: 1.5,
    })),
  };
}

class CityGenerator {
  constructor() {
    this.engine = null;
    this.cityGroup = new THREE.Group();
    this.buildings = [];
    this.interiors = [];
    this.streetLights = [];
    this.neonSigns = [];
    this.trafficVehicles = [];
    this.colliders = [];
    this.rooftopSpots = [];
    this.grapplePoints = [];
    this.materials = null;
    this.citySize = 800;
    this.blockSize = 60;
    this.roadWidth = 12;
  }

  init(engine) {
    this.engine = engine;
    this.materials = createBuildingMaterials();
    this._generateCity();
    this._addStreetLighting();
    this._addNeonSigns();
    this._addRooftopDetails();
    this._addBridges();
    this._addUndergroundTunnels();
    this._addPark();
    this._addIndustrialZone();
    this._addAlleyDetails();
    engine.scene.add(this.cityGroup);
    engine.eventBus.emit('cityGenerated', {
      buildings: this.buildings,
      colliders: this.colliders,
      rooftopSpots: this.rooftopSpots,
      grapplePoints: this.grapplePoints,
    });
  }

  _generateCity() {
    const half = this.citySize / 2;
    const block = this.blockSize + this.roadWidth;
    
    // Ground plane - wet road surface with reflections
    const groundGeo = new THREE.PlaneGeometry(this.citySize * 2, this.citySize * 2, 1, 1);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x0a0a10,
      roughness: 0.3,
      metalness: 0.6,
      envMapIntensity: 0.5,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.cityGroup.add(ground);

    // Puddles (reflective spots)
    for (let i = 0; i < 30; i++) {
      const puddleGeo = new THREE.CircleGeometry(MathUtils.randomRange(1, 4), 12);
      const puddleMat = new THREE.MeshStandardMaterial({
        color: 0x0a0a18,
        roughness: 0.05,
        metalness: 0.9,
        transparent: true,
        opacity: 0.8,
      });
      const puddle = new THREE.Mesh(puddleGeo, puddleMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(
        MathUtils.randomRange(-300, 300),
        0.02,
        MathUtils.randomRange(-300, 300)
      );
      this.cityGroup.add(puddle);
    }

    // Generate city blocks
    for (let bx = -half; bx < half; bx += block) {
      for (let bz = -half; bz < half; bz += block) {
        this._generateBlock(bx, bz);
      }
    }

    // Sidewalks along roads
    this._generateSidewalks(half, block);
  }

  _generateBlock(bx, bz) {
    const blockSize = this.blockSize;
    const district = this._getDistrict(bx, bz);
    const numBuildings = district === 'downtown' ? MathUtils.randomInt(2, 4) :
                        district === 'industrial' ? MathUtils.randomInt(1, 3) :
                        MathUtils.randomInt(2, 5);

    const placed = [];
    for (let i = 0; i < numBuildings; i++) {
      const w = MathUtils.randomRange(8, blockSize * 0.4);
      const d = MathUtils.randomRange(8, blockSize * 0.4);
      let maxH;
      switch (district) {
        case 'downtown': maxH = 120; break;
        case 'residential': maxH = 40; break;
        case 'industrial': maxH = 25; break;
        case 'oldtown': maxH = 30; break;
        default: maxH = 60;
      }
      const h = MathUtils.randomRange(15, maxH);
      
      let x, z, valid;
      for (let attempt = 0; attempt < 10; attempt++) {
        x = bx + MathUtils.randomRange(4, blockSize - 4);
        z = bz + MathUtils.randomRange(4, blockSize - 4);
        valid = true;
        for (const p of placed) {
          if (Math.abs(x - p.x) < (w + p.w) / 2 + 2 && Math.abs(z - p.z) < (d + p.d) / 2 + 2) {
            valid = false; break;
          }
        }
        if (valid) break;
      }
      if (!valid) continue;

      placed.push({ x, z, w, d });
      this._createBuilding(x, z, w, d, h, district);
    }
  }

  _createBuilding(x, z, w, d, h, district) {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    let mainMat, trimMat, windowMat;
    switch (district) {
      case 'downtown':
        mainMat = Math.random() > 0.5 ? this.materials.concrete : this.materials.metal;
        trimMat = this.materials.metal;
        windowMat = Math.random() > 0.3 ? this.materials.glassLit : this.materials.glass;
        break;
      case 'oldtown':
        mainMat = Math.random() > 0.5 ? this.materials.brick : this.materials.brickDark;
        trimMat = this.materials.concrete;
        windowMat = Math.random() > 0.6 ? this.materials.glassLit : this.materials.glass;
        break;
      case 'industrial':
        mainMat = this.materials.concreteDark;
        trimMat = this.materials.metal;
        windowMat = this.materials.glass;
        break;
      default:
        mainMat = this.materials.concrete;
        trimMat = this.materials.concreteDark;
        windowMat = Math.random() > 0.5 ? this.materials.glassLit : this.materials.glass;
    }

    // Main structure
    const mainGeo = new THREE.BoxGeometry(w, h, d);
    const main = new THREE.Mesh(mainGeo, mainMat);
    main.position.y = h / 2;
    main.castShadow = true;
    main.receiveShadow = true;
    group.add(main);

    // Windows - grid pattern
    const floorHeight = 3.5;
    const floors = Math.floor(h / floorHeight);
    const windowSize = 1.5;
    
    for (let face = 0; face < 4; face++) {
      const faceWidth = face % 2 === 0 ? w : d;
      const faceDepth = face % 2 === 0 ? d : w;
      const numWindows = Math.floor(faceWidth / 3.5);
      
      for (let f = 1; f < floors; f++) {
        for (let wi = 0; wi < numWindows; wi++) {
          if (Math.random() > 0.7) continue;
          const isLit = Math.random() > 0.5;
          const wMesh = new THREE.Mesh(
            new THREE.PlaneGeometry(windowSize, windowSize * 1.5),
            isLit ? windowMat : this.materials.glass
          );
          const wx = -faceWidth / 2 + (wi + 0.5) * (faceWidth / numWindows);
          const wy = f * floorHeight;
          
          switch (face) {
            case 0: wMesh.position.set(wx, wy, d / 2 + 0.05); break;
            case 1: wMesh.position.set(wx, wy, -d / 2 - 0.05); wMesh.rotation.y = Math.PI; break;
            case 2: wMesh.position.set(w / 2 + 0.05, wy, wx); wMesh.rotation.y = Math.PI / 2; break;
            case 3: wMesh.position.set(-w / 2 - 0.05, wy, wx); wMesh.rotation.y = -Math.PI / 2; break;
          }
          group.add(wMesh);
        }
      }
    }

    // Rooftop details
    if (h > 30) {
      // Antenna/spire
      if (Math.random() > 0.5) {
        const antennaGeo = new THREE.CylinderGeometry(0.1, 0.2, h * 0.15);
        const antenna = new THREE.Mesh(antennaGeo, this.materials.metal);
        antenna.position.y = h + h * 0.075;
        group.add(antenna);
        
        // Red light on antenna
        const lightGeo = new THREE.SphereGeometry(0.3);
        const lightMat = new THREE.MeshStandardMaterial({
          color: 0xff0000, emissive: 0xff0000, emissiveIntensity: 3,
        });
        const light = new THREE.Mesh(lightGeo, lightMat);
        light.position.y = h + h * 0.15;
        group.add(light);
      }

      // AC units, water tanks
      if (Math.random() > 0.4) {
        const acGeo = new THREE.BoxGeometry(2, 1.5, 2);
        const ac = new THREE.Mesh(acGeo, this.materials.metal);
        ac.position.set(MathUtils.randomRange(-w/3, w/3), h + 0.75, MathUtils.randomRange(-d/3, d/3));
        group.add(ac);
      }

      // Grapple point
      this.grapplePoints.push(new THREE.Vector3(x, h + 3, z));
      
      // Rooftop spot
      this.rooftopSpots.push({
        position: new THREE.Vector3(x, h + 0.1, z),
        width: w,
        depth: d,
        height: h,
      });
    }

    // Entrance/door area
    const doorGeo = new THREE.PlaneGeometry(3, 4);
    const doorMat = new THREE.MeshStandardMaterial({
      color: 0x111111, roughness: 0.3, metalness: 0.5,
    });
    const door = new THREE.Mesh(doorGeo, doorMat);
    door.position.set(0, 2, d / 2 + 0.06);
    group.add(door);

    // Ledge on top for player to stand
    const ledgeGeo = new THREE.BoxGeometry(w + 1, 0.3, d + 1);
    const ledge = new THREE.Mesh(ledgeGeo, trimMat);
    ledge.position.y = h;
    ledge.receiveShadow = true;
    group.add(ledge);

    this.cityGroup.add(group);

    // Store building data
    this.buildings.push({
      position: new THREE.Vector3(x, 0, z),
      width: w, depth: d, height: h,
      district, group,
    });

    // Collider
    this.colliders.push({
      min: new THREE.Vector3(x - w/2, 0, z - d/2),
      max: new THREE.Vector3(x + w/2, h, z + d/2),
      type: 'building',
    });
  }

  _getDistrict(x, z) {
    const dist = Math.sqrt(x * x + z * z);
    if (dist < 150) return 'downtown';
    if (x > 200 && z > 200) return 'industrial';
    if (x < -200) return 'oldtown';
    return 'residential';
  }

  _generateSidewalks(half, block) {
    // Add raised sidewalks along roads
    for (let i = -half; i < half; i += block) {
      // Horizontal sidewalks
      for (let side = -1; side <= 1; side += 2) {
        const sw = new THREE.Mesh(
          new THREE.BoxGeometry(block, 0.15, 2),
          this.materials.sidewalk
        );
        sw.position.set(i + block / 2, 0.075, side * (this.blockSize / 2 + this.roadWidth / 2 + 1));
        sw.receiveShadow = true;
        this.cityGroup.add(sw);
      }
    }
  }

  _addStreetLighting() {
    const half = this.citySize / 2;
    const block = this.blockSize + this.roadWidth;
    
    for (let bx = -half; bx < half; bx += block) {
      for (let bz = -half; bz < half; bz += block * 0.5) {
        const x = bx + this.roadWidth / 2 + 1;
        const z = bz;
        
        // Light pole
        const poleGeo = new THREE.CylinderGeometry(0.1, 0.15, 8);
        const pole = new THREE.Mesh(poleGeo, this.materials.metal);
        pole.position.set(x, 4, z);
        pole.castShadow = true;
        this.cityGroup.add(pole);

        // Light fixture
        const fixtureGeo = new THREE.SphereGeometry(0.3);
        const fixtureMat = new THREE.MeshStandardMaterial({
          color: 0xffddaa, emissive: 0xffddaa, emissiveIntensity: 2,
        });
        const fixture = new THREE.Mesh(fixtureGeo, fixtureMat);
        fixture.position.set(x, 8, z);
        this.cityGroup.add(fixture);

        // Point light
        const light = new THREE.PointLight(0xffddaa, 0.8, 25, 2);
        light.position.set(x, 7.5, z);
        this.cityGroup.add(light);
        
        this.streetLights.push({ position: new THREE.Vector3(x, 8, z), light });
      }
    }
  }

  _addNeonSigns() {
    const neonColors = [
      { color: 0xff0044, mat: this.materials.neon },
      { color: 0x0088ff, mat: this.materials.neonBlue },
      { color: 0x00ff66, mat: this.materials.neonGreen },
      { color: 0x8800ff, mat: this.materials.neonPurple },
    ];

    for (const building of this.buildings) {
      if (building.height < 15 || Math.random() > 0.3) continue;
      
      const nc = neonColors[Math.floor(Math.random() * neonColors.length)];
      const signW = MathUtils.randomRange(3, Math.min(8, building.width * 0.5));
      const signH = MathUtils.randomRange(1, 3);
      
      const signGeo = new THREE.BoxGeometry(signW, signH, 0.2);
      const sign = new THREE.Mesh(signGeo, nc.mat);
      const side = Math.floor(Math.random() * 4);
      const yPos = MathUtils.randomRange(4, Math.min(15, building.height * 0.4));
      
      switch (side) {
        case 0: sign.position.set(building.position.x, yPos, building.position.z + building.depth/2 + 0.2); break;
        case 1: sign.position.set(building.position.x, yPos, building.position.z - building.depth/2 - 0.2); break;
        case 2: sign.position.set(building.position.x + building.width/2 + 0.2, yPos, building.position.z); sign.rotation.y = Math.PI/2; break;
        case 3: sign.position.set(building.position.x - building.width/2 - 0.2, yPos, building.position.z); sign.rotation.y = Math.PI/2; break;
      }
      
      this.cityGroup.add(sign);
      
      // Neon light
      const neonLight = new THREE.PointLight(nc.color, 1.5, 15, 2);
      neonLight.position.copy(sign.position);
      this.cityGroup.add(neonLight);
      
      this.neonSigns.push({ mesh: sign, light: neonLight, baseIntensity: 1.5 });
    }
  }

  _addRooftopDetails() {
    // Add water towers, communication dishes on some rooftops
    for (const building of this.buildings) {
      if (building.height < 40 || Math.random() > 0.3) continue;
      
      // Water tank
      if (Math.random() > 0.5) {
        const tankGeo = new THREE.CylinderGeometry(2, 2, 4, 8);
        const tank = new THREE.Mesh(tankGeo, this.materials.metal);
        tank.position.set(
          building.position.x + MathUtils.randomRange(-building.width/4, building.width/4),
          building.height + 3,
          building.position.z + MathUtils.randomRange(-building.depth/4, building.depth/4)
        );
        this.cityGroup.add(tank);
        
        // Support legs
        for (let i = 0; i < 4; i++) {
          const legGeo = new THREE.CylinderGeometry(0.1, 0.1, 2);
          const leg = new THREE.Mesh(legGeo, this.materials.metal);
          const angle = (i / 4) * Math.PI * 2;
          leg.position.set(
            tank.position.x + Math.cos(angle) * 1.5,
            building.height + 1,
            tank.position.z + Math.sin(angle) * 1.5
          );
          this.cityGroup.add(leg);
        }
      }
    }
  }

  _addBridges() {
    // Create a bridge connecting districts
    const bridgeGeo = new THREE.BoxGeometry(12, 1, 150);
    const bridge = new THREE.Mesh(bridgeGeo, this.materials.concrete);
    bridge.position.set(200, 15, 0);
    bridge.castShadow = true;
    bridge.receiveShadow = true;
    this.cityGroup.add(bridge);

    // Bridge supports
    for (let i = -60; i <= 60; i += 30) {
      const supportGeo = new THREE.CylinderGeometry(1.5, 2, 15);
      const support = new THREE.Mesh(supportGeo, this.materials.concrete);
      support.position.set(200, 7.5, i);
      this.cityGroup.add(support);
    }

    // Cable towers
    for (const z of [-70, 70]) {
      const towerGeo = new THREE.BoxGeometry(4, 30, 4);
      const tower = new THREE.Mesh(towerGeo, this.materials.concrete);
      tower.position.set(200, 15, z);
      this.cityGroup.add(tower);
    }

    this.colliders.push({
      min: new THREE.Vector3(194, 14.5, -75),
      max: new THREE.Vector3(206, 16, 75),
      type: 'bridge',
    });
  }

  _addUndergroundTunnels() {
    // Create tunnel entrances in industrial zone
    for (let i = 0; i < 3; i++) {
      const x = 250 + i * 40;
      const z = 250;
      
      // Tunnel entrance frame
      const frameGeo = new THREE.BoxGeometry(6, 5, 1);
      const frame = new THREE.Mesh(frameGeo, this.materials.metal);
      frame.position.set(x, 2.5, z);
      this.cityGroup.add(frame);

      // Dark interior
      const interiorGeo = new THREE.BoxGeometry(5, 4, 20);
      const interiorMat = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 });
      const interior = new THREE.Mesh(interiorGeo, interiorMat);
      interior.position.set(x, 2, z + 10);
      this.cityGroup.add(interior);

      // Warning light
      const warnLight = new THREE.PointLight(0xff4400, 1, 10);
      warnLight.position.set(x, 4.5, z);
      this.cityGroup.add(warnLight);
    }
  }

  _addPark() {
    // Small park area in residential zone
    const parkX = -250, parkZ = -100;
    const parkSize = 80;
    
    // Grass area
    const grassGeo = new THREE.PlaneGeometry(parkSize, parkSize);
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x1a3a1a, roughness: 0.95 });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(parkX, 0.05, parkZ);
    this.cityGroup.add(grass);

    // Trees
    for (let i = 0; i < 15; i++) {
      const tx = parkX + MathUtils.randomRange(-parkSize/2 + 5, parkSize/2 - 5);
      const tz = parkZ + MathUtils.randomRange(-parkSize/2 + 5, parkSize/2 - 5);
      this._createTree(tx, tz);
    }

    // Lamp posts in park
    for (let i = 0; i < 4; i++) {
      const lx = parkX + MathUtils.randomRange(-30, 30);
      const lz = parkZ + MathUtils.randomRange(-30, 30);
      const lampLight = new THREE.PointLight(0xffeecc, 0.5, 15);
      lampLight.position.set(lx, 5, lz);
      this.cityGroup.add(lampLight);
    }
  }

  _createTree(x, z) {
    const trunkGeo = new THREE.CylinderGeometry(0.3, 0.5, 4);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d2b1f, roughness: 0.9 });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.set(x, 2, z);
    trunk.castShadow = true;
    this.cityGroup.add(trunk);

    const leavesGeo = new THREE.SphereGeometry(3, 8, 6);
    const leavesMat = new THREE.MeshStandardMaterial({ color: 0x1a3a1a, roughness: 0.8 });
    const leaves = new THREE.Mesh(leavesGeo, leavesMat);
    leaves.position.set(x, 6, z);
    leaves.scale.y = 0.7;
    leaves.castShadow = true;
    this.cityGroup.add(leaves);
  }

  _addIndustrialZone() {
    // Smokestacks
    for (let i = 0; i < 4; i++) {
      const x = 300 + i * 25;
      const z = 300 + MathUtils.randomRange(-30, 30);
      const h = MathUtils.randomRange(30, 50);
      
      const stackGeo = new THREE.CylinderGeometry(2, 3, h, 8);
      const stack = new THREE.Mesh(stackGeo, this.materials.concreteDark);
      stack.position.set(x, h / 2, z);
      stack.castShadow = true;
      this.cityGroup.add(stack);

      // Warning light on top
      const warnGeo = new THREE.SphereGeometry(0.5);
      const warnMat = new THREE.MeshStandardMaterial({
        color: 0xff4400, emissive: 0xff4400, emissiveIntensity: 2,
      });
      const warn = new THREE.Mesh(warnGeo, warnMat);
      warn.position.set(x, h, z);
      this.cityGroup.add(warn);
    }

    // Storage tanks
    for (let i = 0; i < 6; i++) {
      const x = 280 + MathUtils.randomRange(0, 80);
      const z = 260 + MathUtils.randomRange(0, 80);
      const tankGeo = new THREE.CylinderGeometry(4, 4, 8, 12);
      const tank = new THREE.Mesh(tankGeo, this.materials.metal);
      tank.position.set(x, 4, z);
      tank.castShadow = true;
      this.cityGroup.add(tank);
      
      this.colliders.push({
        min: new THREE.Vector3(x - 4, 0, z - 4),
        max: new THREE.Vector3(x + 4, 8, z + 4),
        type: 'tank',
      });
    }
  }

  _addAlleyDetails() {
    // Dumpsters, crates, fire escapes in alleys
    const dumpsterGeo = new THREE.BoxGeometry(2, 1.5, 1.2);
    const dumpsterMat = new THREE.MeshStandardMaterial({ color: 0x2a4a2a, roughness: 0.7, metalness: 0.3 });
    
    const crateGeo = new THREE.BoxGeometry(1, 1, 1);
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x4a3a1a, roughness: 0.9 });

    // Place dumpsters along building backs
    for (const building of this.buildings) {
      if (Math.random() > 0.4) continue;
      
      // Dumpster
      const dx = building.position.x + (Math.random() > 0.5 ? building.width/2 + 1.5 : -building.width/2 - 1.5);
      const dz = building.position.z + MathUtils.randomRange(-building.depth/3, building.depth/3);
      const dumpster = new THREE.Mesh(dumpsterGeo, dumpsterMat);
      dumpster.position.set(dx, 0.75, dz);
      dumpster.castShadow = true;
      this.cityGroup.add(dumpster);
      
      this.colliders.push({
        min: new THREE.Vector3(dx - 1, 0, dz - 0.6),
        max: new THREE.Vector3(dx + 1, 1.5, dz + 0.6),
        type: 'prop',
      });
    }

    // Fire escapes on taller buildings
    for (const building of this.buildings) {
      if (building.height < 20 || Math.random() > 0.3) continue;
      
      const fireEscapeMat = this.materials.metal;
      const floors = Math.floor(building.height / 3.5);
      const side = Math.random() > 0.5 ? 1 : -1;
      
      for (let f = 2; f < Math.min(floors, 8); f++) {
        // Platform
        const platform = new THREE.Mesh(
          new THREE.BoxGeometry(2, 0.1, 1.5),
          fireEscapeMat
        );
        const px = building.position.x + side * (building.width / 2 + 0.75);
        const py = f * 3.5;
        const pz = building.position.z;
        platform.position.set(px, py, pz);
        this.cityGroup.add(platform);
        
        // Railing
        const railing = new THREE.Mesh(
          new THREE.BoxGeometry(0.05, 1, 1.5),
          fireEscapeMat
        );
        railing.position.set(px + side * 1, py + 0.5, pz);
        this.cityGroup.add(railing);
        
        // Ladder between floors
        if (f < Math.min(floors, 8) - 1) {
          const ladder = new THREE.Mesh(
            new THREE.BoxGeometry(0.05, 3.5, 0.3),
            fireEscapeMat
          );
          ladder.position.set(px, py + 1.75, pz);
          this.cityGroup.add(ladder);
        }
      }
    }

    // Street barriers and bollards
    for (let i = 0; i < 20; i++) {
      const x = MathUtils.randomRange(-300, 300);
      const z = MathUtils.randomRange(-300, 300);
      const bollard = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.15, 0.8, 6),
        this.materials.metal
      );
      bollard.position.set(x, 0.4, z);
      this.cityGroup.add(bollard);
    }

    // Billboard signs on some buildings
    for (let i = 0; i < 5; i++) {
      if (i >= this.buildings.length) break;
      const building = this.buildings[Math.floor(Math.random() * Math.min(20, this.buildings.length))];
      if (building.height < 25) continue;
      
      const billboardGeo = new THREE.BoxGeometry(8, 4, 0.3);
      const billboardMat = new THREE.MeshStandardMaterial({
        color: 0x1a1a3a,
        emissive: 0x0a0a2a,
        emissiveIntensity: 0.3,
        roughness: 0.5,
      });
      const billboard = new THREE.Mesh(billboardGeo, billboardMat);
      billboard.position.set(
        building.position.x,
        building.height * 0.7,
        building.position.z + building.depth / 2 + 0.5
      );
      this.cityGroup.add(billboard);
      
      // Frame
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(8.4, 4.4, 0.1),
        this.materials.metal
      );
      frame.position.copy(billboard.position);
      frame.position.z -= 0.2;
      this.cityGroup.add(frame);
    }
  }

  update(dt, time) {
    // Animate neon signs (flickering)
    for (const sign of this.neonSigns) {
      if (Math.random() > 0.99) {
        sign.light.intensity = MathUtils.randomRange(0.5, sign.baseIntensity);
      } else {
        sign.light.intensity = MathUtils.lerp(sign.light.intensity, sign.baseIntensity, dt * 5);
      }
    }
  }

  getNearestGrapplePoint(position, maxDist = 80) {
    let nearest = null;
    let nearestDist = maxDist;
    for (const point of this.grapplePoints) {
      const dist = position.distanceTo(point);
      if (dist < nearestDist && point.y > position.y) {
        nearestDist = dist;
        nearest = point;
      }
    }
    return nearest;
  }

  checkCollision(pos, radius = 1) {
    for (const c of this.colliders) {
      if (pos.x + radius > c.min.x && pos.x - radius < c.max.x &&
          pos.z + radius > c.min.z && pos.z - radius < c.max.z &&
          pos.y < c.max.y && pos.y + 2 > c.min.y) {
        return c;
      }
    }
    return null;
  }

  resolveCollision(pos, velocity, radius = 1) {
    for (const c of this.colliders) {
      // Only resolve if player's feet are inside the collider height range
      if (pos.x + radius > c.min.x && pos.x - radius < c.max.x &&
          pos.z + radius > c.min.z && pos.z - radius < c.max.z &&
          pos.y < c.max.y && pos.y + 2 > c.min.y) {
        
        // If player is near the top of the collider (within 1.5 units), don't push horizontally
        if (pos.y > c.max.y - 1.5) continue;
        
        // Find nearest face and push out
        const dists = [
          { axis: 'x', dir: -1, dist: pos.x + radius - c.min.x },
          { axis: 'x', dir: 1, dist: c.max.x - (pos.x - radius) },
          { axis: 'z', dir: -1, dist: pos.z + radius - c.min.z },
          { axis: 'z', dir: 1, dist: c.max.z - (pos.z - radius) },
        ];
        dists.sort((a, b) => a.dist - b.dist);
        const nearest = dists[0];
        if (nearest.dist < radius + 2) {
          if (nearest.axis === 'x') {
            pos.x += nearest.dir * nearest.dist;
            velocity.x = 0;
          } else {
            pos.z += nearest.dir * nearest.dist;
            velocity.z = 0;
          }
        }
      }
    }
  }
}

export { CityGenerator };
