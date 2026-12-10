import * as THREE from 'three';
import { VOLCANO } from './data';

export type MergePart = [
  THREE.BufferGeometry,
  number,
  number?,
  number?,
  number?,
  number?,
  number?,
];

export function makeBlob(r: number, bump = 0.22): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(r, 1).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    const k = 1 + Math.sin(x * 7.1 + y * 13.3 + z * 5.7) * bump;
    p.setXYZ(i, x * k, y * k * 0.88, z * k);
  }
  return g;
}

export function makeBlade(
  len: number,
  wide: number,
  rise: number,
  droop: number,
  yaw: number,
  n = 4,
  both = true
): THREE.BufferGeometry {
  const pt = (u: number, s: number): [number, number, number] => [
    len * u,
    rise * Math.sin(u * Math.PI * 0.75) - droop * u * u,
    s * wide * Math.sin(Math.PI * Math.min(0.92, u * 0.8 + 0.12)),
  ];
  const pos: number[] = [];
  const tri = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number]
  ) => {
    pos.push(...a, ...b, ...c);
    if (both) pos.push(...a, ...c, ...b);
  };
  for (let i = 0; i < n; i++) {
    const a = i / n;
    const b = (i + 1) / n;
    tri(pt(a, -1), pt(b, -1), pt(b, 1));
    tri(pt(a, -1), pt(b, 1), pt(a, 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.rotateY(yaw);
  return g;
}

export function mergeParts(rand: () => number, parts: MergePart[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  for (const [geo, color, x = 0, y = 0, z = 0, rx = 0, rz = 0] of parts) {
    const g = (geo.index ? geo.toNonIndexed() : geo.clone());
    g.applyMatrix4(
      new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(rx, 0, rz))
        .setPosition(x, y, z)
    );
    const p = g.attributes.position;
    const c = new THREE.Color(color);
    for (let i = 0; i < p.count; i += 3) {
      const k = 0.9 + rand() * 0.2;
      for (let j = i; j < i + 3; j++) {
        pos.push(p.getX(j), p.getY(j), p.getZ(j));
        col.push(c.r * k, c.g * k, c.b * k);
      }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeVertexNormals();
  return out;
}

export function makeLowMat(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.95,
  });
}

export const makeCyl = (a: number, b: number, h: number, n = 6) =>
  new THREE.CylinderGeometry(a, b, h, n);
export const makeCone = (r: number, h: number, n = 7) => new THREE.ConeGeometry(r, h, n);
export const makeIco = (r: number) => new THREE.IcosahedronGeometry(r, 0);
export const makeBox = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

export function makeLeafyTree(
  rand: () => number,
  dark: number,
  mid: number,
  light: number
): THREE.BufferGeometry {
      const parts: MergePart[] = [
        [makeCyl(0.2, 0.34, 2.3, 8), 0x7a5232, 0, 1.15],
        [makeCyl(0.08, 0.14, 1.2, 6), 0x6b4529, 0.45, 2.1, 0, 0, -0.8],
        [makeCyl(0.07, 0.12, 1, 6), 0x6b4529, -0.38, 2, 0.15, 0.25, 0.85],
      ];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        parts.push([
          makeCone(0.13, 0.7, 5),
          0x6b4529,
          Math.cos(a) * 0.34,
          0.16,
          Math.sin(a) * 0.34,
          Math.sin(a) * 1.25,
          -Math.cos(a) * 1.25,
        ]);
      }
      parts.push(
        [makeBlob(1.15), mid, 0, 2.95, 0],
        [makeBlob(0.82), dark, 0.95, 2.55, 0.25],
        [makeBlob(0.8), dark, -0.9, 2.6, -0.2],
        [makeBlob(0.75), dark, 0.1, 2.5, -0.9],
        [makeBlob(0.72), mid, -0.15, 2.55, 0.92],
        [makeBlob(0.78), light, 0.45, 3.55, 0.3],
        [makeBlob(0.72), mid, -0.55, 3.45, -0.25],
        [makeBlob(0.62), light, 0, 4.05, 0]
      );
      for (let i = 0; i < 34; i++) {
        const a = i * 2.4;
        const h = 2.4 + (i % 9) * 0.2;
        const r = 1.45 - Math.abs(h - 3) * 0.45;
        parts.push([
          makeBlade(0.42, 0.14, 0.08, 0.12, a),
          i % 3 ? light : mid,
          Math.cos(a) * r,
          h,
          -Math.sin(a) * r,
        ]);
      }
      return mergeParts(rand, parts);
}

export function makePine(rand: () => number): THREE.BufferGeometry {
      const parts: MergePart[] = [[makeCyl(0.17, 0.32, 2, 8), 0x6b4529, 0, 1]];
      [
        [1.5, 1.15],
        [1.32, 1.8],
        [1.12, 2.45],
        [0.9, 3.05],
        [0.68, 3.6],
        [0.44, 4.1],
      ].forEach(([r, y], i) => {
        parts.push([
          makeCone(r * 0.86, 0.95, 10),
          i % 2 ? 0x2d7745 : 0x24663c,
          0,
          y + 0.15,
        ]);
        const n = 11;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + i * 0.5;
          parts.push([
            makeBlade(r * 0.75, 0.17, 0.05, 0.36, a),
            k % 2 ? 0x38894c : 0x2b7040,
            Math.cos(a) * r * 0.52,
            y,
            -Math.sin(a) * r * 0.52,
          ]);
        }
      });
      parts.push([makeCone(0.2, 0.8, 7), 0x45985a, 0, 4.65]);
      return mergeParts(rand, parts);
    }

export function makeBurnt(rand: () => number): THREE.BufferGeometry {
    const parts: MergePart[] = [
      [makeCyl(0.16, 0.36, 1.6, 7), 0x2a2320, 0, 0.8],
      [makeCyl(0.11, 0.17, 1.5, 7), 0x231e1c, 0.1, 2.2, 0, 0, -0.14],
      [makeCyl(0.02, 0.1, 0.9, 6), 0x1c1817, 0.12, 3.3, 0.05, 0.1, 0.1],
      [makeCyl(0.05, 0.12, 1.4), 0x211c1a, 0.55, 2.2, 0, 0, -0.9],
      [makeCyl(0.02, 0.06, 0.7), 0x191615, 1.15, 2.85, 0, 0, -0.35],
      [makeCyl(0.04, 0.1, 1.1), 0x2f2724, -0.4, 1.9, 0.1, 0, 0.95],
      [makeCyl(0.015, 0.05, 0.6), 0x1c1817, -0.85, 2.4, 0.2, 0.2, 0.3],
      [makeCyl(0.03, 0.08, 0.9), 0x1c1817, 0.05, 2.9, -0.3, -0.7, 0],
      [makeCone(0.14, 0.7, 5), 0x2a2320, 0.35, 0.15, 0, 0, -1.3],
      [makeCone(0.14, 0.7, 5), 0x2a2320, -0.25, 0.15, 0.28, 1.3, 0.9],
      [makeIco(0.07), 0xff7a1f, 0.17, 1.1, 0.2],
      [makeIco(0.05), 0xff9a2f, -0.05, 2.1, 0.17],
    ];
    return mergeParts(rand, parts);
}

export function makePalm(rand: () => number): THREE.BufferGeometry {
      const parts: MergePart[] = [];
      const bend = (u: number) => u * u * 0.7;
      for (let i = 0; i < 9; i++) {
        const u = i / 9;
        parts.push([
          makeCyl(0.15 - u * 0.05, 0.22 - u * 0.07, 0.5, 8),
          i % 2 ? 0x9a7043 : 0x84603a,
          bend(u),
          0.24 + i * 0.46,
          0,
          0,
          -u * 0.32,
        ]);
      }
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        parts.push([
          makeBlade(2.3, 0.42, 0.75, 1.15, a),
          i % 2 ? 0x3f9a3f : 0x56ad45,
          0.7,
          4.2,
          0,
        ]);
      }
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26;
        parts.push([makeBlade(1.3, 0.25, 0.8, 0.3, a), 0x6cbc4e, 0.7, 4.25, 0]);
      }
      for (const [x, z] of [
        [0.9, 0.1],
        [0.55, 0.2],
        [0.65, -0.2],
      ]) {
        parts.push([makeBlob(0.2, 0.05), 0x6d4a2a, x, 4.02, z]);
      }
      return mergeParts(rand, parts);
    }

export function makeCedar(rand: () => number): THREE.BufferGeometry {
      const parts: MergePart[] = [
        [makeCyl(0.18, 0.42, 3.3, 8), 0x6b4a2f, 0, 1.65],
        [makeCyl(0.26, 0.34, 0.5, 8), 0x5b3d27, 0, 0.25],
      ];
      const layers: [number, number][] = [
        [1.7, 2.15],
        [1.45, 2.8],
        [1.12, 3.4],
        [0.78, 3.95],
      ];
      layers.forEach(([r, y], i) => {
        parts.push([makeCone(r, 1.05, 11), i % 2 ? 0x2f6b52 : 0x397a5e, 0, y]);
        const n = 9;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + i * 0.6;
          parts.push([
            makeBlade(r * 0.95, 0.2, 0.28, 0.62, a),
            k % 2 ? 0x3d8566 : 0x34755a,
            0,
            y - 0.1,
          ]);
        }
      });
      parts.push([makeCone(0.34, 1, 8), 0x50987a, 0, 4.5]);
      parts.push([makeIco(0.12), 0x7fc4a0, 0, 5]);
      return mergeParts(rand, parts);
    }

export function makeAvallon(rand: () => number): THREE.BufferGeometry {
      const parts: MergePart[] = [
        [makeCyl(0.2, 0.46, 2.9, 8), 0xcfb887, 0, 1.45],
        [makeCyl(0.34, 0.5, 0.5, 8), 0xb89a6a, 0, 0.25],
      ];
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        parts.push([
          makeBlob(0.18, 0.1),
          0xc4a878,
          Math.cos(a) * 0.32,
          0.14,
          Math.sin(a) * 0.32,
        ]);
      }
      parts.push(
        [makeBlob(1.35), 0xffe9a6, 0, 3.55, 0],
        [makeBlob(0.9), 0xffd45e, 0.95, 3.15, 0.3],
        [makeBlob(0.86), 0xffd45e, -0.9, 3.2, -0.25],
        [makeBlob(0.8), 0xfff3c8, 0.1, 3.1, -0.95],
        [makeBlob(0.78), 0x9fe8ff, -0.15, 3.15, 0.95],
        [makeBlob(0.72), 0xfffbe0, 0.4, 4.2, 0.3],
        [makeBlob(0.66), 0xffe9a6, -0.5, 4.15, -0.2],
        [makeBlob(0.5), 0xffffff, 0, 4.75, 0]
      );
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2 + 0.3;
        parts.push([
          makeBlade(1.7, 0.24, 1.15, 0.3, a),
          i % 3 ? 0xffe9a6 : 0x9fe8ff,
          0,
          3.4 + (i % 4) * 0.18,
        ]);
      }
      for (let i = 0; i < 12; i++) {
        const a = i * 2.399;
        const r = 1.4 + (i % 4) * 0.22;
        parts.push([
          makeIco(0.1 + (i % 3) * 0.03),
          i % 2 ? 0xfff3c8 : 0x8fdcff,
          Math.cos(a) * r,
          3.5 + (i % 5) * 0.38,
          Math.sin(a) * r,
        ]);
      }
      return mergeParts(rand, parts);
    }

export function makeStump(rand: () => number): THREE.BufferGeometry {
    const parts: MergePart[] = [
      [makeCyl(0.3, 0.38, 0.4), 0x7a5232, 0, 0.2],
      [makeCyl(0.27, 0.27, 0.04), 0xd2a76b, 0, 0.42],
    ];
    return mergeParts(rand, parts);
}

export interface GroundMeshInputs {
  scene: THREE.Scene;
  rand: () => number;
  isSand: (x: number, z: number) => boolean;
  regionOf: (x: number, z: number) => string;
  onPath: (x: number, z: number, w?: number) => boolean;
  inYard: (x: number, z: number, m?: number) => boolean;
  edge: (a: number) => number;
}

export function makeGroundMesh(inputs: GroundMeshInputs): void {
  const { scene, rand } = inputs;
  const groundColor = (x: number, z: number) => {
      if (inputs.isSand(x, z)) return inputs.regionOf(x, z) === 'volcano' ? 0x8a7a68 : 0xe4cf94;
      if (inputs.onPath(x, z)) return 0xb8945f;
      const r = inputs.regionOf(x, z);
      if (r === 'volcano')
        return Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < 17
          ? 0x463c3a
          : rand() > 0.5
          ? 0x655a52
          : 0x5d524b;
      if (r === 'plains') return rand() > 0.5 ? 0xa9bd4e : 0x9fb347;
      if (r === 'farm') return inputs.inYard(x, z) ? 0x86b350 : 0x74a847;
      return rand() > 0.5 ? 0x6fae45 : 0x66a33f;
    };
  {
      const N = 220;
      const rings = [0];
      const pos: number[] = [];
      const col: number[] = [];
      for (let i = 1; i <= 42; i++) rings.push(i / 42);
      rings.push(1.06);
      const point = (r: number, i: number): [number, number, number] => {
        const a = (i / N) * Math.PI * 2;
        const d = inputs.edge(a) * r;
        return [
          Math.cos(a) * d,
          r > 1 ? -1.4 : r === 1 ? -0.15 : 0,
          Math.sin(a) * d,
        ];
      };
      const tri = (
        a: [number, number, number],
        b: [number, number, number],
        c: [number, number, number]
      ) => {
        const x = (a[0] + b[0] + c[0]) / 3;
        const z = (a[2] + b[2] + c[2]) / 3;
        const color = new THREE.Color(
          Math.min(a[1], b[1], c[1]) < -1 ? 0xbfa877 : groundColor(x, z)
        ).multiplyScalar(0.95 + rand() * 0.08);
        for (const p of [a, b, c]) {
          pos.push(...p);
          col.push(color.r, color.g, color.b);
        }
      };
      for (let k = 0; k < rings.length - 1; k++) {
        for (let i = 0; i < N; i++) {
          const a = point(rings[k], i);
          const b = point(rings[k], i + 1);
          const c = point(rings[k + 1], i + 1);
          const d = point(rings[k + 1], i);
          tri(a, c, d);
          if (k) tri(a, b, c);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.computeVertexNormals();
      const mat = makeLowMat();
      mat.side = THREE.DoubleSide;
      const m = new THREE.Mesh(g, mat);
      m.receiveShadow = true;
      scene.add(m);
    }
}
