import { NPCS } from './data';
import type { NpcId, RegionId } from './types';

export interface MinimapDrawParams {
  canvas: HTMLCanvasElement;
  baseMap: HTMLCanvasElement;
  toMap: (v: number) => number;
  indoors: boolean;
  zone: RegionId;
  heroX: number;
  heroZ: number;
  heroRotationY: number;
  roomX: number;
  roomZ: number;
  showNpcs?: boolean;
  boatDock?: { x: number; z: number; repaired: boolean };
  getNpcIndicator: (id: NpcId) => 'turnin' | 'available' | 'progress' | null;
}

const ZONE_COLORS: Record<RegionId, string> = {
  beach: '#f3d78d',
  forest: '#6dd17a',
  plains: '#e5d76a',
  farm: '#a9e58b',
  volcano: '#ff8455',
  house: '#e8b04a',
};

/** Display-only minimap canvas renderer for both island and indoor house views. */
export function drawMinimapCanvas(params: MinimapDrawParams): void {
  const ctx = params.canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, 208, 208);

  if (!params.indoors) {
    ctx.drawImage(params.baseMap, 0, 0);

    if (params.showNpcs !== false) {
      for (const id of Object.keys(NPCS) as NpcId[]) {
        const npc = NPCS[id];
        const ind = params.getNpcIndicator(id);
        ctx.fillStyle =
          ind === 'turnin'
            ? '#45e696'
            : ind === 'available'
              ? '#ffd45e'
              : '#72b6e6';
        ctx.beginPath();
        ctx.arc(params.toMap(npc.x), params.toMap(npc.z), 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0e1820';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }

    if (params.boatDock) {
      const bx = params.toMap(params.boatDock.x);
      const by = params.toMap(params.boatDock.z);
      ctx.fillStyle = params.boatDock.repaired ? '#56ccf2' : '#e8b04a';
      ctx.beginPath();
      ctx.arc(bx, by, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0e1820';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    const zoneColor = ZONE_COLORS[params.zone];
    ctx.fillStyle = 'rgba(8, 19, 27, 0.78)';
    ctx.beginPath();
    ctx.arc(104, 13, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', 104, 13);

    const px = params.toMap(params.heroX);
    const py = params.toMap(params.heroZ);
    ctx.fillStyle = zoneColor;
    ctx.globalAlpha = 0.38;
    ctx.beginPath();
    ctx.arc(px, py, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI - params.heroRotationY);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#10202a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 6);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-6.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = zoneColor;
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, 204, 204);
    return;
  }

  // Compact room plan, mapped to the existing 10.4 x 8.4 room.
  const cx = 104;
  const cy = 101;
  const scale = 16.4;
  const roomPoint = (x: number, z: number) => ({
    x: cx + x * scale,
    y: cy + z * scale,
  });
  ctx.fillStyle = '#17222a';
  ctx.fillRect(0, 0, 208, 208);
  const left = cx - 5.2 * scale;
  const right = cx + 5.2 * scale;
  const top = cy - 4.2 * scale;
  const bottom = cy + 4.2 * scale;
  ctx.fillStyle = '#795331';
  ctx.fillRect(left + 3, top + 3, right - left - 6, bottom - top - 6);
  ctx.strokeStyle = 'rgba(231, 185, 126, 0.28)';
  ctx.lineWidth = 1;
  for (let y = top + 13; y < bottom; y += 12) {
    ctx.beginPath();
    ctx.moveTo(left + 4, y);
    ctx.lineTo(right - 4, y);
    ctx.stroke();
  }

  // Room walls with a clear entrance gap at the south wall.
  ctx.strokeStyle = '#d0a16a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(left, top);
  ctx.lineTo(right, top);
  ctx.moveTo(left, top);
  ctx.lineTo(left, bottom);
  ctx.moveTo(right, top);
  ctx.lineTo(right, bottom);
  ctx.moveTo(left, bottom);
  ctx.lineTo(cx + 0.15 * scale, bottom);
  ctx.moveTo(cx + 1.85 * scale, bottom);
  ctx.lineTo(right, bottom);
  ctx.stroke();

  const bed = roomPoint(-3.35, -1.15);
  ctx.fillStyle = '#3f6fa8';
  ctx.fillRect(bed.x - 12, bed.y - 20, 24, 40);
  ctx.strokeStyle = '#d9c6a7';
  ctx.lineWidth = 2;
  ctx.strokeRect(bed.x - 12, bed.y - 20, 24, 40);
  const bench = roomPoint(1.9, -3.3);
  ctx.fillStyle = '#bd8a4d';
  ctx.fillRect(bench.x - 12, bench.y - 5, 24, 10);
  const stove = roomPoint(3.9, -2.2);
  ctx.fillStyle = '#9b9b9b';
  ctx.fillRect(stove.x - 8, stove.y - 10, 16, 20);
  ctx.fillStyle = '#ff9b43';
  ctx.fillRect(stove.x - 3, stove.y + 3, 6, 5);
  const door = roomPoint(1, 3.2);
  ctx.fillStyle = '#f0c95c';
  ctx.beginPath();
  ctx.arc(door.x, door.y, 4, 0, Math.PI * 2);
  ctx.fill();

  const player = roomPoint(params.heroX - params.roomX, params.heroZ - params.roomZ);
  ctx.fillStyle = 'rgba(93, 208, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(player.x, player.y, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(Math.PI - params.heroRotationY);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#10202a';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(6, 5);
  ctx.lineTo(0, 3);
  ctx.lineTo(-6, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = '#75d4ff';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 204, 204);
}
