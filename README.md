# Gotham Knight - Open World Superhero Game

A fully playable third-person open-world superhero game built with Three.js, inspired by **Batman: Arkham Knight**. Features a massive procedurally generated Gotham City, free-flow combat, stealth mechanics, detective mode, vehicle gameplay, and cinematic presentation.

## 🎮 Features

### World & Environment
- **Massive procedurally generated Gotham City** with multiple districts: Downtown, Old Town, Industrial, Residential
- **Skyscrapers, dark alleys, bridges, underground tunnels, parks, and industrial zones**
- **Dynamic rain system** with 8000+ particles, ground mist, lightning flashes
- **Wet reflective surfaces** - puddles, wet roads, glass buildings
- **Neon signs** with flickering effects, street lights, volumetric fog
- **Environmental storytelling** - fire escapes, dumpsters, billboards, steam vents
- **Living city** - pedestrians with AI, traffic, police patrols

### Character
- **Fully animated Batman** with state-machine driven animations
- **Dynamic cape cloth simulation** - responds to movement, wind, gliding
- **Movement system** - walk, run, sprint, jump, glide, grapple hook
- **Grappling hook** reaches rooftops with physics-based traversal

### Combat
- **Free-flow combat** - counter attacks, combos, special takedowns
- **Multiple enemy types** - thugs, knife fighters, shield bearers, gunners, brutes
- **Enemy AI** with patrol, alert, and attack behaviors
- **Boss encounters** with unique mechanics
- **Gadgets** - Batarang, Smoke Bombs, Explosive Gel, EMP Disruptor

### Stealth
- **Silent takedowns** from shadows
- **Detection system** with AI awareness
- **Detective Mode** with evidence scanning and environmental analysis

### Vehicles
- **Fully controllable Batmobile** with driving physics
- **Acceleration, braking, drifting** mechanics
- **Combat mode** with turret
- **Boost system** for high-speed pursuits
- Smooth transitions between on-foot and vehicle gameplay

### Presentation
- **PBR materials** - metal, concrete, glass, leather
- **Post-processing pipeline** - bloom, chromatic aberration, vignette, film grain
- **Dynamic shadows** and cinematic lighting
- **Procedural audio** - rain ambience, thunder, combat sounds, dark soundtrack
- **Minimal cinematic HUD** - health, focus, gadget selection, minimap, combo counter

## 🕹️ Controls

| Input | Action |
|-------|--------|
| WASD | Move |
| Mouse | Look around |
| Left Click | Attack (in combat) |
| Right Click | Counter attack |
| Space | Jump / Cape Glide |
| E | Grappling Hook |
| Q | Stealth Takedown |
| F | Detective Mode |
| V | Enter/Exit Batmobile |
| C | Batmobile Combat Mode |
| Tab | Map |
| Shift | Sprint / Boost |
| 1-4 | Select Gadget |

## 🏗️ Architecture

```
src/
├── core/           # Engine, camera, input
├── world/          # City generation, weather, environment
├── character/      # Batman character, cape physics, animation
├── gameplay/       # Combat, stealth, detective mode
├── vehicle/        # Batmobile physics and combat
├── ui/             # HUD, map, notifications
├── missions/       # Story and side missions
├── audio/          # Procedural audio system
└── utils/          # Math helpers, event bus
```

## 🚀 Running

```bash
npm install
npm run dev
```

Then open the preview URL in your browser.

## Tech Stack
- **Three.js** - 3D rendering and graphics
- **Vite** - Build tool and dev server
- **Web Audio API** - Procedural audio generation
- **Custom shaders** - Rain, bloom, fog, reflections
