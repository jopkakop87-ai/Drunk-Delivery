import * as THREE from 'three';

export class HotPotatoMode {
  constructor(scene, audio) {
    this.scene = scene;
    this.audio = audio;
    this.active = false;
    this.timer = 15.0;
    this.bombHolder = null; // 'local' or 'remote'
    this.winner = null;
    this.playerMesh = null;
    
    this.bombGroup = new THREE.Group();
    this._buildBombModel();
    this.bombGroup.visible = false;
  }

  _buildBombModel() {
    const bombBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.3, 16, 16),
      new THREE.MeshLambertMaterial({ color: 0x1a1a1a })
    );
    this.bombGroup.add(bombBody);

    const fuse = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8),
      new THREE.MeshLambertMaterial({ color: 0x8b4513 })
    );
    fuse.position.y = 0.5;
    this.bombGroup.add(fuse);

    const sparkGeo = new THREE.SphereGeometry(0.06, 8, 8);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xff4500 });
    this.spark = new THREE.Mesh(sparkGeo, sparkMat);
    this.spark.position.y = 0.7;
    this.bombGroup.add(this.spark);

    this.sparkBlinkTime = 0;
  }

  start(holder) {
    this.active = true;
    this.timer = 15.0;
    this.bombHolder = holder;
    this.winner = null;
    
    if (this.scene && this.playerMesh) {
      this.playerMesh.add(this.bombGroup);
      this.bombGroup.position.set(0, 2.3, 0);
    }
    
    this.bombGroup.visible = true;
    
    if (this.audio) {
      this.audio.tone(220, 0.3, { type: 'square', volume: 0.15 });
    }
  }

  stop() {
    this.active = false;
    this.bombGroup.visible = false;
    if (this.playerMesh) {
      this.playerMesh.remove(this.bombGroup);
    } else {
      this.scene.remove(this.bombGroup);
    }
    this.timer = 15.0;
    this.bombHolder = null;
  }

  transfer(holder) {
    if (!this.active) return;
    this.bombHolder = holder;
    
    if (this.audio) {
      this.audio.tone(330, 0.15, { type: 'sine', volume: 0.2 });
    }
  }

  attachTo(playerMesh, remoteGroup = null) {
    if (!playerMesh && !remoteGroup) return;
    
    this.playerMesh = remoteGroup || playerMesh;
    if (this.active) {
      this.playerMesh.add(this.bombGroup);
      this.bombGroup.position.set(0, 2.3, 0);
    }
  }

  update(dt, localPos, remotePos) {
    if (!this.active || !this.bombGroup.visible) return;

    this.timer -= dt;
    
    this.sparkBlinkTime += dt * 8;
    const blink = Math.sin(this.sparkBlinkTime) > 0;
    this.spark.visible = blink;
    this.spark.material.color.setHex(blink ? 0xff4500 : 0xffff00);

    if (this.timer <= 0) {
      this.explode();
    }
  }

  explode() {
    this.active = false;
    this.winner = this.bombHolder === 'local' ? 'remote' : 'local';
    
    if (this.audio) {
      this.audio.noise(0.5, { filterType: 'lowpass', freq: 800, slideTo: 120, volume: 0.4 });
      this.audio.tone(80, 0.6, { type: 'sawtooth', slideTo: 30, volume: 0.35 });
    }

    const explosionGeo = new THREE.SphereGeometry(1.5, 16, 16);
    const explosionMat = new THREE.MeshBasicMaterial({ 
      color: 0xff6600, 
      transparent: true, 
      opacity: 0.8 
    });
    const explosion = new THREE.Mesh(explosionGeo, explosionMat);
    explosion.position.copy(this.bombGroup.position);
    this.scene.add(explosion);

    let alpha = 1.0;
    let scale = 1.0;
    const fadeExplosion = () => {
      if (alpha <= 0) {
        this.scene.remove(explosion);
        explosionGeo.dispose();
        explosionMat.dispose();
        return;
      }
      alpha -= 0.05;
      scale += 0.15;
      explosion.material.opacity = alpha * 0.8;
      explosion.scale.setScalar(scale);
      requestAnimationFrame(fadeExplosion);
    };
    fadeExplosion();

    this.stop();
  }

  getRemaining() {
    return Math.max(0, this.timer);
  }

  hasWinner() {
    return this.winner !== null;
  }

  getWinner() {
    return this.winner;
  }
}