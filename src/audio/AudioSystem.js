// ============================================================
// AUDIO SYSTEM - Procedural audio, ambient sounds, combat SFX
// ============================================================
import { MathUtils } from '../utils/Helpers.js';

class AudioSystem {
  constructor() {
    this.engine = null;
    this.audioCtx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.ambientGain = null;
    this.initialized = false;
    this.rainNoise = null;
    this.thunderTimer = 0;
    this.windOsc = null;
    this.cityAmbience = null;
    this.heartbeatInterval = null;
    this.combatMusic = false;
  }

  init(engine) {
    this.engine = engine;
    
    // Initialize on first user interaction
    document.addEventListener('click', () => this._initAudio(), { once: true });
    document.addEventListener('keydown', () => this._initAudio(), { once: true });
    
    engine.eventBus.on('screenShake', (data) => this._playImpact(data.intensity));
    engine.eventBus.on('playerAttack', () => this._playCombatHit());
    engine.eventBus.on('playerDamaged', () => this._playDamage());
    engine.eventBus.on('enemyDefeated', () => this._playDefeat());
    engine.eventBus.on('encounterStarted', () => this._startCombatMusic());
    engine.eventBus.on('detectiveModeChanged', (data) => {
      if (data.active) this._playDetectiveMode();
    });
    engine.eventBus.on('enteredVehicle', () => this._playVehicleStart());
  }

  _initAudio() {
    if (this.initialized) return;
    try {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.value = 0.3;
      this.masterGain.connect(this.audioCtx.destination);
      
      this.musicGain = this.audioCtx.createGain();
      this.musicGain.gain.value = 0.2;
      this.musicGain.connect(this.masterGain);
      
      this.sfxGain = this.audioCtx.createGain();
      this.sfxGain.gain.value = 0.5;
      this.sfxGain.connect(this.masterGain);
      
      this.ambientGain = this.audioCtx.createGain();
      this.ambientGain.gain.value = 0.15;
      this.ambientGain.connect(this.masterGain);

      this._startAmbience();
      this._startMusic();
      this.initialized = true;
    } catch (e) {
      console.warn('Audio not available');
    }
  }

  _startAmbience() {
    if (!this.audioCtx) return;
    
    // Rain noise
    this.rainNoise = this._createNoise('rain');
    const rainFilter = this.audioCtx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 2000;
    this.rainNoise.connect(rainFilter);
    rainFilter.connect(this.ambientGain);

    // Low rumble (thunder atmosphere)
    const rumble = this.audioCtx.createOscillator();
    rumble.type = 'sine';
    rumble.frequency.value = 40;
    const rumbleGain = this.audioCtx.createGain();
    rumbleGain.gain.value = 0.05;
    rumble.connect(rumbleGain);
    rumbleGain.connect(this.ambientGain);
    rumble.start();

    // Wind
    this.windNoise = this._createNoise('wind');
    const windFilter = this.audioCtx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 400;
    windFilter.Q.value = 0.5;
    this.windNoise.connect(windFilter);
    windFilter.connect(this.ambientGain);
  }

  _createNoise(type) {
    const bufferSize = this.audioCtx.sampleRate * 2;
    const buffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    
    const source = this.audioCtx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.start();
    return source;
  }

  _startMusic() {
    if (!this.audioCtx) return;
    
    // Dark ambient drone
    const playDrone = () => {
      const osc1 = this.audioCtx.createOscillator();
      const osc2 = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      const filter = this.audioCtx.createBiquadFilter();
      
      const notes = [55, 65.41, 73.42, 82.41, 55, 49]; // Dark, minor key
      const note = notes[Math.floor(Math.random() * notes.length)];
      
      osc1.type = 'sine';
      osc1.frequency.value = note;
      osc2.type = 'triangle';
      osc2.frequency.value = note * 1.5;
      
      filter.type = 'lowpass';
      filter.frequency.value = 200;
      
      gain.gain.setValueAtTime(0, this.audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.1, this.audioCtx.currentTime + 2);
      gain.gain.linearRampToValueAtTime(0, this.audioCtx.currentTime + 8);
      
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      
      osc1.start();
      osc2.start();
      osc1.stop(this.audioCtx.currentTime + 8);
      osc2.stop(this.audioCtx.currentTime + 8);
      
      // Schedule next drone
      setTimeout(playDrone, MathUtils.randomRange(4000, 10000));
    };
    
    playDrone();

    // Occasional piano-like notes
    const playNote = () => {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      
      const scale = [220, 261.63, 293.66, 329.63, 349.23, 392, 440, 523.25];
      const note = scale[Math.floor(Math.random() * scale.length)];
      
      osc.type = 'sine';
      osc.frequency.value = note;
      
      gain.gain.setValueAtTime(0, this.audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0.05, this.audioCtx.currentTime + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 3);
      
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start();
      osc.stop(this.audioCtx.currentTime + 3);
      
      setTimeout(playNote, MathUtils.randomRange(3000, 15000));
    };
    
    setTimeout(playNote, 5000);
  }

  _playCombatHit() {
    if (!this.audioCtx) return;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(150, this.audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, this.audioCtx.currentTime + 0.1);
    
    gain.gain.setValueAtTime(0.2, this.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.15);
    
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start();
    osc.stop(this.audioCtx.currentTime + 0.15);
  }

  _playDamage() {
    if (!this.audioCtx) return;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    
    osc.type = 'square';
    osc.frequency.setValueAtTime(200, this.audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, this.audioCtx.currentTime + 0.2);
    
    gain.gain.setValueAtTime(0.15, this.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.3);
    
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start();
    osc.stop(this.audioCtx.currentTime + 0.3);
  }

  _playDefeat() {
    if (!this.audioCtx) return;
    // Thud
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(100, this.audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(30, this.audioCtx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.2, this.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start();
    osc.stop(this.audioCtx.currentTime + 0.4);
  }

  _playImpact(intensity) {
    if (!this.audioCtx) return;
    const noise = this._createNoise('impact');
    const filter = this.audioCtx.createBiquadFilter();
    const gain = this.audioCtx.createGain();
    
    filter.type = 'lowpass';
    filter.frequency.value = 200 + intensity * 500;
    
    gain.gain.setValueAtTime(intensity * 0.3, this.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 0.2);
    
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    
    setTimeout(() => noise.stop(), 200);
  }

  _startCombatMusic() {
    if (!this.audioCtx) return;
    // Intensify music during combat
    this.musicGain.gain.linearRampToValueAtTime(0.35, this.audioCtx.currentTime + 1);
    
    // Add combat percussion
    const playBeat = (time) => {
      if (!this.audioCtx) return;
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 60;
      gain.gain.setValueAtTime(0.15, time);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(time);
      osc.stop(time + 0.2);
    };
    
    const now = this.audioCtx.currentTime;
    for (let i = 0; i < 16; i++) {
      playBeat(now + i * 0.5);
    }
    
    // Return to normal after combat
    setTimeout(() => {
      if (this.musicGain) {
        this.musicGain.gain.linearRampToValueAtTime(0.2, this.audioCtx.currentTime + 3);
      }
    }, 10000);
  }

  _playDetectiveMode() {
    if (!this.audioCtx) return;
    // Electronic scan sound
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, this.audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(1200, this.audioCtx.currentTime + 0.5);
    osc.frequency.linearRampToValueAtTime(800, this.audioCtx.currentTime + 1);
    gain.gain.setValueAtTime(0.05, this.audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start();
    osc.stop(this.audioCtx.currentTime + 1);
  }

  _playVehicleStart() {
    if (!this.audioCtx) return;
    // Engine rumble
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(30, this.audioCtx.currentTime);
    osc.frequency.linearRampToValueAtTime(80, this.audioCtx.currentTime + 0.5);
    gain.gain.setValueAtTime(0.1, this.audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.05, this.audioCtx.currentTime + 1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start();
    osc.stop(this.audioCtx.currentTime + 1);
  }

  update(dt, time) {
    // Thunder
    this.thunderTimer -= dt;
    if (this.thunderTimer <= 0 && this.audioCtx) {
      this.thunderTimer = MathUtils.randomRange(10, 30);
      this._playThunder();
    }
  }

  _playThunder() {
    if (!this.audioCtx) return;
    const noise = this._createNoise('thunder');
    const filter = this.audioCtx.createBiquadFilter();
    const gain = this.audioCtx.createGain();
    
    filter.type = 'lowpass';
    filter.frequency.value = 100;
    
    gain.gain.setValueAtTime(0, this.audioCtx.currentTime);
    gain.gain.linearRampToValueAtTime(0.3, this.audioCtx.currentTime + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + 2);
    
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambientGain);
    
    setTimeout(() => { try { noise.stop(); } catch(e) {} }, 2500);
  }
}

export { AudioSystem };
