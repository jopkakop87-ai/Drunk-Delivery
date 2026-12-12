export class Input {
  constructor() {
    this.forward = false;
    this.backward = false;
    this.left = false;
    this.right = false;
    this.jumpQueued = false;
    this.shoveQueued = false;
    this.keys = new Set();

    window.addEventListener('keydown', (e) => this.onKey(e, true));
    window.addEventListener('keyup', (e) => this.onKey(e, false));

    const clearKeys = () => {
      this.keys.clear();
      this.forward = false;
      this.backward = false;
      this.left = false;
      this.right = false;
    };
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearKeys();
    });
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement) clearKeys();
    });
  }

  onKey(e, down) {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (down) this.keys.add(e.code); else this.keys.delete(e.code);
    switch (e.code) {
      case 'KeyW': case 'ArrowUp': this.forward = down; break;
      case 'KeyS': case 'ArrowDown': this.backward = down; break;
      case 'KeyA': case 'ArrowLeft': this.left = down; break;
      case 'KeyD': case 'ArrowRight': this.right = down; break;
      case 'Space':
        if (down && !this.jumpQueued) this.jumpQueued = true;
        e.preventDefault();
        break;
      case 'KeyE':
        if (down && !this.shoveQueued) this.shoveQueued = true;
        break;
    }
  }

  consumeJump() {
    const j = this.jumpQueued;
    this.jumpQueued = false;
    return j;
  }

  consumeShove() {
    const s = this.shoveQueued;
    this.shoveQueued = false;
    return s;
  }
}