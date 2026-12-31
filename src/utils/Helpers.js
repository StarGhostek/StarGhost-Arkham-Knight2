// ============================================================
// EVENT BUS - Central communication between game systems
// ============================================================
class EventBus {
  constructor() { this.listeners = {}; }
  on(event, callback) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(callback);
  }
  off(event, callback) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(cb => cb !== callback);
  }
  emit(event, data) {
    if (!this.listeners[event]) return;
    this.listeners[event].forEach(cb => cb(data));
  }
}

// ============================================================
// MATH UTILITIES
// ============================================================
const MathUtils = {
  lerp: (a, b, t) => a + (b - a) * t,
  clamp: (v, min, max) => Math.max(min, Math.min(max, v)),
  map: (v, a1, a2, b1, b2) => b1 + (v - a1) * (b2 - b1) / (a2 - a1),
  smoothstep: (t) => t * t * (3 - 2 * t),
  distance2D: (x1, z1, x2, z2) => Math.sqrt((x2-x1)**2 + (z2-z1)**2),
  randomRange: (min, max) => min + Math.random() * (max - min),
  randomInt: (min, max) => Math.floor(Math.random() * (max - min + 1)) + min,
  angleLerp: (a, b, t) => {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * t;
  },
  gaussianRandom: () => {
    let u = 0, v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  }
};

export { EventBus, MathUtils };
