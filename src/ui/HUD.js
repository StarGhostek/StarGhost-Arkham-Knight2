// ============================================================
// HUD - Minimal, cinematic user interface
// ============================================================
import { MathUtils } from '../utils/Helpers.js';

class HUD {
  constructor() {
    this.engine = null;
    this.container = null;
    this.elements = {};
    this.isMapOpen = false;
    this.notifications = [];
    this.missionText = '';
    this.objectiveText = '';
    this.comboDisplay = { count: 0, opacity: 0, scale: 1 };
    this.damageIndicator = 0;
    this.scanResultText = '';
    this.scanTimer = 0;
    this.vehicleHUD = { speed: 0, maxSpeed: 45, health: 100, boost: 100 };
    this.detectorActive = false;
    this.evidenceCount = 0;
    this.gadgets = ['batarang', 'smokeBomb', 'explosiveGel', 'empDisruptor'];
    this.selectedGadget = 0;
    this.encounterInfo = null;
    this.encounterTimer = 0;
  }

  init(engine) {
    this.engine = engine;
    this._createHUD();
    this._setupListeners();
  }

  _createHUD() {
    this.container = document.createElement('div');
    this.container.id = 'game-hud';
    this.container.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100%; height: 100%;
      pointer-events: none; z-index: 100; font-family: 'Segoe UI', sans-serif;
    `;
    document.body.appendChild(this.container);

    // Health bar
    this.elements.healthBar = this._createElement(`
      <div style="position:absolute;bottom:30px;left:30px;display:flex;align-items:center;gap:10px;">
        <div style="width:200px;height:6px;background:rgba(255,255,255,0.1);border-radius:3px;overflow:hidden;">
          <div id="health-fill" style="width:100%;height:100%;background:linear-gradient(90deg,#ff3333,#ff6644);border-radius:3px;transition:width 0.3s;"></div>
        </div>
        <span style="color:rgba(255,255,255,0.6);font-size:11px;letter-spacing:2px;">HEALTH</span>
      </div>
    `);

    // Focus bar
    this.elements.focusBar = this._createElement(`
      <div style="position:absolute;bottom:50px;left:30px;display:flex;align-items:center;gap:10px;">
        <div style="width:150px;height:4px;background:rgba(255,255,255,0.1);border-radius:2px;overflow:hidden;">
          <div id="focus-fill" style="width:100%;height:100%;background:linear-gradient(90deg,#4488ff,#66aaff);border-radius:2px;transition:width 0.3s;"></div>
        </div>
        <span style="color:rgba(255,255,255,0.4);font-size:10px;letter-spacing:2px;">FOCUS</span>
      </div>
    `);

    // Gadget selection
    this.elements.gadgets = this._createElement(`
      <div style="position:absolute;bottom:30px;right:30px;display:flex;gap:8px;">
        ${this.gadgets.map((g, i) => `
          <div class="gadget-slot" data-index="${i}" style="
            width:50px;height:50px;border:1px solid rgba(255,255,255,0.2);
            background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;
            flex-direction:column;border-radius:4px;transition:all 0.2s;
          ">
            <div style="font-size:16px;">${this._getGadgetIcon(g)}</div>
            <span style="font-size:8px;color:rgba(255,255,255,0.4);margin-top:2px;">${i + 1}</span>
          </div>
        `).join('')}
      </div>
    `);

    // Combo counter
    this.elements.combo = this._createElement(`
      <div id="combo-display" style="
        position:absolute;top:50%;right:50px;transform:translateY(-50%);
        text-align:right;opacity:0;transition:opacity 0.3s;
      ">
        <div style="font-size:48px;color:#f5a623;font-weight:bold;text-shadow:0 0 20px rgba(245,166,35,0.5);" id="combo-count">0</div>
        <div style="font-size:12px;color:rgba(245,166,35,0.7);letter-spacing:4px;">COMBO</div>
      </div>
    `);

    // Objective tracker
    this.elements.objective = this._createElement(`
      <div style="position:absolute;top:30px;left:30px;max-width:300px;">
        <div id="mission-title" style="font-size:14px;color:#f5a623;letter-spacing:2px;margin-bottom:5px;"></div>
        <div id="objective-text" style="font-size:12px;color:rgba(255,255,255,0.6);line-height:1.5;"></div>
      </div>
    `);

    // Crosshair
    this.elements.crosshair = this._createElement(`
      <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);">
        <div style="width:20px;height:20px;border:1px solid rgba(255,255,255,0.3);border-radius:50%;"></div>
        <div style="position:absolute;top:50%;left:50%;width:2px;height:2px;background:rgba(255,255,255,0.5);transform:translate(-50%,-50%);border-radius:50%;"></div>
      </div>
    `);

    // Damage indicator
    this.elements.damageOverlay = this._createElement(`
      <div id="damage-overlay" style="
        position:absolute;top:0;left:0;width:100%;height:100%;
        border:3px solid transparent;transition:border-color 0.2s;pointer-events:none;
      "></div>
    `);

    // Detective mode scan result
    this.elements.scanResult = this._createElement(`
      <div id="scan-result" style="
        position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
        text-align:center;opacity:0;transition:opacity 0.5s;
      ">
        <div style="font-size:12px;color:#00aaff;letter-spacing:3px;margin-bottom:5px;">EVIDENCE ANALYZED</div>
        <div id="scan-text" style="font-size:14px;color:rgba(255,255,255,0.8);"></div>
      </div>
    `);

    // Vehicle HUD
    this.elements.vehicleHUD = this._createElement(`
      <div id="vehicle-hud" style="
        position:absolute;bottom:30px;left:50%;transform:translateX(-50%);
        display:none;text-align:center;
      ">
        <div style="display:flex;align-items:end;gap:20px;">
          <div>
            <div id="vehicle-speed" style="font-size:36px;color:rgba(255,255,255,0.8);font-weight:bold;">0</div>
            <div style="font-size:10px;color:rgba(255,255,255,0.4);letter-spacing:2px;">KM/H</div>
          </div>
          <div style="width:200px;">
            <div style="height:4px;background:rgba(255,255,255,0.1);border-radius:2px;overflow:hidden;margin-bottom:4px;">
              <div id="vehicle-boost" style="width:100%;height:100%;background:linear-gradient(90deg,#ff6600,#ffaa00);border-radius:2px;"></div>
            </div>
            <div style="height:6px;background:rgba(255,255,255,0.1);border-radius:3px;overflow:hidden;">
              <div id="vehicle-health" style="width:100%;height:100%;background:linear-gradient(90deg,#ff3333,#ff6644);border-radius:3px;"></div>
            </div>
            <div style="font-size:10px;color:rgba(255,255,255,0.4);letter-spacing:2px;margin-top:4px;">BATMOBILE</div>
          </div>
        </div>
      </div>
    `);

    // Map
    this.elements.map = this._createElement(`
      <div id="game-map" style="
        position:absolute;top:0;left:0;width:100%;height:100%;
        background:rgba(0,0,0,0.9);display:none;
        align-items:center;justify-content:center;flex-direction:column;
      ">
        <div style="font-size:20px;color:#f5a623;letter-spacing:4px;margin-bottom:20px;">GOTHAM CITY</div>
        <canvas id="map-canvas" width="600" height="600" style="border:1px solid rgba(255,255,255,0.1);"></canvas>
        <div style="font-size:11px;color:rgba(255,255,255,0.3);margin-top:10px;">Press TAB to close</div>
      </div>
    `);

    // Minimap
    this.elements.minimap = this._createElement(`
      <div style="position:absolute;top:30px;right:30px;">
        <canvas id="minimap-canvas" width="150" height="150" style="
          border:1px solid rgba(255,255,255,0.1);border-radius:4px;
          background:rgba(0,0,0,0.5);
        "></canvas>
      </div>
    `);

    // Encounter indicator
    this.elements.encounter = this._createElement(`
      <div id="encounter-indicator" style="
        position:absolute;top:80px;left:50%;transform:translateX(-50%);
        text-align:center;opacity:0;transition:opacity 0.3s;
      ">
        <div style="font-size:12px;color:#ff4444;letter-spacing:3px;">COMBAT ENCOUNTER</div>
        <div id="enemy-count" style="font-size:20px;color:rgba(255,255,255,0.8);margin-top:5px;"></div>
      </div>
    `);

    // Notification area
    this.elements.notifications = this._createElement(`
      <div id="notifications" style="
        position:absolute;top:50%;left:50%;transform:translate(-50%,60px);
        text-align:center;
      "></div>
    `);
  }

  _getGadgetIcon(gadget) {
    switch (gadget) {
      case 'batarang': return '⬡';
      case 'smokeBomb': return '◎';
      case 'explosiveGel': return '◉';
      case 'empDisruptor': return '⚡';
      default: return '?';
    }
  }

  _createElement(html) {
    const div = document.createElement('div');
    div.innerHTML = html;
    this.container.appendChild(div.firstElementChild || div);
    return div;
  }

  _setupListeners() {
    this.engine.eventBus.on('playerDamaged', (data) => {
      this.damageIndicator = 1;
      const overlay = document.getElementById('damage-overlay');
      if (overlay) overlay.style.borderColor = `rgba(255,0,0,${0.5})`;
      setTimeout(() => {
        if (overlay) overlay.style.borderColor = 'transparent';
      }, 300);
    });

    this.engine.eventBus.on('comboUpdate', (data) => {
      this.comboDisplay.count = data.count;
      const comboEl = document.getElementById('combo-display');
      const countEl = document.getElementById('combo-count');
      if (comboEl) comboEl.style.opacity = data.count > 0 ? '1' : '0';
      if (countEl) countEl.textContent = data.count;
    });

    this.engine.eventBus.on('evidenceFound', (data) => {
      this.scanResultText = data.scene.description;
      this.scanTimer = 3;
      this.evidenceCount++;
    });

    this.engine.eventBus.on('detectiveModeChanged', (data) => {
      this.detectorActive = data.active;
    });

    this.engine.eventBus.on('vehicleUpdate', (data) => {
      this.vehicleHUD = data;
    });

    this.engine.eventBus.on('enteredVehicle', () => {
      const vhud = document.getElementById('vehicle-hud');
      if (vhud) vhud.style.display = 'block';
    });

    this.engine.eventBus.on('exitedVehicle', () => {
      const vhud = document.getElementById('vehicle-hud');
      if (vhud) vhud.style.display = 'none';
    });

    this.engine.eventBus.on('encounterStarted', (data) => {
      this.encounterInfo = data;
      this.encounterTimer = 5;
    });

    this.engine.eventBus.on('enemyDefeated', (data) => {
      if (data.stealth) {
        this._showNotification('Silent Takedown', '#00ff66');
      }
    });
  }

  _showNotification(text, color = '#ffffff') {
    const container = document.getElementById('notifications');
    if (!container) return;
    const notif = document.createElement('div');
    notif.style.cssText = `
      color:${color};font-size:14px;letter-spacing:2px;margin-bottom:5px;
      opacity:0;transition:opacity 0.3s;
    `;
    notif.textContent = text;
    container.appendChild(notif);
    setTimeout(() => notif.style.opacity = '1', 50);
    setTimeout(() => {
      notif.style.opacity = '0';
      setTimeout(() => container.removeChild(notif), 300);
    }, 2000);
  }

  update(dt, time) {
    const batman = this.engine.systems.find(s => s.constructor.name === 'Batman');
    const combat = this.engine.systems.find(s => s.constructor.name === 'CombatSystem');
    const detective = this.engine.systems.find(s => s.constructor.name === 'DetectiveMode');

    // Update health bar
    if (batman) {
      const healthFill = document.getElementById('health-fill');
      const focusFill = document.getElementById('focus-fill');
      if (healthFill) healthFill.style.width = (batman.health / batman.maxHealth * 100) + '%';
      if (focusFill) focusFill.style.width = (batman.focus / batman.maxFocus * 100) + '%';
      
      // Update selected gadget highlight
      this.selectedGadget = batman.selectedGadget;
      const slots = document.querySelectorAll('.gadget-slot');
      slots.forEach((slot, i) => {
        slot.style.borderColor = i === this.selectedGadget ? '#f5a623' : 'rgba(255,255,255,0.2)';
        slot.style.background = i === this.selectedGadget ? 'rgba(245,166,35,0.1)' : 'rgba(0,0,0,0.5)';
      });
    }

    // Vehicle HUD
    if (batman && batman.inVehicle) {
      const speedEl = document.getElementById('vehicle-speed');
      const boostEl = document.getElementById('vehicle-boost');
      const vhEl = document.getElementById('vehicle-health');
      if (speedEl) speedEl.textContent = Math.round(this.vehicleHUD.speed * 3.6);
      if (boostEl) boostEl.style.width = this.vehicleHUD.boost + '%';
      if (vhEl) vhEl.style.width = this.vehicleHUD.health + '%';
    }

    // Scan result display
    if (this.scanTimer > 0) {
      this.scanTimer -= dt;
      const scanEl = document.getElementById('scan-result');
      const textEl = document.getElementById('scan-text');
      if (scanEl) scanEl.style.opacity = this.scanTimer > 0.5 ? '1' : String(this.scanTimer * 2);
      if (textEl) textEl.textContent = this.scanResultText;
    }

    // Encounter indicator
    if (combat) {
      const enemyCount = combat.getEnemyCount();
      const encounterEl = document.getElementById('encounter-indicator');
      const enemyCountEl = document.getElementById('enemy-count');
      if (enemyCount > 0) {
        if (encounterEl) encounterEl.style.opacity = '1';
        if (enemyCountEl) enemyCountEl.textContent = `${enemyCount} enemies remaining`;
      } else {
        if (encounterEl) encounterEl.style.opacity = '0';
      }
    }

    // Map toggle
    if (this.engine.input.isKeyPressed('Tab')) {
      this.isMapOpen = !this.isMapOpen;
      const mapEl = document.getElementById('game-map');
      if (mapEl) mapEl.style.display = this.isMapOpen ? 'flex' : 'none';
      if (this.isMapOpen) this._drawMap(batman, combat, detective);
    }

    // Minimap
    this._drawMinimap(batman, combat, detective);
  }

  _drawMap(batman, combat, detective) {
    const canvas = document.getElementById('map-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const scale = w / 800;
    
    ctx.fillStyle = '#0a0a15';
    ctx.fillRect(0, 0, w, h);

    // Grid
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < w; i += 30) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(w, i); ctx.stroke();
    }

    // Buildings
    const city = this.engine.systems.find(s => s.constructor.name === 'CityGenerator');
    if (city) {
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      for (const b of city.buildings) {
        const bx = (b.position.x + 400) * scale;
        const bz = (b.position.z + 400) * scale;
        ctx.fillRect(bx - b.width * scale / 2, bz - b.depth * scale / 2, b.width * scale, b.depth * scale);
      }
    }

    // Enemies
    if (combat) {
      for (const enemy of combat.getActiveEnemies()) {
        const ex = (enemy.position.x + 400) * scale;
        const ez = (enemy.position.z + 400) * scale;
        ctx.fillStyle = '#ff3333';
        ctx.beginPath(); ctx.arc(ex, ez, 4, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Evidence
    if (detective) {
      for (const scene of detective.crimeScenes) {
        if (!scene.scanned) {
          const sx = (scene.position.x + 400) * scale;
          const sz = (scene.position.z + 400) * scale;
          ctx.fillStyle = '#00aaff';
          ctx.beginPath(); ctx.arc(sx, sz, 3, 0, Math.PI * 2); ctx.fill();
        }
      }
    }

    // Player
    if (batman) {
      const px = (batman.position.x + 400) * scale;
      const pz = (batman.position.z + 400) * scale;
      ctx.fillStyle = '#f5a623';
      ctx.beginPath(); ctx.arc(px, pz, 5, 0, Math.PI * 2); ctx.fill();
      
      // Direction indicator
      ctx.strokeStyle = '#f5a623';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px, pz);
      ctx.lineTo(px - Math.sin(batman.targetRotation) * 15, pz - Math.cos(batman.targetRotation) * 15);
      ctx.stroke();
    }

    // Batmobile
    const batmobile = this.engine.systems.find(s => s.constructor.name === 'Batmobile');
    if (batmobile) {
      const bx = (batmobile.position.x + 400) * scale;
      const bz = (batmobile.position.z + 400) * scale;
      ctx.fillStyle = '#666688';
      ctx.fillRect(bx - 4, bz - 6, 8, 12);
    }

    // District labels
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.font = '10px sans-serif';
    ctx.fillText('DOWNTOWN', w * 0.45, h * 0.45);
    ctx.fillText('OLD TOWN', w * 0.15, h * 0.5);
    ctx.fillText('INDUSTRIAL', w * 0.7, h * 0.7);
    ctx.fillText('RESIDENTIAL', w * 0.3, h * 0.7);
  }

  _drawMinimap(batman, combat, detective) {
    const canvas = document.getElementById('minimap-canvas');
    if (!canvas || this.isMapOpen) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(0, 0, w, h);

    if (!batman) return;
    const scale = w / 100;
    const cx = w / 2;
    const cy = h / 2;

    // Buildings on minimap
    const city = this.engine.systems.find(s => s.constructor.name === 'CityGenerator');
    if (city) {
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      for (const b of city.buildings) {
        const rx = (b.position.x - batman.position.x) * scale + cx;
        const rz = (b.position.z - batman.position.z) * scale + cy;
        if (rx < -10 || rx > w + 10 || rz < -10 || rz > h + 10) continue;
        const bw = Math.max(2, b.width * scale);
        const bd = Math.max(2, b.depth * scale);
        ctx.fillRect(rx - bw / 2, rz - bd / 2, bw, bd);
      }
    }

    // Enemies on minimap
    if (combat) {
      ctx.fillStyle = '#ff3333';
      for (const enemy of combat.getActiveEnemies()) {
        const ex = (enemy.position.x - batman.position.x) * scale + cx;
        const ez = (enemy.position.z - batman.position.z) * scale + cy;
        if (ex < 0 || ex > w || ez < 0 || ez > h) continue;
        ctx.beginPath(); ctx.arc(ex, ez, 3, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Evidence on minimap (if detective mode active)
    if (detective && detective.getActive()) {
      ctx.fillStyle = '#00aaff';
      for (const scene of detective.crimeScenes) {
        if (scene.scanned) continue;
        const sx = (scene.position.x - batman.position.x) * scale + cx;
        const sz = (scene.position.z - batman.position.z) * scale + cy;
        if (sx < 0 || sx > w || sz < 0 || sz > h) continue;
        ctx.beginPath(); ctx.arc(sx, sz, 2, 0, Math.PI * 2); ctx.fill();
      }
    }

    // Batmobile
    const batmobile = this.engine.systems.find(s => s.constructor.name === 'Batmobile');
    if (batmobile) {
      const bx = (batmobile.position.x - batman.position.x) * scale + cx;
      const bz = (batmobile.position.z - batman.position.z) * scale + cy;
      if (bx > 0 && bx < w && bz > 0 && bz < h) {
        ctx.fillStyle = '#666688';
        ctx.fillRect(bx - 3, bz - 3, 6, 6);
      }
    }

    // Player arrow
    ctx.fillStyle = '#f5a623';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-batman.targetRotation);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(-4, 4);
    ctx.lineTo(4, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Border
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.strokeRect(0, 0, w, h);
  }
}

export { HUD };
