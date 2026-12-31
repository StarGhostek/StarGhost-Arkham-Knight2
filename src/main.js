// ============================================================
// GOTHAM KNIGHT - Main Entry Point
// Open-world superhero game inspired by Batman: Arkham Knight
// ============================================================
import * as THREE from 'three';
import { GameEngine } from './core/Engine.js';
import { ThirdPersonCamera } from './core/Camera.js';
import { CityGenerator } from './world/CityGenerator.js';
import { WeatherSystem } from './world/WeatherSystem.js';
import { EnvironmentSystem } from './world/EnvironmentSystem.js';
import { Batman } from './character/Batman.js';
import { CombatSystem } from './gameplay/CombatSystem.js';
import { DetectiveMode } from './gameplay/DetectiveMode.js';
import { Batmobile } from './vehicle/Batmobile.js';
import { HUD } from './ui/HUD.js';
import { MissionSystem } from './missions/MissionSystem.js';
import { AudioSystem } from './audio/AudioSystem.js';

async function main() {
  const engine = new GameEngine();
  
  try {
    // Initialize core engine
    await engine.init();
    engine._updateLoading(30, 'Generating Gotham City...');
    
    // Create and initialize all game systems
    const camera = new ThirdPersonCamera();
    engine.registerSystem(camera);
    engine._updateLoading(40, 'Building environment...');
    
    const weather = new WeatherSystem();
    engine.registerSystem(weather);
    engine._updateLoading(50, 'Populating city...');
    
    const environment = new EnvironmentSystem();
    engine.registerSystem(environment);
    engine._updateLoading(60, 'Creating Batman...');
    
    const batman = new Batman();
    engine.registerSystem(batman);
    
    // Set Batman as camera target
    camera.setTarget(batman.group);
    
    engine._updateLoading(70, 'Generating city blocks...');
    const city = new CityGenerator();
    engine.registerSystem(city);
    
    engine._updateLoading(80, 'Initializing combat systems...');
    const combat = new CombatSystem();
    engine.registerSystem(combat);
    
    const detective = new DetectiveMode();
    engine.registerSystem(detective);
    
    engine._updateLoading(85, 'Preparing Batmobile...');
    const batmobile = new Batmobile();
    engine.registerSystem(batmobile);
    
    engine._updateLoading(90, 'Setting up interface...');
    const hud = new HUD();
    engine.registerSystem(hud);
    
    const missions = new MissionSystem();
    engine.registerSystem(missions);
    
    engine._updateLoading(95, 'Starting audio...');
    const audio = new AudioSystem();
    engine.registerSystem(audio);
    
    // Screen shake handler
    engine.eventBus.on('screenShake', (data) => {
      camera.shake(data.intensity);
    });
    
    engine._updateLoading(100, 'Ready');
    
    // Hide loading screen, show start screen
    await new Promise(r => setTimeout(r, 500));
    document.getElementById('loading-screen').classList.add('hidden');
    document.getElementById('start-screen').style.display = 'flex';

    console.log('%c🦇 Gotham Knight initialized successfully', 'color: #f5a623; font-size: 16px; font-weight: bold;');
    
    // Start button handler
    document.getElementById('start-btn').addEventListener('click', () => {
      document.getElementById('start-screen').style.display = 'none';
      engine.input.lock();
      engine.start();
      
      // Show controls hint briefly
      const hint = document.getElementById('controls-hint');
      hint.textContent = 'Click to lock mouse • WASD to move • Left Click to attack • Right Click to counter • Space to jump/glide • E to grapple • F for detective mode • V for Batmobile • Tab for map';
      hint.style.opacity = '1';
      setTimeout(() => { hint.style.opacity = '0'; }, 8000);
    });

    // Click to re-lock pointer
    document.addEventListener('click', () => {
      if (document.getElementById('start-screen').style.display === 'none') {
        engine.input.lock();
      }
    });
    
  } catch (error) {
    console.error('Failed to initialize game:', error);
    const errText = document.getElementById('error-text');
    const errScreen = document.getElementById('error-screen');
    if (errText) errText.textContent = 'Failed to initialize: ' + error.message;
    if (errScreen) errScreen.style.display = 'flex';
    if (errText) document.getElementById('loading-screen').style.display = 'none';
  }
}

main();
