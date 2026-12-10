import * as THREE from 'three';
import {
  BEACH,
  CROPS,
  FARM,
  NPCS,
  PLOT_COST,
  ROOM,
  TREE_TYPES,
  VOLCANO,
} from './data';
import { ENEMY_STATS, type EnemyKind } from '../gameplay/enemies/stats';
import { createTravelBoatVisual, type TravelBoatVisual } from './boatMesh';
import type {
  ChipParticle,
  LavaPool,
  NodeObj,
  NpcEntity,
  SolidCircle,
  TreeObj,
  UsableTarget,
  WolfEntity,
} from './engineEntities';
import { tItem, tNpc, tr } from './i18n';
import { makeId, resetIdCounter } from './ids';
import { registerRuntimePlacement } from './islandRuntimeManifest';
import {
  createBossGolem,
  createGoblin,
  createGolem,
  createNpcMesh,
  createStag,
  createWarrior,
  createWolf,
  type WarriorRig,
} from './models';
import { MobaNameplate } from './nameplates';
import {
  makeAvallon,
  makeBlade,
  makeBlob,
  makeBox,
  makeBurnt,
  makeCedar,
  makeCone,
  makeCyl,
  makeGroundMesh,
  makeIco,
  makeLeafyTree,
  makeLowMat,
  makePalm,
  makePine,
  makeStump,
  mergeParts,
  type MergePart,
} from './sceneBuilders';
import type { GameStore } from './store';
import type { CropId, ModalView, NpcId, RegionId, TreeTypeId } from './types';
import { CombatVfxManager } from './vfx';
import { ISLAND2_VOLCANO, type IslandCustomSceneResult, type IslandDescriptor } from '../world/islandRegistry';

export const ENGINE_PATHS: readonly [number, number, number, number][] = [
  [-27, 46, -27, -15],
  [-27, 6, 26, 6],
  [26, 6, 26, 28],
  [26, 6, 18, -17],
];

export interface IslandRenderContext {
  sun: THREE.DirectionalLight;
  waterTime: { value: number };
  volcanoCenter: { x: number; z: number } | null;
  hasFarmAndChest: boolean;
  mountain: {
    mat: THREE.MeshStandardMaterial;
    hot: THREE.MeshBasicMaterial;
    smoke: THREE.Mesh[];
  } | null;
  house: { x: number; z: number; mesh: THREE.Mesh } | null;
  wallMat: THREE.MeshStandardMaterial | null;
  wind: { value: number };
  ovenLight: THREE.PointLight | null;
  WELL: { x: number; z: number } | null;
  ripple: THREE.Mesh | null;
  ring: THREE.Mesh | null;
  bucket: THREE.Group | null;
  rope: THREE.Mesh | null;
  plots: {
    id: string;
    i: number;
    x: number;
    z: number;
    soil: THREE.Mesh;
    plants: THREE.Mesh[];
    mark: THREE.Mesh;
  }[];
  isRipe: (s: { c: CropId | null; g: number }) => boolean;
  soilDry: THREE.MeshStandardMaterial | null;
  soilWet: THREE.MeshStandardMaterial | null;
  soilLocked: THREE.MeshStandardMaterial | null;
  young: Record<CropId, THREE.BufferGeometry> | null;
  ripe: Record<CropId, THREE.BufferGeometry> | null;
  dropMark: THREE.MeshBasicMaterial | null;
  ripeMark: THREE.MeshBasicMaterial | null;
  chipGeo: THREE.BufferGeometry;
  chipMats: Record<string, THREE.MeshStandardMaterial>;
  baseMap: HTMLCanvasElement;
  toMap: (v: number) => number;
  travelBoat: TravelBoatVisual;
  customResult?: IslandCustomSceneResult | null;
}

export interface WorldBuildContext {
  scene: THREE.Scene;
  store: GameStore;
  isSoftwareGl: boolean;
  sharedLowMat: THREE.MeshStandardMaterial;
  treeOpaqueMat: THREE.MeshStandardMaterial;
  trees: TreeObj[];
  nodes: NodeObj[];
  solids: SolidCircle[];
  uses: UsableTarget[];
  usables: THREE.Object3D[];
  wolves: WolfEntity[];
  npcs: NpcEntity[];
  chips: ChipParticle[];
  lavaPools: LavaPool[];
  edge: (a: number) => number;
  insideIsland: (x: number, z: number, margin: number) => boolean;
  isSand: (x: number, z: number) => boolean;
  regionOf: (x: number, z: number) => RegionId;
  setRand: (rand: () => number) => void;
  setVfx: (vfx: CombatVfxManager) => void;
  setHeroObjects: (
    hero: WarriorRig,
    plate: MobaNameplate,
    marker: THREE.Mesh
  ) => void;
  setFacing: (angle: number) => void;
  syncHeroSkin: (force?: boolean) => void;
  refreshClassAccent: () => void;
  setActiveTravelBoat: (boat: TravelBoatVisual) => void;
  setSpawnBurstFn: (fn: (p: { x: number; z: number }, kind: 'herb' | 'water') => void) => void;
  setFetchWaterFn: (fn: () => void) => void;
  isWellBusy: () => boolean;
  startWellDraw: () => void;
  openModal: (modal: ModalView) => void;
  travel: (toIn: boolean) => void;
}

function onPath(x: number, z: number, w = 1.5): boolean {
  return ENGINE_PATHS.some(([ax, az, bx, bz]) => {
    const dx = bx - ax;
    const dz = bz - az;
    const u = Math.max(
      0,
      Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))
    );
    return Math.hypot(x - ax - dx * u, z - az - dz * u) < w;
  });
}

function inYard(x: number, z: number, m = 0): boolean {
  return Math.abs(x - FARM.x) < 15 + m && Math.abs(z - FARM.z) < 15 + m;
}

export function buildBaseMinimapCanvas(
  desc: IslandDescriptor,
  house?: { x: number; z: number; mesh: THREE.Mesh } | null
): { baseMap: HTMLCanvasElement; toMap: (v: number) => number } {
  const baseMap = document.createElement('canvas');
  baseMap.width = baseMap.height = 208;
  const scale = 102 / Math.max(1, desc.boundsRadius);
  const toMap = (v: number) => 104 + v * scale;
  const g = baseMap.getContext('2d');
  if (g) {
    const tint = desc.minimapTints;
    const span = desc.boundsRadius;
    for (let x = -span; x < span; x += 1.5) {
      for (let z = -span; z < span; z += 1.5) {
        if (desc.insideIslandAt(x, z, 0)) {
          g.fillStyle = desc.isSandAt(x, z)
            ? '#e4cf94'
            : (tint as Record<string, string>)[desc.regionAt(x, z)] || '#6aa866';
          g.fillRect(toMap(x), toMap(z), 3, 3);
        }
      }
    }
    if (desc.id === 1 && !desc.customAdapter) {
      g.fillStyle = '#ff6a14';
      g.beginPath();
      g.arc(toMap(VOLCANO.x), toMap(VOLCANO.z), 9, 0, Math.PI * 2);
      g.fill();
      if (house) {
        g.fillStyle = '#a63f32';
        g.fillRect(toMap(house.x) - 8, toMap(house.z) - 6, 16, 12);
        g.strokeStyle = '#5a3b27';
        g.lineWidth = 2;
        g.strokeRect(toMap(FARM.x - 15), toMap(FARM.z - 15), 46, 46);
      }
    } else {
      desc.minimapLandmarks?.(g, toMap);
    }
  }

  return { baseMap, toMap };
}

export function buildIslandWorldScene(
  ctx: WorldBuildContext,
  desc: IslandDescriptor,
  spawnAtDock: boolean
): IslandRenderContext {
  const { scene } = ctx;
  scene.background = new THREE.Color(desc.skyHex);
  ctx.setVfx(new CombatVfxManager(scene));

  resetIdCounter();
  let seed = desc.seed;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  ctx.setRand(rand);

  const merge = (parts: MergePart[]) => mergeParts(rand, parts);
  const add = (
    geo: THREE.BufferGeometry,
    x: number,
    z: number,
    o: { mat?: THREE.Material; y?: number; ry?: number; s?: number } = {}
  ): THREE.Mesh => {
    const m = new THREE.Mesh(geo, o.mat || ctx.sharedLowMat);
    m.position.set(x, o.y || 0, z);
    m.rotation.y = o.ry || 0;
    m.scale.setScalar(o.s || 1);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  };
  const block = (x: number, z: number, r: number): void => {
    ctx.solids.push({ id: makeId('solid'), x, z, r });
  };
  const free = (x: number, z: number): boolean =>
    !ctx.isSand(x, z) && !onPath(x, z, 2);
  const place = (
    minGap: number,
    margin: number,
    test: (x: number, z: number) => boolean
  ): { x: number; z: number } | null => {
    for (let n = 0; n < 400; n++) {
      const x = (rand() - 0.5) * 122;
      const z = (rand() - 0.5) * 122;
      if (
        ctx.insideIsland(x, z, margin) &&
        test(x, z) &&
        ctx.solids.every((s) => Math.hypot(s.x - x, s.z - z) > minGap)
      ) {
        return { x, z };
      }
    }
    return null;
  };
  const usable = (
    x: number,
    z: number,
    reach: number,
    label: () => string,
    act: () => void,
    mesh?: THREE.Object3D,
    indoor = false
  ): UsableTarget => {
    const u: UsableTarget = {
      id: makeId('usable'),
      x,
      z,
      reach,
      label,
      act,
      indoor,
    };
    ctx.uses.push(u);
    if (mesh) {
      mesh.userData.use = u;
      ctx.usables.push(mesh);
    }
    return u;
  };

  // Calibrated lighting for Three.js r155+ physical light intensities
  scene.add(new THREE.HemisphereLight(0xcfe8ff, 0x6a5a40, 1.1));
  const sun = new THREE.DirectionalLight(0xffe0b0, 1.55);
  sun.castShadow = !ctx.isSoftwareGl;
  const isMobile =
    window.matchMedia?.('(pointer: coarse)')?.matches ||
    window.innerWidth < 768;
  const shadowSize = isMobile ? 512 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.bias = -0.001;
  Object.assign(sun.shadow.camera, {
    left: -18,
    right: 18,
    top: 18,
    bottom: -18,
    far: 80,
  });
  scene.add(sun, sun.target);

  const waterTime = { value: 0 };
  const chipGeo = new THREE.TetrahedronGeometry(0.13);
  const chipMats: Record<string, THREE.MeshStandardMaterial> = {
    tree: new THREE.MeshStandardMaterial({ color: 0xd2a76b, flatShading: true }),
    ore: new THREE.MeshStandardMaterial({ color: 0xa9adb3, flatShading: true }),
    herb: new THREE.MeshStandardMaterial({ color: 0x5fe0a0, flatShading: true }),
    water: new THREE.MeshStandardMaterial({ color: 0x58c8ff, flatShading: true }),
  };

  // Shared tree geometry builders
  const leafyTree = (dark: number, mid: number, light: number) =>
    makeLeafyTree(rand, dark, mid, light);
  const leafy = leafyTree(0x2f7a35, 0x449a3c, 0x66b84a);
  const oak = leafyTree(0x4c7a2a, 0x6f9c33, 0x9bbf45);
  const pine = makePine(rand);
  const burnt = makeBurnt(rand);
  const palm = makePalm(rand);
  const cedar = makeCedar(rand);
  const avallon = makeAvallon(rand);
  const stumpGeo = makeStump(rand);
  const treeGeo: Record<TreeTypeId, THREE.BufferGeometry> = {
    leafy,
    oak,
    pine,
    palm,
    cedar,
    burnt,
    avallon,
  };

  const addTree = (
    geo: THREE.BufferGeometry,
    p: { x: number; z: number } | null,
    type: TreeTypeId
  ) => {
    if (!p) return;
    const maxTier = desc.maxResourceTier;
    if (TREE_TYPES[type].tier > maxTier) return;
    const g = new THREE.Group();
    g.position.set(p.x, 0, p.z);
    g.rotation.y = rand() * 6;
    g.scale.setScalar(0.72 + rand() * 0.3);
    const m = new THREE.Mesh(geo, ctx.treeOpaqueMat);
    m.castShadow = true;
    g.add(m);
    const stump = new THREE.Mesh(stumpGeo, ctx.sharedLowMat);
    stump.visible = false;
    stump.castShadow = true;
    g.add(stump);
    scene.add(g);
    const t: TreeObj = {
      id: makeId('tree'),
      type,
      x: p.x,
      z: p.z,
      r: 0.45,
      g,
      m,
      stump,
      hp: TREE_TYPES[type].hp,
      down: 0,
      shake: 0,
    };
    m.userData.tree = t;
    ctx.trees.push(t);
    ctx.solids.push(t);
  };

  const addRock = (
    geo: THREE.BufferGeometry,
    p: { x: number; z: number },
    s: number,
    res: 'ore' | 'stone'
  ) => {
    const m = add(geo, p.x, p.z, { s, ry: rand() * 6 });
    const n: NodeObj = {
      id: makeId('node'),
      kind: 'ore',
      res,
      x: p.x,
      z: p.z,
      r: 0.8 * s,
      m,
      hp: 4,
      down: 0,
      shake: 0,
      s,
    };
    m.userData.node = n;
    ctx.nodes.push(n);
    ctx.solids.push(n);
  };

  const spawnEnemy = (
    kind: EnemyKind,
    spot: { x: number; z: number },
    explicitLevel?: number
  ) => {
    const stat = ENEMY_STATS[kind];
    const level =
      explicitLevel ??
      stat.minLevel +
        Math.floor(rand() * (stat.maxLevel - stat.minLevel + 1));
    const lvlOffset = Math.max(0, level - stat.minLevel);
    const maxHp = stat.baseHp + lvlOffset * stat.hpPerLvl;
    const def = stat.baseDef + lvlOffset * stat.defPerLvl;
    const baseDmg = Math.round(stat.baseDmg + lvlOffset * stat.dmgPerLvl);
    const heavyDmg = Math.round(stat.heavyDmg + lvlOffset * stat.dmgPerLvl);
    const xpReward = stat.xp + lvlOffset * stat.xpPerLvl;

    const m =
      kind === 'goblin'
        ? createGoblin()
        : kind === 'boss_golem'
        ? createBossGolem()
        : kind === 'golem'
        ? createGolem()
        : kind === 'stag'
        ? createStag()
        : createWolf();
    m.scale.setScalar(stat.scale);
    m.position.set(spot.x, 0, spot.z);
    scene.add(m);
    const mats = new Set<THREE.MeshStandardMaterial>();
    const idx = ctx.wolves.length;
    m.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (mat.emissive) mats.add(mat);
        o.userData.wolf = idx;
      }
    });
    const plate = new MobaNameplate(Boolean(stat.isBoss));
    scene.add(plate.sprite);
    ctx.wolves.push({
      id: makeId('enemy'),
      kind,
      level,
      def,
      baseDmg,
      heavyDmg,
      xpReward,
      m,
      mats,
      plate,
      home: spot,
      hp: maxHp,
      maxHp,
      bossPhase: 2,
      dead: 0,
      flash: 0,
      cool: 600,
      hitIn: -1,
      dmg: 0,
      wander: null,
      wait: rand() * 3000,
      angry: false,
      slowUntil: 0,
      stunUntil: 0,
      lastCombatAt: -10000,
    });
  };

  const buildHero = (): WarriorRig => {
    const hero = createWarrior();
    hero.scale.setScalar(0.34);
    hero.position.set(BEACH.x, 0, BEACH.z);
    hero.rotation.y = Math.PI;
    scene.add(hero);
    const heroPlate = new MobaNameplate(false);
    scene.add(heroPlate.sprite);
    const marker = new THREE.Mesh(
      new THREE.RingGeometry(0.35, 0.5, 20),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.8,
      })
    );
    marker.rotation.x = -Math.PI / 2;
    marker.visible = false;
    scene.add(marker);
    ctx.setHeroObjects(hero, heroPlate, marker);
    if (ctx.store.state.playerClass !== 'adventurer') {
      ctx.syncHeroSkin(true);
    }
    ctx.refreshClassAccent();
    return hero;
  };

  const buildTravelBoatOnDock = (): TravelBoatVisual => {
    const travelBoat = createTravelBoatVisual(
      desc.boatDock,
      ctx.store.state.boatRepaired
    );
    scene.add(travelBoat.root);
    ctx.setActiveTravelBoat(travelBoat);
    const dock = desc.boatDock;
    usable(
      dock.pierX,
      dock.pierZ,
      4.2,
      () => {
        const lang = ctx.store.state.settings?.language;
        if (desc.id === 1) {
          return ctx.store.state.boatRepaired
            ? tr(lang, 'الإبحار إلى الجزيرة الثانية', 'Sail to Island 2')
            : tr(lang, 'إصلاح قارب السفر', 'Repair Travel Boat');
        }
        return tr(lang, 'الإبحار للعودة إلى الجزيرة الأولى', 'Sail back to Island 1');
      },
      () => ctx.openModal({ view: 'boat' }),
      travelBoat.hitProxy
    );
    return travelBoat;
  };

  const addWaterPlane = () => {
    const waterMat = new THREE.MeshStandardMaterial({
      color: desc.waterHex,
      transparent: true,
      opacity: 0.82,
      flatShading: true,
      roughness: 0.35,
    });
    waterMat.onBeforeCompile = (shader) => {
      shader.uniforms.waterTime = waterTime;
      shader.vertexShader =
        'uniform float waterTime;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
transformed.y += sin(waterTime * 0.0015 + position.x * 0.5) * 0.08 + cos(waterTime * 0.0012 + position.z * 0.6) * 0.08;`
        );
    };
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 240, 56, 56),
      waterMat
    );
    water.geometry.rotateX(-Math.PI / 2);
    water.position.y = -0.45;
    scene.add(water);
  };

  if (desc.customAdapter?.buildScene) {
    addWaterPlane();
    const hero = buildHero();
    const oreGeo = merge([
      [new THREE.DodecahedronGeometry(0.8, 0), 0x4f4a4c, 0, 0.35],
      [new THREE.DodecahedronGeometry(0.45, 0), 0x423e40, 0.65, 0.2, 0.3],
      [makeCone(0.22, 0.8, 4), 0x62d6e8, -0.2, 1.05, 0.1, 0, 0.4],
    ]);
    const stoneGeo = merge([
      [new THREE.DodecahedronGeometry(0.8, 0), 0x8d9298, 0, 0.35],
      [new THREE.DodecahedronGeometry(0.45, 0), 0x767b82, 0.65, 0.2, 0.3],
    ]);
    const herbParts: MergePart[] = [];
    for (let i = 0; i < 8; i++) {
      herbParts.push([
        makeBlade(0.62, 0.17, 0.42, 0.2, (i / 8) * Math.PI * 2),
        i % 2 ? 0x2fd08a : 0x1fae78,
        0,
        0.02,
      ]);
    }
    const herbGeo = merge(herbParts);
    const lavaPoolGeo = new THREE.CircleGeometry(1, 9);
    lavaPoolGeo.rotateX(-Math.PI / 2);
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff6a14 });

    const customResult = desc.customAdapter.buildScene({
      scene,
      rand,
      store: ctx.store,
      descriptor: desc,
      sharedLowMat: ctx.sharedLowMat,
      treeOpaqueMat: ctx.treeOpaqueMat,
      add,
      block,
      place,
      addTree: (p, type) => addTree(treeGeo[type], p, type),
      addRock: (p, s, res) => addRock(res === 'ore' ? oreGeo : stoneGeo, p, s, res),
      addHerb: (p) => {
        const m = add(herbGeo, p.x, p.z, {
          ry: rand() * 6,
          s: 0.9 + rand() * 0.3,
          mat: ctx.sharedLowMat,
        });
        m.castShadow = false;
        const n: NodeObj = {
          id: makeId('node'),
          kind: 'herb',
          res: 'herb',
          x: p.x,
          z: p.z,
          r: 0.3,
          m,
          hp: 1,
          down: 0,
          shake: 0,
          s: m.scale.x,
        };
        m.userData.node = n;
        ctx.nodes.push(n);
      },
      spawnEnemy,
      addLavaPool: (x, z, r) => {
        ctx.lavaPools.push({ id: makeId('lava'), x, z, r });
        block(x, z, r);
        const poolMesh = new THREE.Mesh(lavaPoolGeo, lavaMat);
        poolMesh.position.set(x, 0.04, z);
        poolMesh.scale.setScalar(r);
        scene.add(poolMesh);
      },
    });
    if (spawnAtDock || desc.id !== 1) {
      hero.position.set(desc.boatDock.spawnX, 0, desc.boatDock.spawnZ);
      ctx.setFacing(desc.boatDock.spawnFacing);
      hero.rotation.y = desc.boatDock.spawnFacing;
    }
    const travelBoat = buildTravelBoatOnDock();
    const { baseMap, toMap } = buildBaseMinimapCanvas(desc, null);
    return {
      sun,
      waterTime: customResult?.waterTime || waterTime,
      volcanoCenter: customResult?.volcanoCenter ?? null,
      hasFarmAndChest: desc.hasFarmAndChest,
      mountain: null,
      house: null,
      wallMat: null,
      wind: customResult?.wind || { value: 0 },
      ovenLight: null,
      WELL: null,
      ripple: null,
      ring: null,
      bucket: null,
      rope: null,
      plots: [],
      isRipe: () => false,
      soilDry: null,
      soilWet: null,
      soilLocked: null,
      young: null,
      ripe: null,
      dropMark: null,
      ripeMark: null,
      chipGeo,
      chipMats,
      baseMap,
      toMap,
      travelBoat,
      customResult: customResult || null,
    };
  }

  if (desc.id === 1) {
    // Ground mesh
    makeGroundMesh({
      scene,
      rand,
      isSand: (x, z) => ctx.isSand(x, z),
      regionOf: (x, z) => ctx.regionOf(x, z),
      onPath,
      inYard,
      edge: (a: number) => ctx.edge(a),
    });

    addWaterPlane();

    // Volcano
    const mountain = (() => {
      const prof = [
        [14, 0],
        [11, 2.2],
        [8, 5],
        [6, 8],
        [4.4, 10.5],
        [3.3, 11.3],
        [2.4, 10.2],
      ];
      const N = 22;
      const R = prof.map(([r, y], k) =>
        Array.from({ length: N }, (_, i) => {
          const a = (i / N) * Math.PI * 2;
          const j = 1 + (k && k < 6 ? (rand() - 0.5) * 0.2 : 0);
          return [
            Math.cos(a) * r * j,
            y + (k && k < 6 ? (rand() - 0.5) * 0.6 : 0),
            Math.sin(a) * r * j,
          ];
        })
      );
      const pos: number[] = [];
      const col: number[] = [];
      const lava: number[] = [];
      for (let k = 0; k < R.length - 1; k++) {
        for (let i = 0; i < N; i++) {
          const n = (i + 1) % N;
          const a = R[k][i];
          const b = R[k][n];
          const c = R[k + 1][n];
          const d = R[k + 1][i];
          for (const t of [
            [a, c, b],
            [a, d, c],
          ]) {
            const color = new THREE.Color(
              k > 3 ? 0x2e2523 : k % 2 ? 0x55443e : 0x4a3c38
            ).multiplyScalar(0.9 + rand() * 0.2);
            for (const p of t) {
              pos.push(...p);
              col.push(color.r, color.g, color.b);
            }
          }
        }
      }
      for (const i of [2, 7, 13, 18]) {
        for (let k = 1; k < 5; k++) {
          const lift = (p: number[]) => [p[0] * 1.025, p[1] + 0.08, p[2] * 1.025];
          const a = lift(R[k][i]);
          const b = lift(R[k + 1][i]);
          const c = lift(R[k][(i + 1) % N]);
          const m = a.map((v, j) => v + (c[j] - v) * 0.4);
          const n = b.map(
            (v, j) => v + (lift(R[k + 1][(i + 1) % N])[j] - v) * 0.4
          );
          lava.push(...a, ...n, ...m, ...a, ...b, ...n);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      const group = new THREE.Group();
      group.position.set(VOLCANO.x, 0, VOLCANO.z);
      scene.add(group);
      const mat = makeLowMat();
      mat.transparent = true;
      mat.side = THREE.DoubleSide;
      const body = new THREE.Mesh(g, mat);
      body.castShadow = true;
      group.add(body);
      const hot = new THREE.MeshBasicMaterial({
        color: 0xff6a14,
        side: THREE.DoubleSide,
        transparent: true,
      });
      const lg = new THREE.BufferGeometry();
      lg.setAttribute('position', new THREE.Float32BufferAttribute(lava, 3));
      group.add(new THREE.Mesh(lg, hot));
      const top = new THREE.Mesh(new THREE.CircleGeometry(2.9, 18), hot);
      top.rotation.x = -Math.PI / 2;
      top.position.y = 10.5;
      group.add(top);
      const glow = new THREE.PointLight(0xff5a14, 2.2, 24);
      glow.position.y = 13;
      group.add(glow);
      const smoke = Array.from({ length: 9 }, () => {
        const m = new THREE.Mesh(
          makeIco(1),
          new THREE.MeshBasicMaterial({
            color: 0x6b6466,
            transparent: true,
            depthWrite: false,
          })
        );
        group.add(m);
        return m;
      });
      block(VOLCANO.x, VOLCANO.z, 13.4);
      return { mat, hot, smoke };
    })();

    const poolsMat = new THREE.MeshBasicMaterial({ color: 0xff6a14 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x231c1b });
    const spawnedPools: { x: number; z: number; r: number }[] = [];
    for (let i = 0; i < 9; i++) {
      const p = place(
        3.5,
        5,
        (x, z) => ctx.regionOf(x, z) === 'volcano' && free(x, z)
      );
      if (!p) continue;
      const r = 0.8 + rand() * 1.1;
      spawnedPools.push({ x: p.x, z: p.z, r });
      ctx.lavaPools.push({ id: makeId('lava'), x: p.x, z: p.z, r });
      block(p.x, p.z, r);
    }
    if (spawnedPools.length > 0) {
      const unitPoolGeo = new THREE.CircleGeometry(1, 9);
      unitPoolGeo.rotateX(-Math.PI / 2);
      const rimsInstanced = new THREE.InstancedMesh(
        unitPoolGeo,
        rimMat,
        spawnedPools.length
      );
      const hotInstanced = new THREE.InstancedMesh(
        unitPoolGeo,
        poolsMat,
        spawnedPools.length
      );
      const dummy = new THREE.Object3D();
      spawnedPools.forEach((pool, idx) => {
        dummy.position.set(pool.x, 0.02, pool.z);
        dummy.scale.setScalar(pool.r * 1.3);
        dummy.updateMatrix();
        rimsInstanced.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(pool.x, 0.04, pool.z);
        dummy.scale.setScalar(pool.r);
        dummy.updateMatrix();
        hotInstanced.setMatrixAt(idx, dummy.matrix);
      });
      rimsInstanced.instanceMatrix.needsUpdate = true;
      rimsInstanced.castShadow = true;
      rimsInstanced.receiveShadow = true;
      rimsInstanced.computeBoundingSphere();
      hotInstanced.instanceMatrix.needsUpdate = true;
      hotInstanced.castShadow = false;
      hotInstanced.receiveShadow = true;
      hotInstanced.computeBoundingSphere();
      if (import.meta.env.DEV) {
        registerRuntimePlacement(rimsInstanced, {
          id: 'volcano-lava-rims',
          type: 'environment-instanced',
        });
        registerRuntimePlacement(hotInstanced, {
          id: 'volcano-lava-pools',
          type: 'environment-instanced',
        });
      }
      scene.add(rimsInstanced, hotInstanced);
    }

    const ores = [0xd9843b, 0x62d6e8, 0xe8c84a, 0xb06be0].map((c) =>
      merge([
        [new THREE.DodecahedronGeometry(0.8, 0), 0x4f4a4c, 0, 0.35],
        [new THREE.DodecahedronGeometry(0.45, 0), 0x423e40, 0.65, 0.2, 0.3],
        [makeCone(0.22, 0.8, 4), c, -0.2, 1.05, 0.1, 0, 0.4],
        [makeCone(0.17, 0.6, 4), c, 0.28, 0.95, -0.2, -0.4, -0.3],
        [makeIco(0.18), c, 0.3, 0.45, 0.62],
      ])
    );
    for (let i = 0; i < 46; i++) {
      const p = place(
        2.3,
        3,
        (x, z) => ctx.regionOf(x, z) === 'volcano' && free(x, z)
      );
      if (!p) continue;
      addRock(ores[i % 4], p, 0.7 + rand() * 0.6, 'ore');
    }
    for (let i = 0; i < 45; i++) {
      addTree(
        burnt,
        place(2.6, 4, (x, z) => ctx.regionOf(x, z) === 'volcano' && free(x, z)),
        'burnt'
      );
    }

    // Farm & House
    const wallMat = makeLowMat();
    wallMat.transparent = true;
    const house = (() => {
      const parts: MergePart[] = [];
      for (let i = 0; i < 7; i++) {
        const y = 0.28 + i * 0.46;
        for (const z of [-3, 3]) {
          parts.push([
            makeCyl(0.25, 0.25, 8.5, 7),
            i % 2 ? 0x8a5a34 : 0x7a4e2e,
            0,
            y,
            z,
            0,
            Math.PI / 2,
          ]);
        }
        for (const x of [-4, 4]) {
          parts.push([
            makeCyl(0.25, 0.25, 6.5, 7),
            i % 2 ? 0x7a4e2e : 0x8a5a34,
            x,
            y + 0.2,
            0,
            Math.PI / 2,
            0,
          ]);
        }
      }
      for (const s of [-1, 1]) {
        parts.push([makeBox(9.2, 0.25, 4.5), 0xa63f32, 0, 4.4, s * 1.75, s * 0.62, 0]);
        parts.push([makeBox(9.3, 0.3, 0.3), 0x7d2d25, 0, 3.2, s * 3.58]);
      }
      parts.push([makeBox(9.3, 0.35, 0.4), 0x7d2d25, 0, 5.68, 0]);
      for (const x of [-4, 4]) {
        for (const [w, y] of [
          [5, 3.65],
          [3.4, 4.3],
          [1.7, 4.95],
        ]) {
          parts.push([makeBox(0.3, 0.68, w), 0x9a6a40, x, y, 0]);
        }
      }
      parts.push(
        [makeBox(1.4, 2.4, 0.2), 0x4a2e1c, 0, 1.2, 3.25],
        [makeIco(0.1), 0xe8c84a, 0.45, 1.15, 3.4]
      );
      for (const x of [-2.4, 2.4]) {
        parts.push(
          [makeBox(1.3, 1.1, 0.2), 0x5a3b27, x, 1.8, 3.25],
          [makeBox(1, 0.8, 0.24), 0xffd98a, x, 1.8, 3.27],
          [makeBox(0.1, 0.8, 0.28), 0x5a3b27, x, 1.8, 3.28]
        );
      }
      parts.push(
        [makeBox(0.9, 2.6, 0.9), 0x8d8a86, 2.6, 5.3, -1.4],
        [makeBox(2.4, 0.25, 1), 0x9a9690, 0, 0.12, 3.8]
      );
      const pos = { x: FARM.x - 4, z: FARM.z - 7, mesh: null as unknown as THREE.Mesh };
      pos.mesh = add(merge(parts), pos.x, pos.z, { mat: wallMat });
      for (let x = -4; x <= 4; x += 1.33) {
        for (let z = -2.7; z <= 2.7; z += 1.35) {
          block(pos.x + x, pos.z + z, 0.75);
        }
      }
      return pos;
    })();

    const post = merge([
      [makeCyl(0.14, 0.17, 1.3), 0x8a6038, 0, 0.65],
      [makeCone(0.17, 0.25, 6), 0x6d4a2c, 0, 1.42],
    ]);
    const rails = merge([
      [makeBox(1.7, 0.13, 0.09), 0xa57a4a, 0, 0.55],
      [makeBox(1.7, 0.13, 0.09), 0xa57a4a, 0, 1.02],
    ]);
    const postSpots: { x: number; z: number }[] = [];
    const railSpots: { x: number; z: number; ry: number }[] = [];
    for (let side = 0; side < 4; side++) {
      for (let u = -15; u < 15; u += 1.5) {
        const mid = u + 0.75;
        const at = (v: number): [number, number] =>
          [
            [v, 15],
            [15, -v],
            [-v, -15],
            [-15, v],
          ][side] as [number, number];
        const gate = side === 0 && Math.abs(mid - 1) < 2.6;
        const [px, pz] = at(u);
        if (!(side === 0 && Math.abs(u - 1) < 2.2)) {
          postSpots.push({ x: FARM.x + px, z: FARM.z + pz });
        }
        if (gate) continue;
        const [mx, mz] = at(mid);
        railSpots.push({
          x: FARM.x + mx,
          z: FARM.z + mz,
          ry: side % 2 ? Math.PI / 2 : 0,
        });
        for (const d of [-0.5, 0, 0.5]) {
          const [bx, bz] = at(mid + d);
          block(FARM.x + bx, FARM.z + bz, 0.3);
        }
      }
    }
    const fenceDummy = new THREE.Object3D();
    if (postSpots.length > 0) {
      const postsMesh = new THREE.InstancedMesh(
        post,
        ctx.sharedLowMat,
        postSpots.length
      );
      postSpots.forEach((spot, idx) => {
        fenceDummy.position.set(spot.x, 0, spot.z);
        fenceDummy.rotation.set(0, 0, 0);
        fenceDummy.scale.setScalar(1);
        fenceDummy.updateMatrix();
        postsMesh.setMatrixAt(idx, fenceDummy.matrix);
      });
      postsMesh.instanceMatrix.needsUpdate = true;
      postsMesh.castShadow = true;
      postsMesh.receiveShadow = true;
      postsMesh.computeBoundingSphere();
      if (import.meta.env.DEV) {
        registerRuntimePlacement(postsMesh, {
          id: 'farm-fence-posts',
          type: 'farm-fence',
        });
      }
      scene.add(postsMesh);
    }
    if (railSpots.length > 0) {
      const railsMesh = new THREE.InstancedMesh(
        rails,
        ctx.sharedLowMat,
        railSpots.length
      );
      railSpots.forEach((spot, idx) => {
        fenceDummy.position.set(spot.x, 0, spot.z);
        fenceDummy.rotation.set(0, spot.ry, 0);
        fenceDummy.scale.setScalar(1);
        fenceDummy.updateMatrix();
        railsMesh.setMatrixAt(idx, fenceDummy.matrix);
      });
      railsMesh.instanceMatrix.needsUpdate = true;
      railsMesh.castShadow = true;
      railsMesh.receiveShadow = true;
      railsMesh.computeBoundingSphere();
      if (import.meta.env.DEV) {
        registerRuntimePlacement(railsMesh, {
          id: 'farm-fence-rails',
          type: 'farm-fence',
        });
      }
      scene.add(railsMesh);
    }

    // Farm gate
    {
      const gx = FARM.x + 1;
      const gz = FARM.z + 15;
      add(
        merge([
          [makeCyl(0.28, 0.34, 3.4), 0x6d4a2c, -2.4, 1.7],
          [makeCyl(0.28, 0.34, 3.4), 0x6d4a2c, 2.4, 1.7],
          [makeBox(5.8, 0.4, 0.45), 0x8a5a34, 0, 3.4],
          [makeBox(2.2, 0.7, 0.2), 0xc9a066, 0, 2.9],
          [makeCone(0.4, 0.5, 4), 0x7d2d25, -2.4, 3.9],
          [makeCone(0.4, 0.5, 4), 0x7d2d25, 2.4, 3.9],
        ]),
        gx,
        gz
      );
      const leaf: MergePart[] = [];
      for (let i = 0; i < 5; i++) {
        leaf.push([makeBox(0.18, 1.5, 0.09), 0xa57a4a, 0.2 + i * 0.42, 0.85]);
      }
      leaf.push(
        [makeBox(2, 0.14, 0.12), 0x8a6038, 1.05, 0.5],
        [makeBox(2, 0.14, 0.12), 0x8a6038, 1.05, 1.25]
      );
      const openGate = merge(leaf);
      add(openGate, gx - 2.2, gz, { ry: 1.9 });
      add(openGate, gx + 2.2, gz, { ry: 1.25 });
      block(gx - 2.4, gz, 0.4);
      block(gx + 2.4, gz, 0.4);
    }

    // Hay bales
    {
      const hay = merge([
        [makeCyl(0.8, 0.8, 1.2, 10), 0xdcb54e, 0, 0.8, 0, 0, Math.PI / 2],
        [makeCyl(0.81, 0.81, 0.12, 10), 0xa57a2e, 0, 0.8, 0, 0, Math.PI / 2],
      ]);
      for (const [x, z] of [
        [9, -9],
        [10.5, -7.5],
        [11, 5],
      ]) {
        add(hay, FARM.x + x, FARM.z + z, { ry: rand() * 3 });
        block(FARM.x + x, FARM.z + z, 0.9);
      }
    }

    // Forest trees
    const FOREST_MIX: TreeTypeId[] = ['leafy', 'pine', 'oak', 'leafy', 'pine'];
    for (let side = 0; side < 4; side++) {
      for (let u = -17; u <= 17; u += 3.1) {
        const [x, z] = [
          [u, 18],
          [18, -u],
          [-u, -18],
          [-18, u],
        ][side];
        const p = {
          x: FARM.x + x + (rand() - 0.5),
          z: FARM.z + z + (rand() - 0.5),
        };
        if (ctx.insideIsland(p.x, p.z, 5.8) && !onPath(p.x, p.z, 3.5)) {
          const type: TreeTypeId = rand() > 0.4 ? 'pine' : 'leafy';
          addTree(treeGeo[type], p, type);
        }
      }
    }
    for (let i = 0; i < 22; i++) {
      addTree(
        treeGeo.leafy,
        place(
          3,
          6,
          (x, z) =>
            ctx.regionOf(x, z) === 'farm' && !inYard(x, z, 4) && free(x, z)
        ),
        'leafy'
      );
    }
    for (let i = 0; i < 110; i++) {
      const type = FOREST_MIX[i % FOREST_MIX.length];
      addTree(
        treeGeo[type],
        place(
          3.1,
          6,
          (x, z) =>
            ctx.regionOf(x, z) === 'forest' &&
            free(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 7
        ),
        type
      );
    }
    for (let i = 0; i < 30; i++) {
      addTree(
        treeGeo.palm,
        place(
          3,
          1.5,
          (x, z) =>
            ctx.isSand(x, z) &&
            ctx.regionOf(x, z) !== 'volcano' &&
            !onPath(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 5
        ),
        'palm'
      );
    }
    for (let i = 0; i < 26; i++) {
      addTree(
        treeGeo.cedar,
        place(
          3.1,
          6,
          (x, z) =>
            ctx.regionOf(x, z) === 'forest' &&
            free(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 10
        ),
        'cedar'
      );
    }
    for (let i = 0; i < 6; i++) {
      addTree(
        treeGeo.cedar,
        place(6, 6, (x, z) => ctx.regionOf(x, z) === 'plains' && free(x, z)),
        'cedar'
      );
    }
    for (let i = 0; i < 5; i++) {
      addTree(
        treeGeo.avallon,
        place(
          4.5,
          8,
          (x, z) =>
            ctx.regionOf(x, z) === 'forest' &&
            free(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 14
        ),
        'avallon'
      );
    }
    for (let i = 0; i < 10; i++) {
      addTree(
        treeGeo.leafy,
        place(6, 6, (x, z) => ctx.regionOf(x, z) === 'plains' && free(x, z)),
        'leafy'
      );
    }

    // Rocks & swaying grass/flowers
    const rockGeo = merge([
      [new THREE.DodecahedronGeometry(0.8, 0), 0x8d9298, 0, 0.35],
      [new THREE.DodecahedronGeometry(0.45, 0), 0x767b82, 0.65, 0.2, 0.3],
    ]);
    for (let i = 0; i < 55; i++) {
      const p = place(2.2, 2, (x, z) => {
        const r = ctx.regionOf(x, z);
        return (
          (r === 'forest' || r === 'plains') &&
          !onPath(x, z, 2) &&
          Math.hypot(x - BEACH.x, z - BEACH.z) > 5
        );
      });
      if (!p) continue;
      addRock(rockGeo, p, 0.6 + rand() * 0.7, 'stone');
    }

    const wind = { value: 0 };
    const swayMat = () => {
      const m = makeLowMat();
      m.side = THREE.DoubleSide;
      m.onBeforeCompile = (sh) => {
        sh.uniforms.wind = wind;
        sh.vertexShader =
          'uniform float wind;\n' +
          sh.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat k=sin(wind+instanceMatrix[3].x*.7+instanceMatrix[3].z*.5)*position.y*.16;transformed.x+=k;transformed.z+=k*.6;\n#endif'
          );
      };
      return m;
    };
    const scatterSwayMat = swayMat();
    const scatterStillMat = ctx.sharedLowMat;
    const scatter = (
      geo: THREE.BufferGeometry,
      count: number,
      test: (x: number, z: number) => boolean,
      still = false,
      runtimePlacementType = 'unclassified'
    ) => {
      const cells = new Map<string, THREE.Matrix4[]>();
      const d = new THREE.Object3D();
      const mat = still ? scatterStillMat : scatterSwayMat;
      const receiveShadow =
        runtimePlacementType !== 'volcanic-rubble' &&
        runtimePlacementType !== 'beach-pebbles';
      let n = 0;
      for (let i = 0; i < count * 12 && n < count; i++) {
        const x = (rand() - 0.5) * 122;
        const z = (rand() - 0.5) * 122;
        if (!ctx.insideIsland(x, z, 1) || !test(x, z)) continue;
        d.position.set(x, 0, z);
        d.rotation.y = rand() * 6;
        d.scale.setScalar(0.6 + rand() * 0.8);
        d.updateMatrix();
        const key = `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key)!.push(d.matrix.clone());
        n++;
      }
      for (const [key, list] of cells) {
        const [i, j] = key.split(',').map(Number);
        const mesh = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach((m, k) => mesh.setMatrixAt(k, m));
        mesh.instanceMatrix.needsUpdate = true;
        mesh.boundingSphere = new THREE.Sphere(
          new THREE.Vector3(i * 20 + 10, 0, j * 20 + 10),
          16
        );
        if (import.meta.env.DEV) {
          registerRuntimePlacement(mesh, {
            id: `scatter:${runtimePlacementType}:${key}`,
            type: runtimePlacementType,
          });
        }
        mesh.receiveShadow = receiveShadow;
        scene.add(mesh);
      }
    };

    const tuft = (
      n: number,
      len: number,
      wide: number,
      rise: number,
      droop: number,
      colors: number[]
    ) =>
      merge(
        Array.from({ length: n }, (_, i) => [
          makeBlade(
            len * (0.7 + (i % 3) * 0.2),
            wide,
            rise * (0.75 + (i % 2) * 0.35),
            droop,
            i * 2.4,
            2,
            false
          ),
          colors[i % colors.length],
          0,
          0,
          0,
        ])
      );
    const flower = (c: number) => {
      const parts: MergePart[] = [
        [makeCyl(0.015, 0.02, 0.34, 4), 0x4d8a33, 0, 0.17],
        [makeBlade(0.2, 0.06, 0.1, 0.06, 0.5), 0x5fa23d, 0, 0.05],
        [makeBlade(0.18, 0.05, 0.09, 0.06, 3.6), 0x5fa23d, 0, 0.08],
        [makeIco(0.045), 0xf6c93b, 0, 0.37],
      ];
      for (let i = 0; i < 6; i++) {
        parts.push([
          makeBlade(0.15, 0.055, 0.04, 0.02, (i / 6) * Math.PI * 2),
          c,
          0,
          0.35,
        ]);
      }
      return merge(parts);
    };
    const grassy = (x: number, z: number) => {
      const r = ctx.regionOf(x, z);
      return free(x, z) && (r === 'forest' || (r === 'farm' && !inYard(x, z)));
    };
    const plain = (x: number, z: number) =>
      ctx.regionOf(x, z) === 'plains' && free(x, z);
    const woods = (x: number, z: number) =>
      ctx.regionOf(x, z) === 'forest' && free(x, z);

    scatter(tuft(7, 0.36, 0.035, 0.55, 0.1, [0x7fc24e, 0x5f9e3c, 0x8fcf58]), 1900, grassy, false, 'grass-short');
    scatter(tuft(9, 0.5, 0.035, 1.05, 0.25, [0xf4ee8a, 0xd8e66c, 0xfff59a, 0xc4da62]), 1700, plain, false, 'grass-plains');
    scatter(tuft(9, 0.75, 0.13, 0.6, 0.45, [0x3f8f3a, 0x55a845, 0x2f7a35]), 330, woods, false, 'grass-forest');
    scatter(
      merge([
        [makeBlob(0.45), 0x3f8636, 0, 0.3],
        [makeBlob(0.32), 0x58a343, 0.36, 0.22, 0.12],
        [makeBlob(0.3), 0x347530, -0.32, 0.2, -0.12],
        [makeIco(0.06), 0xd9433a, 0.18, 0.6, 0.2],
        [makeIco(0.06), 0xd9433a, -0.2, 0.45, 0.18],
        [makeIco(0.06), 0xd9433a, 0.45, 0.4, -0.05],
      ]),
      170,
      (x, z) => woods(x, z) || (plain(x, z) && rand() < 0.3),
      true,
      'berry-bush'
    );
    scatter(
      merge([
        [makeCyl(0.05, 0.07, 0.22, 6), 0xf0e6d2, 0, 0.11],
        [makeCone(0.18, 0.16, 8), 0xc8402f, 0, 0.28],
        [makeCyl(0.035, 0.045, 0.13, 6), 0xf0e6d2, 0.2, 0.065, 0.08],
        [makeCone(0.11, 0.1, 7), 0xd9573a, 0.2, 0.17, 0.08],
        [makeIco(0.025), 0xfff4e0, 0.06, 0.32, 0.07],
      ]),
      120,
      woods,
      true,
      'forest-flower'
    );
    for (const [c, n] of [
      [0xf2e36b, 240],
      [0xe8705f, 170],
      [0xa98be8, 160],
    ]) {
      scatter(
        flower(c),
        n,
        (x, z) => plain(x, z) || (c !== 0xa98be8 && grassy(x, z) && rand() < 0.25),
        false,
        `flower-${c.toString(16)}`
      );
    }
    scatter(
      merge([[makeIco(0.12), 0x2b2626, 0, 0.04]]),
      260,
      (x, z) => ctx.regionOf(x, z) === 'volcano' && free(x, z),
      true,
      'volcanic-rubble'
    );
    scatter(merge([[makeIco(0.1), 0xf3ead7, 0, 0.04]]), 220, (x, z) => ctx.isSand(x, z), true, 'beach-pebbles');

    // Healing herbs
    const herbParts: MergePart[] = [];
    for (let i = 0; i < 8; i++) {
      herbParts.push([
        makeBlade(0.62, 0.17, 0.42, 0.2, (i / 8) * Math.PI * 2),
        i % 2 ? 0x2fd08a : 0x1fae78,
        0,
        0.02,
      ]);
    }
    for (const [x, y, z] of [
      [0, 0.72, 0],
      [0.17, 0.55, 0.1],
      [-0.15, 0.58, -0.08],
      [0.02, 0.5, -0.19],
    ]) {
      herbParts.push(
        [makeCyl(0.015, 0.02, y, 4), 0x2a8a5a, x * 0.6, y / 2, z * 0.6],
        [makeIco(0.09), 0xfff6a8, x, y, z]
      );
    }
    const herbGeo = merge(herbParts);
    const herbMat = ctx.sharedLowMat;
    for (let i = 0; i < 80; i++) {
      const p = place(
        1.6,
        4,
        (x, z) => free(x, z) && ctx.regionOf(x, z) !== 'volcano' && !inYard(x, z)
      );
      if (!p) continue;
      const m = add(herbGeo, p.x, p.z, {
        ry: rand() * 6,
        s: 0.9 + rand() * 0.3,
        mat: herbMat,
      });
      m.castShadow = false;
      const n: NodeObj = {
        id: makeId('node'),
        kind: 'herb',
        res: 'herb',
        x: p.x,
        z: p.z,
        r: 0.3,
        m,
        hp: 1,
        down: 0,
        shake: 0,
        s: m.scale.x,
      };
      m.userData.node = n;
      ctx.nodes.push(n);
    }

    // Reserve deterministic campfire solid/scene slots for v1 manifest parity
    makeId('solid');
    const removedCampfireSceneSlot = new THREE.Group();
    removedCampfireSceneSlot.name = 'removed-campfire-scene-slot';
    scene.add(removedCampfireSceneSlot);
    const removedCampfireLightSlot = new THREE.Group();
    removedCampfireLightSlot.name = 'removed-campfire-light-slot';
    scene.add(removedCampfireLightSlot);

    const hero = buildHero();

    // NPCs & Enemies
    (Object.keys(NPCS) as NpcId[]).forEach((id) => {
      const def = NPCS[id];
      const rig = createNpcMesh(def);
      scene.add(rig);
      block(def.x, def.z, 0.6);
      const u = usable(
        def.x,
        def.z,
        2.4,
        () => {
          const lang = ctx.store.state.settings?.language;
          return `${tr(lang, 'تحدّث مع', 'Talk to')} ${tNpc(lang, id).name}`;
        },
        () => ctx.openModal({ view: 'npc', arg: id }),
        rig
      );
      ctx.npcs.push({ id, rig, usable: u });
    });

    for (let i = 0; i < 6; i++) {
      const spot =
        place(
          2,
          7,
          (x, z) =>
            ctx.regionOf(x, z) === 'forest' &&
            !ctx.isSand(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 15 &&
            ctx.wolves.every(
              (o) => Math.hypot(o.home.x - x, o.home.z - z) > 7
            )
        ) ||
        place(
          1.5,
          7,
          (x, z) =>
            ctx.regionOf(x, z) === 'forest' &&
            !ctx.isSand(x, z) &&
            Math.hypot(x - BEACH.x, z - BEACH.z) > 15
        );
      if (spot) spawnEnemy('wolf', spot, 1 + (i % 3));
    }
    const goblinLevels = [3, 4, 6, 7];
    for (let i = 0; i < 4; i++) {
      const spot = place(
        2,
        7,
        (x, z) =>
          ctx.regionOf(x, z) === 'forest' &&
          !ctx.isSand(x, z) &&
          Math.hypot(x - BEACH.x, z - BEACH.z) > 18 &&
          ctx.wolves.every((o) => Math.hypot(o.home.x - x, o.home.z - z) > 6)
      );
      if (spot) spawnEnemy('goblin', spot, goblinLevels[i]);
    }
    for (let i = 0; i < 4; i++) {
      const spot = place(
        2.5,
        8,
        (x, z) =>
          ctx.regionOf(x, z) === 'volcano' &&
          !ctx.isSand(x, z) &&
          Math.hypot(x - VOLCANO.x, z - VOLCANO.z) > 16 &&
          ctx.wolves.every((o) => Math.hypot(o.home.x - x, o.home.z - z) > 8)
      );
      if (spot) spawnEnemy('golem', spot, 10);
    }
    {
      const bossSpot = place(
        3.5,
        10,
        (x, z) =>
          ctx.regionOf(x, z) === 'volcano' &&
          !ctx.isSand(x, z) &&
          Math.hypot(x - VOLCANO.x, z - VOLCANO.z) > 17 &&
          Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < 28
      );
      spawnEnemy('boss_golem', bossSpot || { x: VOLCANO.x - 16, z: VOLCANO.z + 10 }, 15);
    }
    for (let i = 0; i < 5; i++) {
      const spot = place(
        2,
        7,
        (x, z) =>
          ctx.regionOf(x, z) === 'plains' &&
          !ctx.isSand(x, z) &&
          ctx.wolves.every((o) => Math.hypot(o.home.x - x, o.home.z - z) > 7)
      );
      if (spot) spawnEnemy('stag', spot, 1 + (i % 2));
    }

    // House Interior
    const part = (
      parts: MergePart[],
      x: number,
      z: number,
      o: { mat?: THREE.Material; y?: number; ry?: number; s?: number } = {}
    ) => add(merge(parts), ROOM.x + x, ROOM.z + z, o);
    {
      const floor: MergePart[] = [[makeBox(10.4, 0.2, 8.4), 0x5c3c24, 0, -0.14, 0]];
      for (let i = 0; i < 13; i++) {
        floor.push([
          makeBox(0.74, 0.08, 8),
          i % 2 ? 0x9c6b41 : 0x8f603a,
          -4.62 + i * 0.77,
          -0.03,
          0,
        ]);
      }
      part(floor, 0, 0).castShadow = false;
      const walls: MergePart[] = [];
      for (let i = 0; i < 7; i++) {
        const y = 0.22 + i * 0.42;
        const c = i % 2 ? 0x8a5a34 : 0x7a4e2e;
        walls.push(
          [makeCyl(0.22, 0.22, 10.4, 7), c, 0, y, -4.15, 0, Math.PI / 2],
          [makeCyl(0.22, 0.22, 8.4, 7), c, -5.15, y, 0, Math.PI / 2, 0]
        );
      }
      walls.push(
        [makeCyl(0.3, 0.3, 3.2, 8), 0x5c3c24, -5.15, 1.5, -4.15],
        [makeCyl(0.28, 0.28, 3, 8), 0x5c3c24, 5.15, 1.4, -4.15],
        [makeCyl(0.28, 0.28, 3, 8), 0x5c3c24, -5.15, 1.4, 4.15],
        [makeBox(10.4, 0.28, 0.3), 0x5c3c24, 0, 0.1, 4.15],
        [makeBox(0.3, 0.28, 8.4), 0x5c3c24, 5.15, 0.1, 0]
      );
      part(walls, 0, 0);
      part(
        [
          [makeBox(2.2, 1.6, 0.2), 0x5a3b27, 0, 1.75, 0],
          [makeBox(1.9, 1.3, 0.24), 0x9fd8f2, 0, 1.75, 0.02],
          [makeBox(1.9, 0.4, 0.26), 0x6fae45, 0, 1.3, 0.03],
          [makeBox(0.1, 1.3, 0.3), 0x5a3b27, 0, 1.75, 0.04],
          [makeBox(1.9, 0.1, 0.3), 0x5a3b27, 0, 1.78, 0.04],
          [makeBox(2.4, 0.14, 0.45), 0x8a5a34, 0, 0.94, 0.12],
          [makeBox(0.32, 1.7, 0.14), 0xb4473a, -1.24, 1.72, 0.18],
          [makeBox(0.32, 1.7, 0.14), 0xb4473a, 1.24, 1.72, 0.18],
        ],
        -0.4,
        -3.96
      );
      part(
        [
          [makeBox(3, 0.04, 2.2), 0xa8453a, 0, 0.03, 0],
          [makeBox(2.5, 0.05, 1.7), 0xd9a35c, 0, 0.035, 0],
          [makeBox(1.8, 0.06, 1.1), 0x7d2d25, 0, 0.04, 0],
          [makeBox(1.5, 0.04, 0.5), 0x6d5a3a, 1, 0.03, 3.7],
        ],
        0,
        0
      ).castShadow = false;

      part(
        [
          [makeBox(1.9, 0.35, 3), 0x6d4a2c, 0, 0.3, 0],
          [makeBox(1.75, 0.25, 2.85), 0xf0e6d2, 0, 0.58, 0],
          [makeBox(1.8, 0.16, 1.8), 0x3f6fa8, 0, 0.74, 0.52],
          [makeBox(1.2, 0.2, 0.6), 0xffffff, 0, 0.8, -1.05],
          [makeBox(1.9, 1.2, 0.2), 0x5c3c24, 0, 0.7, -1.55],
          [makeBox(1.9, 0.7, 0.2), 0x5c3c24, 0, 0.45, 1.55],
        ],
        -3.9,
        1.4
      );
      for (const z of [0.4, 1.4, 2.4]) block(ROOM.x - 3.9, ROOM.z + z, 0.8);

      const chest = part(
        [
          [makeBox(1.6, 0.75, 0.95), 0x8a5a34, 0, 0.38, 0],
          [makeCyl(0.48, 0.48, 1.6, 10), 0x9a6a40, 0, 0.76, 0, 0, Math.PI / 2],
          [makeBox(0.14, 0.8, 1), 0x4a4a52, -0.55, 0.4, 0],
          [makeBox(0.14, 0.8, 1), 0x4a4a52, 0.55, 0.4, 0],
          [makeBox(0.26, 0.32, 0.1), 0xe8c84a, 0, 0.68, 0.52],
        ],
        -3.4,
        -3.3
      );
      block(ROOM.x - 3.4, ROOM.z - 3.3, 0.85);
      usable(
        ROOM.x - 3.4,
        ROOM.z - 3.3,
        1.75,
        () => tr(ctx.store.state.settings?.language, 'افتح الصندوق', 'Open Chest'),
        () => ctx.openModal({ view: 'chest' }),
        chest,
        true
      );

      const table = part(
        [
          [makeBox(2.2, 0.18, 1.15), 0xb07d4a, 0, 0.92, 0],
          [makeBox(0.16, 0.9, 0.16), 0x6d4a2c, -0.95, 0.45, -0.42],
          [makeBox(0.16, 0.9, 0.16), 0x6d4a2c, 0.95, 0.45, -0.42],
          [makeBox(0.16, 0.9, 0.16), 0x6d4a2c, -0.95, 0.45, 0.42],
          [makeBox(0.16, 0.9, 0.16), 0x6d4a2c, 0.95, 0.45, 0.42],
          [makeBox(1.9, 0.1, 0.9), 0x8a6038, 0, 0.35, 0],
          [makeBox(0.5, 0.18, 0.18), 0x8d9298, -0.5, 1.1, 0.1],
          [makeBox(0.09, 0.09, 0.6), 0x6d4a2c, -0.5, 1.06, 0.35],
          [makeBox(0.9, 0.04, 0.12), 0xb8bcc4, 0.4, 1.03, -0.15],
          [makeBox(0.16, 0.07, 0.25), 0x6d4a2c, 0.9, 1.04, -0.15],
          [makeBox(0.6, 0.14, 0.3), 0xd2a76b, 0.35, 1.08, 0.3],
          [makeBox(0.5, 0.5, 0.5), 0x7a5232, 0.55, 0.62, 0],
        ],
        1.9,
        -3.3
      );
      block(ROOM.x + 1.45, ROOM.z - 3.3, 0.7);
      block(ROOM.x + 2.35, ROOM.z - 3.3, 0.7);
      usable(
        ROOM.x + 1.9,
        ROOM.z - 3.3,
        1.85,
        () => tr(ctx.store.state.settings?.language, 'طاولة التصنيع', 'Crafting Bench'),
        () => ctx.openModal({ view: 'craft' }),
        table,
        true
      );

      const oven = part(
        [
          [makeBox(1.7, 1.25, 1.2), 0x8d8a86, 0, 0.62, 0],
          [makeBox(1.85, 0.16, 1.35), 0x6f6c69, 0, 1.33, 0],
          [makeBox(0.8, 0.65, 0.1), 0x1c1817, 0, 0.55, 0.6],
          [makeCone(0.22, 0.5, 6), 0xff8a24, -0.12, 0.5, 0.64],
          [makeCone(0.15, 0.36, 6), 0xffd23a, 0.16, 0.44, 0.66],
          [makeBox(0.55, 1.7, 0.55), 0x7a7774, 0.5, 2.2, -0.25],
          [makeCyl(0.36, 0.28, 0.38, 10), 0x2f2f36, -0.3, 1.6, 0.1],
          [makeCyl(0.3, 0.3, 0.05, 10), 0xc9763a, -0.3, 1.8, 0.1],
        ],
        3.9,
        -3.2
      );
      block(ROOM.x + 3.9, ROOM.z - 3.2, 0.95);
      usable(
        ROOM.x + 3.9,
        ROOM.z - 3.2,
        1.9,
        () => tr(ctx.store.state.settings?.language, 'اطبخ في الفرن', 'Use Cooking Stove'),
        () => ctx.openModal({ view: 'cook' }),
        oven,
        true
      );

      part(
        [
          [makeBox(0.4, 0.1, 1.8), 0x8a5a34, 0, 1.7, 0],
          [makeCyl(0.13, 0.16, 0.3, 8), 0xc9763a, 0, 1.9, -0.55],
          [makeCyl(0.11, 0.11, 0.4, 8), 0x4f8fb0, 0, 1.95, 0],
          [makeIco(0.18), 0x55a845, 0, 1.93, 0.55],
        ],
        -4.82,
        -1.8
      );
      part(
        [
          [makeCyl(0.28, 0.2, 0.45, 8), 0xb4633a, 0, 0.22, 0],
          [makeBlob(0.42), 0x3f9a3f, 0, 0.8, 0],
        ],
        4.5,
        2.9
      );
      block(ROOM.x + 4.5, ROOM.z + 2.9, 0.4);
    }

    const ovenLight = new THREE.PointLight(0xff9a3a, 1.5, 6);
    ovenLight.position.set(ROOM.x + 3.9, 1, ROOM.z - 2.2);
    scene.add(ovenLight);

    const doorOut = { x: house.x, z: house.z + 4.3 };
    const doorIn = { x: ROOM.x + 1, z: ROOM.z + 3.2 };
    usable(
      doorOut.x,
      doorOut.z,
      1.3,
      () => tr(ctx.store.state.settings?.language, 'ادخل البيت', 'Enter House'),
      () => ctx.travel(true),
      house.mesh
    );
    const doorMat = add(makeBox(1.5, 0.06, 0.7), doorIn.x, ROOM.z + 3.75, {
      mat: new THREE.MeshStandardMaterial({ color: 0xe8c84a }),
    });
    usable(
      doorIn.x,
      ROOM.z + 3.5,
      1.1,
      () => tr(ctx.store.state.settings?.language, 'اخرج من البيت', 'Exit to Island'),
      () => ctx.travel(false),
      doorMat,
      true
    );

    // Well
    const WELL = { x: FARM.x + 6, z: FARM.z + 2 };
    {
      const stone = makeLowMat();
      stone.side = THREE.DoubleSide;
      const wall = merge([
        [new THREE.CylinderGeometry(1.15, 1.22, 1, 14, 2, true), 0x8d8a86, 0, 0.5],
        [new THREE.CylinderGeometry(0.96, 0.96, 1, 14, 2, true), 0x55524f, 0, 0.5],
      ]);
      const m = add(wall, WELL.x, WELL.z, { mat: stone });
      const rim: MergePart[] = [];
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        rim.push([
          makeBox(0.46, 0.17, 0.27).rotateY(Math.PI / 2 - a),
          i % 2 ? 0xa39f9a : 0x938f8a,
          Math.cos(a) * 1.07,
          1.04,
          Math.sin(a) * 1.07,
        ]);
      }
      rim.push(
        [makeCyl(0.09, 0.11, 2.9, 6), 0x6d4a2c, -1.25, 1.45, 0],
        [makeCyl(0.09, 0.11, 2.9, 6), 0x6d4a2c, 1.25, 1.45, 0],
        [makeCyl(0.07, 0.07, 2.7, 8), 0x8a6038, 0, 2.55, 0, 0, Math.PI / 2],
        [makeBox(3, 0.12, 0.9), 0xa63f32, 0, 3.2, -0.38, -0.5],
        [makeBox(3, 0.12, 0.9), 0xa63f32, 0, 3.2, 0.38, 0.5]
      );
      const top = add(merge(rim), WELL.x, WELL.z);
      block(WELL.x, WELL.z, 1.3);
      const wellUse = usable(
        WELL.x,
        WELL.z,
        2.4,
        () =>
          `${tr(ctx.store.state.settings?.language, 'اجلب الماء', 'Draw Water')} (${Math.floor(ctx.store.state.well)}/30)`,
        () => fetchWaterFn(),
        m
      );
      top.userData.use = wellUse;
      ctx.usables.push(top);
    }

    const ripple = new THREE.Mesh(
      new THREE.RingGeometry(0.001, 0.95, 28, 7),
      new THREE.MeshStandardMaterial({
        color: 0x35b6dd,
        emissive: 0x0b3a4a,
        flatShading: true,
        roughness: 0.2,
        side: THREE.DoubleSide,
      })
    );
    ripple.geometry.rotateX(-Math.PI / 2);
    ripple.position.set(WELL.x, 0.8, WELL.z);
    scene.add(ripple);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 0.9, 24),
      new THREE.MeshBasicMaterial({
        color: 0xe6fbff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    scene.add(ring);

    const bucket = new THREE.Group();
    bucket.add(
      new THREE.Mesh(
        merge([
          [makeCyl(0.27, 0.2, 0.38, 10), 0x8a6038, 0, 0, 0],
          [makeCyl(0.28, 0.28, 0.06, 10), 0x4a4a52, 0, 0.1, 0],
          [makeCyl(0.235, 0.235, 0.03, 10), 0x35b6dd, 0, 0.18, 0],
        ]),
        makeLowMat()
      )
    );
    const rope = new THREE.Mesh(
      makeCyl(0.02, 0.02, 1, 5),
      new THREE.MeshStandardMaterial({ color: 0xc9a066 })
    );
    bucket.position.set(WELL.x, 1.8, WELL.z);
    scene.add(bucket, rope);

    const fetchWaterFn = () => {
      const n = Math.min(10, Math.floor(ctx.store.state.well));
      if (ctx.isWellBusy()) return;
      const lang = ctx.store.state.settings?.language;
      if (!n) {
        ctx.store.say(tr(lang, 'البئر فارغة. انتظر قليلاً', 'The well is empty. Wait a moment'));
        return;
      }
      ctx.store.state.well -= n;
      ctx.startWellDraw();
      ctx.store.gainItem('water', n);
      ctx.store.say(`+${n} ${tItem(lang, 'water')}`);
    };
    ctx.setFetchWaterFn(fetchWaterFn);

    // Plots
    const soilDry = new THREE.MeshStandardMaterial({ color: 0x8d6238, roughness: 1 });
    const soilWet = new THREE.MeshStandardMaterial({ color: 0x4f321d, roughness: 0.8 });
    const soilLocked = new THREE.MeshStandardMaterial({ color: 0x6f9446, roughness: 1 });
    const leaves = (
      n: number,
      len: number,
      wide: number,
      rise: number,
      droop: number,
      c: [number, number]
    ): MergePart[] =>
      Array.from({ length: n }, (_, i) => [
        makeBlade(len, wide, rise, droop, (i * Math.PI * 2) / n + 0.3),
        i % 2 ? c[0] : c[1],
        0,
        0.02,
        0,
      ]);
    const stalks = (c: number, head: number): MergePart[] => {
      const p: MergePart[] = [];
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4;
        const r = i ? 0.17 : 0;
        const x = Math.cos(a) * r;
        const z = Math.sin(a) * r;
        p.push(
          [makeCyl(0.014, 0.022, 0.75, 4), c, x, 0.38, z],
          [makeCone(0.055, 0.24, 5), head, x, 0.84, z]
        );
      }
      return p;
    };
    const young: Record<CropId, THREE.BufferGeometry> = {
      lettuce: merge(leaves(5, 0.2, 0.08, 0.18, 0.05, [0x7fc24e, 0x9bd65f])),
      carrot: merge(leaves(6, 0.2, 0.035, 0.3, 0.06, [0x4f9a35, 0x6cb445])),
      wheat: merge(stalks(0x5aa83e, 0x7fc24e)),
      tomato: merge([
        [makeCyl(0.025, 0.035, 0.5, 5), 0x3f8636, 0, 0.25],
        [makeBlob(0.22), 0x4f9a35, 0, 0.45],
      ]),
    };
    const ripe: Record<CropId, THREE.BufferGeometry> = {
      lettuce: merge([
        ...leaves(8, 0.36, 0.17, 0.22, 0.12, [0x7fc24e, 0x9bd65f]),
        ...leaves(5, 0.2, 0.11, 0.3, 0.03, [0xb5e676, 0xcdf08e]),
        [makeBlob(0.15), 0xcdf08e, 0, 0.17],
      ]),
      carrot: merge([
        ...leaves(9, 0.36, 0.045, 0.65, 0.2, [0x4f9a35, 0x6cb445]),
        [makeCone(0.13, 0.26, 8), 0xf08a28, 0, 0.08, 0, Math.PI, 0],
        [makeCyl(0.125, 0.12, 0.07, 8), 0xf08a28, 0, 0.23],
      ]),
      wheat: merge(stalks(0xcfa93a, 0xf0d25a)),
      tomato: merge([
        [makeCyl(0.03, 0.045, 0.85, 5), 0x8a6038, 0, 0.42],
        [makeBlob(0.3), 0x3f8636, 0, 0.52],
        [makeBlob(0.22), 0x55a845, 0.1, 0.8],
        [makeIco(0.11), 0xe0372b, 0.26, 0.5, 0.14],
        [makeIco(0.1), 0xe0372b, -0.2, 0.64, 0.2],
        [makeIco(0.1), 0xf0502f, 0.12, 0.9, 0.14],
        [makeIco(0.09), 0xe0372b, 0.08, 0.4, 0.3],
      ]),
    };
    const cropMat = makeLowMat();
    cropMat.side = THREE.DoubleSide;
    const dropMark = new THREE.MeshBasicMaterial({ color: 0x58c8ff });
    const ripeMark = new THREE.MeshBasicMaterial({ color: 0xffe14a });

    const spawnBurstFn = (p: { x: number; z: number }, kind: 'herb' | 'water') => {
      for (let i = 0; i < 10; i++) {
        const m = new THREE.Mesh(chipGeo, chipMats[kind]);
        m.position.set(p.x + (rand() - 0.5), 0.8, p.z + (rand() - 0.5));
        scene.add(m);
        ctx.chips.push({
          id: makeId('chip'),
          m,
          v: new THREE.Vector3(rand() - 0.5, rand() * 0.6, rand() - 0.5).multiplyScalar(0.006),
          life: 600,
        });
      }
    };
    ctx.setSpawnBurstFn(spawnBurstFn);

    const plots: IslandRenderContext['plots'] = [];
    const SPOTS: [number, number][] = [];
    for (const col of [3, 4, 5]) for (const r of [0, 1, 2]) SPOTS.push([col, r]);
    for (const col of [2, 1, 0]) for (const r of [0, 1, 2]) SPOTS.push([col, r]);
    for (let col = 5; col >= 0; col--) SPOTS.push([col, 3]);

    const isRipe = (s: { c: CropId | null; g: number }) =>
      Boolean(s.c && s.g >= CROPS[s.c].min * 60);
    const timeLeft = (s: { c: CropId | null; g: number }) => {
      if (!s.c) return '0:00';
      const t = Math.ceil(CROPS[s.c].min * 60 - s.g);
      return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    };

    SPOTS.forEach(([col, r], i) => {
      const x = FARM.x - 12.4 + col * 2.1;
      const z = FARM.z + 1 + r * 2.1;
      const soil = add(makeBox(1.8, 0.14, 1.8), x, z, { y: 0.05, mat: soilLocked });
      if (import.meta.env.DEV) {
        registerRuntimePlacement(soil, {
          id: `plot-${i}`,
          type: 'farm-plot',
          properties: { index: i, column: col, row: r },
        });
      }
      soil.castShadow = false;
      for (const d of [-0.45, 0, 0.45]) {
        const f = new THREE.Mesh(makeBox(1.6, 0.06, 0.2), soil.material);
        f.position.set(0, 0.09, d);
        soil.add(f);
      }
      const plants = [
        [-0.42, -0.42],
        [0.42, -0.42],
        [-0.42, 0.42],
        [0.42, 0.42],
      ].map(([dx, dz], k) => {
        const m = new THREE.Mesh(young.lettuce, cropMat);
        m.position.set(x + dx, 0.18, z + dz);
        m.rotation.y = k * 1.7 + i;
        m.visible = false;
        m.castShadow = true;
        scene.add(m);
        return m;
      });
      const mark = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), dropMark);
      mark.visible = false;
      scene.add(mark);
      const pObj = { id: `plot-${i}`, i, x, z, soil, plants, mark };
      plots.push(pObj);

      usable(
        x,
        z,
        1,
        () => {
          const lang = ctx.store.state.settings?.language;
          const s = ctx.store.state.plots[i];
          if (i >= ctx.store.state.open) {
            const c = PLOT_COST[(ctx.store.state.open - 9) / 3];
            return tr(lang, `افتح 3 أحواض (${c} ذهبية)`, `Unlock 3 Plots (${c}G)`);
          }
          if (!s.c) return tr(lang, 'ازرع', 'Plant');
          if (isRipe(s)) return `${tr(lang, 'احصد', 'Harvest')} ${tItem(lang, s.c)}`;
          return s.w
            ? `${tItem(lang, s.c)} ${tr(lang, 'ينمو', 'growing')} ${timeLeft(s)}`
            : `${tr(lang, 'اسق', 'Water')} ${tItem(lang, s.c)}`;
        },
        () => {
          const s = ctx.store.state.plots[i];
          if (i >= ctx.store.state.open) {
            ctx.store.unlockPlots();
          } else if (!s.c) {
            ctx.openModal({ view: 'seed', arg: i });
          } else if (isRipe(s)) {
            const res = ctx.store.harvestPlot(i);
            if (res) spawnBurstFn(pObj, 'herb');
          } else if (!s.w) {
            if (ctx.store.waterPlot(i)) spawnBurstFn(pObj, 'water');
          } else {
            ctx.store.say(
              tr(ctx.store.state.settings?.language, 'ينمو… ', 'Growing… ') + timeLeft(s)
            );
          }
        },
        soil
      );
    });

    // Market Stall
    {
      const x = FARM.x + 7.5;
      const z = FARM.z + 9.5;
      const m = add(
        merge([
          [makeBox(2.4, 1, 0.9), 0x8a5a34, 0, 0.5, 0],
          [makeBox(2.6, 0.14, 1.1), 0xb07d4a, 0, 1.05, 0],
          [makeCyl(0.08, 0.08, 2.5, 6), 0x6d4a2c, -1.2, 1.25, -0.45],
          [makeCyl(0.08, 0.08, 2.5, 6), 0x6d4a2c, 1.2, 1.25, -0.45],
          ...[-1.05, -0.35, 0.35, 1.05].map(
            (dx, i): MergePart => [
              makeBox(0.7, 0.1, 1.5),
              i % 2 ? 0xf0e6d2 : 0xc8402f,
              dx,
              2.5,
              0,
              0.2,
              0,
            ]
          ),
          [makeIco(0.18), 0xf08a28, -0.7, 1.28, 0.1],
          [makeIco(0.18), 0xe0372b, -0.3, 1.26, 0.2],
          [makeBlob(0.24), 0x7fc24e, 0.25, 1.3, 0.1],
          [makeCyl(0.2, 0.2, 0.3, 8), 0xd9b83f, 0.75, 1.27, 0.1],
        ]),
        x,
        z
      );
      block(x - 0.6, z, 0.8);
      block(x + 0.6, z, 0.8);
      usable(
        x,
        z,
        2.1,
        () => tr(ctx.store.state.settings?.language, 'كشك السوق', 'Market Stall'),
        () => ctx.openModal({ view: 'shop' }),
        m
      );
    }

    if (spawnAtDock) {
      hero.position.set(desc.boatDock.spawnX, 0, desc.boatDock.spawnZ);
      ctx.setFacing(desc.boatDock.spawnFacing);
      hero.rotation.y = desc.boatDock.spawnFacing;
    }

    const travelBoat = buildTravelBoatOnDock();
    const { baseMap, toMap } = buildBaseMinimapCanvas(desc, house);

    return {
      sun,
      waterTime,
      volcanoCenter: VOLCANO,
      hasFarmAndChest: true,
      mountain,
      house,
      wallMat,
      wind,
      ovenLight,
      WELL,
      ripple,
      ring,
      bucket,
      rope,
      plots,
      isRipe,
      soilDry,
      soilWet,
      soilLocked,
      young,
      ripe,
      dropMark,
      ripeMark,
      chipGeo,
      chipMats,
      baseMap,
      toMap,
      travelBoat,
    };
  }

  // Default Island 2 archipelago (Tier 3–5 fallback ready for custom adapter)
  makeGroundMesh({
    scene,
    rand,
    isSand: (x, z) => ctx.isSand(x, z),
    regionOf: (x, z) => ctx.regionOf(x, z),
    onPath: () => false,
    inYard: () => false,
    edge: (a: number) => ctx.edge(a),
  });

  addWaterPlane();

  const oreGeo = merge([
    [new THREE.DodecahedronGeometry(0.85, 0), 0x454045, 0, 0.35],
    [new THREE.DodecahedronGeometry(0.45, 0), 0x383439, 0.65, 0.2, 0.3],
    [makeCone(0.24, 0.9, 4), 0x62d6e8, -0.2, 1.05, 0.1, 0, 0.4],
    [makeCone(0.18, 0.7, 4), 0xb06be0, 0.3, 0.95, -0.2, -0.4, -0.3],
  ]);
  const stoneGeo = merge([
    [new THREE.DodecahedronGeometry(0.8, 0), 0x7b8089, 0, 0.35],
    [new THREE.DodecahedronGeometry(0.45, 0), 0x656972, 0.65, 0.2, 0.3],
  ]);

  const peakGeo = merge([
    [makeCone(11, 9.5, 11), 0x3b3135, 0, 4.75, 0],
    [makeCyl(3.2, 4.8, 2.2, 10), 0x2a2124, 0, 8.6, 0],
  ]);
  const peakMesh = add(peakGeo, ISLAND2_VOLCANO.x, ISLAND2_VOLCANO.z);
  peakMesh.castShadow = true;
  block(ISLAND2_VOLCANO.x, ISLAND2_VOLCANO.z, 10.5);

  for (let i = 0; i < 34; i++) {
    const p = place(2.5, 4, (x, z) => ctx.regionOf(x, z) === 'volcano' && !ctx.isSand(x, z));
    if (p) addRock(oreGeo, p, 0.8 + rand() * 0.5, 'ore');
  }
  for (let i = 0; i < 28; i++) {
    addTree(
      burnt,
      place(2.8, 4, (x, z) => ctx.regionOf(x, z) === 'volcano' && !ctx.isSand(x, z)),
      'burnt'
    );
  }
  for (let i = 0; i < 42; i++) {
    addTree(
      cedar,
      place(3.0, 5, (x, z) => ctx.regionOf(x, z) === 'forest' && !ctx.isSand(x, z)),
      'cedar'
    );
  }
  for (let i = 0; i < 26; i++) {
    addTree(
      pine,
      place(3.0, 5, (x, z) => ctx.regionOf(x, z) === 'forest' && !ctx.isSand(x, z)),
      'pine'
    );
  }
  for (let i = 0; i < 14; i++) {
    addTree(
      avallon,
      place(4.4, 7, (x, z) => ctx.regionOf(x, z) !== 'volcano' && !ctx.isSand(x, z)),
      'avallon'
    );
  }
  for (let i = 0; i < 18; i++) {
    addTree(
      palm,
      place(
        3.2,
        2,
        (x, z) =>
          ctx.isSand(x, z) &&
          Math.hypot(x - desc.boatDock.spawnX, z - desc.boatDock.spawnZ) > 7
      ),
      'palm'
    );
  }
  for (let i = 0; i < 28; i++) {
    const p = place(2.4, 3, (x, z) => ctx.regionOf(x, z) === 'plains' && !ctx.isSand(x, z));
    if (p) addRock(stoneGeo, p, 0.7 + rand() * 0.55, 'stone');
  }

  const herbParts: MergePart[] = [];
  for (let i = 0; i < 8; i++) {
    herbParts.push([
      makeBlade(0.62, 0.17, 0.42, 0.2, (i / 8) * Math.PI * 2),
      i % 2 ? 0x2fd08a : 0x1fae78,
      0,
      0.02,
    ]);
  }
  const herbGeo = merge(herbParts);
  for (let i = 0; i < 45; i++) {
    const p = place(1.8, 4, (x, z) => !ctx.isSand(x, z) && ctx.regionOf(x, z) !== 'volcano');
    if (!p) continue;
    const m = add(herbGeo, p.x, p.z, {
      ry: rand() * 6,
      s: 0.95 + rand() * 0.3,
      mat: ctx.sharedLowMat,
    });
    m.castShadow = false;
    const n: NodeObj = {
      id: makeId('node'),
      kind: 'herb',
      res: 'herb',
      x: p.x,
      z: p.z,
      r: 0.3,
      m,
      hp: 1,
      down: 0,
      shake: 0,
      s: m.scale.x,
    };
    m.userData.node = n;
    ctx.nodes.push(n);
  }

  const hero = buildHero();
  hero.position.set(desc.boatDock.spawnX, 0, desc.boatDock.spawnZ);
  ctx.setFacing(desc.boatDock.spawnFacing);
  hero.rotation.y = desc.boatDock.spawnFacing;

  for (let i = 0; i < 6; i++) {
    const spot = place(
      2.5,
      7,
      (x, z) => ctx.regionOf(x, z) === 'forest' && !ctx.isSand(x, z)
    );
    if (spot) spawnEnemy('goblin', spot, 5 + (i % 4));
  }
  for (let i = 0; i < 5; i++) {
    const spot = place(
      2.5,
      7,
      (x, z) => ctx.regionOf(x, z) === 'plains' && !ctx.isSand(x, z)
    );
    if (spot) spawnEnemy('wolf', spot, 4 + (i % 3));
  }
  for (let i = 0; i < 4; i++) {
    const spot = place(
      3.0,
      7,
      (x, z) => ctx.regionOf(x, z) === 'volcano' && !ctx.isSand(x, z)
    );
    if (spot) spawnEnemy('golem', spot, 12 + (i % 3));
  }
  const boss2Spot = place(
    3.5,
    8,
    (x, z) =>
      ctx.regionOf(x, z) === 'volcano' &&
      !ctx.isSand(x, z) &&
      Math.hypot(x - ISLAND2_VOLCANO.x, z - ISLAND2_VOLCANO.z) > 13
  );
  spawnEnemy(
    'boss_golem',
    boss2Spot || { x: ISLAND2_VOLCANO.x - 14, z: ISLAND2_VOLCANO.z + 10 },
    18
  );

  const travelBoat = buildTravelBoatOnDock();
  const { baseMap, toMap } = buildBaseMinimapCanvas(desc, null);
  return {
    sun,
    waterTime,
    volcanoCenter: ISLAND2_VOLCANO,
    hasFarmAndChest: false,
    mountain: null,
    house: null,
    wallMat: null,
    wind: { value: 0 },
    ovenLight: null,
    WELL: null,
    ripple: null,
    ring: null,
    bucket: null,
    rope: null,
    plots: [],
    isRipe: () => false,
    soilDry: null,
    soilWet: null,
    soilLocked: null,
    young: null,
    ripe: null,
    dropMark: null,
    ripeMark: null,
    chipGeo,
    chipMats,
    baseMap,
    toMap,
    travelBoat,
  };
}
