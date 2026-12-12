import * as THREE from 'three';
import { CourierModel } from './player.js';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SEND_INTERVAL_MS = 50;
const DEFAULT_SERVER_URL = 'ws://127.0.0.1:8080';

function randomRoomCode() {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
}

class RemoteCourier {
  constructor(scene, colorScheme = 'orange') {
    this.peerId = null;
    this.model = new CourierModel(scene, colorScheme);
    this.group = this.model.group;

    this.targetPosition = new THREE.Vector3();
    this.prevFramePos = new THREE.Vector3();
    this.targetYaw = 0;
    this.hasTarget = false;
    this.visibleFinished = false;
    this.pizzaCount = -1;
    this.nickname = '';
    this.finishTime = 0;
    this.finishSeenAt = null;

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    this.nameCanvas = canvas;
    this.nameTexture = new THREE.CanvasTexture(canvas);
    this.nameTexture.colorSpace = THREE.SRGBColorSpace;
    this.nameSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.nameTexture, transparent: true, depthTest: false })
    );
    this.nameSprite.scale.set(2.6, 0.65, 1);
    this.nameSprite.position.y = 4.1;
    this.nameSprite.renderOrder = 10;
    this.group.add(this.nameSprite);

    this._drawNameplate();
  }

  _drawNameplate() {
    const ctx = this.nameCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 512, 128);
    ctx.font = 'bold 46px system-ui, "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = `${this.nickname} • 🍕 ${Math.max(0, this.pizzaCount)}`;
    let w = 512 - 24;
    try {
      const m = ctx.measureText(text);
      if (m.width > 0) w = Math.min(508, m.width + 64);
    } catch (e) {}
    const x0 = (512 - w) / 2;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(x0, 24, w, 80, 26);
      ctx.fill();
    } else {
      ctx.fillRect(x0, 24, w, 80);
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, 256, 66);
    this.nameTexture.needsUpdate = true;
  }

  setNameplate(nickname, pizzas) {
    const nick = typeof nickname === 'string' ? nickname.slice(0, 14) : '';
    if (nick && nick !== this.nickname) {
      this.nickname = nick;
      this._drawNameplate();
    } else if (!this.nickname && !nick) {
      this.nickname = '???';
      this._drawNameplate();
    }
    const p = typeof pizzas === 'number' ? Math.round(pizzas) : -1;
    if (p >= 0 && p !== this.pizzaCount) {
      this.pizzaCount = p;
      this._drawNameplate();
    }
  }

  setPizzaCount(count) {
    if (count < 0) return;
    this.model.setPizzaCount(count);
  }

  setTarget(state) {
    if (typeof state.x !== 'number' || typeof state.y !== 'number' || typeof state.z !== 'number') return;
    this.targetPosition.set(state.x, state.y, state.z);
    this.targetYaw = state.rotY || 0;
    if (!this.hasTarget) {
      this.group.position.copy(this.targetPosition);
      this.prevFramePos.copy(this.targetPosition);
      this.model.bodyMesh.rotation.y = this.targetYaw;
      this.hasTarget = true;
    }
    this.visibleFinished = !!state.finished;
    if (this.visibleFinished && this.finishSeenAt == null) {
      this.finishSeenAt = performance.now();
    }
    const pizzas = typeof state.pizzas === 'number' ? Math.round(state.pizzas) : -1;
    if (pizzas !== this.pizzaCount) {
      this.pizzaCount = pizzas;
      this.setPizzaCount(pizzas);
      this._drawNameplate();
    }
    if (typeof state.nickname === 'string') this.setNameplate(state.nickname, null);
    if (typeof state.finishTime === 'number' && isFinite(state.finishTime)) {
      this.finishTime = Math.max(0, state.finishTime);
    }
  }

  update(dt, time) {
    if (!this.hasTarget) return;

    const blend = Math.min(1, dt * 12);
    this.group.position.lerp(this.targetPosition, blend);

    let dy = this.targetYaw - this.model.bodyMesh.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    this.model.bodyMesh.rotation.y += dy * blend;

    this.model.updateLimbs(dt, time);

    this.group.visible = !this.visibleFinished;
  }

  dispose(scene) {
    this.model.dispose(scene);
    if (this.nameSprite) {
      this.group.remove(this.nameSprite);
      if (this.nameSprite.material) this.nameSprite.material.dispose();
      this.nameSprite = null;
    }
    if (this.nameTexture) {
      this.nameTexture.dispose();
      this.nameTexture = null;
    }
  }
}

export class Multiplayer {
  constructor({ onPeerConnected, onStatus, onError, onPeerLevelChange, onShove, serverUrl } = {}) {
    this.onPeerConnected = onPeerConnected || (() => {});
    this.onStatus = onStatus || (() => {});
    this.onError = onError || (() => {});
    this.onPeerLevelChange = onPeerLevelChange || (() => {});
    this.onShove = onShove || (() => {});
    this.serverUrl = serverUrl || import.meta.env?.VITE_MP_SERVER_URL || DEFAULT_SERVER_URL;
    this.ws = null;
    this.peerId = 'peer';
    this.remotes = new Map();
    this.localState = { x: 0, y: 1.2, z: 0, rotY: 0, pizzas: 4, level: 1, finished: false, finishTime: 0, nickname: '' };
    this.sendTimer = null;
    this.role = 'offline';
    this.roomCode = null;
    this.sceneRef = null;
    this.peerPresent = false;
    this.localCourier = null;
    this.lastRemoteLevel = 0;
  }

  setLocalCourier(courier) {
    this.localCourier = courier || null;
    this._applyLocalColor();
  }

  _applyLocalColor() {
    if (!this.localCourier || typeof this.localCourier.setColorScheme !== 'function') return;
    const scheme = this.role === 'guest' && this.roomCode ? 'orange' : 'blue';
    this.localCourier.setColorScheme(scheme);
  }

  createRoom(scene) {
    const code = randomRoomCode();
    this._connect(scene, code, 'host', 'create');
    return code;
  }

  joinRoom(code, scene) {
    code = (code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(code)) {
      this.onError('Неверный код комнаты');
      return false;
    }
    this._connect(scene, code, 'guest', 'join');
    return true;
  }

  _connect(scene, code, role, action) {
    this.disconnect();
    this.role = role;
    this.roomCode = code;
    this.sceneRef = scene;
    if (role === 'guest') {
      this._applyLocalColor();
    }
    this.onStatus('Подключение к серверу...');

    let ws;
    try {
      ws = new WebSocket(this.serverUrl);
    } catch (e) {
      console.warn('[multiplayer] websocket failed', e);
      this.roomCode = null;
      this.role = 'offline';
      this.onError('Ошибка сети: не удалось подключиться');
      return;
    }

    this.ws = ws;
    let opened = false;
    const self = this;

    ws.onopen = () => {
      if (self.ws !== ws) return;
      opened = true;
      ws.send(JSON.stringify({ type: action, roomId: code }));
      if (role === 'host') {
        self.onStatus(`Комната ${code}: ждём друга...`);
      } else {
        self.onStatus('Вход в комнату...');
      }
    };

    ws.onmessage = (event) => {
      if (self.ws !== ws) return;
      let msg;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }
      self._handleMessage(msg, scene);
    };

    ws.onerror = () => {};

    ws.onclose = () => {
      if (self.ws !== ws) return;
      const codeNow = self.roomCode;
      const wasOpened = opened;
      self.disconnect();
      self.onError(wasOpened ? 'Соединение с сервером потеряно' : 'Сервер недоступен. Запустите: npm run server');
    };

    this._startSending();
  }

  _handleMessage(msg, scene) {
    switch (msg.type) {
      case 'created':
        this.onStatus(`Комната ${this.roomCode}: ждём друга...`);
        break;

      case 'joined':
        this.peerPresent = true;
        this._applyLocalColor();
        this.onStatus('Друг подключён!');
        this.onPeerConnected(this.peerId);
        break;

      case 'peer_joined':
        this.peerPresent = true;
        this._applyLocalColor();
        this.onStatus('Друг подключён!');
        this.onPeerConnected(this.peerId);
        break;

      case 'state': {
        const data = msg.state;
        if (!data || typeof data !== 'object') return;
        let remote = this.remotes.get(this.peerId);
        if (!remote && scene) {
          remote = new RemoteCourier(scene, this.role === 'guest' ? 'blue' : 'orange');
          remote.peerId = this.peerId;
          this.remotes.set(this.peerId, remote);
        }
        if (remote) remote.setTarget(data);
        const peerLevel = typeof data.level === 'number' ? Math.round(data.level) : null;
        if (peerLevel && peerLevel !== this.lastRemoteLevel) {
          this.lastRemoteLevel = peerLevel;
          this.onPeerLevelChange(peerLevel);
        }
        break;
      }

      case 'peer_left': {
        const remote = this.remotes.get(this.peerId);
        if (remote && scene) {
          remote.dispose(scene);
          this.remotes.delete(this.peerId);
        }
        this.peerPresent = false;
        this.lastRemoteLevel = 0;
        if (this.role === 'guest') {
          this._applyLocalColor();
        }
        if (this.roomCode) {
          this.onStatus(`Друг отключился. Код: ${this.roomCode} — ждём...`);
        }
        break;
      }

      case 'shove': {
        console.log('SHOVE received', msg);
        const dirX = typeof msg.dirX === 'number' ? msg.dirX : 0;
        const dirZ = typeof msg.dirZ === 'number' ? msg.dirZ : 0;
        this.onShove(dirX, dirZ);
        break;
      }

      case 'error':
        console.warn('[multiplayer]', msg.message);
        this.onError(msg.message || 'Ошибка сервера');
        break;

      default:
        break;
    }
  }

  setLocalState(state) {
    Object.assign(this.localState, state);
  }

  setNickname(nick) {
    const value = typeof nick === 'string' ? nick.trim().slice(0, 14) : '';
    this.localState.nickname = value;
  }

  getPeerSummary() {
    const remote = this.remotes.get(this.peerId);
    if (!remote) return null;
    return {
      nickname: remote.nickname || '???',
      pizzas: Math.max(0, remote.pizzaCount),
      finished: !!remote.visibleFinished,
      finishTime: remote.finishTime || 0,
    };
  }

  sendShove(dirX, dirZ) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    console.log('[multiplayer] shove отправлен:', dirX.toFixed(2), dirZ.toFixed(2));
    try {
      this.ws.send(JSON.stringify({ type: 'shove', dirX, dirZ }));
    } catch (e) {}
  }

  _startSending() {
    this._stopSending();
    const self = this;
    this.sendTimer = setInterval(() => {
      if (self.ws && self.ws.readyState === WebSocket.OPEN) {
        try {
          self.ws.send(JSON.stringify({ type: 'state', state: self.localState }));
        } catch (e) {}
      }
    }, SEND_INTERVAL_MS);
  }

  _stopSending() {
    if (this.sendTimer) {
      clearInterval(this.sendTimer);
      this.sendTimer = null;
    }
  }

  update(dt, scene) {
    const time = performance.now() * 0.001;
    for (const remote of this.remotes.values()) {
      remote.update(dt, time);
    }
  }

  get connected() {
    return this.ws !== null && this.peerPresent;
  }

  disconnect() {
    this._stopSending();
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      try {
        ws.onclose = null;
        ws.close();
      } catch (e) {}
    }
    const scene = this.sceneRef;
    for (const remote of this.remotes.values()) {
      remote.dispose(scene);
    }
    this.remotes.clear();
    this.peerPresent = false;
    this.lastRemoteLevel = 0;
    const wasGuest = this.role === 'guest';
    this.role = 'offline';
    this.roomCode = null;
    this.sceneRef = null;
    if (wasGuest) {
      this._applyLocalColor();
    }
    this.onStatus('');
  }
}

export function handleRemoteState(mp, peerId, state) {
  if (!state || typeof state !== 'object') return;
  const scene = mp.sceneRef;
  if (!scene) return;
  let remote = mp.remotes.get(peerId);
  if (!remote) {
    remote = new RemoteCourier(scene, mp.role === 'guest' ? 'blue' : 'orange');
    remote.peerId = peerId;
    mp.remotes.set(peerId, remote);
  }
  remote.setTarget(state);
}