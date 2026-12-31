// ============================================================
// WEATHER SYSTEM - Rain, fog, volumetric effects, day/night cycle
// ============================================================
import * as THREE from 'three';
import { MathUtils } from '../utils/Helpers.js';

class WeatherSystem {
  constructor() {
    this.engine = null;
    this.rainParticles = null;
    this.rainCount = 8000;
    this.rainArea = 200;
    this.rainSpeed = 40;
    this.fogDensity = 0.003;
    this.timeOfDay = 0.8; // 0=noon, 1=midnight
    this.dayDuration = 600; // seconds for full cycle
    this.lightningTimer = 0;
    this.lightningFlash = 0;
    this.ambientLight = null;
    this.directionalLight = null;
    this.hemisphereLight = null;
    this.splashParticles = null;
    this.mistParticles = null;
    this.windDirection = new THREE.Vector3(0.3, 0, 0.1).normalize();
    this.windStrength = 0.3;
  }

  init(engine) {
    this.engine = engine;
    this._createLighting();
    this._createRain();
    this._createGroundMist();
    this._createSplashSystem();
  }

  _createLighting() {
    // Main ambient - very dim for night
    this.ambientLight = new THREE.AmbientLight(0x111122, 0.15);
    this.engine.scene.add(this.ambientLight);

    // Hemisphere light for subtle sky/ground color
    this.hemisphereLight = new THREE.HemisphereLight(0x0a0a2e, 0x080808, 0.3);
    this.engine.scene.add(this.hemisphereLight);

    // Directional "moon" light
    this.directionalLight = new THREE.DirectionalLight(0x334466, 0.4);
    this.directionalLight.position.set(-100, 150, -50);
    this.directionalLight.castShadow = true;
    this.directionalLight.shadow.mapSize.set(2048, 2048);
    this.directionalLight.shadow.camera.near = 0.5;
    this.directionalLight.shadow.camera.far = 500;
    this.directionalLight.shadow.camera.left = -80;
    this.directionalLight.shadow.camera.right = 80;
    this.directionalLight.shadow.camera.top = 80;
    this.directionalLight.shadow.camera.bottom = -80;
    this.directionalLight.shadow.bias = -0.001;
    this.directionalLight.target = new THREE.Object3D();
    this.engine.scene.add(this.directionalLight);
    this.engine.scene.add(this.directionalLight.target);

    // Lightning light
    this.lightningLight = new THREE.PointLight(0xccddff, 0, 800);
    this.lightningLight.position.set(0, 200, 0);
    this.engine.scene.add(this.lightningLight);
  }

  _createRain() {
    const positions = new Float32Array(this.rainCount * 3);
    const velocities = new Float32Array(this.rainCount);
    const sizes = new Float32Array(this.rainCount);
    
    for (let i = 0; i < this.rainCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * this.rainArea * 2;
      positions[i * 3 + 1] = Math.random() * 80;
      positions[i * 3 + 2] = (Math.random() - 0.5) * this.rainArea * 2;
      velocities[i] = MathUtils.randomRange(0.8, 1.2);
      sizes[i] = MathUtils.randomRange(0.05, 0.15);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        color: { value: new THREE.Color(0.6, 0.65, 0.8) },
        opacity: { value: 0.4 },
        windDir: { value: this.windDirection },
        time: { value: 0 },
      },
      vertexShader: `
        attribute float size;
        uniform float time;
        varying float vAlpha;
        void main() {
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = length(mvPosition.xyz);
          vAlpha = smoothstep(150.0, 20.0, dist);
          gl_PointSize = size * (200.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 color;
        uniform float opacity;
        varying float vAlpha;
        void main() {
          vec2 center = gl_PointCoord - 0.5;
          float dist = length(center);
          if (dist > 0.5) discard;
          // Elongated drop shape
          float alpha = smoothstep(0.5, 0.0, abs(center.x) * 3.0) * smoothstep(0.5, 0.1, abs(center.y));
          gl_FragColor = vec4(color, alpha * opacity * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.rainParticles = new THREE.Points(geometry, material);
    this.rainVelocities = velocities;
    this.engine.scene.add(this.rainParticles);
  }

  _createGroundMist() {
    // Low-lying volumetric fog effect using particles
    const count = 500;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 300;
      positions[i * 3 + 1] = Math.random() * 3;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 300;
      sizes[i] = MathUtils.randomRange(10, 30);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        color: { value: new THREE.Color(0.05, 0.05, 0.1) },
      },
      vertexShader: `
        attribute float size;
        uniform float time;
        varying float vAlpha;
        void main() {
          vec3 pos = position;
          pos.x += sin(time * 0.1 + position.z * 0.01) * 5.0;
          pos.z += cos(time * 0.08 + position.x * 0.01) * 3.0;
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          float dist = length(mvPosition.xyz);
          vAlpha = smoothstep(200.0, 10.0, dist) * 0.3;
          gl_PointSize = size * (150.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 color;
        varying float vAlpha;
        void main() {
          float dist = length(gl_PointCoord - 0.5);
          float alpha = smoothstep(0.5, 0.0, dist) * vAlpha;
          gl_FragColor = vec4(color, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
    });

    this.mistParticles = new THREE.Points(geometry, material);
    this.engine.scene.add(this.mistParticles);
  }

  _createSplashSystem() {
    // Rain splash effects on ground
    const splashCount = 200;
    const positions = new Float32Array(splashCount * 3);
    const lifetimes = new Float32Array(splashCount);
    
    for (let i = 0; i < splashCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 100;
      positions[i * 3 + 1] = 0.05;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 100;
      lifetimes[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('lifetime', new THREE.BufferAttribute(lifetimes, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader: `
        attribute float lifetime;
        uniform float time;
        varying float vAlpha;
        void main() {
          float life = fract(lifetime + time * 2.0);
          vAlpha = (1.0 - life) * 0.5;
          vec3 pos = position;
          vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
          gl_PointSize = (2.0 + life * 5.0) * (50.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float dist = length(gl_PointCoord - 0.5);
          float ring = smoothstep(0.3, 0.4, dist) * smoothstep(0.5, 0.4, dist);
          gl_FragColor = vec4(0.5, 0.55, 0.65, ring * vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.splashParticles = new THREE.Points(geometry, material);
    this.engine.scene.add(this.splashParticles);
  }

  update(dt, time) {
    const cam = this.engine.camera;
    
    // Update rain positions
    const rainPos = this.rainParticles.geometry.attributes.position;
    const camX = cam.position.x;
    const camZ = cam.position.z;
    
    for (let i = 0; i < this.rainCount; i++) {
      const speed = this.rainSpeed * this.rainVelocities[i];
      rainPos.array[i * 3] += this.windDirection.x * this.windStrength * dt * 10;
      rainPos.array[i * 3 + 1] -= speed * dt;
      rainPos.array[i * 3 + 2] += this.windDirection.z * this.windStrength * dt * 10;
      
      // Reset rain that falls below ground or is too far from camera
      if (rainPos.array[i * 3 + 1] < 0 ||
          Math.abs(rainPos.array[i * 3] - camX) > this.rainArea ||
          Math.abs(rainPos.array[i * 3 + 2] - camZ) > this.rainArea) {
        rainPos.array[i * 3] = camX + (Math.random() - 0.5) * this.rainArea * 2;
        rainPos.array[i * 3 + 1] = 60 + Math.random() * 30;
        rainPos.array[i * 3 + 2] = camZ + (Math.random() - 0.5) * this.rainArea * 2;
      }
    }
    rainPos.needsUpdate = true;
    this.rainParticles.material.uniforms.time.value = time;

    // Update splash position to follow camera
    this.splashParticles.position.x = camX;
    this.splashParticles.position.z = camZ;
    this.splashParticles.material.uniforms.time.value = time;

    // Update mist
    this.mistParticles.position.x = camX;
    this.mistParticles.position.z = camZ;
    this.mistParticles.material.uniforms.time.value = time;

    // Lightning
    this.lightningTimer -= dt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = MathUtils.randomRange(5, 30);
      this.lightningFlash = 1.0;
      // Position lightning near camera
      this.lightningLight.position.set(
        camX + MathUtils.randomRange(-100, 100),
        150,
        camZ + MathUtils.randomRange(-100, 100)
      );
    }
    if (this.lightningFlash > 0) {
      this.lightningLight.intensity = this.lightningFlash * 8;
      this.lightningFlash -= dt * 4;
      if (this.lightningFlash < 0) {
        this.lightningLight.intensity = 0;
      }
    }

    // Day/night cycle - mostly night for atmosphere
    this.timeOfDay = 0.85 + Math.sin(time / this.dayDuration) * 0.1;
    
    // Dynamic fog density
    this.engine.scene.fog.density = this.fogDensity + Math.sin(time * 0.1) * 0.0005;
  }
}

export { WeatherSystem };
