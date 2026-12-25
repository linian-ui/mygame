import * as THREE from "three";

// 3D 弧形刀光（实时追踪武器根部与刀尖的世界坐标，生成平滑发光丝带）
export class BladeTrail {
  constructor(scene, maxPoints = 18) {
    this.scene = scene;
    this.maxPoints = maxPoints;
    this.samples = [];
    this.active = false;

    const vertCount = maxPoints * 2;
    this.positions = new Float32Array(vertCount * 3);
    this.colors = new Float32Array(vertCount * 4);

    const indices = [];
    for (let i = 0; i < maxPoints - 1; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, b, c, b, d, c);
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 4));
    this.geometry.setIndex(indices);

    this.material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    scene.add(this.mesh);

    this.baseColor = new THREE.Color("#38bdf8");
    this.tipColor = new THREE.Color("#e0f2fe");
  }

  setColors(hexBase, hexTip) {
    this.baseColor.set(hexBase);
    this.tipColor.set(hexTip || "#ffffff");
  }

  start() {
    this.active = true;
    this.samples.length = 0;
  }

  stop() {
    this.active = false;
  }

  update(baseWorldPos, tipWorldPos, dt, globalOpacity = 0.82) {
    if (this.active && baseWorldPos && tipWorldPos) {
      this.samples.unshift({
        base: baseWorldPos.clone(),
        tip: tipWorldPos.clone(),
        life: 1.0
      });
      if (this.samples.length > this.maxPoints) {
        this.samples.length = this.maxPoints;
      }
    }

    for (let i = this.samples.length - 1; i >= 0; i--) {
      this.samples[i].life -= dt * (this.active ? 5.2 : 7.8);
      if (this.samples[i].life <= 0) {
        this.samples.splice(i, 1);
      }
    }

    if (this.samples.length < 2 || globalOpacity <= 0.02) {
      this.mesh.visible = false;
      return;
    }

    this.mesh.visible = true;
    this.material.opacity = globalOpacity;

    const last = this.samples[this.samples.length - 1];
    for (let i = 0; i < this.maxPoints; i++) {
      const s = this.samples[i] || last;
      const t = i / (this.maxPoints - 1);
      const alpha = Math.max(0, s.life * (1.0 - t * 0.88));

      const bi = i * 2;
      const ti = bi + 1;

      this.positions[bi * 3] = s.base.x;
      this.positions[bi * 3 + 1] = s.base.y;
      this.positions[bi * 3 + 2] = s.base.z;

      this.positions[ti * 3] = s.tip.x;
      this.positions[ti * 3 + 1] = s.tip.y;
      this.positions[ti * 3 + 2] = s.tip.z;

      this.colors[bi * 4] = this.baseColor.r;
      this.colors[bi * 4 + 1] = this.baseColor.g;
      this.colors[bi * 4 + 2] = this.baseColor.b;
      this.colors[bi * 4 + 3] = alpha * 0.25;

      this.colors[ti * 4] = this.tipColor.r;
      this.colors[ti * 4 + 1] = this.tipColor.g;
      this.colors[ti * 4 + 2] = this.tipColor.b;
      this.colors[ti * 4 + 3] = alpha;
    }

    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.color.needsUpdate = true;
  }
}

// 命中火花、闪避残影环、远程投射物与地面冲击波管理
export class CombatVFXManager {
  constructor(scene, damageLayerEl) {
    this.scene = scene;
    this.damageLayerEl = damageLayerEl;
    this.particles = [];
    this.rings = [];
    this.projectiles = [];
    this.floats = [];

    this.sparkGeo = new THREE.OctahedronGeometry(0.055, 0);
    this.ringGeo = new THREE.RingGeometry(0.32, 0.46, 28);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.orbGeo = new THREE.SphereGeometry(0.14, 12, 12);
  }

  spawnHitSparks(worldPos, colorHex = "#38bdf8", heavy = false) {
    const count = heavy ? 16 : 9;
    const color = new THREE.Color(colorHex);
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xffffff : color,
        transparent: true,
        opacity: 1,
        blending: THREE.AdditiveBlending
      });
      const m = new THREE.Mesh(this.sparkGeo, mat);
      m.position.copy(worldPos);
      const speed = (heavy ? 5.2 : 3.6) * (0.5 + Math.random());
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.25) * Math.PI * 0.7;
      const vel = new THREE.Vector3(
        Math.cos(theta) * Math.cos(phi) * speed,
        Math.abs(Math.sin(phi)) * speed + 1.2,
        Math.sin(theta) * Math.cos(phi) * speed
      );
      m.scale.setScalar(heavy ? 1.35 : 0.95);
      this.scene.add(m);
      this.particles.push({ mesh: m, vel, life: 0.34, maxLife: 0.34 });
    }

    const ringMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: heavy ? 0.85 : 0.55,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.position.set(worldPos.x, 0.04, worldPos.z);
    this.scene.add(ring);
    this.rings.push({
      mesh: ring,
      life: 0.28,
      maxLife: 0.28,
      growSpeed: heavy ? 6.8 : 4.2
    });
  }

  spawnDodgePulse(worldPos, colorHex = "#38bdf8") {
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(colorHex),
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMat);
    ring.position.set(worldPos.x, 0.05, worldPos.z);
    this.scene.add(ring);
    this.rings.push({ mesh: ring, life: 0.32, maxLife: 0.32, growSpeed: 5.5 });
  }

  spawnProjectile({ origin, dir, kind, colorHex, dmg, knockback, onHit }) {
    const color = new THREE.Color(colorHex || "#34d399");
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending
    });
    const mesh = new THREE.Mesh(this.orbGeo, mat);
    mesh.position.copy(origin);
    const scale = kind === "burst" ? 1.85 : kind === "orb" ? 1.3 : 0.65;
    mesh.scale.set(scale, scale, kind === "bullet" ? scale * 2.6 : scale);
    mesh.lookAt(origin.clone().add(dir));
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      dir: dir.clone().normalize(),
      speed: kind === "bullet" ? 24 : 15,
      life: 1.1,
      dmg,
      knockback,
      colorHex,
      heavy: kind !== "bullet",
      onHit
    });
  }

  spawnDamageNumber(worldPos, amount, isCrit = false, label = "") {
    if (!this.damageLayerEl) return;
    const el = document.createElement("div");
    el.className = `dmg-float ${isCrit ? "crit" : ""}`;
    el.textContent = label ? `${label} ${Math.round(amount)}` : `${Math.round(amount)}${isCrit ? "!" : ""}`;
    this.damageLayerEl.appendChild(el);
    this.floats.push({
      el,
      worldPos: worldPos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.45, 0.35, (Math.random() - 0.5) * 0.45)),
      life: 0.72,
      maxLife: 0.72
    });
  }

  update(dt, enemies, camera, viewportW, viewportH) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mesh.material.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 9.8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const ratio = p.life / p.maxLife;
      p.mesh.material.opacity = ratio;
      p.mesh.scale.setScalar(Math.max(0.1, ratio));
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mesh.material.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      r.mesh.scale.addScalar(r.growSpeed * dt);
      r.mesh.material.opacity = (r.life / r.maxLife) * 0.75;
    }

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.life -= dt;
      proj.mesh.position.addScaledVector(proj.dir, proj.speed * dt);
      let hitEnemy = null;
      for (const e of enemies) {
        if (e.dead) continue;
        const center = e.root.position.clone();
        center.y += 1.0;
        if (center.distanceTo(proj.mesh.position) < 0.95) {
          hitEnemy = e;
          break;
        }
      }
      if (hitEnemy || proj.life <= 0) {
        if (hitEnemy && proj.onHit) {
          proj.onHit(hitEnemy, proj);
        }
        this.scene.remove(proj.mesh);
        proj.mesh.material.dispose();
        this.projectiles.splice(i, 1);
      }
    }

    const tmp = new THREE.Vector3();
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.el.remove();
        this.floats.splice(i, 1);
        continue;
      }
      f.worldPos.y += dt * 1.15;
      tmp.copy(f.worldPos).project(camera);
      if (tmp.z > 1) {
        f.el.style.display = "none";
      } else {
        f.el.style.display = "block";
        const x = (tmp.x * 0.5 + 0.5) * viewportW;
        const y = (-tmp.y * 0.5 + 0.5) * viewportH;
        const alpha = Math.min(1, (f.life / f.maxLife) * 1.5);
        f.el.style.transform = `translate(-50%, -50%) scale(${0.92 + (1 - f.life / f.maxLife) * 0.18})`;
        f.el.style.left = `${x}px`;
        f.el.style.top = `${y}px`;
        f.el.style.opacity = `${alpha}`;
      }
    }
  }
}
