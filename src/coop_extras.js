import * as THREE from 'three';
import { i18n } from './i18n.js';

export class CoopExtras {
  constructor(scene) {
    this.scene = scene;
    this.tetherActive = false;
    this.emotes = [];
    
    const ropeGeo = new THREE.CylinderGeometry(0.08, 0.08, 1, 8);
    const ropeMat = new THREE.MeshLambertMaterial({ 
      color: 0xffeb3b,
      emissive: 0xf4511e,
      transparent: true,
      opacity: 0.9
    });
    this.ropeMesh = new THREE.Mesh(ropeGeo, ropeMat);
    this.ropeMesh.visible = false;
    scene.add(this.ropeMesh);
  }

  showEmote(targetMesh, text) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(20, 20, 472, 120, 30);
      ctx.fill();
    } else {
      ctx.fillRect(20, 20, 472, 120);
    }
    
    ctx.strokeStyle = '#ffb703';
    ctx.lineWidth = 6;
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(20, 20, 472, 120, 30);
      ctx.stroke();
    } else {
      ctx.strokeRect(20, 20, 472, 120);
    }
    
    ctx.font = 'bold 56px system-ui, "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#333';
    ctx.fillText(i18n.translate(text), 256, 80);
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    
    const spriteMat = new THREE.SpriteMaterial({ 
      map: texture,
      transparent: true,
      depthTest: false
    });
    const sprite = new THREE.Sprite(spriteMat);
    sprite.scale.set(3.2, 1.0, 1);
    sprite.renderOrder = 15;
    
    this.scene.add(sprite);
    
    this.emotes.push({
      sprite,
      targetMesh,
      birthTime: performance.now(),
      lifetime: 2500,
      startY: 0,
      velocityY: 0.8
    });
  }

  update(dt, localPos, remotePos) {
    const now = performance.now();
    
    for (let i = this.emotes.length - 1; i >= 0; i--) {
      const emote = this.emotes[i];
      const age = now - emote.birthTime;
      
      if (age > emote.lifetime) {
        this.scene.remove(emote.sprite);
        emote.sprite.material.map.dispose();
        emote.sprite.material.dispose();
        this.emotes.splice(i, 1);
        continue;
      }
      
      const progress = age / emote.lifetime;
      
      if (emote.targetMesh) {
        const worldPos = new THREE.Vector3();
        emote.targetMesh.getWorldPosition(worldPos);
        emote.sprite.position.copy(worldPos);
        emote.sprite.position.y += 2.5 + progress * 1.5;
      } else {
        if (i === 0) {
          this.emotes.splice(i, 1);
        }
        continue;
      }
      
      const fadeOpacity = progress < 0.7 ? 1 : 1 - ((progress - 0.7) / 0.3);
      emote.sprite.material.opacity = Math.max(0, fadeOpacity);
    }
    
    if (this.tetherActive && remotePos) {
      this.ropeMesh.visible = true;
      
      const midX = (localPos.x + remotePos.x) / 2;
      const midY = (localPos.y + remotePos.y) / 2 + 0.5;
      const midZ = (localPos.z + remotePos.z) / 2;
      
      this.ropeMesh.position.set(midX, midY, midZ);
      
      const dx = remotePos.x - localPos.x;
      const dy = remotePos.y - localPos.y;
      const dz = remotePos.z - localPos.z;
      const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
      
      if (length > 0.01) {
        this.ropeMesh.scale.set(1, length, 1);
        
        const direction = new THREE.Vector3(dx, dy, dz).normalize();
        const quaternion = new THREE.Quaternion();
        quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);
        this.ropeMesh.quaternion.copy(quaternion);
      }

      if (length > 6.5) {
        this.ropeMesh.material.color.setHex(0xff1744);
      } else {
        this.ropeMesh.material.color.setHex(0xffeb3b);
      }
    } else {
      this.ropeMesh.visible = false;
    }
  }

  getPullForce(localPos, remotePos) {
    if (!this.tetherActive || !remotePos) return null;
    
    const dx = remotePos.x - localPos.x;
    const dy = remotePos.y - localPos.y;
    const dz = remotePos.z - localPos.z;
    const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    
    if (distance <= 5.0) return null;
    
    const stretch = distance - 5.0;
    const strength = Math.min(22, stretch * 4.5);
    
    const dirX = dx / distance;
    const dirY = dy / distance;
    const dirZ = dz / distance;
    
    return {
      x: dirX * strength,
      y: dirY * strength * 0.3,
      z: dirZ * strength
    };
  }

  dispose() {
    for (const emote of this.emotes) {
      this.scene.remove(emote.sprite);
      emote.sprite.material.map.dispose();
      emote.sprite.material.dispose();
    }
    this.emotes = [];
    
    if (this.ropeMesh) {
      this.scene.remove(this.ropeMesh);
      this.ropeMesh.geometry.dispose();
      this.ropeMesh.material.dispose();
      this.ropeMesh = null;
    }
  }
}