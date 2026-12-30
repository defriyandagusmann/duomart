// Unified Keyboard + Responsive Multi-Touch Virtual Joystick & Action Controls
export class InputManager {
  constructor() {
    this.keys = new Set();
    this.joyVec = { x: 0, y: 0 };
    this.joyPointerId = null;
    this.joyOrigin = { x: 0, y: 0 };
    this.touchAction = false;
    this.touchDash = false;
    this.maxJoyR = 46;

    this.joyBase = null;
    this.joyKnob = null;
    this.actionBtn = null;
    this.dashBtn = null;

    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };
    this._onBlur = () => {
      this.keys.clear();
      this.joyVec = { x: 0, y: 0 };
      this.touchAction = false;
      this.touchDash = false;
      this.joyPointerId = null;
      this._resetKnob();
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
  }

  bindTouchControls({ joyZone, joyKnob, actionBtn, dashBtn }) {
    this.joyBase = joyZone;
    this.joyKnob = joyKnob;
    this.actionBtn = actionBtn;
    this.dashBtn = dashBtn;

    if (joyZone) {
      joyZone.addEventListener('pointerdown', (e) => {
        if (this.joyPointerId !== null) return;
        e.preventDefault();
        this.joyPointerId = e.pointerId;
        joyZone.setPointerCapture(e.pointerId);
        const rect = joyZone.getBoundingClientRect();
        this.joyOrigin = {
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2
        };
        this._updateJoy(e.clientX, e.clientY);
      });

      joyZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        e.preventDefault();
        this._updateJoy(e.clientX, e.clientY);
      });

      const endJoy = (e) => {
        if (e.pointerId !== this.joyPointerId) return;
        this.joyPointerId = null;
        this.joyVec = { x: 0, y: 0 };
        this._resetKnob();
      };
      joyZone.addEventListener('pointerup', endJoy);
      joyZone.addEventListener('pointercancel', endJoy);
    }

    if (actionBtn) {
      const down = (e) => {
        e.preventDefault();
        this.touchAction = true;
        actionBtn.classList.add('is-pressed');
      };
      const up = (e) => {
        e.preventDefault();
        this.touchAction = false;
        actionBtn.classList.remove('is-pressed');
      };
      actionBtn.addEventListener('pointerdown', down);
      actionBtn.addEventListener('pointerup', up);
      actionBtn.addEventListener('pointercancel', up);
      actionBtn.addEventListener('pointerleave', up);
    }

    if (dashBtn) {
      const down = (e) => {
        e.preventDefault();
        this.touchDash = true;
        dashBtn.classList.add('is-pressed');
      };
      const up = (e) => {
        e.preventDefault();
        this.touchDash = false;
        dashBtn.classList.remove('is-pressed');
      };
      dashBtn.addEventListener('pointerdown', down);
      dashBtn.addEventListener('pointerup', up);
      dashBtn.addEventListener('pointercancel', up);
      dashBtn.addEventListener('pointerleave', up);
    }
  }

  _updateJoy(cx, cy) {
    const dx = cx - this.joyOrigin.x;
    const dy = cy - this.joyOrigin.y;
    const d = Math.hypot(dx, dy);
    const clamped = Math.min(d, this.maxJoyR);
    const nx = d > 0.001 ? dx / d : 0;
    const ny = d > 0.001 ? dy / d : 0;
    const strength = clamped / this.maxJoyR;
    this.joyVec = {
      x: strength > 0.12 ? nx * strength : 0,
      y: strength > 0.12 ? ny * strength : 0
    };
    if (this.joyKnob) {
      this.joyKnob.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
    }
  }

  _resetKnob() {
    if (this.joyKnob) {
      this.joyKnob.style.transform = 'translate(0px, 0px)';
    }
  }

  getPlayer1Input(allowArrows = true) {
    let mx = this.joyVec.x;
    let my = this.joyVec.y;
    if (this.keys.has('KeyW') || (allowArrows && this.keys.has('ArrowUp'))) my -= 1;
    if (this.keys.has('KeyS') || (allowArrows && this.keys.has('ArrowDown'))) my += 1;
    if (this.keys.has('KeyA') || (allowArrows && this.keys.has('ArrowLeft'))) mx -= 1;
    if (this.keys.has('KeyD') || (allowArrows && this.keys.has('ArrowRight'))) mx += 1;

    const action =
      this.touchAction ||
      this.keys.has('Space') ||
      this.keys.has('KeyE') ||
      this.keys.has('KeyF') ||
      (allowArrows && this.keys.has('Enter'));

    const dash =
      this.touchDash ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('KeyG') ||
      (allowArrows && this.keys.has('ShiftRight'));

    return { mx, my, action, dash };
  }

  getPlayer2KeyboardInput() {
    let mx = 0;
    let my = 0;
    if (this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('ArrowRight')) mx += 1;
    const action = this.keys.has('Enter') || this.keys.has('Slash') || this.keys.has('KeyK');
    const dash = this.keys.has('ShiftRight') || this.keys.has('KeyL');
    return { mx, my, action, dash };
  }
}
