// ============================================================
// MISSION SYSTEM - Story missions and side missions
// ============================================================
import * as THREE from 'three';
import { MathUtils } from '../utils/Helpers.js';

class MissionSystem {
  constructor() {
    this.engine = null;
    this.missions = [];
    this.activeMission = null;
    this.activeObjective = null;
    this.completedMissions = [];
    this.missionMarkers = [];
    this.dialogQueue = [];
    this.currentDialog = null;
    this.dialogTimer = 0;
    this.missionState = 'none'; // none, active, complete
  }

  init(engine) {
    this.engine = engine;
    this._createMissions();
    this._createMissionMarkers();
    this._setupListeners();
    
    // Start first mission
    this.startMission(0);
  }

  _createMissions() {
    this.missions = [
      {
        id: 'main_1',
        title: 'Shadows of Gotham',
        type: 'main',
        description: 'Investigate criminal activity in the warehouse district',
        objectives: [
          { type: 'goto', position: new THREE.Vector3(30, 0, 30), radius: 5, description: 'Reach the warehouse district', completed: false },
          { type: 'combat', count: 3, description: 'Defeat the thugs', completed: false, current: 0 },
          { type: 'goto', position: new THREE.Vector3(0, 0, -50), radius: 5, description: 'Investigate the crime scene', completed: false },
        ],
        rewards: { xp: 100 },
        started: false,
        completed: false,
      },
      {
        id: 'main_2',
        title: 'The Dark Knight Rises',
        type: 'main',
        description: 'Track down the signal source in downtown Gotham',
        objectives: [
          { type: 'goto', position: new THREE.Vector3(-50, 0, -40), radius: 5, description: 'Reach downtown patrol zone', completed: false },
          { type: 'combat', count: 3, description: 'Neutralize hostiles', completed: false, current: 0 },
          { type: 'stealth', count: 2, description: 'Perform silent takedowns', completed: false, current: 0 },
        ],
        rewards: { xp: 200 },
        started: false,
        completed: false,
      },
      {
        id: 'main_3',
        title: 'Knightfall',
        type: 'main',
        description: 'Confront the boss in the industrial sector',
        objectives: [
          { type: 'vehicle', description: 'Reach the industrial zone in the Batmobile', completed: false },
          { type: 'goto', position: new THREE.Vector3(150, 0, 100), radius: 8, description: 'Enter the industrial complex', completed: false },
          { type: 'combat', count: 4, description: 'Defeat the boss and his guards', completed: false, current: 0 },
        ],
        rewards: { xp: 500 },
        started: false,
        completed: false,
      },
      {
        id: 'side_1',
        title: 'Riddler Trophies',
        type: 'side',
        description: 'Find hidden evidence throughout Gotham',
        objectives: [
          { type: 'collect', count: 7, description: 'Collect evidence pieces', completed: false, current: 0 },
        ],
        rewards: { xp: 150 },
        started: false,
        completed: false,
      },
      {
        id: 'side_2',
        title: 'Citizen Protection',
        type: 'side',
        description: 'Patrol the streets and stop crimes',
        objectives: [
          { type: 'combat', count: 8, description: 'Stop criminals across Gotham', completed: false, current: 0 },
        ],
        rewards: { xp: 200 },
        started: false,
        completed: false,
      },
    ];
  }

  _createMissionMarkers() {
    // Add mission start markers to the world
    const markerPositions = [
      new THREE.Vector3(30, 2, 30),   // Main 1
      new THREE.Vector3(-50, 2, -40),  // Main 2
      new THREE.Vector3(150, 2, 100),  // Main 3
    ];

    for (let i = 0; i < markerPositions.length; i++) {
      const markerGeo = new THREE.ConeGeometry(0.5, 1.5, 4);
      const markerMat = new THREE.MeshStandardMaterial({
        color: 0xf5a623, emissive: 0xf5a623, emissiveIntensity: 1,
        transparent: true, opacity: 0.8,
      });
      const marker = new THREE.Mesh(markerGeo, markerMat);
      marker.position.copy(markerPositions[i]);
      marker.position.y = 3;
      if (this.engine && this.engine.scene) {
        this.engine.scene.add(marker);
      }
      this.missionMarkers.push({
        mesh: marker,
        missionIndex: i,
        position: markerPositions[i],
      });
    }
  }

  _setupListeners() {
    this.engine.eventBus.on('enemyDefeated', () => {
      this._updateObjective('combat', 1);
    });
    
    this.engine.eventBus.on('stealthTakedown', () => {
      this._updateObjective('stealth', 1);
    });
    
    this.engine.eventBus.on('evidenceFound', () => {
      this._updateObjective('collect', 1);
    });

    this.engine.eventBus.on('enteredVehicle', () => {
      if (this.activeObjective && this.activeObjective.type === 'vehicle') {
        this.activeObjective.completed = true;
        this._checkMissionComplete();
      }
    });
  }

  startMission(index) {
    if (index >= this.missions.length) return;
    const mission = this.missions[index];
    if (mission.completed) return;
    
    mission.started = true;
    this.activeMission = mission;
    this.activeObjective = mission.objectives[0];
    this.missionState = 'active';

    this.engine.eventBus.emit('missionStarted', { mission });
    this.engine.eventBus.emit('objectiveUpdate', {
      title: mission.title,
      objective: this.activeObjective.description,
    });

    // Show dialog
    this._showDialog(`New Mission: ${mission.title}`, mission.description);
  }

  _updateObjective(type, amount) {
    if (!this.activeMission) return;
    
    const objective = this.activeMission.objectives.find(o => o.type === type && !o.completed);
    if (!objective) return;

    if (objective.type === 'combat' || objective.type === 'stealth' || objective.type === 'collect') {
      objective.current = (objective.current || 0) + amount;
      if (objective.current >= objective.count) {
        objective.completed = true;
      }
    }

    this._checkMissionComplete();
  }

  _checkMissionComplete() {
    if (!this.activeMission) return;
    
    // Check if current objective is complete, advance to next
    const currentIndex = this.activeMission.objectives.indexOf(this.activeObjective);
    if (this.activeObjective.completed && currentIndex < this.activeMission.objectives.length - 1) {
      this.activeObjective = this.activeMission.objectives[currentIndex + 1];
      this.engine.eventBus.emit('objectiveUpdate', {
        title: this.activeMission.title,
        objective: this.activeObjective.description,
      });
    }

    // Check if all objectives complete
    const allComplete = this.activeMission.objectives.every(o => o.completed);
    if (allComplete) {
      this.activeMission.completed = true;
      this.completedMissions.push(this.activeMission.id);
      this.missionState = 'complete';
      
      this._showDialog('Mission Complete', `${this.activeMission.title} - objectives achieved!`);
      
      // Auto-start next main mission
      const nextMain = this.missions.findIndex(m => m.type === 'main' && !m.started && !m.completed);
      if (nextMain >= 0) {
        setTimeout(() => this.startMission(nextMain), 3000);
      }
    }
  }

  _showDialog(title, text) {
    this.dialogQueue.push({ title, text, duration: 4 });
  }

  update(dt, time) {
    const batman = this.engine.systems.find(s => s.constructor.name === 'Batman');
    if (!batman) return;
    const playerPos = batman.getPosition();

    // Check goto objectives
    if (this.activeObjective && this.activeObjective.type === 'goto' && !this.activeObjective.completed) {
      const dist = playerPos.distanceTo(this.activeObjective.position);
      if (dist < this.activeObjective.radius) {
        this.activeObjective.completed = true;
        this._checkMissionComplete();
      }
    }

    // Animate mission markers
    for (const marker of this.missionMarkers) {
      if (marker.mesh) {
        marker.mesh.rotation.y = time * 2;
        marker.mesh.position.y = 3 + Math.sin(time * 2 + marker.missionIndex) * 0.3;
        
        const mission = this.missions[marker.missionIndex];
        if (mission && !mission.started) {
          marker.mesh.visible = true;
          marker.mesh.material.opacity = 0.6 + Math.sin(time * 3) * 0.2;
        } else {
          marker.mesh.visible = false;
        }
      }
    }

    // Dialog display
    if (this.dialogQueue.length > 0 && !this.currentDialog) {
      this.currentDialog = this.dialogQueue.shift();
      this.dialogTimer = this.currentDialog.duration;
      this._showDialogUI(this.currentDialog);
    }
    if (this.currentDialog) {
      this.dialogTimer -= dt;
      if (this.dialogTimer <= 0) {
        this._hideDialogUI();
        this.currentDialog = null;
      }
    }
  }

  _showDialogUI(dialog) {
    let dialogEl = document.getElementById('mission-dialog');
    if (!dialogEl) {
      dialogEl = document.createElement('div');
      dialogEl.id = 'mission-dialog';
      dialogEl.style.cssText = `
        position:fixed;bottom:120px;left:50%;transform:translateX(-50%);
        background:rgba(0,0,0,0.8);border:1px solid rgba(245,166,35,0.3);
        padding:15px 30px;max-width:400px;text-align:center;z-index:200;
        transition:opacity 0.5s;
      `;
      document.body.appendChild(dialogEl);
    }
    dialogEl.innerHTML = `
      <div style="color:#f5a623;font-size:14px;letter-spacing:2px;margin-bottom:5px;">${dialog.title}</div>
      <div style="color:rgba(255,255,255,0.6);font-size:12px;">${dialog.text}</div>
    `;
    dialogEl.style.opacity = '1';
  }

  _hideDialogUI() {
    const dialogEl = document.getElementById('mission-dialog');
    if (dialogEl) {
      dialogEl.style.opacity = '0';
      setTimeout(() => dialogEl.remove(), 500);
    }
  }

  getActiveMission() { return this.activeMission; }
  getActiveObjective() { return this.activeObjective; }
}

export { MissionSystem };
