import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FikitAnimator, loadFikitClips } from '../src/anim/fikitAnim';
import { CLASSES } from '../src/gameplay/classes';
import type { ClassDef } from '../src/gameplay/classes';

/**
 * Development lab for the class models and the local clip set.
 * It is not part of the game build: open /lab/ while the dev server runs.
 */

const canvas = document.getElementById('c') as HTMLCanvasElement;
const cardsHost = document.getElementById('cards') as HTMLDivElement;
const clipHost = document.getElementById('clipList') as HTMLDivElement;
const hud = document.getElementById('hud') as HTMLDivElement;
const loading = document.getElementById('loading') as HTMLDivElement;

const LOCOMOTION = new Set(['Idle', 'Walk', 'Run', 'Jog', 'Sprint']);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1720');
scene.fog = new THREE.Fog('#0d1720', 7, 16);

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
camera.position.set(2.1, 1.6, 2.9);

const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.95, 0);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 1.4;
controls.maxDistance = 7;
controls.maxPolarAngle = Math.PI * 0.52;

scene.add(new THREE.HemisphereLight('#9fc4d8', '#1a2530', 1.15));

const key = new THREE.DirectionalLight('#ffe6b8', 2.4);
key.position.set(3.2, 5, 2.4);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 14;
key.shadow.camera.left = -3;
key.shadow.camera.right = 3;
key.shadow.camera.top = 3;
key.shadow.camera.bottom = -3;
key.shadow.bias = -0.0006;
scene.add(key);

const rim = new THREE.DirectionalLight('#6ea8ff', 0.9);
rim.position.set(-3, 2.6, -2.4);
scene.add(rim);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(6, 64),
  new THREE.MeshStandardMaterial({ color: '#16242f', roughness: 0.95, metalness: 0 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(10, 20, '#2c4a58', '#1d333e');
grid.position.y = 0.002;
scene.add(grid);

const loader = new GLTFLoader();
let clips: Awaited<ReturnType<typeof loadFikitClips>> | null = null;
let model: THREE.Object3D | null = null;
let animator: FikitAnimator | null = null;
let current: ClassDef | null = null;
let boneCount = 0;

function applySize(): void {
  const host = canvas.parentElement as HTMLElement;
  const width = Math.max(1, host.clientWidth);
  const height = Math.max(1, host.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function buildCards(): void {
  cardsHost.replaceChildren();
  for (const def of CLASSES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card';
    button.style.setProperty('--accent', def.accent);
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = `
      <span class="icon">${def.icon}</span>
      <span>
        <span class="name">${def.name}</span>
        <span class="tag">${def.tagline}</span>
        <span class="stats">
          <span>HP <b>${def.stats.maxHp}</b></span>
          <span>ATK <b>${def.stats.attack}</b></span>
          <span>DEF <b>${def.stats.defense}</b></span>
          <span>SPD <b>${def.stats.speed}×</b></span>
        </span>
      </span>`;
    button.addEventListener('click', () => {
      void selectClass(def);
    });
    cardsHost.append(button);
  }
}

function markActiveCard(id: string): void {
  const buttons = cardsHost.querySelectorAll('button.card');
  buttons.forEach((button, index) => {
    button.setAttribute('aria-pressed', String(CLASSES[index].id === id));
  });
}

function buildClipButtons(): void {
  if (!clips) return;
  clipHost.replaceChildren();
  for (const name of Object.keys(clips)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'clip';
    button.textContent = name;
    button.dataset.clip = name;
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => playClip(name));
    clipHost.append(button);
  }
}

function markActiveClip(name: string | null): void {
  clipHost.querySelectorAll<HTMLButtonElement>('button.clip').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.clip === name));
  });
}

function playClip(name: string): void {
  if (!animator) return;
  if (LOCOMOTION.has(name)) {
    animator.play(name, { loop: true, fadeMs: 180 });
  } else {
    animator.play(name, { loop: false, fadeMs: 120 });
  }
  markActiveClip(name);
  updateHud();
}

function playIdle(): void {
  if (!animator || !current) return;
  animator.play(current.clips.idle, { loop: true, fadeMs: 200 });
  markActiveClip(current.clips.idle);
  updateHud();
}

function updateHud(): void {
  if (!current) return;
  hud.textContent = [
    `الفئة: ${current.name}`,
    `الآن: ${animator?.playing ?? '—'}`,
    `العظام: ${boneCount} · clips: ${clips ? Object.keys(clips).length : 0}`,
    `الموديل: ${current.modelUrl.split('/').pop()}`,
  ].join('\n');
}

async function selectClass(def: ClassDef): Promise<void> {
  markActiveCard(def.id);
  if (!clips) return;
  current = def;
  loading.style.display = 'grid';
  loading.textContent = `جارٍ تحميل ${def.name}…`;

  try {
    const gltf = await loader.loadAsync(def.modelUrl);
    if (model) {
      scene.remove(model);
      animator?.dispose();
      model.traverse((object) => {
        const mesh = object as THREE.Mesh;
        if (mesh.isMesh) mesh.geometry.dispose();
      });
      model = null;
      animator = null;
    }

    const root = gltf.scene;
    boneCount = 0;
    root.traverse((object) => {
      if ((object as THREE.Bone).isBone) boneCount += 1;
      const mesh = object as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
    });
    root.scale.setScalar(def.scale);

    // Feet on the ground and centred on the pedestal.
    const box = new THREE.Box3().setFromObject(root);
    root.position.x -= (box.min.x + box.max.x) / 2;
    root.position.z -= (box.min.z + box.max.z) / 2;
    root.position.y -= box.min.y;

    scene.add(root);
    model = root;

    animator = new FikitAnimator(root, clips);
    animator.onFinished = (name) => {
      if (!LOCOMOTION.has(name)) playIdle();
    };
    animator.play(def.clips.idle, { loop: true, fadeMs: 0 });

    markActiveClip(def.clips.idle);
    loading.style.display = 'none';
    updateHud();
  } catch (error) {
    console.error('[lab] failed to load class', def.id, error);
    loading.textContent = `فشل تحميل ${def.name} — شوف console`;
  }
}

let last = performance.now();
function frame(now: number): void {
  const delta = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  animator?.update(delta);
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

async function boot(): Promise<void> {
  applySize();
  new ResizeObserver(applySize).observe(canvas.parentElement as HTMLElement);
  buildCards();
  requestAnimationFrame(frame);

  try {
    clips = await loadFikitClips();
    buildClipButtons();
    loading.style.display = 'none';
    await selectClass(CLASSES[0]);
  } catch (error) {
    console.error('[lab] failed to load clips', error);
    loading.textContent = 'فشل تحميل combat.json — شوف console';
  }
}

void boot();

// Development handle used by the browser checks; harmless outside the lab.
(window as unknown as { __lab?: unknown }).__lab = {
  THREE,
  get scene() { return scene; },
  get model() { return model; },
  get animator() { return animator; },
  get clips() { return clips; },
  get current() { return current; },
};
