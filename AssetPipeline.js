import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

export class AssetPipeline {
  constructor() {
    this.loader = new GLTFLoader();
    this.draco = new DRACOLoader();
    this.draco.setDecoderPath("./draco/");
    this.loader.setDRACOLoader(this.draco);
    this.cache = new Map();
    this.loadedNames = [];
  }

  async preloadCoreModels() {
    await this.loadGLB("starter-car", "./models/starter-car.glb", { targetLengthZ: 4.25 });
  }

  async loadGLB(key, url, { targetLengthZ = null } = {}) {
    if (this.cache.has(key)) return this.cache.get(key);
    try {
      const gltf = await this.loader.loadAsync(url);
      const root = gltf.scene;

      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
        }
      });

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
      console.warn(`[AssetPipeline] Fallback for ${url}:`, err);
      return null;
    }
  }

  instantiateCar(paintHex = "#0284c7", shadowTex = null) {
    const cached = this.cache.get("starter-car");
    let carGroup;

    if (cached) {
      carGroup = cached.clone(true);
      const wheels = [];
      carGroup.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          const mName = obj.material?.name || "";
          if (mName === "CarPaint" || obj.name === "CarBodyPaint") {
            // Upgrade to Automotive Clearcoat Physical Material for real glossy reflections!
            obj.material = new THREE.MeshPhysicalMaterial({
              color: new THREE.Color(paintHex),
              metalness: 0.62,
              roughness: 0.22,
              clearcoat: 1.0,
              clearcoatRoughness: 0.10,
              envMapIntensity: 2.2,
            });
          } else if (mName === "TintedGlass" || obj.name === "CarGlass") {
            obj.material = new THREE.MeshPhysicalMaterial({
              color: new THREE.Color("#0b1929"),
              metalness: 0.15,
              roughness: 0.04,
              clearcoat: 1.0,
              clearcoatRoughness: 0.04,
              envMapIntensity: 2.6,
            });
          } else if (mName === "Chrome" || mName === "SilverAlloy") {
            obj.material = obj.material.clone();
            obj.material.envMapIntensity = 2.4;
          } else if (obj.material) {
            obj.material = obj.material.clone();
          }
          if (obj.name.startsWith("Wheel_")) {
            wheels.push(obj);
          }
        }
      });

      // Soft Contact AO Shadow underneath the car so it always sits heavily grounded!
      if (shadowTex) {
        const aoMat = new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
        });
        const aoPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 5.0), aoMat);
        aoPlane.rotation.x = -Math.PI / 2;
        aoPlane.position.y = 0.025;
        carGroup.add(aoPlane);
      }

      carGroup.userData.wheels = wheels;
      carGroup.userData.source = "glb";
      return carGroup;
    }

    // Fallback
    carGroup = new THREE.Group();
    const paintMat = new THREE.MeshPhysicalMaterial({ color: paintHex, metalness: 0.65, roughness: 0.22, clearcoat: 1.0, envMapIntensity: 2.0 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.56, 4.1), paintMat);
    body.position.y = 0.62; body.castShadow = true; body.receiveShadow = true;
    carGroup.add(body);
    carGroup.userData.wheels = [];
    return carGroup;
  }
}
