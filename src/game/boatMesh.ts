import * as THREE from 'three';
import type { IslandBoatDock } from '../world/islandRegistry';

export interface TravelBoatVisual {
  root: THREE.Group;
  boatGroup: THREE.Group;
  damagedGroup: THREE.Group;
  repairedGroup: THREE.Group;
  hitProxy: THREE.Mesh;
  baseY: number;
  setRepaired: (repaired: boolean) => void;
  update: (timeMs: number) => void;
}

function markExcluded(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    child.userData.runtimeManifestExclude = true;
  });
}

/**
 * Builds a composite 3D wooden pier + coastal travel boat group grounded at the
 * island shoreline. Never invokes the deterministic world RNG and excludes all
 * meshes from the Island 1 v1 preservation manifest.
 */
export function createTravelBoatVisual(
  dock: IslandBoatDock,
  initiallyRepaired: boolean
): TravelBoatVisual {
  const root = new THREE.Group();
  root.name = 'travel-boat-dock';

  const yaw = Math.atan2(dock.seaDirX, dock.seaDirZ);

  // ── Wooden Pier (Anchored on sand/water boundary) ──
  const pierGroup = new THREE.Group();
  pierGroup.position.set(dock.pierX, 0, dock.pierZ);
  pierGroup.rotation.y = yaw;

  const woodDarkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4528,
    roughness: 0.88,
    flatShading: true,
  });
  const woodPlankMat = new THREE.MeshStandardMaterial({
    color: 0x9b6d42,
    roughness: 0.82,
    flatShading: true,
  });
  const cedarTrimMat = new THREE.MeshStandardMaterial({
    color: 0xb8844c,
    roughness: 0.72,
    flatShading: true,
  });
  const ropeMat = new THREE.MeshStandardMaterial({
    color: 0xd4b679,
    roughness: 0.92,
  });
  const sailMat = new THREE.MeshStandardMaterial({
    color: 0xf4ebd7,
    roughness: 0.75,
    side: THREE.DoubleSide,
  });
  const sailAccentMat = new THREE.MeshStandardMaterial({
    color: 0xd48b28,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0x454a54,
    metalness: 0.65,
    roughness: 0.35,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd269,
    emissive: 0xff9b28,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const charredMat = new THREE.MeshStandardMaterial({
    color: 0x3b2d26,
    roughness: 0.95,
    flatShading: true,
  });

  // Pier support pilings
  const postGeo = new THREE.CylinderGeometry(0.14, 0.16, 1.5, 7);
  for (const px of [-0.95, 0.95]) {
    for (const pz of [-1.2, 0.4, 2.0]) {
      const post = new THREE.Mesh(postGeo, woodDarkMat);
      post.position.set(px, 0.1, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      pierGroup.add(post);
    }
  }
  // Pier planks extending outward toward boat
  const beamGeo = new THREE.BoxGeometry(0.16, 0.14, 3.8);
  for (const bx of [-0.85, 0.85]) {
    const beam = new THREE.Mesh(beamGeo, woodDarkMat);
    beam.position.set(bx, 0.25, 0.45);
    pierGroup.add(beam);
  }
  const plankGeo = new THREE.BoxGeometry(2.15, 0.08, 0.36);
  for (let i = 0; i < 8; i++) {
    const plank = new THREE.Mesh(plankGeo, woodPlankMat);
    plank.position.set(0, 0.34, -1.2 + i * 0.46);
    plank.castShadow = true;
    plank.receiveShadow = true;
    pierGroup.add(plank);
  }
  // Mooring bollards
  const bollardGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.45, 7);
  const bollard = new THREE.Mesh(bollardGeo, cedarTrimMat);
  bollard.position.set(-0.95, 0.56, 2.0);
  pierGroup.add(bollard);

  root.add(pierGroup);

  // ── Travel Boat Composite Group ──
  const boatGroup = new THREE.Group();
  const baseY = -0.18;
  boatGroup.position.set(dock.boatX, baseY, dock.boatZ);
  boatGroup.rotation.y = yaw + Math.PI / 2;

  // Shared wooden hull floor + keel
  const keel = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.22, 0.4), woodDarkMat);
  keel.position.set(0, 0.02, 0);
  keel.castShadow = true;
  boatGroup.add(keel);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.14, 1.35), woodPlankMat);
  deck.position.set(0, 0.22, 0);
  deck.castShadow = true;
  deck.receiveShadow = true;
  boatGroup.add(deck);

  // Bow & Stern pointed wedges
  const bowGeo = new THREE.ConeGeometry(0.75, 1.05, 4);
  bowGeo.rotateZ(-Math.PI / 2);
  bowGeo.rotateX(Math.PI / 4);
  const bow = new THREE.Mesh(bowGeo, woodDarkMat);
  bow.position.set(1.82, 0.36, 0);
  bow.scale.set(1, 0.65, 1.05);
  bow.castShadow = true;
  boatGroup.add(bow);

  const stern = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 1.38), woodDarkMat);
  stern.position.set(-1.55, 0.4, 0);
  stern.castShadow = true;
  boatGroup.add(stern);

  // Side walls (port intact, starboard rebuilt in repaired state)
  const portSide = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.46, 0.14), cedarTrimMat);
  portSide.position.set(0.05, 0.42, -0.68);
  portSide.castShadow = true;
  boatGroup.add(portSide);

  // Bench seats
  for (const sx of [-0.7, 0.45]) {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 1.24), cedarTrimMat);
    bench.position.set(sx, 0.44, 0);
    boatGroup.add(bench);
  }

  // ── Damaged Sub-Group (Broken starboard side, snapped mast, crooked planks) ──
  const damagedGroup = new THREE.Group();
  const brokenMast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.1, 1.15, 7),
    charredMat
  );
  brokenMast.position.set(0.15, 0.78, 0);
  brokenMast.rotation.z = -0.32;
  damagedGroup.add(brokenMast);

  const splinter1 = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 0.36, 0.13),
    charredMat
  );
  splinter1.position.set(-0.65, 0.36, 0.68);
  splinter1.rotation.z = 0.08;
  damagedGroup.add(splinter1);

  const splinter2 = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.16, 0.2),
    woodPlankMat
  );
  splinter2.position.set(0.55, 0.28, 0.38);
  splinter2.rotation.y = 0.42;
  damagedGroup.add(splinter2);
  boatGroup.add(damagedGroup);

  // ── Repaired Sub-Group (Full starboard gunwale, tall mast, billowing sail, oars, lantern) ──
  const repairedGroup = new THREE.Group();
  const starboardSide = new THREE.Mesh(
    new THREE.BoxGeometry(3.0, 0.46, 0.14),
    cedarTrimMat
  );
  starboardSide.position.set(0.05, 0.42, 0.68);
  starboardSide.castShadow = true;
  repairedGroup.add(starboardSide);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.1, 2.85, 8),
    woodDarkMat
  );
  mast.position.set(0.15, 1.65, 0);
  mast.castShadow = true;
  repairedGroup.add(mast);

  const yardarm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.045, 0.045, 1.75, 6),
    cedarTrimMat
  );
  yardarm.rotation.x = Math.PI / 2;
  yardarm.position.set(0.2, 2.55, 0);
  repairedGroup.add(yardarm);

  const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.65, 6, 4), sailMat);
  sail.rotation.y = Math.PI / 2;
  sail.position.set(0.32, 1.85, 0);
  sail.castShadow = true;
  repairedGroup.add(sail);

  const sailStripe = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 0.32), sailAccentMat);
  sailStripe.rotation.y = Math.PI / 2;
  sailStripe.position.set(0.34, 1.85, 0);
  repairedGroup.add(sailStripe);

  // Hanging amber bow lantern
  const lanternPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6),
    metalMat
  );
  lanternPost.position.set(1.62, 0.85, 0);
  repairedGroup.add(lanternPost);
  const lanternOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), lanternMat);
  lanternOrb.position.set(1.62, 1.18, 0);
  repairedGroup.add(lanternOrb);

  // Mooring rope connecting bow to pier bollard
  const ropeRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.035, 6, 12), ropeMat);
  ropeRing.rotation.x = Math.PI / 2;
  ropeRing.position.set(-1.3, 0.65, -0.35);
  repairedGroup.add(ropeRing);

  boatGroup.add(repairedGroup);

  // Large invisible click proxy covering both pier tip and boat for easy raycast interaction
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 3.4, 3.8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitProxy.position.set(0, 1.1, 0);
  boatGroup.add(hitProxy);

  root.add(boatGroup);
  markExcluded(root);

  let isRepaired = initiallyRepaired;
  const applyState = (repaired: boolean) => {
    isRepaired = repaired;
    damagedGroup.visible = !repaired;
    repairedGroup.visible = repaired;
    boatGroup.rotation.z = repaired ? 0 : 0.13;
    boatGroup.position.y = repaired ? baseY : baseY - 0.1;
  };
  applyState(initiallyRepaired);

  return {
    root,
    boatGroup,
    damagedGroup,
    repairedGroup,
    hitProxy,
    baseY,
    setRepaired: applyState,
    update: (timeMs: number) => {
      if (isRepaired) {
        boatGroup.position.y = baseY + Math.sin(timeMs * 0.0022) * 0.07;
        boatGroup.rotation.x = Math.sin(timeMs * 0.0017) * 0.025;
      } else {
        boatGroup.position.y = baseY - 0.1 + Math.sin(timeMs * 0.0014) * 0.02;
      }
    },
  };
}
