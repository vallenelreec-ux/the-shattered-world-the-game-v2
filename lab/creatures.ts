import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FikitAnimator, loadFikitClips } from '../src/anim/fikitAnim';

/**
 * Development lab for the new creature meshes.
 * Minotaur: same 22-bone humanoid rig, driven by the shared combat clips.
 * Ibex: quadruped with its own baked Idle/Walk/Run.
 */

interface Species {
  id: 'minotaur' | 'ibex';
  label: string;
  url: string;
  humanoid: boolean;
}

const SPECIES: Species[] = [
  {
    id: 'minotaur',
    label: '🐂 المينوتور',
    url: '/assets/creatures/minotaur-base.glb',
    humanoid: true,
  },
  {
    id: 'ibex',
    label: '🐐 الوعل',
    url: '/assets/creatures/alpine-ibex-base.glb',
    humanoid: false,
  },
];

const LOCOMOTION = new Set(['Idle', 'Walk', 'Run', 'Jog', 'Sprint']);

const canvas = document.getElementById('c') as HTMLCanvasElement;
const speciesHost = document.getElementById('species') as HTMLDivElement;
const clipHost = document.getElementById('clipList') as HTMLDivElement;
const infoHost = document.getElementById('info') as HTMLDivElement;
const hud = document.getElementById('hud') as HTMLDivElement;
const loading = document.getElementById('loading') as HTMLDivElement;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0d1720');
scene.fog = new THREE.Fog('#0d1720', 8, 24);

const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 1;
controls.maxDistance = 40;
controls.maxPolarAngle = Math.PI * 0.52;

scene.add(new THREE.HemisphereLight('#9fc4d8', '#1a2530', 1.15));

const key = new THREE.DirectionalLight('#ffe6b8', 2.4);
key.position.set(4, 7, 4);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
key.shadow.camera.near = 0.5;
key.shadow.camera.far = 30;
key.shadow.camera.left = -7;
key.shadow.camera.right = 7;
key.shadow.camera.top = 7;
key.shadow.camera.bottom = -7;
key.shadow.bias = -0.0006;
scene.add(key);

const rim = new THREE.DirectionalLight('#6ea8ff', 0.9);
rim.position.set(-4, 3, -4);
scene.add(rim);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(20, 64),
  new THREE.MeshStandardMaterial({ color: '#16242f', roughness: 0.95 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const grid = new THREE.GridHelper(40, 40, '#2c4a58', '#1d333e');
grid.position.y = 0.002;
scene.add(grid);

const loader = new GLTFLoader();
let combatClips: Awaited<ReturnType<typeof loadFikitClips>> | null = null;

interface Loaded {
  root: THREE.Object3D;
  bones: number;
  triangles: number;
  clips: string[];
  animator?: FikitAnimator;
  mixer?: THREE.AnimationMixer;
  actions?: Map<string, THREE.AnimationAction>;
  current?: string | null;
  axe?: THREE.Object3D | null;
}

const loaded = new Map<string, Loaded>();
let activeId: Species['id'] | null = null;
let active: Loaded | null = null;
let activeSpecies: Species | null = null;
let axeVisible = true;

function applySize(): void {
  const host = canvas.parentElement as HTMLElement;
  const width = Math.max(1, host.clientWidth);
  const height = Math.max(1, host.clientHeight);
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function triCount(root: THREE.Object3D): number {
  let tris = 0;
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    if (!mesh.isMesh) return;
    const index = mesh.geometry.getIndex();
    const count = index ? index.count : mesh.geometry.getAttribute('position').count;
    tris += count / 3;
  });
  return Math.round(tris);
}

function buildSpeciesButtons(): void {
  speciesHost.replaceChildren();
  for (const species of SPECIES) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'species';
    button.textContent = species.label;
    button.setAttribute('aria-pressed', 'false');
    button.dataset.id = species.id;
    button.addEventListener('click', () => void select(species.id));
    speciesHost.append(button);
  }
}

function buildClipButtons(names: string[]): void {
  clipHost.replaceChildren();
  for (const name of names) {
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

function markClip(name: string | null): void {
  clipHost.querySelectorAll<HTMLButtonElement>('button.clip[data-clip]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.clip === name));
  });
}

function updateHud(): void {
  if (!active || !activeSpecies) return;
  hud.textContent = [
    `المخلوق: ${activeSpecies.label}`,
    `الآن: ${active.current ?? '—'}`,
    `العظام: ${active.bones} · مثلثات: ${active.triangles}`,
    `الملف: ${activeSpecies.url.split('/').pop()}`,
  ].join('\n');
}

function updateInfo(): void {
  if (!active || !activeSpecies) return;
  infoHost.replaceChildren();
  const text = document.createElement('div');
  infoHost.append(text);
  if (activeSpecies.id === 'minotaur') {
    text.innerHTML = '<b>22 عظمة</b> — نفس rig ديال الفئات، كيتحرك بـ<b>combat.json</b>.';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'clip';
    toggle.textContent = axeVisible ? 'الفأس: ظاهر' : 'الفأس: مخبّي';
    toggle.style.marginTop = '8px';
    toggle.addEventListener('click', () => {
      axeVisible = !axeVisible;
      if (active?.axe) active.axe.visible = axeVisible;
      updateInfo();
    });
    infoHost.append(toggle);
  } else {
    text.innerHTML = '<b>26 عظمة</b> رباعية — كيتحرك بـclips المدمجين فـ GLB.';
  }
}

function playClip(name: string): void {
  if (!active) return;
  if (active.animator) {
    if (LOCOMOTION.has(name)) {
      active.animator.play(name, { loop: true, fadeMs: 180 });
    } else {
      active.animator.play(name, { loop: false, fadeMs: 120 });
    }
  } else if (active.mixer && active.actions) {
    const next = active.actions.get(name);
    if (!next) return;
    next.reset();
    next.setLoop(THREE.LoopRepeat, Infinity);
    next.setEffectiveWeight(1);
    next.play();
    const current = active.current ? active.actions.get(active.current) : null;
    if (current && current !== next) next.crossFadeFrom(current, 0.2, true);
  }
  active.current = name;
  markClip(name);
  updateHud();
}

function playIdle(): void {
  playClip('Idle');
}

function frameModel(root: THREE.Object3D): void {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const span = Math.max(size.x, size.y, size.z);
  controls.target.set(center.x, center.y, center.z);
  camera.position.set(center.x + span * 0.85, center.y + span * 0.45, center.z + span * 1.6);
  camera.near = Math.max(0.05, span / 100);
  camera.far = span * 20;
  camera.updateProjectionMatrix();
  key.shadow.camera.left = -span;
  key.shadow.camera.right = span;
  key.shadow.camera.top = span;
  key.shadow.camera.bottom = -span;
  key.shadow.camera.far = span * 4;
  key.shadow.camera.updateProjectionMatrix();
}

async function loadSpecies(species: Species): Promise<Loaded> {
  const cached = loaded.get(species.id);
  if (cached) return cached;

  const gltf = await loader.loadAsync(species.url);
  const root = gltf.scene;
  let bones = 0;
  root.traverse((object) => {
    if ((object as THREE.Bone).isBone) bones += 1;
    const mesh = object as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
    }
  });

  const entry: Loaded = {
    root,
    bones,
    triangles: triCount(root),
    clips: [],
    current: null,
  };

  if (species.humanoid) {
    if (!combatClips) throw new Error('combat clips missing');
    entry.animator = new FikitAnimator(root, combatClips);
    entry.animator.onFinished = (name) => {
      if (!LOCOMOTION.has(name)) playIdle();
    };
    entry.clips = Object.keys(combatClips);
    entry.axe = root.getObjectByName('attach-righthand');
  } else {
    entry.mixer = new THREE.AnimationMixer(root);
    entry.actions = new Map();
    for (const clip of gltf.animations) {
      const action = entry.mixer.clipAction(clip);
      entry.actions.set(clip.name, action);
    }
    entry.clips = gltf.animations.map((clip) => clip.name);
  }

  loaded.set(species.id, entry);
  return entry;
}

async function select(id: Species['id']): Promise<void> {
  const species = SPECIES.find((item) => item.id === id);
  if (!species) return;
  speciesHost.querySelectorAll<HTMLButtonElement>('button.species').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.id === id));
  });

  loading.style.display = 'grid';
  loading.textContent = `جارٍ تحميل ${species.label}…`;
  try {
    const entry = await loadSpecies(species);
    if (active && active !== entry) scene.remove(active.root);
    scene.add(entry.root);
    active = entry;
    activeSpecies = species;
    activeId = id;

    if (entry.axe) entry.axe.visible = axeVisible;
    buildClipButtons(entry.clips);
    frameModel(entry.root);
    playClip('Idle');
    updateInfo();
    loading.style.display = 'none';
    updateHud();
  } catch (error) {
    console.error('[creatures] failed to load', id, error);
    loading.textContent = `فشل تحميل ${species.label} — شوف console`;
  }
}

let last = performance.now();
function frame(now: number): void {
  const delta = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  active?.animator?.update(delta);
  active?.mixer?.update(delta);
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

async function boot(): Promise<void> {
  applySize();
  new ResizeObserver(applySize).observe(canvas.parentElement as HTMLElement);
  buildSpeciesButtons();
  requestAnimationFrame(frame);

  try {
    combatClips = await loadFikitClips();
    loading.style.display = 'none';
    await select('minotaur');
  } catch (error) {
    console.error('[creatures] boot failed', error);
    loading.textContent = 'فشل التحميل — شوف console';
  }
}

void boot();

// Debug handle for browser checks.
(window as unknown as { __labCreatures?: unknown }).__labCreatures = {
  THREE,
  get scene() { return scene; },
  get active() { return active; },
  get activeId() { return activeId; },
  select,
};
