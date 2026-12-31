// ============================================================
// DETECTIVE MODE - Crime scanning, environmental analysis
// ============================================================
import * as THREE from 'three';
import { MathUtils } from '../utils/Helpers.js';

class DetectiveMode {
  constructor() {
    this.engine = null;
    this.isActive = false;
    this.intensity = 0;
    this.scanObjects = [];
    this.evidencePoints = [];
    this.scanLines = [];
    this.overlayMaterial = null;
    this.highlightMeshes = [];
    this.crimeScenes = [];
    this.scanResult = null;
    this.scanTimer = 0;
    this.scanRadius = 30;
  }

  init(engine) {
    this.engine = engine;
    this._setupOverlay();
    this._createCrimeScenes();
    engine.eventBus.on('toggleDetectiveMode', () => this.toggle());
  }

  toggle() {
    this.isActive = !this.isActive;
    this.engine.eventBus.emit('detectiveModeChanged', { active: this.isActive });
  }

  _setupOverlay() {
    // Blue detection overlay material
    this.overlayMaterial = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        intensity: { value: 0 },
        scanPosition: { value: new THREE.Vector3() },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        void main() {
          vWorldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform float intensity;
        uniform vec3 scanPosition;
        varying vec3 vWorldPosition;
        varying vec3 vNormal;
        void main() {
          float fresnel = pow(1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0))), 2.0);
          float scanWave = sin(vWorldPosition.y * 2.0 - time * 3.0) * 0.5 + 0.5;
          float dist = length(vWorldPosition - scanPosition);
          float proximity = smoothstep(30.0, 5.0, dist);
          
          vec3 color = mix(vec3(0.0, 0.3, 0.8), vec3(0.0, 0.6, 1.0), scanWave);
          float alpha = (fresnel * 0.5 + scanWave * 0.2 + proximity * 0.3) * intensity;
          
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }

  _createCrimeScenes() {
    // Place evidence and crime scenes around the city
    const scenes = [
      { position: new THREE.Vector3(15, 0, 45), type: 'bloodstain', description: 'Blood evidence - recent altercation' },
      { position: new THREE.Vector3(-30, 0, -25), type: 'shellCasings', description: 'Shell casings - firearm discharged' },
      { position: new THREE.Vector3(60, 0, -40), type: 'footprints', description: 'Multiple footprints - 3 individuals' },
      { position: new THREE.Vector3(-80, 0, 30), type: 'drugParcel', description: 'Illegal substances - Joker venom trace' },
      { position: new THREE.Vector3(100, 0, 80), type: 'explosive', description: 'Explosive residue - C4 compounds' },
      { position: new THREE.Vector3(-50, 0, -100), type: 'witness', description: 'Witness testimony available' },
      { position: new THREE.Vector3(40, 0, 120), type: 'clue', description: 'Riddle left by the Riddler' },
    ];

    for (const scene of scenes) {
      this.crimeScenes.push({
        ...scene,
        scanned: false,
        evidenceCollected: false,
        mesh: null,
      });
    }

    // Add evidence markers to world
    for (const scene of this.crimeScenes) {
      const markerGeo = new THREE.RingGeometry(0.5, 1.5, 16);
      const markerMat = new THREE.MeshBasicMaterial({
        color: 0x00aaff, transparent: true, opacity: 0,
        side: THREE.DoubleSide,
      });
      const marker = new THREE.Mesh(markerGeo, markerMat);
      marker.position.copy(scene.position);
      marker.position.y = 0.1;
      marker.rotation.x = -Math.PI / 2;
      this.engine.scene.add(marker);
      scene.mesh = marker;
    }
  }

  update(dt, time) {
    // Smooth transition
    const targetIntensity = this.isActive ? 1.0 : 0.0;
    this.intensity = MathUtils.lerp(this.intensity, targetIntensity, dt * 5);

    const batman = this.engine.systems.find(s => s.constructor.name === 'Batman');
    if (!batman) return;
    const playerPos = batman.getPosition();

    // Update evidence markers visibility
    for (const scene of this.crimeScenes) {
      if (scene.mesh) {
        const dist = playerPos.distanceTo(scene.position);
        const visible = this.isActive && dist < this.scanRadius;
        scene.mesh.material.opacity = MathUtils.lerp(
          scene.mesh.material.opacity,
          visible ? (scene.scanned ? 0.2 : 0.6 + Math.sin(time * 3) * 0.2) : 0,
          dt * 5
        );
        
        // Pulse effect
        if (visible && !scene.scanned) {
          scene.mesh.scale.setScalar(1 + Math.sin(time * 2) * 0.1);
        }

        // Auto-scan when close enough
        if (this.isActive && dist < 3 && !scene.scanned) {
          scene.scanned = true;
          this.scanResult = scene;
          this.scanTimer = 3;
          this.engine.eventBus.emit('evidenceFound', { scene });
        }
      }
    }

    // Scan result timer
    if (this.scanTimer > 0) {
      this.scanTimer -= dt;
      if (this.scanTimer <= 0) this.scanResult = null;
    }

    // Apply detective mode visual effects to scene
    if (this.isActive) {
      // Tint the scene blue
      this.engine.scene.fog.color.setHex(0x051020);
      this.engine.scene.background.setHex(0x020810);
      
      // Make neon signs brighter
      const city = this.engine.systems.find(s => s.constructor.name === 'CityGenerator');
      if (city) {
        for (const sign of city.neonSigns) {
          sign.light.intensity = sign.baseIntensity * 1.5;
        }
      }
    } else if (this.intensity < 0.1) {
      // Restore normal colors
      this.engine.scene.fog.color.setHex(0x050510);
      this.engine.scene.background.setHex(0x050510);
    }
  }

  getActive() { return this.isActive; }
  getScanResult() { return this.scanResult; }
  getEvidenceCount() { return this.crimeScenes.filter(s => s.scanned).length; }
}

export { DetectiveMode };
