import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

/**
 * Drop-In glTF / .glb Asset Pipeline
 *
 * Put any custom .glb file into `public/models/` (for example `starter-car.glb`)
 * and this pipeline automatically:
 *   1. Loads & caches the glTF binary once offline from Workbox cache.
 *   2. Normalises scale & grounds pivot at Y = 0 in real-world metres.
 *   3. Enables castShadow / receiveShadow on every child mesh.
 *   4. Clones cleanly with per-instance metallic paint tinting (e.g., traffic cars).
 */
export class AssetPipeline {
  constructor() {
    this.loader = new GLTFLoader();
    this.draco = new DRACOLoader();
    // Self-hosted Draco path if you add Draco-compressed Sketchfab/Blender .glb models later:
    this.draco.setDecoderPath("./draco/");
    this.loader.setDRACOLoader(this.draco);
    this.cache = new Map();
    this.loadedNames = [];
  }

  async preloadCoreModels() {
    await this.loadGLB("starter-car", "./models/starter-car.glb", { targetLengthZ: 4.2 });
  }

  async loadGLB(key, url, { targetLengthZ = null } = {}) {
    if (this.cache.has(key)) return this.cache.get(key);
    try {
      const gltf = await this.loader.loadAsync(url);
      const root = gltf.scene;

      // Enable PBR shadows across every mesh inside the .glb
      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material) {
            obj.material.envMapIntensity = 1.15;
          }
        }
      });

      // Normalise bounding box to real-world metres & ground pivot cleanly on Y = 0
      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      if (targetLengthZ && size.z > 0.01) {
        const s = targetLengthZ / size.z;
        root.scale.multiplyScalar(s);
        box.setFromObject(root);
        box.getCenter(center);
      }

      root.position.set(-center.x, -box.min.y, -center.z);
      const wrapper = new THREE.Group();
      wrapper.add(root);

      this.cache.set(key, wrapper);
      if (!this.loadedNames.includes(key)) this.loadedNames.push(key);
      return wrapper;
    } catch (err) {
      console.warn(`[AssetPipeline] Could not load ${url}, using PBR fallback:`, err);
      return null;
    }
  }

  /**
   * Clones the loaded starter-car.glb (or builds a clean PBR Three.js fallback)
   * and applies a custom metallic paint colour + collects wheel nodes for spinning!
   */
  instantiateCar(paintHex = "#0284c7") {
    const cached = this.cache.get("starter-car");
    let carGroup;

    if (cached) {
      carGroup = cached.clone(true);
      const wheels = [];
      carGroup.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.material) {
            obj.material = obj.material.clone();
            if (obj.material.name === "CarPaint" || obj.name === "CarBodyPaint") {
              obj.material.color.set(paintHex);
              obj.material.metalness = 0.72;
              obj.material.roughness = 0.20;
            }
          }
          if (obj.name.startsWith("Wheel_")) {
            wheels.push(obj);
          }
        }
      });
      carGroup.userData.wheels = wheels;
      carGroup.userData.source = "glb";
      return carGroup;
    }

    // Fallback sculpted PBR Three.js car (only used if starter-car.glb is removed)
    carGroup = new THREE.Group();
    const paintMat = new THREE.MeshStandardMaterial({ color: paintHex, metalness: 0.72, roughness: 0.22 });
    const glassMat = new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.25, roughness: 0.06 });
    const tyreMat = new THREE.MeshStandardMaterial({ color: "#18181b", roughness: 0.88 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.56, 4.1), paintMat);
    body.position.y = 0.62; body.castShadow = true; body.receiveShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.54, 1.9), glassMat);
    cabin.position.set(0, 1.15, -0.2); cabin.castShadow = true;
    carGroup.add(body, cabin);

    const wheels = [];
    const wGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18);
    wGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.88, 1.25], [0.88, 1.25], [-0.88, -1.25], [0.88, -1.25]]) {
      const w = new THREE.Mesh(wGeo, tyreMat);
      w.position.set(wx, 0.34, wz); w.castShadow = true;
      carGroup.add(w);
      wheels.push(w);
    }
    carGroup.userData.wheels = wheels;
    carGroup.userData.source = "procedural";
    return carGroup;
  }
}
