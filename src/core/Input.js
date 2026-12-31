// ============================================================
// INPUT MANAGER - Keyboard, Mouse, Gamepad input handling
// ============================================================
class InputManager {
  constructor() {
    this.keys = {};
    this.keysPressed = {};
    this.keysReleased = {};
    this.mouse = { x: 0, y: 0, dx: 0, dy: 0, buttons: {} };
    this.mouseButtonsPressed = {};
    this.mouseButtonsReleased = {};
    this.isLocked = false;
    this.sensitivity = 0.002;
    this._setupListeners();
  }

  _setupListeners() {
    document.addEventListener('keydown', (e) => {
      if (!this.keys[e.code]) this.keysPressed[e.code] = true;
      this.keys[e.code] = true;
    });
    document.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      this.keysReleased[e.code] = true;
    });
    document.addEventListener('mousemove', (e) => {
      if (this.isLocked) {
        this.mouse.dx += e.movementX;
        this.mouse.dy += e.movementY;
      }
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
    });
    document.addEventListener('mousedown', (e) => {
      this.mouse.buttons[e.button] = true;
      this.mouseButtonsPressed[e.button] = true;
    });
    document.addEventListener('mouseup', (e) => {
      this.mouse.buttons[e.button] = false;
      this.mouseButtonsReleased[e.button] = true;
    });
    document.addEventListener('wheel', (e) => {
      this.mouse.scrollDelta = e.deltaY;
    });
  }

  lock() {
    document.body.requestPointerLock();
    document.addEventListener('pointerlockchange', () => {
      this.isLocked = document.pointerLockElement === document.body;
    });
  }

  unlock() {
    if (document.pointerLockElement) document.exitPointerLock();
    this.isLocked = false;
  }

  isKeyDown(code) { return !!this.keys[code]; }
  isKeyPressed(code) { return !!this.keysPressed[code]; }
  isKeyReleased(code) { return !!this.keysReleased[code]; }
  isMouseDown(button) { return !!this.mouse.buttons[button]; }
  isMousePressed(button) { return !!this.mouseButtonsPressed[button]; }
  isMouseReleased(button) { return !!this.mouseButtonsReleased[button]; }

  getMovementVector() {
    const forward = (this.keys['KeyW'] ? 1 : 0) - (this.keys['KeyS'] ? 1 : 0);
    const right = (this.keys['KeyD'] ? 1 : 0) - (this.keys['KeyA'] ? 1 : 0);
    return { forward, right };
  }

  getMouseDelta() {
    return { dx: this.mouse.dx * this.sensitivity, dy: this.mouse.dy * this.sensitivity };
  }

  update() {
    this.keysPressed = {};
    this.keysReleased = {};
    this.mouseButtonsPressed = {};
    this.mouseButtonsReleased = {};
    this.mouse.dx = 0;
    this.mouse.dy = 0;
    this.mouse.scrollDelta = 0;
  }
}

export { InputManager };
