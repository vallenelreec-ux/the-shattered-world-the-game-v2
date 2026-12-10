import * as THREE from 'three';
import type { NpcDef, WeaponId } from './types';

export type WarriorActionType =
  | 'slash'
  | 'whirl'
  | 'ultimate'
  | 'warcry'
  | 'dash'
  | 'selfheal'
  | 'shoot'
  | 'cast'
  | 'backstep'
  | 'skill1'
  | 'skill2'
  | 'skill3'
  | 'chop'
  | 'mine'
  | 'pick';

export interface WarriorRig extends THREE.Group {
  userData: {
    shake: number;
    setAccentColor: (hex: number) => void;
    setWeaponType: (w: WeaponId) => void;
    setVisualBuffs: (buffs: {
      shielded: boolean;
      stealthed: boolean;
      crouching?: boolean;
    }) => void;
    attack: (type: WarriorActionType) => void;
    cancel: () => void;
    update: (t: number, walking: boolean, crouching?: boolean) => void;
  };
}

export interface WolfRig extends THREE.Group {
  userData: {
    wolf?: number;
    attack: (type: 'bite' | 'pounce') => void;
    update: (
      t: number,
      walking: boolean,
      howling: boolean,
      running: boolean
    ) => void;
  };
}

export interface NpcRig extends THREE.Group {
  userData: {
    npcId: string;
    setIndicator: (status: 'turnin' | 'available' | 'progress' | null) => void;
    update: (t: number) => void;
  };
}

export interface CompanionRig extends THREE.Group {
  userData: {
    update: (t: number, walking: boolean, attacking: boolean) => void;
  };
}

export function createWarrior(): WarriorRig {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const C = {
    steel: 0x8fa0b3,
    dark: 0x4a5668,
    gold: 0xd6a43c,
    red: 0xa8262c,
    red2: 0x761a22,
    leather: 0x5a3b27,
    skin: 0xd99a6c,
    hair: 0x3a2418,
    hole: 0x121014,
    blade: 0xcdd8e4,
    wood: 0x7a5232,
  };
  const vmat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function mesh(
    tris: [THREE.Vector3, THREE.Vector3, THREE.Vector3][],
    colors: number[],
    parent: THREE.Object3D
  ) {
    const pos: number[] = [];
    const col: number[] = [];
    tris.forEach((t, i) => {
      const c = new THREE.Color(colors[i]).multiplyScalar(0.93 + rnd() * 0.14);
      t.forEach((v) => {
        pos.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, vmat);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  function skin(
    path: number[][],
    paint: (h: number, k: number) => number,
    parent: THREE.Object3D,
    n = 12,
    jit = 0.045
  ) {
    const P = path.map((p) => V(p[0], p[1], p[2]));
    const R = path.map((p, k) => {
      const t = P[Math.min(k + 1, P.length - 1)]
        .clone()
        .sub(P[Math.max(k - 1, 0)])
        .normalize();
      const side = V(1, 0, 0);
      side.addScaledVector(t, -side.dot(t)).normalize();
      const up = new THREE.Vector3().crossVectors(t, side);
      if (Math.abs(t.y) > 0.7 ? up.z < 0 : up.y < 0) up.negate();
      return Array.from({ length: n }, (_, i) => {
        const a = ((i + (k % 2) * 0.5) / n) * Math.PI * 2;
        const j = 1 + (rnd() - 0.5) * jit * 2;
        return {
          v: P[k]
            .clone()
            .addScaledVector(side, Math.sin(a) * p[3] * j)
            .addScaledVector(up, Math.cos(a) * p[4] * j),
          h: Math.cos(a),
        };
      });
    });
    const T: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
    const Cl: number[] = [];
    const push = (
      a: { v: THREE.Vector3; h: number },
      b: { v: THREE.Vector3; h: number },
      c: { v: THREE.Vector3; h: number },
      k: number
    ) => {
      T.push([a.v, b.v, c.v]);
      Cl.push(paint((a.h + b.h + c.h) / 3, k));
    };
    for (let k = 0; k < R.length - 1; k++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        push(R[k][i], R[k][j], R[k + 1][i], k);
        push(R[k][j], R[k + 1][j], R[k + 1][i], k);
      }
    }
    for (const k of [0, R.length - 1]) {
      for (let i = 1; i < n - 1; i++) push(R[k][0], R[k][i], R[k][i + 1], k);
    }
    mesh(T, Cl, parent);
  }

  const spike = (
    base: THREE.Vector3,
    tip: THREE.Vector3,
    w: number,
    c: number,
    parent: THREE.Object3D
  ) => {
    const d = tip.clone().sub(base).normalize();
    const a = new THREE.Vector3()
      .crossVectors(d, V(0.3, 0.2, 1))
      .normalize()
      .multiplyScalar(w);
    const b = new THREE.Vector3().crossVectors(d, a);
    const q = [
      base.clone().add(a),
      base.clone().add(b),
      base.clone().sub(a),
      base.clone().sub(b),
    ];
    mesh(
      q.map((p, i) => [p, q[(i + 1) % 4], tip]),
      [c, c, c, c],
      parent
    );
  };

  const group = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  function tube(
    pts: number[][],
    paint: (h: number, k: number) => number,
    parent: THREE.Object3D,
    n = 16,
    jit = 0.025,
    sub = 3
  ) {
    const out: number[][] = [];
    for (let k = 0; k < pts.length - 1; k++) {
      for (let s = 0; s < sub; s++) {
        const u = s / sub;
        const p0 = pts[Math.max(k - 1, 0)];
        const p1 = pts[k];
        const p2 = pts[k + 1];
        const p3 = pts[Math.min(k + 2, pts.length - 1)];
        out.push(
          p1.map((v, i) => {
            const r =
              0.5 *
              (2 * v +
                (p2[i] - p0[i]) * u +
                (2 * p0[i] - 5 * v + 4 * p2[i] - p3[i]) * u * u +
                (3 * v - p0[i] - 3 * p2[i] + p3[i]) * u * u * u);
            return i > 2 ? Math.max(0.01, r) : r;
          })
        );
      }
    }
    out.push(pts[pts.length - 1]);
    skin(out, paint, parent, n, jit);
  }

  const std = (c: number, o: THREE.MeshStandardMaterialParameters = {}) =>
    new THREE.MeshStandardMaterial({
      color: c,
      flatShading: true,
      roughness: 0.8,
      ...o,
    });
  const put = (
    geo: THREE.BufferGeometry,
    m: THREE.Material,
    parent: THREE.Object3D,
    x = 0,
    y = 0,
    z = 0
  ) => {
    const e = new THREE.Mesh(geo, m);
    e.position.set(x, y, z);
    e.castShadow = true;
    parent.add(e);
    return e;
  };
  const ball = (
    x: number,
    y: number,
    z: number,
    r: number,
    c: number,
    parent: THREE.Object3D,
    sx = 1,
    sy = 1,
    sz = 1
  ) => {
    const e = put(new THREE.IcosahedronGeometry(r, 1), std(c), parent, x, y, z);
    e.scale.set(sx, sy, sz);
    return e;
  };
  const rod = (
    pts: [number, number, number][],
    c: number,
    parent: THREE.Object3D,
    r: number
  ) =>
    put(
      new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(pts.map((p) => V(...p))),
        14,
        r,
        6,
        false
      ),
      std(c),
      parent
    );
  const metal = (c: number) =>
    std(c, { metalness: 0.35, roughness: 0.45, side: THREE.DoubleSide });
  const plate = (
    geo: THREE.BufferGeometry,
    c: number,
    parent: THREE.Object3D,
    x = 0,
    y = 0,
    z = 0
  ) => put(geo, metal(c), parent, x, y, z);
  const dome = (
    r: number,
    c: number,
    parent: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    len = Math.PI / 2
  ) =>
    plate(
      new THREE.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, len),
      c,
      parent,
      x,
      y,
      z
    );

  const root = new THREE.Group() as WarriorRig;
  const body = group(root, 0, 0, 0);
  const hips = group(body, 0, 2.55, 0);
  tube(
    [
      [0, -0.2, 0, 0.5, 0.36],
      [0, 0.15, 0, 0.55, 0.38],
    ],
    () => C.dark,
    hips,
    14
  );

  const torso = group(hips, 0, 0, 0);
  tube(
    [
      [0, 0, 0, 0.52, 0.36],
      [0, 0.5, 0, 0.56, 0.4],
      [0, 1.15, 0.04, 0.9, 0.55],
      [0, 1.6, 0, 0.86, 0.46],
      [0, 1.85, 0, 0.35, 0.28],
    ],
    (_, k) => (k < 3 ? C.dark : C.steel),
    torso,
    18,
    0.02
  );
  tube(
    [
      [0, 0.05, 0, 0.62, 0.46],
      [0, 0.3, 0, 0.63, 0.47],
    ],
    () => C.leather,
    torso,
    18,
    0.01,
    2
  );
  plate(new THREE.OctahedronGeometry(0.2), C.gold, torso, 0, 0.18, 0.5).scale.set(
    1,
    1,
    0.5
  );
  for (const s of [-1, 1]) {
    rod(
      [
        [s * 0.7, 1.7, 0.34],
        [s * 0.3, 1.38, 0.58],
        [0, 1.12, 0.64],
      ],
      C.gold,
      torso,
      0.045
    );
  }
  const chestGem = plate(
    new THREE.OctahedronGeometry(0.17),
    C.red,
    torso,
    0,
    1.12,
    0.66
  );
  chestGem.scale.set(1, 1.3, 0.6);

  const cloth = (pts: THREE.Vector3[], c: number, parent: THREE.Object3D) => {
    const t: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
    for (let i = 1; i < pts.length - 1; i++) t.push([pts[0], pts[i], pts[i + 1]]);
    mesh(
      t,
      t.map(() => c),
      parent
    );
  };
  cloth(
    [
      V(-0.32, 0.1, 0.5),
      V(0.32, 0.1, 0.5),
      V(0.38, -1.15, 0.58),
      V(0, -1.5, 0.6),
      V(-0.38, -1.15, 0.58),
    ],
    C.red,
    torso
  );
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const p = plate(
        new THREE.BoxGeometry(0.5, 0.34, 0.12),
        i % 2 ? C.dark : C.steel,
        torso,
        s * (0.52 + i * 0.03),
        -0.12 - i * 0.26,
        0.2
      );
      p.rotation.set(-0.05, s * 0.55, s * 0.14);
    }
  }
  const cape = group(torso, 0, 1.65, -0.46);
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.24;
    cloth(
      [
        V(x - 0.14, 0, 0),
        V(x + 0.14, 0, 0),
        V(x * 1.75 + 0.22, -3.1, -0.65),
        V(x * 1.8, -3.4 - (i & 1) * 0.25, -0.7),
        V(x * 1.75 - 0.22, -3.1, -0.65),
      ],
      i % 2 ? C.red : C.red2,
      cape
    );
  }

  const head = group(torso, 0, 1.9, 0);
  tube(
    [
      [0, -0.12, 0, 0.24, 0.24],
      [0, 0.14, 0.02, 0.2, 0.2],
    ],
    () => C.skin,
    head,
    10
  );
  tube(
    [
      [0, 0.12, 0.1, 0.2, 0.2],
      [0, 0.3, 0.06, 0.38, 0.36],
      [0, 0.62, 0.02, 0.43, 0.42],
      [0, 0.88, 0, 0.3, 0.3],
    ],
    () => C.skin,
    head,
    14,
    0.02
  );
  for (const s of [-1, 1]) {
    ball(s * 0.14, 0.54, 0.41, 0.055, C.hole, head, 1.4, 0.8, 0.6);
    rod(
      [
        [s * 0.05, 0.62, 0.45],
        [s * 0.27, 0.66, 0.4],
      ],
      C.hair,
      head,
      0.035
    );
  }
  tube(
    [
      [0, 0.14, 0.2, 0.18, 0.18],
      [0, 0.28, 0.2, 0.34, 0.27],
      [0, 0.4, 0.14, 0.36, 0.3],
    ],
    () => C.hair,
    head,
    12,
    0.06,
    2
  );
  dome(0.5, C.steel, head, 0, 0.66, -0.01);
  tube(
    [
      [0, 0.64, 0, 0.52, 0.52],
      [0, 0.72, 0, 0.52, 0.52],
    ],
    () => C.gold,
    head,
    18,
    0,
    1
  );
  rod(
    [
      [0, 0.7, 0.51],
      [0, 0.5, 0.52],
      [0, 0.38, 0.5],
    ],
    C.gold,
    head,
    0.05
  );
  for (const s of [-1, 1]) {
    plate(new THREE.BoxGeometry(0.09, 0.5, 0.34), C.steel, head, s * 0.43, 0.45, 0.08);
    cloth(
      [
        V(s * 0.46, 0.65, 0.05),
        V(s * 0.75, 1.0, -0.1),
        V(s * 1.05, 1.55, -0.45),
        V(s * 0.68, 1.2, -0.38),
        V(s * 0.8, 1.05, -0.55),
        V(s * 0.48, 0.88, -0.32),
      ],
      C.gold,
      head
    );
  }
  for (let i = 0; i < 9; i++) {
    const u = i / 8;
    spike(
      V(0, 1.12 - u * u * 0.35, 0.25 - u * 0.75),
      V(0, 1.55 - u * 0.5, -0.05 - u * 0.95),
      0.11,
      i % 2 ? C.red : C.red2,
      head
    );
  }

  const legs: { hip: THREE.Group; knee: THREE.Group; s: number }[] = [];
  for (const s of [-1, 1]) {
    const hip = group(hips, s * 0.36, 0, 0);
    tube(
      [
        [0, 0, 0, 0.31, 0.31],
        [s * 0.04, -0.6, 0.02, 0.29, 0.29],
        [s * 0.07, -1.15, 0.04, 0.21, 0.21],
      ],
      () => C.dark,
      hip,
      12
    );
    const knee = group(hip, s * 0.07, -1.15, 0.04);
    dome(0.24, C.gold, knee, 0, 0, 0.12, Math.PI * 0.55).rotation.x = Math.PI / 2;
    tube(
      [
        [0, 0, 0, 0.22, 0.22],
        [0, -0.35, -0.02, 0.29, 0.3],
        [0, -0.95, -0.05, 0.21, 0.21],
      ],
      () => C.steel,
      knee,
      12
    );
    tube(
      [
        [0, -0.8, -0.05, 0.26, 0.27],
        [0, -0.92, -0.05, 0.26, 0.27],
      ],
      () => C.gold,
      knee,
      12,
      0,
      1
    );
    tube(
      [
        [0, -1.15, -0.3, 0.22, 0.19],
        [0, -1.15, 0.1, 0.3, 0.22],
        [0, -1.24, 0.48, 0.24, 0.12],
      ],
      () => C.dark,
      knee,
      12,
      0.01
    );
    tube(
      [
        [0, -0.9, -0.05, 0.23, 0.24],
        [0, -1.15, -0.07, 0.25, 0.26],
      ],
      () => C.dark,
      knee,
      12,
      0,
      1
    );
    legs.push({ hip, knee, s });
  }

  const arms: { sh: THREE.Group; el: THREE.Group; hand: THREE.Group; s: number }[] = [];
  for (const s of [-1, 1]) {
    const sh = group(torso, s * 0.98, 1.5, 0);
    tube(
      [
        [0, 0, 0, 0.27, 0.27],
        [s * 0.08, -0.8, 0, 0.2, 0.2],
      ],
      () => C.dark,
      sh,
      12
    );
    [
      [0, 0.55, C.steel],
      [-0.24, 0.47, C.dark],
      [-0.42, 0.4, C.steel],
    ].forEach(([y, r, c]) => {
      const d = dome(r, c, sh, s * (0.08 - y * 0.2), y + 0.04, 0);
      d.rotation.z = -s * 0.4;
    });
    spike(V(s * 0.2, 0.45, 0), V(s * 0.5, 1.0, -0.05), 0.13, C.gold, sh);
    const el = group(sh, s * 0.08, -0.82, 0);
    ball(0, 0, 0, 0.2, C.gold, el);
    tube(
      [
        [0, 0, 0, 0.18, 0.18],
        [0, -0.3, 0.01, 0.27, 0.28],
        [0, -0.8, 0.03, 0.19, 0.19],
      ],
      () => C.steel,
      el,
      12
    );
    tube(
      [
        [0, -0.66, 0.03, 0.25, 0.25],
        [0, -0.78, 0.03, 0.24, 0.24],
      ],
      () => C.gold,
      el,
      12,
      0,
      1
    );
    const hand = group(el, 0, -1.0, 0.03);
    ball(0, 0, 0, 0.22, C.leather, hand, 1, 1.1, 1.1);
    arms.push({ sh, el, hand, s });
  }

  // Greatsword
  const sword = group(arms[0].hand, 0, 0, 0);
  const blade = group(sword, 0, 0, 0);
  blade.rotation.y = 1.0;
  const shape = new THREE.Shape();
  [
    [-0.2, 0.5],
    [-0.34, 0.75],
    [-0.24, 1.0],
    [-0.28, 2.9],
    [0, 3.45],
    [0.28, 2.9],
    [0.24, 1.0],
    [0.34, 0.75],
    [0.2, 0.5],
  ].forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  const bladeMat = std(C.blade, {
    metalness: 0.35,
    roughness: 0.35,
    emissive: 0x000000,
  });
  put(
    new THREE.ExtrudeGeometry(shape, {
      depth: 0.04,
      bevelEnabled: true,
      bevelSize: 0.035,
      bevelThickness: 0.04,
      bevelSegments: 1,
    }),
    bladeMat,
    blade,
    0,
    0,
    -0.02
  );
  for (const z of [-0.07, 0.07]) {
    rod(
      [
        [0, 0.65, z],
        [0, 1.6, z],
        [0, 2.8, z],
      ],
      C.gold,
      blade,
      0.03
    );
  }
  tube(
    [
      [0, -0.42, 0, 0.08, 0.08],
      [0, 0.42, 0, 0.08, 0.08],
    ],
    () => C.leather,
    sword,
    8,
    0.03,
    3
  );
  plate(new THREE.OctahedronGeometry(0.17), C.gold, sword, 0, -0.54, 0);
  rod(
    [
      [0, 0.7, -0.62],
      [0, 0.46, -0.34],
      [0, 0.44, 0],
      [0, 0.46, 0.34],
      [0, 0.7, 0.62],
    ],
    C.gold,
    sword,
    0.085
  );
  plate(new THREE.OctahedronGeometry(0.14), C.red, sword, 0, 0.46, 0).scale.set(
    1.2,
    1,
    1
  );

  // Bow (held in left hand)
  const bow = group(arms[1].hand, 0, 0, 0);
  bow.visible = false;
  rod(
    [
      [0, -1.5, -0.35],
      [0, -0.75, 0.25],
      [0, 0, 0.38],
      [0, 0.75, 0.25],
      [0, 1.5, -0.35],
    ],
    C.wood,
    bow,
    0.085
  );
  rod(
    [
      [0, -0.25, 0.38],
      [0, 0.25, 0.38],
    ],
    C.gold,
    bow,
    0.1
  );
  const bowString = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 2.95, 5),
    new THREE.MeshBasicMaterial({ color: 0xeae2cf })
  );
  bowString.position.set(0, 0, -0.35);
  bow.add(bowString);

  // Arcane Staff (held in right hand)
  const staff = group(arms[0].hand, 0, 0, 0);
  staff.visible = false;
  tube(
    [
      [0, -0.8, 0, 0.085, 0.085],
      [0, 2.5, 0, 0.1, 0.1],
    ],
    () => C.wood,
    staff,
    8,
    0.02,
    2
  );
  plate(new THREE.OctahedronGeometry(0.24), C.gold, staff, 0, 2.6, 0);
  const staffOrbMat = new THREE.MeshStandardMaterial({
    color: 0x43b9f5,
    emissive: 0x1a7fc4,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const staffOrb = put(
    new THREE.OctahedronGeometry(0.28),
    staffOrbMat,
    staff,
    0,
    3.05,
    0
  );

  // Axe
  const axe = group(arms[0].hand, 0, 0, 0);
  axe.visible = false;
  tube(
    [
      [0, -0.4, 0, 0.1, 0.1],
      [0, 2.3, 0, 0.09, 0.09],
    ],
    () => C.leather,
    axe,
    8,
    0.02,
    2
  );
  const axeHead = new THREE.Shape();
  [
    [0, 1.65],
    [0.45, 1.8],
    [0.95, 1.35],
    [1.1, 2.0],
    [0.95, 2.65],
    [0.45, 2.2],
    [0, 2.3],
  ].forEach(([x, y], i) => (i ? axeHead.lineTo(x, y) : axeHead.moveTo(x, y)));
  const axeMesh = put(
    new THREE.ExtrudeGeometry(axeHead, { depth: 0.14, bevelEnabled: false }),
    metal(C.steel),
    axe,
    0,
    0,
    0
  );
  axeMesh.rotation.y = -Math.PI / 2;
  axeMesh.position.x = 0.07;

  // Pickaxe
  const pickaxe = group(arms[0].hand, 0, 0, 0);
  pickaxe.visible = false;
  tube(
    [
      [0, -0.4, 0, 0.1, 0.1],
      [0, 2.4, 0, 0.09, 0.09],
    ],
    () => C.leather,
    pickaxe,
    8,
    0.02,
    2
  );
  rod(
    [
      [0, 1.75, -1.05],
      [0, 2.2, -0.55],
      [0, 2.35, 0],
      [0, 2.2, 0.55],
      [0, 1.75, 1.05],
    ],
    C.steel,
    pickaxe,
    0.11
  );
  for (const z of [-1, 1]) {
    spike(V(0, 1.8, z * 1.0), V(0, 1.35, z * 1.25), 0.12, C.steel, pickaxe);
  }

  // Effects
  const fx = (
    geo: THREE.BufferGeometry,
    color: number,
    parent: THREE.Object3D = root
  ) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    m.visible = false;
    parent.add(m);
    return m;
  };
  const show = (m: THREE.Mesh, o: number) => {
    (m.material as THREE.MeshBasicMaterial).opacity = o;
    m.visible = o > 0.01;
  };
  const flatRing = (a: number, b: number, color: number, len = Math.PI * 2) => {
    const g = new THREE.RingGeometry(a, b, 48, 1, 0, len);
    g.rotateX(-Math.PI / 2);
    return fx(g, color);
  };
  const arcPivot = group(root, 0, 3.2, 0.2);
  arcPivot.rotation.set(0.12, 0, -0.3);
  const arcs = [
    [2.2, 3.7, 0x7fd8ff],
    [3.2, 3.7, 0xffffff],
  ].map(([a, b, c]) => {
    const g = new THREE.RingGeometry(a, b, 40, 1, 0, 2.5);
    g.rotateX(Math.PI / 2);
    return fx(g, c, arcPivot);
  });
  const winds = [
    [3.0, 3.5, 0xffffff, 2.2],
    [2.6, 3.4, 0x7fd8ff, 2.6],
    [2.2, 2.7, 0xffd27a, 1.9],
    [1.7, 2.4, 0x7fd8ff, 2.1],
  ].map(([a, b, c, y]) => {
    const m = flatRing(a, b, c, 3.9);
    m.position.y = y;
    return m;
  });
  const waves = [0xffb340, 0xff6a1f, 0xffe2a0].map((c) => {
    const m = flatRing(0.82, 1, c);
    m.position.y = 0.07;
    return m;
  });
  const aura = fx(new THREE.CylinderGeometry(1.2, 1.7, 5, 28, 1, true), 0xffb340);
  aura.position.y = 2.5;
  const buffRing = flatRing(1.1, 1.8, 0x58e09d);
  buffRing.position.y = 0.14;

  // Persistent Shield Bubble & Stealth Aura
  const shieldBubble = new THREE.Mesh(
    new THREE.SphereGeometry(2.4, 16, 12),
    new THREE.MeshBasicMaterial({
      color: 0x43b9f5,
      transparent: true,
      opacity: 0.22,
      wireframe: true,
    })
  );
  shieldBubble.position.y = 2.6;
  shieldBubble.visible = false;
  root.add(shieldBubble);

  const stealthRing = new THREE.Mesh(
    new THREE.RingGeometry(1.0, 1.5, 24),
    new THREE.MeshBasicMaterial({
      color: 0x9b6bff,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  stealthRing.rotation.x = -Math.PI / 2;
  stealthRing.position.y = 0.12;
  stealthRing.visible = false;
  root.add(stealthRing);

  const impact = V(0, 0, 2.6);
  const cracks = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2;
    const g = new THREE.Group();
    g.position.copy(impact);
    g.rotation.y = a;
    root.add(g);
    const m = fx(
      new THREE.BufferGeometry().setFromPoints([
        V(-0.12, 0, 0),
        V(0.12, 0, 0),
        V(0.18, 0, 1.3),
        V(0.12, 0, 0),
        V(0.3, 0, 1.3),
        V(0.18, 0, 1.3),
        V(0.18, 0, 1.3),
        V(0.3, 0, 1.3),
        V(-0.08, 0, 2.7 + (i % 3) * 0.4),
      ]),
      0xff8a24,
      g
    );
    m.position.y = 0.05;
    return m;
  });
  const rocks = Array.from({ length: 26 }, (_, i) => {
    const a = i * 2.4;
    const d = 0.9 + (i % 9) * 0.28;
    const m = put(
      new THREE.ConeGeometry(0.16 + (i % 4) * 0.07, 0.8 + (i % 5) * 0.3, 5),
      std(i % 3 ? 0x6d6259 : 0x8b7a68),
      root,
      impact.x + Math.sin(a) * d,
      0,
      impact.z + Math.cos(a) * d
    );
    m.rotation.set(Math.cos(a) * 0.4, a, -Math.sin(a) * 0.4);
    m.visible = false;
    return m;
  });

  let w = 0;
  let last = 0;
  let gait = 0;
  let atk: { type: WarriorActionType; start: number | null } | null = null;
  let accentHex = 0xff8a1f;
  let activeWeapon: WeaponId = 'sword';

  const DUR: Record<WarriorActionType, number> = {
    slash: 850,
    whirl: 1700,
    ultimate: 2800,
    warcry: 900,
    dash: 450,
    selfheal: 900,
    shoot: 550,
    cast: 650,
    backstep: 520,
    skill1: 900,
    skill2: 900,
    skill3: 900,
    chop: 700,
    mine: 800,
    pick: 900,
  };
  const ease = (a: number, b: number, x: number) => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const pulse = (a: number, b: number, c: number, d: number, x: number) =>
    ease(a, b, x) * (1 - ease(c, d, x));
  const mix = (a: number, b: number, k: number) => a + (b - a) * k;
  const to = (A: number[], B: number[], f: number) =>
    A.map((v, i) => mix(v, B[i], f));

  root.userData = {
    shake: 0,
    setAccentColor: (hex: number) => {
      accentHex = hex;
      (chestGem.material as THREE.MeshStandardMaterial).color.setHex(hex);
      (aura.material as THREE.MeshBasicMaterial).color.setHex(hex);
      staffOrbMat.color.setHex(hex);
      staffOrbMat.emissive.setHex(hex);
      waves.forEach((m, i) => {
        if (i === 0) (m.material as THREE.MeshBasicMaterial).color.setHex(hex);
      });
    },
    setWeaponType: (weapon: WeaponId) => {
      activeWeapon = weapon;
    },
    setVisualBuffs: ({ shielded, stealthed }) => {
      shieldBubble.visible = shielded;
      stealthRing.visible = stealthed;
      root.visible = !stealthed;
    },
    attack: (type: WarriorActionType) => {
      if (atk) return;
      atk = { type, start: null };
    },
    cancel: () => {
      atk = null;
    },
    update: (t: number, walking: boolean, isCrouching = false) => {
      const dt = Math.min(50, Math.max(0, t - last));
      last = t;
      w += ((walking ? 1 : 0) - w) * 0.08;
      gait += dt * (isCrouching ? 0.0042 : 0.006);
      const br = Math.sin(t * 0.0022);
      let crouch = isCrouching ? 0.65 : 0.2;
      let lean = (isCrouching ? 0.34 : 0.08) + br * 0.015;
      let twist = 0;
      let turn = 0;
      let y = 0;
      let z = 0;
      let glow = 0;
      let flutter = 0.08 + br * 0.03 + 0.3 * w;
      let R = [-0.2, -0.35, -0.75, 2.15];
      let L = [-0.05, 0.32 + br * 0.02, -0.45];

      if (activeWeapon === 'bow') {
        R = [-0.15, -0.2, -0.45, 2.0];
        L = [-0.95, 0.15, -0.25];
      } else if (activeWeapon === 'staff') {
        R = [-0.35, -0.2, -0.5, 1.35];
      }

      R[0] += Math.sin(gait) * 0.18 * w;
      L[0] -= Math.sin(gait) * 0.5 * w;

      let k = 0;
      let type: WarriorActionType | null = null;
      if (atk) {
        if (atk.start === null) atk.start = t;
        k = (t - atk.start) / DUR[atk.type];
        if (k >= 1) atk = null;
        else type = atk.type;
      }

      arcs.forEach((m) => show(m, 0));
      winds.forEach((m) => show(m, 0));
      waves.forEach((m) => show(m, 0));
      cracks.forEach((m) => show(m, 0));
      show(aura, 0);
      show(buffRing, 0);
      rocks.forEach((m) => (m.visible = false));
      root.userData.shake = 0;

      const isGather = ['chop', 'mine', 'pick'].includes(type || '');
      axe.visible = type === 'chop';
      pickaxe.visible = type === 'mine';
      sword.visible = !isGather && activeWeapon === 'sword';
      bow.visible = !isGather && activeWeapon === 'bow';
      staff.visible = !isGather && activeWeapon === 'staff';
      staffOrb.rotation.y = t * 0.003;
      if (shieldBubble.visible) shieldBubble.rotation.y = t * 0.002;
      if (stealthRing.visible) stealthRing.rotation.z = t * 0.004;

      if (type === 'chop') {
        const up = pulse(0, 0.35, 0.4, 0.55, k);
        const cut = pulse(0.4, 0.55, 0.7, 1, k);
        R = to(to(R, [-2.6, -0.4, -0.7, 2.5], up), [-1.0, 0.05, -0.2, 2.75], cut);
        twist = -0.45 * up + 0.3 * cut;
        lean += -0.1 * up + 0.3 * cut;
        crouch += 0.2 * cut;
      } else if (type === 'mine') {
        const up = pulse(0, 0.4, 0.45, 0.58, k);
        const cut = pulse(0.45, 0.58, 0.74, 1, k);
        R = to(to(R, [-2.8, -0.2, -0.6, 2.5], up), [-1.0, 0.05, -0.2, 2.9], cut);
        L = to(to(L, [-2.2, 0.1, -0.8], up), [-0.9, -0.1, -0.5], cut);
        lean += -0.15 * up + 0.45 * cut;
        crouch += 0.35 * cut;
      } else if (type === 'pick') {
        const down = pulse(0, 0.35, 0.7, 1, k);
        L = to(L, [-1.15 + Math.sin(k * 30) * 0.12, 0.05, -0.25], down);
        R = to(R, [-0.3, -0.7, -0.5, 2.6], down);
        lean += 0.75 * down;
        crouch += 0.7 * down;
      } else if (type === 'slash') {
        const up = pulse(0, 0.28, 0.36, 0.48, k);
        const cut = pulse(0.36, 0.5, 0.72, 1, k);
        R = to(to(R, [-2.6, -0.9, -0.5, 2.4], up), [-0.9, 0.5, -0.1, 3.0], cut);
        twist = -0.75 * up + 0.75 * cut;
        lean += -0.12 * up + 0.3 * cut;
        crouch += 0.25 * cut;
        z = 0.7 * cut;
        L[1] += 0.7 * cut;
        arcPivot.rotation.y = mix(-1.4, 0.9, ease(0.36, 0.58, k));
        arcs.forEach((m, i) =>
          show(m, (i ? 0.95 : 0.65) * pulse(0.36, 0.44, 0.52, 0.76, k))
        );
      } else if (type === 'shoot') {
        const draw = pulse(0, 0.35, 0.55, 1, k);
        L = to(L, [-1.45, 0.05, -0.1], draw);
        R = to(R, [-1.35, -0.2, -1.25, 1.5], draw);
        twist = -0.5 * draw;
      } else if (type === 'cast') {
        const raise = pulse(0, 0.3, 0.65, 1, k);
        R = to(R, [-1.7, -0.2, -0.3, 1.1], raise);
        L = to(L, [-0.9, 0.3, -0.4], raise);
        lean += -0.15 * raise;
        glow = raise * 0.8;
      } else if (type === 'backstep') {
        const hop = Math.sin(Math.PI * k);
        y = 1.4 * hop;
        z = -0.8 * hop;
        L = to(L, [-1.45, 0.05, -0.1], hop);
        lean = -0.2 * hop;
      } else if (type === 'whirl') {
        const out = pulse(0, 0.14, 0.86, 1, k);
        const sp = ease(0.1, 0.9, k);
        turn = sp * Math.PI * 8;
        R = to(R, [-0.2, -1.45, -0.05, Math.PI], out);
        L = to(L, [-0.2, 1.3, -0.2], out);
        crouch += 0.28 * out;
        lean += 0.1 * out;
        flutter += 0.9 * out;
        glow = out * 0.5;
        winds.forEach((m, i) => {
          m.rotation.y = turn * (1 + i * 0.07) + i * 1.7;
          show(m, (0.65 - i * 0.08) * pulse(0.14, 0.28, 0.76, 0.92, k));
        });
      } else if (type === 'warcry') {
        const up = pulse(0, 0.3, 0.7, 1, k);
        R = to(R, [-2.7, -0.4, -0.2, 2.2], up);
        L = to(L, [-2.3, 0.5, -0.2], up);
        lean += -0.25 * up;
        flutter += 0.8 * up;
        glow = up * 0.7;
        (buffRing.material as THREE.MeshBasicMaterial).color.setHex(0xe8b04a);
        buffRing.scale.setScalar(0.6 + k * 2.2);
        show(buffRing, (1 - k) * 0.75);
        show(aura, 0.25 * up);
      } else if (type === 'dash') {
        const lung = pulse(0, 0.25, 0.75, 1, k);
        lean += 0.45 * lung;
        crouch += 0.3 * lung;
        flutter += 1.1 * lung;
        R = to(R, [-0.8, 0.4, -0.2, 2.9], lung);
        z = 0.9 * lung;
        glow = lung * 0.4;
      } else if (type === 'selfheal') {
        const up = pulse(0, 0.35, 0.7, 1, k);
        R = to(R, [-1.5, -0.8, -0.4, 2.0], up);
        L = to(L, [-1.5, 0.8, -0.4], up);
        (buffRing.material as THREE.MeshBasicMaterial).color.setHex(0x5fe0a0);
        buffRing.scale.setScalar(0.7 + k * 1.6);
        show(buffRing, (1 - k) * 0.8);
      } else if (type === 'ultimate') {
        const charge = pulse(0, 0.2, 0.42, 0.54, k);
        const hit = pulse(0.46, 0.55, 0.84, 1, k);
        const air = Math.sin(Math.PI * ease(0.3, 0.55, k));
        R = to(
          to(R, [-2.85, -0.12, -0.4, 2.45], charge),
          [-0.95, 0.05, -0.15, 3.4],
          hit
        );
        L = to(to(L, [-2.5, 0.2, -0.5], charge), [-0.9, -0.1, -0.5], hit);
        lean += -0.2 * charge + 0.5 * hit;
        crouch += 0.3 * pulse(0.1, 0.26, 0.28, 0.36, k) + 0.65 * hit;
        y = 2.4 * air;
        z = 1.1 * pulse(0.3, 0.55, 0.84, 1, k);
        flutter += 1.0 * air + 0.4 * charge;
        glow = Math.max(charge, hit * (1 - ease(0.6, 0.85, k)));
        show(aura, 0.22 * charge);
        aura.rotation.y = t * 0.004;
        waves.forEach((m, i) => {
          const u = (k - 0.55 - i * 0.05) / 0.3;
          if (u > 0 && u < 1) {
            m.position.set(impact.x, 0.07 + i * 0.02, impact.z);
            m.scale.setScalar(0.5 + u * (5.2 - i));
            show(m, 1 - u);
          }
        });
        cracks.forEach((m) => {
          const u = ease(0.55, 0.62, k);
          m.scale.set(1, 1, Math.max(0.01, u));
          show(m, u * (1 - ease(0.82, 1, k)));
        });
        rocks.forEach((m, i) => {
          const u =
            ease(0.55 + (i % 9) * 0.012, 0.62 + (i % 9) * 0.012, k) *
            (1 - ease(0.84, 0.99, k));
          m.visible = u > 0.01;
          m.scale.setScalar(Math.max(0.01, u));
          m.position.y = u * (0.25 + (i % 5) * 0.1);
        });
        root.userData.shake =
          k > 0.55 && k < 0.74 ? (1 - (k - 0.55) / 0.19) * 9 : 0;
      }

      bladeMat.emissive
        .setHex(type === 'ultimate' ? accentHex : 0x3fb8ff)
        .multiplyScalar(glow);
      for (const l of legs) {
        const p = gait + (l.s < 0 ? 0 : Math.PI);
        l.hip.rotation.set(-crouch + Math.sin(p) * 0.5 * w, 0, l.s * 0.07);
        l.knee.rotation.x =
          crouch * 1.9 + Math.max(0, -Math.cos(p)) * 0.8 * w;
      }
      hips.position.y =
        2.55 -
        1.15 * (1 - Math.cos(crouch)) -
        1.2 * (1 - Math.cos(crouch * 0.9)) +
        Math.abs(Math.sin(gait)) * 0.09 * w;
      body.position.set(0, y, z);
      body.rotation.y = turn;
      torso.rotation.set(lean + 0.07 * w, twist + Math.sin(gait) * 0.1 * w, 0);
      head.rotation.set(-lean * 0.5, -twist * 0.6, 0);
      cape.rotation.x = flutter + Math.sin(t * 0.006) * 0.04;
      const [rArm, lArm] = arms;
      rArm.sh.rotation.set(R[0], 0, R[1]);
      rArm.el.rotation.x = R[2];
      sword.rotation.x = R[3];
      staff.rotation.x = R[3];
      lArm.sh.rotation.set(L[0], 0, L[1]);
      lArm.el.rotation.x = L[2];
    },
  };

  root.userData.update(0, false);
  return root;
}

export function createMiniSkeleton(): CompanionRig {
  const root = new THREE.Group() as CompanionRig;
  const boneMat = new THREE.MeshStandardMaterial({
    color: 0xe2dac6,
    flatShading: true,
    roughness: 0.8,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x3ce0a3 });

  const body = new THREE.Group();
  root.add(body);

  const spine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.09, 0.7, 6),
    boneMat
  );
  spine.position.y = 0.85;
  spine.castShadow = true;
  body.add(spine);

  const ribs = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.35, 0.25),
    boneMat
  );
  ribs.position.y = 1.05;
  ribs.castShadow = true;
  body.add(ribs);

  const skull = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), boneMat);
  skull.position.y = 1.48;
  skull.castShadow = true;
  body.add(skull);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), eyeMat);
    eye.position.set(s * 0.08, 1.5, 0.21);
    body.add(eye);
  }

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.65, 0.1), boneMat);
  arm.position.set(-0.32, 0.98, 0.2);
  arm.rotation.x = -0.8;
  body.add(arm);

  const blade = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.75, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x9aa9b8, metalness: 0.4 })
  );
  blade.position.set(-0.32, 1.05, 0.6);
  blade.rotation.x = Math.PI / 3;
  body.add(blade);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.5, 16),
    new THREE.MeshBasicMaterial({
      color: 0x3ce0a3,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  root.add(ring);

  root.userData = {
    update: (t, walking, attacking) => {
      body.position.y = walking ? Math.abs(Math.sin(t * 0.012)) * 0.12 : 0;
      arm.rotation.x = attacking ? -0.8 - Math.sin(t * 0.025) * 0.9 : -0.6;
      blade.rotation.x = attacking
        ? Math.PI / 3 - Math.sin(t * 0.025) * 0.9
        : Math.PI / 3;
    },
  };
  return root;
}

export function createCompanionWolf(): CompanionRig {
  const wolf = createWolf();
  wolf.scale.setScalar(0.28);
  wolf.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      const m = mesh.material as THREE.MeshStandardMaterial;
      if (m.emissive) m.emissive.setHex(0x133824);
    }
  });
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.7, 20),
    new THREE.MeshBasicMaterial({
      color: 0x63cf77,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.1;
  wolf.add(ring);

  const root = wolf as unknown as CompanionRig;
  const origUpdate = wolf.userData.update;
  const origAttack = wolf.userData.attack;
  root.userData = {
    update: (t, walking, attacking) => {
      if (attacking) origAttack('bite');
      origUpdate(t, walking, false, walking);
    },
  };
  return root;
}

export function createWolf(): WolfRig {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const C = {
    back: 0x3d444e,
    side: 0x69727e,
    belly: 0xc9c6bd,
    dark: 0x282c33,
    ear: 0x8d6a66,
    nose: 0x14161a,
    eye: 0xffb52e,
    claw: 0xded8c8,
  };
  const vmat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function mesh(
    tris: [THREE.Vector3, THREE.Vector3, THREE.Vector3][],
    colors: number[],
    parent: THREE.Object3D
  ) {
    const pos: number[] = [];
    const col: number[] = [];
    tris.forEach((t, i) => {
      const c = new THREE.Color(colors[i]).multiplyScalar(0.93 + rnd() * 0.14);
      t.forEach((v) => {
        pos.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, vmat);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  function skin(
    path: number[][],
    paint: (h: number, k: number) => number,
    parent: THREE.Object3D,
    n = 12,
    jit = 0.045
  ) {
    const P = path.map((p) => V(p[0], p[1], p[2]));
    const R = path.map((p, k) => {
      const t = P[Math.min(k + 1, P.length - 1)]
        .clone()
        .sub(P[Math.max(k - 1, 0)])
        .normalize();
      const side = V(1, 0, 0);
      side.addScaledVector(t, -side.dot(t)).normalize();
      const up = new THREE.Vector3().crossVectors(t, side);
      if (up.y < 0 || (Math.abs(up.y) < 0.01 && up.z < 0)) up.negate();
      return Array.from({ length: n }, (_, i) => {
        const a = ((i + (k % 2) * 0.5) / n) * Math.PI * 2;
        const j = 1 + (rnd() - 0.5) * jit * 2;
        return {
          v: P[k]
            .clone()
            .addScaledVector(side, Math.sin(a) * p[3] * j)
            .addScaledVector(up, Math.cos(a) * p[4] * j),
          h: Math.cos(a),
        };
      });
    });
    const T: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [];
    const Cl: number[] = [];
    const push = (
      a: { v: THREE.Vector3; h: number },
      b: { v: THREE.Vector3; h: number },
      c: { v: THREE.Vector3; h: number },
      k: number
    ) => {
      T.push([a.v, b.v, c.v]);
      Cl.push(paint((a.h + b.h + c.h) / 3, k));
    };
    for (let k = 0; k < R.length - 1; k++) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        push(R[k][i], R[k][j], R[k + 1][i], k);
        push(R[k][j], R[k + 1][j], R[k + 1][i], k);
      }
    }
    for (const k of [0, R.length - 1]) {
      for (let i = 1; i < n - 1; i++) push(R[k][0], R[k][i], R[k][i + 1], k);
    }
    mesh(T, Cl, parent);
  }

  const coat = (h: number) =>
    h > 0.55 ? C.back : h > -0.45 ? C.side : C.belly;
  const spike = (
    base: THREE.Vector3,
    tip: THREE.Vector3,
    w: number,
    c: number,
    parent: THREE.Object3D
  ) => {
    const d = tip.clone().sub(base).normalize();
    const a = new THREE.Vector3()
      .crossVectors(d, V(0.3, 0.2, 1))
      .normalize()
      .multiplyScalar(w);
    const b = new THREE.Vector3().crossVectors(d, a);
    const q = [
      base.clone().add(a),
      base.clone().add(b),
      base.clone().sub(a),
      base.clone().sub(b),
    ];
    mesh(
      q.map((p, i) => [p, q[(i + 1) % 4], tip]),
      [c, c, c, c],
      parent
    );
  };
  const group = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };

  const root = new THREE.Group() as WolfRig;
  const body = group(root, 0, 0, 0);
  skin(
    [
      [0, 2.5, -2.0, 0.25, 0.25],
      [0, 2.55, -1.7, 0.62, 0.65],
      [0, 2.55, -1.1, 0.66, 0.7],
      [0, 2.52, -0.45, 0.52, 0.55],
      [0, 2.5, 0.2, 0.68, 0.78],
      [0, 2.55, 0.8, 0.8, 0.98],
      [0, 2.65, 1.3, 0.7, 0.86],
      [0, 2.85, 1.65, 0.45, 0.55],
    ],
    coat,
    body,
    14
  );

  const neck = group(body, 0, 2.95, 1.25);
  skin(
    [
      [0, -0.15, -0.15, 0.62, 0.72],
      [0, 0.25, 0.3, 0.5, 0.58],
      [0, 0.62, 0.65, 0.4, 0.46],
      [0, 0.85, 0.9, 0.36, 0.4],
    ],
    coat,
    neck,
    12
  );
  const head = group(neck, 0, 0.85, 0.85);
  skin(
    [
      [0, 0, -0.35, 0.3, 0.3],
      [0, 0.08, 0, 0.54, 0.46],
      [0, 0.08, 0.38, 0.5, 0.4],
      [0, -0.02, 0.62, 0.3, 0.29],
      [0, -0.1, 1.02, 0.21, 0.2],
      [0, -0.11, 1.38, 0.15, 0.14],
    ],
    (h) => (h > 0.5 ? C.back : h < -0.1 ? C.belly : C.side),
    head,
    12,
    0.025
  );
  skin(
    [
      [0, -0.1, 1.35, 0.11, 0.09],
      [0, -0.08, 1.52, 0.09, 0.07],
    ],
    () => C.nose,
    head,
    7,
    0
  );
  const jaw = group(head, 0, -0.2, 0.35);
  skin(
    [
      [0, -0.03, 0, 0.3, 0.14],
      [0, -0.09, 0.45, 0.18, 0.09],
      [0, -0.09, 0.92, 0.11, 0.06],
    ],
    () => C.belly,
    jaw,
    8,
    0
  );

  for (const s of [-1, 1]) {
    spike(V(s * 0.13, -0.22, 1.18), V(s * 0.13, -0.43, 1.2), 0.035, C.claw, head);
    const a = V(s * 0.16, 0.42, 0.12);
    const b = V(s * 0.52, 0.3, 0.02);
    const c = V(s * 0.34, 0.36, -0.2);
    const t = V(s * 0.5, 1.02, -0.1);
    mesh(
      [
        [a, b, t],
        [b, c, t],
        [c, a, t],
      ],
      [C.ear, C.back, C.back],
      head
    );
    const eye = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085),
      new THREE.MeshBasicMaterial({ color: C.eye })
    );
    eye.position.set(s * 0.31, 0.15, 0.63);
    eye.scale.set(1, 0.65, 0.7);
    eye.rotation.z = s * 0.35;
    head.add(eye);
    spike(V(s * 0.12, 0.23, 0.68), V(s * 0.5, 0.4, 0.45), 0.07, C.dark, head);
    for (let i = 0; i < 4; i++) {
      spike(
        V(s * 0.4, 0.02 - i * 0.12, 0.18),
        V(s * (0.8 - i * 0.05), -0.1 - i * 0.17, -0.12),
        0.13,
        i < 2 ? C.side : C.belly,
        head
      );
    }
  }

  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 4.4;
      const rad = 0.58 - r * 0.05;
      const y = -0.05 + r * 0.2;
      const z = r * 0.24;
      const base = V(Math.sin(a) * rad * 0.85, y + Math.cos(a) * rad * 0.9, z);
      spike(
        base,
        base
          .clone()
          .add(V(Math.sin(a) * 0.22, Math.cos(a) * 0.2 - 0.08, -0.52 - rnd() * 0.15)),
        0.15,
        Math.cos(a) > 0.4 ? C.back : C.side,
        neck
      );
    }
  }
  for (let i = 0; i < 7; i++) {
    const x = ((i % 3) - 1) * 0.24;
    const y = 2.55 - Math.floor(i / 3) * 0.3;
    spike(
      V(x, y, 1.62 - Math.abs(x) * 0.4),
      V(x * 1.3, y - 0.6, 1.75 - Math.abs(x) * 0.4),
      0.17,
      C.belly,
      body
    );
  }
  for (let i = 0; i < 11; i++) {
    const z = 1.0 - i * 0.27;
    const y = z > 0.5 ? 3.38 : z > -0.2 ? 3.15 : z > -0.8 ? 2.95 : 3.12;
    spike(V(0, y, z), V(0, y + 0.26, z - 0.42), 0.13, C.back, body);
  }

  const tail = group(body, 0, 2.8, -1.8);
  skin(
    [
      [0, 0, 0, 0.2, 0.2],
      [0, -0.18, -0.45, 0.34, 0.34],
      [0, -0.55, -0.95, 0.42, 0.42],
      [0, -0.95, -1.35, 0.33, 0.33],
      [0, -1.3, -1.7, 0.12, 0.12],
      [0, -1.45, -1.9, 0.02, 0.02],
    ],
    (h, k) => (k >= 3 ? C.belly : coat(h)),
    tail,
    10,
    0.12
  );

  const legs: {
    hip: THREE.Group;
    knee: THREE.Group;
    front: boolean;
    s: number;
    run: number;
    phase: number;
  }[] = [];
  for (const front of [true, false]) {
    for (const s of [-1, 1]) {
      const hip = group(
        body,
        s * (front ? 0.55 : 0.48),
        front ? 2.45 : 2.5,
        front ? 0.95 : -1.35
      );
      const k = front ? [0, -1.05, -0.1] : [0, -0.9, 0.38];
      skin(
        front
          ? [
              [-s * 0.1, 0.4, 0, 0.24, 0.42],
              [0, -0.2, -0.05, 0.28, 0.34],
              [0, -0.65, -0.1, 0.18, 0.23],
              [k[0], k[1], k[2], 0.15, 0.17],
            ]
          : [
              [-s * 0.08, 0.35, 0, 0.28, 0.52],
              [0, -0.15, 0.08, 0.33, 0.5],
              [0, -0.55, 0.28, 0.24, 0.32],
              [k[0], k[1], k[2], 0.15, 0.17],
            ],
        (h) => (h > -0.2 ? C.side : C.back),
        hip,
        10
      );
      const knee = group(hip, k[0], k[1], k[2]);
      const foot = front
        ? V(0, 0.2 - (2.45 + k[1]), 0.08)
        : V(0, 0.2 - (2.5 + k[1]), -0.34);
      const mid = front
        ? V(0, foot.y * 0.7, 0)
        : V(0, foot.y * 0.45, -0.55);
      skin(
        [
          [0, 0.05, 0, 0.16, 0.18],
          [mid.x, mid.y, mid.z, 0.12, 0.13],
          [foot.x, foot.y, foot.z, 0.12, 0.13],
        ],
        () => C.side,
        knee,
        8
      );
      skin(
        [
          [0, foot.y + 0.07, foot.z - 0.12, 0.15, 0.14],
          [0, foot.y - 0.03, foot.z + 0.1, 0.22, 0.17],
          [0, foot.y - 0.1, foot.z + 0.36, 0.18, 0.1],
        ],
        () => C.dark,
        knee,
        9,
        0.02
      );
      for (const t of [-0.11, 0, 0.11]) {
        spike(
          V(t, foot.y - 0.12, foot.z + 0.34),
          V(t, foot.y - 0.19, foot.z + 0.52),
          0.035,
          C.claw,
          knee
        );
      }
      legs.push({
        hip,
        knee,
        front,
        s,
        run: (front ? 0 : Math.PI) + (s < 0 ? 0 : 0.45),
        phase: front
          ? s < 0
            ? 0
            : Math.PI
          : s < 0
          ? Math.PI * 1.5
          : Math.PI * 0.5,
      });
    }
  }

  let w = 0;
  let r = 0;
  let h = 0;
  let last = 0;
  let gait = 0;
  let sprint = 0;
  let atk: { type: 'bite' | 'pounce'; start: number | null } | null = null;
  const DUR = { bite: 800, pounce: 1200 };
  const ease = (a: number, b: number, x: number) => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const pulse = (a: number, b: number, c: number, d: number, x: number) =>
    ease(a, b, x) * (1 - ease(c, d, x));

  root.userData = {
    attack: (type: 'bite' | 'pounce') => {
      if (!atk) atk = { type, start: null };
    },
    update: (t: number, walking: boolean, howling: boolean, running: boolean) => {
      const dt = Math.min(50, Math.max(0, t - last));
      last = t;
      w += ((walking ? 1 : 0) - w) * 0.08;
      r += ((running ? 1 : 0) - r) * 0.08;
      h += ((howling ? 1 : 0) - h) * 0.06;
      gait += dt * 0.006;
      sprint += dt * 0.012;
      for (const l of legs) {
        const p = gait + l.phase;
        const q = sprint + l.run;
        l.hip.rotation.x = Math.sin(p) * 0.38 * w + Math.sin(q) * 0.8 * r;
        l.knee.rotation.x =
          Math.max(0, -Math.cos(p)) * 0.55 * w +
          Math.max(0, -Math.cos(q)) * (l.front ? 1.3 : 0.9) * r;
      }
      let y =
        Math.abs(Math.sin(gait)) * 0.07 * w +
        Math.max(0, Math.sin(sprint + 1.2)) * 0.38 * r;
      let z = 0;
      let pitch = Math.sin(sprint) * 0.11 * r;
      let nx = 0.25 * r - 0.55 * h + Math.sin(t * 0.002) * 0.025;
      let hx = -0.15 * r - 0.75 * h;
      let jx = 0.07 + 0.42 * h + 0.18 * r;
      let roll = 0;

      if (atk) {
        if (atk.start === null) atk.start = t;
        const k = (t - atk.start) / DUR[atk.type];
        if (k >= 1) atk = null;
        else if (atk.type === 'bite') {
          const wind = pulse(0, 0.28, 0.3, 0.45, k);
          const lunge = pulse(0.3, 0.48, 0.65, 1, k);
          z += -0.35 * wind + 0.6 * lunge;
          y -= 0.22 * wind + 0.1 * lunge;
          nx += -0.3 * wind + 0.5 * lunge;
          hx += -0.2 * wind - 0.2 * lunge;
          jx += 0.85 * pulse(0.12, 0.32, 0.46, 0.52, k);
          roll = Math.sin(k * 60) * 0.16 * pulse(0.52, 0.58, 0.68, 0.8, k);
          for (const l of legs) {
            l.hip.rotation.x += (l.front ? -0.25 : 0.3) * lunge;
            if (!l.front) l.knee.rotation.x += 0.35 * wind;
          }
        } else {
          const crouch = pulse(0, 0.2, 0.22, 0.34, k);
          const air = Math.sin(Math.PI * ease(0.24, 0.76, k));
          const land = pulse(0.7, 0.78, 0.8, 1, k);
          const rear = pulse(0.22, 0.4, 0.52, 0.7, k);
          y += 1.5 * air - 0.35 * crouch - 0.2 * land;
          z += 1.1 * pulse(0.24, 0.72, 0.82, 1, k);
          pitch +=
            0.1 * crouch - 0.5 * rear + 0.18 * pulse(0.55, 0.68, 0.76, 0.9, k);
          nx += 0.2 * rear;
          jx += 0.6 * pulse(0.25, 0.4, 0.7, 0.8, k);
          for (const l of legs) {
            if (l.front) {
              const swipe =
                pulse(0.48, 0.6, 0.68, 0.82, k) * (l.s < 0 ? 1 : 0.7);
              l.hip.rotation.x += -1.25 * rear + 0.35 * swipe;
              l.knee.rotation.x += 1.1 * rear * (1 - swipe);
            } else {
              l.hip.rotation.x += -0.35 * crouch + 0.55 * air;
              l.knee.rotation.x += 0.6 * crouch + 0.25 * air;
            }
          }
        }
      }

      const py = 2.5;
      const pz = -1.35;
      const c = Math.cos(pitch);
      const n = Math.sin(pitch);
      body.rotation.x = pitch;
      body.position.set(0, y + py - (py * c - pz * n), z + pz - (py * n + pz * c));
      neck.rotation.x = nx;
      head.rotation.x = hx;
      head.rotation.z = roll;
      jaw.rotation.x = jx;
      tail.rotation.x = 0.75 * r;
      tail.rotation.y =
        Math.sin(t * (w + r > 0.5 ? 0.007 : 0.0025)) * 0.22 * (1 - r * 0.6);
    },
  };

  root.userData.update(0, false, false, false);
  return root;
}

export function createNpcMesh(npc: NpcDef): NpcRig {
  const root = new THREE.Group() as NpcRig;
  const mat = (color: number, metalness = 0.1, roughness = 0.75) =>
    new THREE.MeshStandardMaterial({
      color,
      flatShading: true,
      metalness,
      roughness,
    });

  const body = new THREE.Group();
  root.add(body);

  const robe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.26, 0.44, 1.15, 8),
    mat(npc.robeColor)
  );
  robe.position.y = 0.58;
  robe.castShadow = true;
  body.add(robe);

  const chest = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.28, 0.55, 8),
    mat(npc.robeColor)
  );
  chest.position.y = 1.32;
  chest.castShadow = true;
  body.add(chest);

  const sash = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.14, 8),
    mat(npc.trimColor, 0.25, 0.5)
  );
  sash.position.y = 1.08;
  body.add(sash);

  const head = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.26, 1),
    mat(0xd99a6c)
  );
  head.position.y = 1.82;
  head.castShadow = true;
  body.add(head);

  if (npc.id === 'elder') {
    const beard = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.35, 6),
      mat(0xe6edf2)
    );
    beard.position.set(0, 1.66, 0.2);
    beard.rotation.x = Math.PI;
    body.add(beard);

    const staff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.04, 2.0, 6),
      mat(0x6d4a2c)
    );
    staff.position.set(0.45, 1.0, 0.12);
    staff.castShadow = true;
    body.add(staff);

    const orb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.11),
      new THREE.MeshBasicMaterial({ color: 0x58c8ff })
    );
    orb.position.set(0.45, 2.05, 0.12);
    body.add(orb);
  } else if (npc.id === 'salem') {
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.5, 0.06, 10),
      mat(0xdcb54e)
    );
    brim.position.y = 2.02;
    body.add(brim);
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.28, 0.22, 10),
      mat(0xc99c38)
    );
    crown.position.y = 2.13;
    body.add(crown);
  } else if (npc.id === 'arthur') {
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2),
        mat(0xd6a43c, 0.4, 0.4)
      );
      p.position.set(s * 0.38, 1.48, 0);
      p.rotation.z = -s * 0.4;
      body.add(p);
    }
    const helm = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2),
      mat(0x8fa0b3, 0.45, 0.4)
    );
    helm.position.y = 1.85;
    body.add(helm);
    const plume = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.25, 0.35),
      mat(0xa8262c)
    );
    plume.position.set(0, 2.15, -0.04);
    body.add(plume);
  }

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.68, 24),
    new THREE.MeshBasicMaterial({
      color: npc.trimColor,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  root.add(ring);

  const marker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.22),
    new THREE.MeshBasicMaterial({ color: 0xffd45e })
  );
  marker.position.y = 2.75;
  marker.visible = false;
  root.add(marker);

  const subDot = new THREE.Mesh(
    new THREE.SphereGeometry(0.08, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd45e })
  );
  subDot.position.y = 2.4;
  subDot.visible = false;
  root.add(subDot);

  let currentStatus: 'turnin' | 'available' | 'progress' | null = null;

  root.position.set(npc.x, 0, npc.z);
  root.rotation.y = npc.facing;

  root.userData = {
    npcId: npc.id,
    setIndicator: (status) => {
      currentStatus = status;
      if (!status) {
        marker.visible = false;
        subDot.visible = false;
        return;
      }
      marker.visible = true;
      subDot.visible = status === 'available' || status === 'turnin';
      const color =
        status === 'turnin'
          ? 0x45e696
          : status === 'available'
          ? 0xffd45e
          : 0x9aa9b8;
      (marker.material as THREE.MeshBasicMaterial).color.setHex(color);
      (subDot.material as THREE.MeshBasicMaterial).color.setHex(color);
    },
    update: (t: number) => {
      body.position.y = Math.sin(t * 0.002 + npc.x) * 0.03;
      if (currentStatus) {
        marker.position.y = 2.75 + Math.sin(t * 0.0045) * 0.12;
        marker.rotation.y = t * 0.0025;
        subDot.position.y = 2.4 + Math.sin(t * 0.0045) * 0.12;
      }
    },
  };

  return root;
}

export function createGoblin(): WolfRig {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const C = {
    skin: 0x6f9a3a,
    shade: 0x4f7430,
    belly: 0x9bb457,
    ear: 0xc07a62,
    eye: 0xffd23a,
    black: 0x17150f,
    cloth: 0x7a4e32,
    cloth2: 0x5c3a28,
    wood: 0x7b5231,
    iron: 0x8d9298,
  };
  const vmat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function mesh(
    tris: [THREE.Vector3, THREE.Vector3, THREE.Vector3][],
    colors: number[],
    parent: THREE.Object3D
  ) {
    const pos: number[] = [];
    const col: number[] = [];
    tris.forEach((t, i) => {
      const c = new THREE.Color(colors[i]).multiplyScalar(0.93 + rnd() * 0.14);
      t.forEach((v) => {
        pos.push(v.x, v.y, v.z);
        col.push(c.r, c.g, c.b);
      });
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, vmat);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  const group = (parent: THREE.Object3D, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const ball = (
    x: number,
    y: number,
    z: number,
    r: number,
    c: number,
    parent: THREE.Object3D,
    sx = 1,
    sy = 1,
    sz = 1
  ) => {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.85 })
    );
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    m.castShadow = true;
    parent.add(m);
    return m;
  };

  const root = new THREE.Group() as WolfRig;
  const body = group(root, 0, 0, 0);
  const hips = group(body, 0, 1.85, 0);
  const torso = group(hips, 0, 0, 0);

  ball(0, 0.75, 0, 0.72, C.skin, torso, 1.05, 1.25, 0.85);
  ball(0, 0.52, 0.25, 0.54, C.belly, torso, 1.0, 0.95, 0.75);
  ball(0, -0.05, 0, 0.74, C.cloth, torso, 1.05, 0.55, 0.95);

  const head = group(torso, 0, 1.75, 0.18);
  ball(0, 0.55, 0.05, 0.68, C.skin, head, 1.05, 0.95, 0.95);
  ball(0, 0.45, 0.72, 0.16, C.shade, head, 0.85, 0.85, 1.6);
  const jaw = group(head, 0, 0.15, 0.15);
  ball(0, -0.05, 0.3, 0.42, C.skin, jaw, 1.0, 0.45, 0.9);
  for (const s of [-1, 1]) {
    const eye = ball(s * 0.26, 0.62, 0.6, 0.14, C.eye, head, 1.1, 0.8, 0.6);
    (eye.material as THREE.MeshStandardMaterial).emissive.setHex(0x6b4c00);
    ball(s * 0.25, 0.62, 0.69, 0.055, C.black, head, 0.6, 1.2, 0.6);
    const a = V(s * 0.6, 0.75, 0);
    const b = V(s * 0.6, 0.38, 0);
    const tip = V(s * 1.75, 1.05, -0.25);
    const mid = V(s * 1.1, 0.58, -0.1);
    mesh(
      [
        [a, tip, mid],
        [b, a, mid],
      ],
      [C.skin, C.ear],
      head
    );
  }

  const legs: { hip: THREE.Group; knee: THREE.Group; s: number }[] = [];
  for (const s of [-1, 1]) {
    const hip = group(hips, s * 0.38, -0.1, 0);
    ball(0, -0.35, 0.06, 0.24, C.skin, hip, 0.9, 1.5, 0.9);
    const knee = group(hip, 0, -0.78, 0.1);
    ball(0, -0.38, -0.08, 0.19, C.cloth2, knee, 0.9, 1.5, 0.9);
    ball(0, -0.82, 0.1, 0.22, C.skin, knee, 1.1, 0.55, 1.45);
    legs.push({ hip, knee, s });
  }

  const arms: { sh: THREE.Group; el: THREE.Group; s: number }[] = [];
  for (const s of [-1, 1]) {
    const sh = group(torso, s * 0.78, 1.32, 0);
    ball(0, -0.32, 0, 0.24, C.skin, sh, 0.9, 1.4, 0.9);
    const el = group(sh, 0, -0.72, 0.05);
    ball(0, -0.35, 0, 0.2, C.cloth, el, 0.9, 1.4, 0.9);
    ball(0, -0.75, 0.04, 0.2, C.skin, el);
    arms.push({ sh, el, s });
  }

  const club = group(arms[0].el, 0, -0.75, 0.08);
  const handle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.08, 1.6, 7),
    new THREE.MeshStandardMaterial({ color: C.wood, flatShading: true })
  );
  handle.position.y = 0.6;
  handle.castShadow = true;
  club.add(handle);
  ball(0, 1.45, 0, 0.34, C.wood, club, 1, 1.25, 1);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const sp = new THREE.Mesh(
      new THREE.ConeGeometry(0.08, 0.35, 4),
      new THREE.MeshStandardMaterial({ color: C.iron, metalness: 0.4 })
    );
    sp.position.set(Math.sin(a) * 0.35, 1.45, Math.cos(a) * 0.35);
    sp.rotation.z = -Math.sin(a) * 1.4;
    sp.rotation.x = Math.cos(a) * 1.4;
    club.add(sp);
  }

  let w = 0;
  let last = 0;
  let gait = 0;
  let atk: { type: 'bite' | 'pounce'; start: number | null } | null = null;
  const ease = (a: number, b: number, x: number) => {
    const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const pulse = (a: number, b: number, c: number, d: number, x: number) =>
    ease(a, b, x) * (1 - ease(c, d, x));

  root.userData = {
    attack: (type) => {
      if (!atk) atk = { type, start: null };
    },
    update: (t, walking, _howling, running) => {
      const dt = Math.min(50, Math.max(0, t - last));
      last = t;
      const move = walking || running ? 1 : 0;
      w += (move - w) * 0.1;
      gait += dt * (running ? 0.011 : 0.007);
      const br = Math.sin(t * 0.003);
      let crouch = 0.22;
      let lean = 0.16 + br * 0.02;
      let turn = 0;
      let y = 0;
      let rSh = -0.35 + Math.sin(gait) * 0.25 * w;
      const lSh = 0.05 - Math.sin(gait) * 0.5 * w;

      if (atk) {
        if (atk.start === null) atk.start = t;
        const dur = atk.type === 'pounce' ? 850 : 650;
        const k = (t - atk.start) / dur;
        if (k >= 1) atk = null;
        else if (atk.type === 'pounce') {
          turn = ease(0.2, 0.8, k) * Math.PI * 2;
          rSh = -1.2 * pulse(0.1, 0.3, 0.8, 1, k);
          y = 0.25 * Math.sin(Math.PI * k);
        } else {
          const up = pulse(0, 0.35, 0.45, 0.55, k);
          const hit = pulse(0.45, 0.55, 0.8, 1, k);
          rSh = -2.4 * up + 0.8 * hit;
          lean += -0.35 * up + 0.45 * hit;
          crouch += 0.35 * hit;
        }
      }

      for (const l of legs) {
        const p = gait + (l.s < 0 ? 0 : Math.PI);
        l.hip.rotation.set(-crouch + Math.sin(p) * 0.55 * w, 0, 0);
        l.knee.rotation.x = crouch * 1.8 + Math.max(0, -Math.cos(p)) * 0.8 * w;
      }
      hips.position.y = 1.85 - crouch * 0.45 + Math.abs(Math.sin(gait)) * 0.1 * w;
      body.position.y = y;
      body.rotation.y = turn;
      torso.rotation.set(lean + 0.08 * w, Math.sin(gait) * 0.12 * w, 0);
      head.rotation.x = -0.08 - lean * 0.5;
      jaw.rotation.x = 0.08 + br * 0.05;
      arms[0].sh.rotation.set(rSh, 0, -0.26);
      arms[0].el.rotation.x = -0.8;
      club.rotation.x = 1.35;
      arms[1].sh.rotation.set(lSh, 0, 0.28);
      arms[1].el.rotation.x = -0.45;
    },
  };
  root.userData.update(0, false, false, false);
  return root;
}

export function createGolem(): WolfRig {
  const root = new THREE.Group() as WolfRig;
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x3b3538,
    flatShading: true,
    roughness: 0.95,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x262124,
    flatShading: true,
    roughness: 0.95,
  });
  const magmaMat = new THREE.MeshStandardMaterial({
    color: 0xff6a1f,
    emissive: 0xff4500,
    emissiveIntensity: 0.85,
    flatShading: true,
    roughness: 0.4,
  });

  const body = new THREE.Group();
  root.add(body);

  const chest = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), rockMat);
  chest.position.set(0, 1.95, 0);
  chest.scale.set(1.25, 1.15, 0.95);
  chest.castShadow = true;
  body.add(chest);

  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), magmaMat);
  core.position.set(0, 1.95, 0.58);
  body.add(core);

  const waist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), darkMat);
  waist.position.set(0, 1.05, 0);
  waist.scale.set(1.0, 0.75, 0.85);
  waist.castShadow = true;
  body.add(waist);

  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), rockMat);
  head.position.set(0, 2.95, 0.12);
  head.scale.set(1.05, 0.9, 1.0);
  head.castShadow = true;
  body.add(head);

  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.1), magmaMat);
    eye.position.set(s * 0.18, 3.0, 0.52);
    body.add(eye);
  }

  const arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 1.25, 2.35, 0);
    const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5, 0), rockMat);
    sh.castShadow = true;
    arm.add(sh);
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.25, 0.58), darkMat);
    fore.position.set(s * 0.08, -0.82, 0.12);
    fore.castShadow = true;
    arm.add(fore);
    const fist = new THREE.Mesh(new THREE.DodecahedronGeometry(0.44, 0), magmaMat);
    fist.position.set(s * 0.1, -1.45, 0.16);
    arm.add(fist);
    body.add(arm);
    arms.push(arm);
  }

  const legs: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.52, 0.95, 0);
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.95, 0.56), darkMat);
    col.position.y = -0.45;
    col.castShadow = true;
    leg.add(col);
    body.add(leg);
    legs.push(leg);
  }

  let w = 0;
  let last = 0;
  let gait = 0;
  let atk: { type: 'bite' | 'pounce'; start: number | null } | null = null;

  root.userData = {
    attack: (type) => {
      if (!atk) atk = { type, start: null };
    },
    update: (t, walking, _howling, running) => {
      const dt = Math.min(50, Math.max(0, t - last));
      last = t;
      const move = walking || running ? 1 : 0;
      w += (move - w) * 0.08;
      gait += dt * (running ? 0.0065 : 0.0045);

      let slam = 0;
      if (atk) {
        if (atk.start === null) atk.start = t;
        const k = (t - atk.start) / (atk.type === 'pounce' ? 950 : 750);
        if (k >= 1) atk = null;
        else
          slam =
            k < 0.45
              ? -(k / 0.45) * 1.4
              : Math.sin(((k - 0.45) / 0.55) * Math.PI) * 1.1;
      }

      core.rotation.y = t * 0.002;
      body.position.y = Math.abs(Math.sin(gait)) * 0.08 * w;
      body.rotation.z = Math.sin(gait) * 0.05 * w;
      arms[0].rotation.x = slam + Math.sin(gait) * 0.35 * w;
      arms[1].rotation.x = slam - Math.sin(gait) * 0.35 * w;
      legs[0].rotation.x = -Math.sin(gait) * 0.4 * w;
      legs[1].rotation.x = Math.sin(gait) * 0.4 * w;
    },
  };
  root.userData.update(0, false, false, false);
  return root;
}

export function createStag(): WolfRig {
  const root = new THREE.Group() as WolfRig;
  const furMat = new THREE.MeshStandardMaterial({
    color: 0xa66e44,
    flatShading: true,
    roughness: 0.85,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xe3d1b8,
    flatShading: true,
    roughness: 0.85,
  });
  const hornMat = new THREE.MeshStandardMaterial({
    color: 0xdecbb0,
    flatShading: true,
    roughness: 0.7,
  });

  const body = new THREE.Group();
  root.add(body);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.72, 1.55), furMat);
  torso.position.set(0, 1.25, 0);
  torso.castShadow = true;
  body.add(torso);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.35, 5), bellyMat);
  tail.position.set(0, 1.42, -0.82);
  tail.rotation.x = -0.8;
  body.add(tail);

  const neck = new THREE.Group();
  neck.position.set(0, 1.55, 0.65);
  const neckMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.26, 0.75, 6),
    furMat
  );
  neckMesh.position.set(0, 0.3, 0.12);
  neckMesh.rotation.x = 0.35;
  neckMesh.castShadow = true;
  neck.add(neckMesh);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.3, 0.56), furMat);
  head.position.set(0, 0.68, 0.32);
  head.castShadow = true;
  neck.add(head);

  for (const s of [-1, 1]) {
    const mainH = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.05, 0.65, 5),
      hornMat
    );
    mainH.position.set(s * 0.18, 1.05, 0.18);
    mainH.rotation.z = -s * 0.35;
    mainH.rotation.x = -0.2;
    neck.add(mainH);
    const branch = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.035, 0.35, 5),
      hornMat
    );
    branch.position.set(s * 0.28, 1.15, 0.25);
    branch.rotation.z = -s * 0.75;
    neck.add(branch);
  }
  body.add(neck);

  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of [
    [-0.24, 0.55],
    [0.24, 0.55],
    [-0.24, -0.55],
    [0.24, -0.55],
  ]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.06, 1.0, 5),
      furMat
    );
    leg.position.set(lx, 0.5, lz);
    leg.castShadow = true;
    body.add(leg);
    legs.push(leg);
  }

  let w = 0;
  let last = 0;
  let gait = 0;

  root.userData = {
    attack: () => {},
    update: (t, walking, _howling, running) => {
      const dt = Math.min(50, Math.max(0, t - last));
      last = t;
      const move = walking || running ? 1 : 0;
      w += (move - w) * 0.1;
      gait += dt * (running ? 0.014 : 0.008);
      body.position.y = Math.abs(Math.sin(gait)) * 0.08 * w;
      neck.rotation.x = Math.sin(t * 0.002) * 0.05 + 0.15 * (1 - w);
      legs[0].rotation.x = Math.sin(gait) * 0.6 * w;
      legs[1].rotation.x = -Math.sin(gait) * 0.6 * w;
      legs[2].rotation.x = -Math.sin(gait) * 0.6 * w;
      legs[3].rotation.x = Math.sin(gait) * 0.6 * w;
    },
  };
  root.userData.update(0, false, false, false);
  return root;
}

export function createBossGolem(): WolfRig {
  const g = createGolem();
  const magmaCrown = new THREE.MeshStandardMaterial({
    color: 0xff9a24,
    emissive: 0xff4500,
    emissiveIntensity: 1.1,
    flatShading: true,
    roughness: 0.35,
  });
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.9, 5), magmaCrown);
    horn.position.set(s * 0.38, 3.5, 0.08);
    horn.rotation.z = -s * 0.38;
    horn.rotation.x = 0.18;
    g.add(horn);

    const shoulderSpike = new THREE.Mesh(
      new THREE.ConeGeometry(0.22, 0.85, 5),
      magmaCrown
    );
    shoulderSpike.position.set(s * 1.45, 2.95, 0);
    shoulderSpike.rotation.z = -s * 0.45;
    g.add(shoulderSpike);
  }
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.45, 20),
    new THREE.MeshBasicMaterial({
      color: 0xff5a14,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    })
  );
  halo.rotation.x = -Math.PI / 2;
  halo.position.y = 0.08;
  g.add(halo);
  return g;
}
