// ============================================================
// GAME ENGINE - Three.js setup, render loop, post-processing
// ============================================================
import * as THREE from 'three';
import { EventBus } from '../utils/Helpers.js';
import { InputManager } from './Input.js';

class GameEngine {
  constructor() {
    this.scene = null;
    this.camera = null;
    this.renderer = null;
    this.clock = new THREE.Clock();
    this.deltaTime = 0;
    this.elapsedTime = 0;
    this.eventBus = new EventBus();
    this.input = new InputManager();
    this.systems = [];
    this.loadingProgress = 0;
    this.composer = null;
    this.renderPasses = {};
    this.resolution = new THREE.Vector2();
  }

  async init() {
    this._updateLoading(5, 'Creating renderer...');
    this._initRenderer();
    
    this._updateLoading(10, 'Setting up scene...');
    this._initScene();
    
    this._updateLoading(15, 'Initializing camera...');
    this._initCamera();
    
    this._updateLoading(20, 'Setting up post-processing...');
    this._initPostProcessing();
    
    return this;
  }

  _initRenderer() {
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.8;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    document.body.appendChild(this.renderer.domElement);
    this.resolution.set(window.innerWidth, window.innerHeight);

    window.addEventListener('resize', () => {
      this.camera.aspect = window.innerWidth / window.innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight);
      this.resolution.set(window.innerWidth, window.innerHeight);
      if (this.composer) {
        this.composer.setSize(window.innerWidth, window.innerHeight);
      }
      this.eventBus.emit('resize', { width: window.innerWidth, height: window.innerHeight });
    });
  }

  _initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050510);
    this.scene.fog = new THREE.FogExp2(0x050510, 0.0015);
    
    // Create atmospheric sky gradient
    const skyGeo = new THREE.SphereGeometry(1500, 32, 15);
    const skyMat = new THREE.ShaderMaterial({
      uniforms: {
        topColor: { value: new THREE.Color(0x020210) },
        bottomColor: { value: new THREE.Color(0x0a0a20) },
        offset: { value: 20 },
        exponent: { value: 0.6 },
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float offset;
        uniform float exponent;
        varying vec3 vWorldPosition;
        void main() {
          float h = normalize(vWorldPosition + offset).y;
          gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
        }
      `,
      side: THREE.BackSide,
    });
    this.scene.add(new THREE.Mesh(skyGeo, skyMat));
  }

  _initCamera() {
    this.camera = new THREE.PerspectiveCamera(
      65, window.innerWidth / window.innerHeight, 0.5, 3000
    );
    this.camera.position.set(0, 10, 20);
  }

  _initPostProcessing() {
    // Simple render target for post-processing (compatible format)
    this.renderTarget1 = new THREE.WebGLRenderTarget(
      window.innerWidth, window.innerHeight,
      {
        format: THREE.RGBAFormat,
        type: THREE.UnsignedByteType,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      }
    );
    
    // Bloom targets with lower resolution
    const bw = Math.floor(window.innerWidth / 4);
    const bh = Math.floor(window.innerHeight / 4);
    
    this.bloomTarget = new THREE.WebGLRenderTarget(
      bw, bh,
      { format: THREE.RGBAFormat, type: THREE.UnsignedByteType }
    );
    
    this.blurTarget = new THREE.WebGLRenderTarget(
      bw, bh,
      { format: THREE.RGBAFormat, type: THREE.UnsignedByteType }
    );

    // Post-processing scene and camera
    this.postScene = new THREE.Scene();
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this.compositeMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        tBloom: { value: null },
        bloomStrength: { value: 0.6 },
        vignetteIntensity: { value: 0.4 },
        time: { value: 0 },
        chromaticAberration: { value: 0.002 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform sampler2D tBloom;
        uniform float bloomStrength;
        uniform float vignetteIntensity;
        uniform float time;
        uniform float chromaticAberration;
        varying vec2 vUv;
        
        void main() {
          vec2 uv = vUv;
          vec2 dir = uv - 0.5;
          float dist = length(dir);
          
          // Chromatic aberration
          float aberr = chromaticAberration * dist;
          vec3 color;
          color.r = texture2D(tDiffuse, uv + dir * aberr).r;
          color.g = texture2D(tDiffuse, uv).g;
          color.b = texture2D(tDiffuse, uv - dir * aberr).b;
          
          // Add bloom
          vec3 bloom = texture2D(tBloom, uv).rgb;
          color += bloom * bloomStrength;
          
          // Vignette
          float vignette = 1.0 - dist * dist * vignetteIntensity * 2.0;
          color *= vignette;
          
          // Film grain
          float grain = (fract(sin(dot(uv * time, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.03;
          color += grain;
          
          gl_FragColor = vec4(color, 1.0);
        }
      `
    });
    
    this.postQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMaterial);
    this.postScene.add(this.postQuad);

    // Bright pass material for bloom
    this.brightMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        threshold: { value: 0.8 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float threshold;
        varying vec2 vUv;
        void main() {
          vec4 color = texture2D(tDiffuse, vUv);
          float brightness = dot(color.rgb, vec3(0.2126, 0.7152, 0.0722));
          gl_FragColor = brightness > threshold ? color : vec4(0.0);
        }
      `
    });

    // Blur material
    this.blurMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: null },
        direction: { value: new THREE.Vector2(1, 0) },
        resolution: { value: new THREE.Vector2(window.innerWidth / 2, window.innerHeight / 2) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = vec4(position, 1.0); }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform vec2 direction;
        uniform vec2 resolution;
        varying vec2 vUv;
        void main() {
          vec2 texel = direction / resolution;
          vec4 color = vec4(0.0);
          color += texture2D(tDiffuse, vUv - texel * 4.0) * 0.051;
          color += texture2D(tDiffuse, vUv - texel * 3.0) * 0.091;
          color += texture2D(tDiffuse, vUv - texel * 2.0) * 0.122;
          color += texture2D(tDiffuse, vUv - texel * 1.0) * 0.153;
          color += texture2D(tDiffuse, vUv) * 0.163;
          color += texture2D(tDiffuse, vUv + texel * 1.0) * 0.153;
          color += texture2D(tDiffuse, vUv + texel * 2.0) * 0.122;
          color += texture2D(tDiffuse, vUv + texel * 3.0) * 0.091;
          color += texture2D(tDiffuse, vUv + texel * 4.0) * 0.051;
          gl_FragColor = color;
        }
      `
    });
  }

  _updateLoading(progress, text) {
    this.loadingProgress = progress;
    const bar = document.getElementById('loading-bar');
    const txt = document.getElementById('loading-text');
    if (bar) bar.style.width = progress + '%';
    if (txt) txt.textContent = text;
  }

  registerSystem(system) {
    this.systems.push(system);
    if (system.init) system.init(this);
  }

  getSystem(name) {
    return this.systems.find(s => s.constructor.name === name || s.systemName === name);
  }

  start() {
    this.clock.start();
    this._loop();
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    this.deltaTime = Math.min(this.clock.getDelta(), 0.05);
    this.elapsedTime = this.clock.getElapsedTime();
    
    // Update all systems
    for (const system of this.systems) {
      if (system.update) system.update(this.deltaTime, this.elapsedTime);
    }
    
    // Render with post-processing
    this._render();
    
    // Clear input state
    this.input.update();
  }

  _render() {
    // Pass 1: Render scene to target
    this.renderer.setRenderTarget(this.renderTarget1);
    this.renderer.render(this.scene, this.camera);
    
    // Pass 2: Bright extraction for bloom
    this.brightMaterial.uniforms.tDiffuse.value = this.renderTarget1.texture;
    this.postQuad.material = this.brightMaterial;
    this.renderer.setRenderTarget(this.bloomTarget);
    this.renderer.render(this.postScene, this.postCamera);
    
    // Pass 3: Horizontal blur
    this.blurMaterial.uniforms.tDiffuse.value = this.bloomTarget.texture;
    this.blurMaterial.uniforms.direction.value.set(1, 0);
    this.postQuad.material = this.blurMaterial;
    this.renderer.setRenderTarget(this.blurTarget);
    this.renderer.render(this.postScene, this.postCamera);
    
    // Pass 4: Vertical blur
    this.blurMaterial.uniforms.tDiffuse.value = this.blurTarget.texture;
    this.blurMaterial.uniforms.direction.value.set(0, 1);
    this.renderer.setRenderTarget(this.bloomTarget);
    this.renderer.render(this.postScene, this.postCamera);
    
    // Pass 5: Composite
    this.compositeMaterial.uniforms.tDiffuse.value = this.renderTarget1.texture;
    this.compositeMaterial.uniforms.tBloom.value = this.bloomTarget.texture;
    this.compositeMaterial.uniforms.time.value = this.elapsedTime;
    this.postQuad.material = this.compositeMaterial;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
  }
}

export { GameEngine };
