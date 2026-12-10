import * as THREE from 'three';

export interface NameplateConfig {
  level: number;
  name: string;
  hp: number;
  maxHp: number;
  isHero?: boolean;
  isBoss?: boolean;
  isPassive?: boolean;
  resource?: number;
  maxResource?: number;
  isMana?: boolean;
}

export class MobaNameplate {
  public readonly sprite: THREE.Sprite;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D | null;
  private texture: THREE.CanvasTexture;
  private material: THREE.SpriteMaterial;
  private lastKey = '';

  constructor(isBoss = false) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 320;
    this.canvas.height = 96;
    this.ctx = this.canvas.getContext('2d');
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.minFilter = THREE.LinearFilter;
    this.material = new THREE.SpriteMaterial({
      map: this.texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.sprite = new THREE.Sprite(this.material);
    this.sprite.renderOrder = isBoss ? 25 : 20;
    const scaleW = isBoss ? 2.2 : 1.65;
    const scaleH = scaleW * (96 / 320);
    this.sprite.scale.set(scaleW, scaleH, 1);
  }

  public update(cfg: NameplateConfig): void {
    const hpRounded = Math.max(0, Math.ceil(cfg.hp));
    const maxHpRounded = Math.max(1, Math.ceil(cfg.maxHp));
    const resRounded = Math.max(0, Math.floor(cfg.resource ?? 0));
    const maxResRounded = Math.max(1, Math.ceil(cfg.maxResource ?? 100));
    const key = `${cfg.level}|${cfg.name}|${hpRounded}/${maxHpRounded}|${resRounded}/${maxResRounded}|${cfg.isMana ? 1 : 0}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const ctx = this.ctx;
    if (!ctx) return;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    const circleX = 44;
    const circleY = 58;
    const circleR = 23;
    const barX = circleX + circleR - 4;
    const barW = w - barX - 16;
    const barY = cfg.isHero ? 40 : 44;
    const hpBarH = cfg.isHero ? 15 : cfg.isBoss ? 20 : 17;

    // 1. Name above the bar (crisp white with dark outline)
    ctx.font = '800 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(8, 12, 16, 0.95)';
    const label = cfg.isBoss ? `👑 ${cfg.name} ×3` : cfg.name;
    ctx.strokeText(label, barX + barW * 0.5, barY - 4);
    ctx.fillStyle = cfg.isBoss ? '#ffd45e' : '#ffffff';
    ctx.fillText(label, barX + barW * 0.5, barY - 4);

    // 2. Dark outer bar frame
    const totalH = cfg.isHero ? hpBarH + 10 : hpBarH;
    ctx.fillStyle = '#0c1117';
    ctx.fillRect(barX - 2, barY - 2, barW + 4, totalH + 4);
    ctx.strokeStyle = cfg.isBoss ? '#e8b04a' : '#2f3d4c';
    ctx.lineWidth = 2;
    ctx.strokeRect(barX - 2, barY - 2, barW + 4, totalH + 4);

    // 3. HP fill
    const hpFrac = Math.max(0, Math.min(1, hpRounded / maxHpRounded));
    ctx.fillStyle = '#182029';
    ctx.fillRect(barX, barY, barW, hpBarH);

    if (cfg.isBoss) {
      // 3-tier segmented bar (×3): Gold (66-100%) -> Orange (33-66%) -> Red (0-33%)
      const stageFrac = (hpFrac * 3) % 1 || (hpFrac > 0 ? 1 : 0);
      const stageIdx = hpFrac > 2 / 3 ? 2 : hpFrac > 1 / 3 ? 1 : 0;
      const stageColors = ['#e0463c', '#ff7a29', '#ffd45e'];
      if (stageIdx > 0) {
        ctx.fillStyle = stageColors[stageIdx - 1];
        ctx.fillRect(barX, barY, barW, hpBarH);
      }
      ctx.fillStyle = stageColors[stageIdx];
      ctx.fillRect(barX, barY, Math.round(barW * stageFrac), hpBarH);

      // Vertical segment dividers (3 sections + sub-ticks)
      ctx.fillStyle = 'rgba(10, 14, 20, 0.85)';
      for (let i = 1; i < 6; i++) {
        const tx = Math.round(barX + (barW * i) / 6);
        const thick = i % 2 === 0 ? 3 : 1.5;
        ctx.fillRect(tx - thick * 0.5, barY, thick, hpBarH);
      }
    } else {
      ctx.fillStyle = cfg.isHero
        ? '#45e696'
        : cfg.isPassive
        ? '#d9a35c'
        : '#e0463c';
      ctx.fillRect(barX, barY, Math.round(barW * hpFrac), hpBarH);
    }

    // 4. Hero Resource Sub-bar (Mana / Aura)
    if (cfg.isHero) {
      const resY = barY + hpBarH + 2;
      const resH = 8;
      const resFrac = Math.max(0, Math.min(1, resRounded / maxResRounded));
      ctx.fillStyle = '#121820';
      ctx.fillRect(barX, resY, barW, resH);
      ctx.fillStyle = cfg.isMana ? '#38b6ff' : '#ffa726';
      ctx.fillRect(barX, resY, Math.round(barW * resFrac), resH);
    }

    // 5. Left dark circle with Level number
    ctx.beginPath();
    ctx.arc(circleX, circleY, circleR, 0, Math.PI * 2);
    ctx.fillStyle = '#10161d';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = cfg.isBoss ? '#ffd45e' : cfg.isHero ? '#45e696' : '#586878';
    ctx.stroke();

    ctx.font = '900 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cfg.isBoss ? '#ffd45e' : '#ffffff';
    ctx.fillText(String(cfg.level), circleX, circleY + 1);

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.sprite.parent?.remove(this.sprite);
    this.texture.dispose();
    this.material.dispose();
  }
}
