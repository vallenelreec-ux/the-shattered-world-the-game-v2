import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FikitAnimator, loadFikitClips } from '../anim/fikitAnim';

interface ClassModelPreviewProps {
  modelUrl: string;
  weaponNode?: string;
  className?: string;
}

/** Small, static preview of the exact class model used in the game. */
export const ClassModelPreview: React.FC<ClassModelPreviewProps> = ({
  modelUrl,
  weaponNode,
  className = '',
}) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let active = true;
    let model: THREE.Object3D | null = null;
    let animator: FikitAnimator | null = null;
    let renderer: THREE.WebGLRenderer;
    setFailed(false);

    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    } catch {
      setFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    const cameraTarget = new THREE.Vector3(0.35, 0.25, 0);
    camera.position.set(cameraTarget.x, cameraTarget.y, 4.7);
    camera.lookAt(cameraTarget);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xe8f2ff, 0x26384b, 1.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.3);
    key.position.set(2.5, 4, 4);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0x8bc9ff, 1.1);
    fill.position.set(-3, 1, -2);
    scene.add(fill);

    const resize = () => {
      if (!active) return;
      const width = Math.max(host.clientWidth, 1);
      const height = Math.max(host.clientHeight, 1);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.position.set(cameraTarget.x, cameraTarget.y, 4.7);
      camera.lookAt(cameraTarget);
      camera.updateProjectionMatrix();
      renderer.render(scene, camera);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    resize();

    new GLTFLoader().load(
      modelUrl,
      (gltf) => {
        if (!active) {
          disposeModel(gltf.scene);
          return;
        }

        model = gltf.scene;
        if (weaponNode) {
          const weapon = model.getObjectByName(weaponNode);
          if (weapon) weapon.visible = true;
        }
        model.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (mesh.isMesh) {
            mesh.castShadow = false;
            mesh.receiveShadow = false;
          }
        });
        scene.add(model);
        renderer.render(scene, camera);

        // The skinned characters need their idle clip to show a full pose;
        // their unanimated bind pose can collapse into a thin shape.
        void loadFikitClips().then((clips) => {
          if (!active || !model) return;
          animator = new FikitAnimator(model, clips);
          if (animator.has('Idle')) {
            animator.play('Idle', { loop: true, fadeMs: 0 });
            animator.update(1 / 30);
          }
          renderer.render(scene, camera);
        }).catch(() => {});
      },
      undefined,
      () => {
        if (active) setFailed(true);
      }
    );

    return () => {
      active = false;
      observer.disconnect();
      animator?.dispose();
      if (model) {
        scene.remove(model);
        disposeModel(model);
      }
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [modelUrl, weaponNode]);

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <div ref={hostRef} className="absolute inset-0" />
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center text-3xl" aria-hidden="true">
          {modelUrl.includes('mage') ? '🔮' : modelUrl.includes('assassin') ? '🗡️' : '🛡️'}
        </div>
      )}
    </div>
  );
};

function disposeModel(model: THREE.Object3D): void {
  model.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) value.dispose();
      });
      material.dispose();
    });
  });
}
