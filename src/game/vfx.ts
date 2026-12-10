import * as THREE from 'three';
import { makeId } from './ids';

interface ShockwaveEffect {
  id?: string;
  kind: 'ring';
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
  startOpacity: number;
  spin: number;
}

interface SlashEffect {
  id?: string;
  kind: 'slash';
  mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
  dirX: number;
  dirZ: number;
  spinSign: number;
}

interface PillarEffect {
  id?: string;
  kind: 'pillar';
  mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>;
  age: number;
  duration: number;
  startScale: number;
  endScale: number;
  riseSpeed: number;
  startOpacity: number;
}

interface SparkEffect {
  id?: string;
  kind: 'spark';
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  age: number;
  duration: number;
  startScale: number;
  spinX: number;
  spinY: number;
}

interface HomingOrbEffect {
  id?: string;
  kind: 'homing';
  mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  startX: number;
  startY: number;
  startZ: number;
  arcHeight: number;
  sideOffset: number;
  age: number;
  duration: number;
}

interface FloatingTextEffect {
  id?: string;
  kind: 'text';
  sprite: THREE.Sprite;
  texture: THREE.CanvasTexture;
  material: THREE.SpriteMaterial;
  age: number;
  duration: number;
  startY: number;
  rise: number;
  baseScaleX: number;
  baseScaleY: number;
}

type ActiveVfx =
  | ShockwaveEffect
  | SlashEffect
  | PillarEffect
  | SparkEffect
  | HomingOrbEffect
  | FloatingTextEffect;

const MAX_ACTIVE_VFX = 180;

export class CombatVfxManager {
  private scene: THREE.Scene;
  private effects: ActiveVfx[] = [];

  // Shared reusable geometries (disposed on manager dispose)
  private ringGeo: THREE.RingGeometry;
  private thinRingGeo: THREE.RingGeometry;
  private slashArcGeo: THREE.RingGeometry;
  private wideSlashArcGeo: THREE.RingGeometry;
  private sparkGeo: THREE.OctahedronGeometry;
  private orbGeo: THREE.SphereGeometry;
  private spikeGeo: THREE.ConeGeometry;
  private pillarGeo: THREE.CylinderGeometry;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.ringGeo = new THREE.RingGeometry(0.35, 0.72, 24);
    this.thinRingGeo = new THREE.RingGeometry(0.76, 0.94, 28);
    this.slashArcGeo = new THREE.RingGeometry(
      0.9,
      1.95,
      20,
      1,
      -Math.PI * 0.45,
      Math.PI * 0.9
    );
    this.wideSlashArcGeo = new THREE.RingGeometry(
      1.1,
      2.45,
      26,
      1,
      -Math.PI * 0.7,
      Math.PI * 1.4
    );
    this.sparkGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.orbGeo = new THREE.SphereGeometry(0.12, 8, 8);
    this.spikeGeo = new THREE.ConeGeometry(0.16, 0.72, 5);
    this.pillarGeo = new THREE.CylinderGeometry(0.88, 1.06, 2.4, 20, 1, true);
  }

  private matPoolFront: THREE.MeshBasicMaterial[] = [];
  private matPoolDouble: THREE.MeshBasicMaterial[] = [];

  private acquireMaterial(
    color: number,
    opacity: number,
    doubleSide = false
  ): THREE.MeshBasicMaterial {
    const pool = doubleSide ? this.matPoolDouble : this.matPoolFront;
    const reused = pool.pop();
    if (reused) {
      reused.color.setHex(color);
      reused.opacity = opacity;
      return reused;
    }
    return new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  private releaseMaterial(mat: THREE.MeshBasicMaterial): void {
    const pool = mat.side === THREE.DoubleSide ? this.matPoolDouble : this.matPoolFront;
    if (pool.length < 160) {
      pool.push(mat);
    } else {
      mat.dispose();
    }
  }

  private pushEffect(effect: ActiveVfx): void {
    effect.id = effect.id ?? makeId('vfx');
    if (this.effects.length >= MAX_ACTIVE_VFX) {
      const oldest = this.effects.shift();
      if (oldest) this.cleanupEffect(oldest);
    }
    this.effects.push(effect);
  }

  private cleanupEffect(fx: ActiveVfx): void {
    if (fx.kind === 'text') {
      this.scene.remove(fx.sprite);
      fx.texture.dispose();
      fx.material.dispose();
    } else {
      this.scene.remove(fx.mesh);
      this.releaseMaterial(fx.mesh.material);
    }
  }

  public spawnShockwave(
    x: number,
    z: number,
    color: number,
    opts: {
      y?: number;
      startScale?: number;
      endScale?: number;
      duration?: number;
      opacity?: number;
      thin?: boolean;
      spin?: number;
    } = {}
  ): void {
    const mat = this.acquireMaterial(color, opts.opacity ?? 0.9, true);
    const mesh = new THREE.Mesh(
      opts.thin ? this.thinRingGeo : this.ringGeo,
      mat
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, opts.y ?? 0.14, z);
    const startScale = opts.startScale ?? 0.35;
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);
    this.pushEffect({
      kind: 'ring',
      mesh,
      age: 0,
      duration: opts.duration ?? 340,
      startScale,
      endScale: opts.endScale ?? 2.3,
      startOpacity: opts.opacity ?? 0.9,
      spin: opts.spin ?? 0,
    });
  }

  public spawnSlashArc(
    x: number,
    z: number,
    facingAngle: number,
    color: number,
    opts: {
      wide?: boolean;
      tilt?: number;
      scale?: number;
      duration?: number;
      spinSign?: number;
    } = {}
  ): void {
    const mat = this.acquireMaterial(color, 0.95, true);
    const mesh = new THREE.Mesh(
      opts.wide ? this.wideSlashArcGeo : this.slashArcGeo,
      mat
    );
    // Orient ring in XZ plane facing `facingAngle` (+Z in local when angle=0)
    mesh.rotation.order = 'YXZ';
    mesh.rotation.y = facingAngle - Math.PI / 2;
    mesh.rotation.x = -Math.PI / 2 + (opts.tilt ?? 0.18);
    mesh.position.set(
      x + Math.sin(facingAngle) * 0.45,
      1.05,
      z + Math.cos(facingAngle) * 0.45
    );
    const startScale = opts.scale ?? 0.85;
    mesh.scale.setScalar(startScale);
    this.scene.add(mesh);
    this.pushEffect({
      kind: 'slash',
      mesh,
      age: 0,
      duration: opts.duration ?? 240,
      startScale,
      endScale: startScale * 1.48,
      dirX: Math.sin(facingAngle),
      dirZ: Math.cos(facingAngle),
      spinSign: opts.spinSign ?? 1,
    });
  }

  public spawnAuraPillar(
    x: number,
    z: number,
    color: number,
    opts: {
      scale?: number;
      endScale?: number;
      duration?: number;
      opacity?: number;
      riseSpeed?: number;
    } = {}
  ): void {
    const mat = this.acquireMaterial(color, opts.opacity ?? 0.65, true);
    const mesh = new THREE.Mesh(this.pillarGeo, mat);
    mesh.position.set(x, 1.15, z);
    const startScale = opts.scale ?? 0.85;
    mesh.scale.set(startScale, 1, startScale);
    this.scene.add(mesh);
    this.pushEffect({
      kind: 'pillar',
      mesh,
      age: 0,
      duration: opts.duration ?? 540,
      startScale,
      endScale: opts.endScale ?? 1.8,
      riseSpeed: opts.riseSpeed ?? 0.0022,
      startOpacity: opts.opacity ?? 0.65,
    });
  }

  public spawnSparks(
    x: number,
    y: number,
    z: number,
    color: number,
    count = 8,
    opts: {
      speed?: number;
      upBias?: number;
      gravity?: number;
      scale?: number;
      duration?: number;
      orb?: boolean;
      spike?: boolean;
    } = {}
  ): void {
    const geo = opts.spike
      ? this.spikeGeo
      : opts.orb
      ? this.orbGeo
      : this.sparkGeo;
    const speed = opts.speed ?? 0.0085;
    const upBias = opts.upBias ?? 0.004;
    const gravity = opts.gravity ?? 0.000018;
    const scale = opts.scale ?? 1.0;
    const duration = opts.duration ?? 380;

    for (let i = 0; i < count; i++) {
      const a = (i / Math.max(1, count)) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const spd = speed * (0.55 + Math.random() * 0.75);
      const mat = this.acquireMaterial(color, 0.95, false);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.3,
        y,
        z + (Math.random() - 0.5) * 0.3
      );
      mesh.scale.setScalar(scale * (0.8 + Math.random() * 0.5));
      if (opts.spike) {
        mesh.rotation.set(
          (Math.random() - 0.5) * 0.5,
          a,
          (Math.random() - 0.5) * 0.5
        );
      }
      this.scene.add(mesh);
      this.pushEffect({
        kind: 'spark',
        mesh,
        vx: Math.sin(a) * spd,
        vy: upBias * (0.5 + Math.random() * 0.8),
        vz: Math.cos(a) * spd,
        gravity,
        age: 0,
        duration: duration * (0.8 + Math.random() * 0.35),
        startScale: mesh.scale.x,
        spinX: opts.spike ? 0.002 : (Math.random() - 0.5) * 0.02,
        spinY: opts.spike ? 0.004 : (Math.random() - 0.5) * 0.02,
      });
    }
  }

  private shadowMotePhase = 0;

  /** Small deterministic purple motes used while an Assassin is invisible. */
  public spawnShadowMotes(x: number, z: number): void {
    const phase = this.shadowMotePhase++ * 0.42;
    for (let i = 0; i < 3; i++) {
      const angle = phase + (i * Math.PI * 2) / 3;
      const radialSpeed = 0.00024;
      const scale = 0.48;
      const material = this.acquireMaterial(0x9b6bff, 0.56, false);
      const mesh = new THREE.Mesh(this.orbGeo, material);
      mesh.position.set(
        x + Math.cos(angle) * 0.34,
        0.45 + (i % 2) * 0.38,
        z + Math.sin(angle) * 0.34
      );
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);
      this.pushEffect({
        kind: 'spark',
        mesh,
        vx: Math.cos(angle) * radialSpeed,
        vy: 0.00072 + (i % 2) * 0.00018,
        vz: Math.sin(angle) * radialSpeed,
        gravity: 0.0000012,
        age: 0,
        duration: 560 + (i % 2) * 100,
        startScale: scale,
        spinX: 0,
        spinY: 0,
      });
    }
  }

  public spawnProjectileTrail(
    x: number,
    y: number,
    z: number,
    color: number,
    scale = 0.75
  ): void {
    const mat = this.acquireMaterial(color, 0.75, false);
    const mesh = new THREE.Mesh(this.orbGeo, mat);
    mesh.position.set(
      x + (Math.random() - 0.5) * 0.14,
      y + (Math.random() - 0.5) * 0.12,
      z + (Math.random() - 0.5) * 0.14
    );
    mesh.scale.setScalar(scale);
    this.scene.add(mesh);
    this.pushEffect({
      kind: 'spark',
      mesh,
      vx: (Math.random() - 0.5) * 0.0012,
      vy: 0.0008,
      vz: (Math.random() - 0.5) * 0.0012,
      gravity: 0,
      age: 0,
      duration: 210,
      startScale: scale,
      spinX: 0,
      spinY: 0,
    });
  }

  public spawnHomingOrbs(
    fromX: number,
    fromZ: number,
    color: number,
    count = 5
  ): void {
    for (let i = 0; i < count; i++) {
      const mat = this.acquireMaterial(color, 0.95, false);
      const mesh = new THREE.Mesh(this.orbGeo, mat);
      mesh.position.set(fromX, 1.0, fromZ);
      mesh.scale.setScalar(1.15);
      this.scene.add(mesh);
      this.pushEffect({
        kind: 'homing',
        mesh,
        startX: fromX + (Math.random() - 0.5) * 0.5,
        startY: 0.95 + Math.random() * 0.4,
        startZ: fromZ + (Math.random() - 0.5) * 0.5,
        arcHeight: 1.0 + Math.random() * 0.9,
        sideOffset: (Math.random() - 0.5) * 1.3,
        age: 0,
        duration: 420 + i * 55,
      });
    }
  }

  public spawnHitImpact(
    x: number,
    z: number,
    color: number,
    opts: { heavy?: boolean; isCrit?: boolean } = {}
  ): void {
    const heavy = Boolean(opts.heavy || opts.isCrit);
    this.spawnShockwave(x, z, color, {
      y: 0.72,
      startScale: heavy ? 0.35 : 0.25,
      endScale: heavy ? 2.5 : 1.55,
      duration: heavy ? 320 : 230,
      opacity: heavy ? 0.95 : 0.8,
      thin: true,
    });
    if (opts.isCrit) {
      this.spawnShockwave(x, z, 0xffffff, {
        y: 0.8,
        startScale: 0.2,
        endScale: 1.8,
        duration: 220,
        opacity: 0.9,
      });
    }
    this.spawnSparks(x, 0.95, z, color, heavy ? 11 : 7, {
      speed: heavy ? 0.011 : 0.008,
      upBias: heavy ? 0.0055 : 0.004,
      scale: heavy ? 1.25 : 0.95,
      duration: heavy ? 420 : 310,
    });
  }

  public spawnDeathBurst(x: number, z: number): void {
    this.spawnShockwave(x, z, 0x9b6bff, {
      y: 0.25,
      startScale: 0.4,
      endScale: 3.1,
      duration: 520,
      opacity: 0.9,
    });
    this.spawnAuraPillar(x, z, 0x6f43c7, {
      scale: 0.55,
      endScale: 1.35,
      duration: 520,
      opacity: 0.55,
      riseSpeed: 0.0032,
    });
    this.spawnSparks(x, 0.8, z, 0xc39bff, 14, {
      speed: 0.009,
      upBias: 0.0065,
      gravity: 0.000012,
      scale: 1.25,
      duration: 580,
      orb: true,
    });
  }

  public spawnFloatingText(
    x: number,
    y: number,
    text: string,
    colorHex = '#ffffff',
    scaleMult = 1.0
  ): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '900 44px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.92)';
    ctx.strokeText(text, 128, 48);
    ctx.fillStyle = colorHex;
    ctx.fillText(text, 128, 48);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(
      x + (Math.random() - 0.5) * 0.45,
      y,
      zOffset(Math.random())
    );
    sprite.renderOrder = 50;
    const baseScaleX = 2.4 * scaleMult;
    const baseScaleY = 0.9 * scaleMult;
    sprite.scale.set(baseScaleX, baseScaleY, 1);
    this.scene.add(sprite);

    this.pushEffect({
      kind: 'text',
      sprite,
      texture,
      material,
      age: 0,
      duration: 850,
      startY: y,
      rise: 1.25,
      baseScaleX,
      baseScaleY,
    });

    function zOffset(r: number): number {
      return (r - 0.5) * 0.35;
    }
  }

  public spawnFloatingTextAt(
    x: number,
    y: number,
    z: number,
    text: string,
    colorHex = '#ffffff',
    scaleMult = 1.0
  ): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '900 44px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(10, 14, 20, 0.92)';
    ctx.strokeText(text, 128, 48);
    ctx.fillStyle = colorHex;
    ctx.fillText(text, 128, 48);

    const texture = new THREE.CanvasTexture(canvas);
    texture.needsUpdate = true;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(
      x + (Math.random() - 0.5) * 0.45,
      y,
      z + (Math.random() - 0.5) * 0.45
    );
    sprite.renderOrder = 50;
    const baseScaleX = 2.4 * scaleMult;
    const baseScaleY = 0.9 * scaleMult;
    sprite.scale.set(baseScaleX, baseScaleY, 1);
    this.scene.add(sprite);

    this.pushEffect({
      kind: 'text',
      sprite,
      texture,
      material,
      age: 0,
      duration: 850,
      startY: y,
      rise: 1.25,
      baseScaleX,
      baseScaleY,
    });
  }

  public update(dt: number, heroPos: THREE.Vector3): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += dt;
      const p = Math.min(1, fx.age / fx.duration);

      if (fx.kind === 'ring') {
        const ease = 1 - Math.pow(1 - p, 2);
        const s = fx.startScale + (fx.endScale - fx.startScale) * ease;
        fx.mesh.scale.setScalar(s);
        fx.mesh.rotation.z += fx.spin * dt;
        fx.mesh.material.opacity = fx.startOpacity * (1 - p) * (1 - p);
      } else if (fx.kind === 'slash') {
        const ease = 1 - Math.pow(1 - p, 2);
        const s = fx.startScale + (fx.endScale - fx.startScale) * ease;
        fx.mesh.scale.setScalar(s);
        fx.mesh.rotation.z += fx.spinSign * dt * 0.008;
        fx.mesh.position.x += fx.dirX * dt * 0.0028;
        fx.mesh.position.z += fx.dirZ * dt * 0.0028;
        fx.mesh.material.opacity = 0.95 * (1 - p * p);
      } else if (fx.kind === 'pillar') {
        const ease = 1 - Math.pow(1 - p, 2);
        const s = fx.startScale + (fx.endScale - fx.startScale) * ease;
        fx.mesh.scale.set(s, 1 + p * 0.55, s);
        fx.mesh.position.y += fx.riseSpeed * dt;
        fx.mesh.rotation.y += dt * 0.004;
        fx.mesh.material.opacity = fx.startOpacity * (1 - p);
      } else if (fx.kind === 'spark') {
        fx.vy -= fx.gravity * dt;
        fx.mesh.position.x += fx.vx * dt;
        fx.mesh.position.y = Math.max(0.06, fx.mesh.position.y + fx.vy * dt);
        fx.mesh.position.z += fx.vz * dt;
        fx.mesh.rotation.x += fx.spinX * dt;
        fx.mesh.rotation.y += fx.spinY * dt;
        fx.mesh.scale.setScalar(Math.max(0.01, fx.startScale * (1 - p)));
        fx.mesh.material.opacity = 0.95 * (1 - p);
      } else if (fx.kind === 'homing') {
        const t = p * p * (3 - 2 * p);
        const targetX = heroPos.x;
        const targetY = heroPos.y + 1.15;
        const targetZ = heroPos.z;
        const arc = Math.sin(p * Math.PI);
        fx.mesh.position.set(
          fx.startX + (targetX - fx.startX) * t + fx.sideOffset * arc,
          fx.startY + (targetY - fx.startY) * t + fx.arcHeight * arc,
          fx.startZ + (targetZ - fx.startZ) * t - fx.sideOffset * 0.5 * arc
        );
        fx.mesh.scale.setScalar(1.15 * (1 - 0.35 * p));
        fx.mesh.material.opacity = p > 0.85 ? (1 - p) / 0.15 : 0.95;
      } else if (fx.kind === 'text') {
        const pop = p < 0.15 ? 0.7 + (p / 0.15) * 0.45 : p < 0.3 ? 1.15 - ((p - 0.15) / 0.15) * 0.15 : 1.0;
        fx.sprite.position.y = fx.startY + fx.rise * (1 - Math.pow(1 - p, 2));
        fx.sprite.scale.set(fx.baseScaleX * pop, fx.baseScaleY * pop, 1);
        fx.material.opacity = p > 0.6 ? Math.max(0, 1 - (p - 0.6) / 0.4) : 1;
      }

      if (fx.age >= fx.duration) {
        this.cleanupEffect(fx);
        this.effects.splice(i, 1);
      }
    }
  }

  public dispose(): void {
    for (const fx of this.effects) {
      this.cleanupEffect(fx);
    }
    this.effects.length = 0;
    for (const m of this.matPoolFront) m.dispose();
    for (const m of this.matPoolDouble) m.dispose();
    this.matPoolFront.length = 0;
    this.matPoolDouble.length = 0;
    this.ringGeo.dispose();
    this.thinRingGeo.dispose();
    this.slashArcGeo.dispose();
    this.wideSlashArcGeo.dispose();
    this.sparkGeo.dispose();
    this.orbGeo.dispose();
    this.spikeGeo.dispose();
    this.pillarGeo.dispose();
  }
}
