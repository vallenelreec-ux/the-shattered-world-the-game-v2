import * as THREE from 'three';
import type { NodeObj, TreeObj, UsableTarget, WolfEntity } from './engineEntities';

export interface PointerPickContext {
  domElement: HTMLElement;
  camera: THREE.Camera;
  isBlocked: () => boolean;
  isIndoors: () => boolean;
  getWolves: () => readonly WolfEntity[];
  getUsables: () => readonly THREE.Object3D[];
  getTrees: () => readonly TreeObj[];
  getNodes: () => readonly NodeObj[];
  onToggleTargetLock: (wolf: WolfEntity) => void;
  onSelectUsable: (usable: UsableTarget) => void;
  onSelectGather: (target: TreeObj | NodeObj) => void;
  onSelectGroundPoint: (x: number, z: number) => void;
}

export interface PointerPickController {
  isHolding: () => boolean;
  clearHold: () => void;
  dispose: () => void;
}

/**
 * Sets up pointer raycasting and ground-plane click/drag movement without
 * allocating per-event Raycaster/Vector3 objects.
 */
export function setupPointerPicking(ctx: PointerPickContext): PointerPickController {
  const ray = new THREE.Raycaster();
  const mouse = new THREE.Vector2();
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundPoint = new THREE.Vector3();

  let held = false;
  let downAt = 0;

  const pick = (e: PointerEvent, dragging: boolean) => {
    if (ctx.isBlocked()) return;
    const rect = ctx.domElement.getBoundingClientRect();
    mouse.set(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    ray.setFromCamera(mouse, ctx.camera);

    if (!dragging) {
      const bite = ray.intersectObjects(
        ctx
          .getWolves()
          .filter((o) => !o.dead)
          .map((o) => o.m),
        true
      )[0];
      if (bite) {
        const found = ctx.getWolves().find((o) => o.m.getObjectById(bite.object.id));
        if (found) {
          // Clicking an enemy only locks it; chasing starts from the attack
          // button so a tap cannot pull the hero out of position.
          ctx.onToggleTargetLock(found);
          return;
        }
      }

      const indoors = ctx.isIndoors();
      const used = ray.intersectObjects(
        ctx.getUsables().filter((m) => m.userData.use?.indoor === indoors),
        true
      )[0];
      if (used) {
        let obj: THREE.Object3D | null = used.object;
        while (obj && !obj.userData.use) obj = obj.parent;
        if (obj?.userData.use) {
          ctx.onSelectUsable(obj.userData.use as UsableTarget);
          return;
        }
      }

      if (!indoors) {
        const gatherTargets: THREE.Object3D[] = [
          ...ctx
            .getTrees()
            .filter((t) => !t.down)
            .map((t) => t.m),
          ...ctx
            .getNodes()
            .filter((n) => !n.down)
            .map((n) => n.m),
        ];
        const hit = ray.intersectObjects(gatherTargets)[0];
        if (hit) {
          const target =
            (hit.object.userData.tree as TreeObj) ||
            (hit.object.userData.node as NodeObj);
          if (target) {
            ctx.onSelectGather(target);
            return;
          }
        }
      }
    }

    if (ray.ray.intersectPlane(plane, groundPoint)) {
      ctx.onSelectGroundPoint(groundPoint.x, groundPoint.z);
    }
  };

  ctx.domElement.tabIndex = 0;
  ctx.domElement.style.outline = 'none';

  const onPointerDown = (e: PointerEvent) => {
    if (document.activeElement instanceof HTMLButtonElement) {
      document.activeElement.blur();
    }
    ctx.domElement.focus({ preventScroll: true });
    held = true;
    downAt = performance.now();
    pick(e, false);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (held && performance.now() - downAt > 200) pick(e, true);
  };

  ctx.domElement.addEventListener('pointerdown', onPointerDown);
  ctx.domElement.addEventListener('pointermove', onPointerMove);

  return {
    isHolding: () => held,
    clearHold: () => {
      held = false;
    },
    dispose: () => {
      held = false;
      ctx.domElement.removeEventListener('pointerdown', onPointerDown);
      ctx.domElement.removeEventListener('pointermove', onPointerMove);
    },
  };
}
