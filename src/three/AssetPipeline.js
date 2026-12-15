import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import modelsManifest from "../data/modelsManifest.json";

export class AssetPipeline {
  constructor() {
    this.loader = new GLTFLoader();
    this.draco = new DRACOLoader();
    this.draco.setDecoderPath("./draco/");
    this.loader.setDRACOLoader(this.draco);
    this.manifest = modelsManifest.models || {};
    this.cache = new Map();
    this.animations = new Map();
    this.loadedNames = [];
  }

  async preloadCoreModels() {
    const entries = Object.entries(this.manifest).filter(([, cfg]) => cfg.enabled);
    await Promise.all(
      entries.map(([key, cfg]) => this.loadGLB(key, cfg.url, cfg))
    );
  }

  async loadGLB(key, url, { scaleAxis = "z", targetSize = null, rotY = 0 } = {}) {
    if (this.cache.has(key)) return this.cache.get(key);
    try {
      const gltf = await this.loader.loadAsync(url);
      const root = gltf.scene;

      if (rotY) root.rotation.y = rotY;
      root.updateMatrixWorld(true);

      root.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          if (obj.geometry) obj.geometry.userData.shared = true;
          if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => (m.userData.shared = true));
            else obj.material.userData.shared = true;
          }
        }
      });

      const box = new THREE.Box3().setFromObject(root);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);

      if (targetSize) {
        const axisVal = scaleAxis === "x" ? size.x : scaleAxis === "y" ? size.y : size.z;
        if (axisVal > 0.005) {
          root.scale.multiplyScalar(targetSize / axisVal);
          root.updateMatrixWorld(true);
          box.setFromObject(root);
          box.getCenter(center);
        }
      }

      root.position.set(-center.x, -box.min.y, -center.z);
      const wrapper = new THREE.Group();
      wrapper.add(root);

      this.cache.set(key, wrapper);
      if (gltf.animations && gltf.animations.length > 0) {
        this.animations.set(key, gltf.animations);
      }
      if (!this.loadedNames.includes(key)) this.loadedNames.push(key);
      return wrapper;
    } catch (err) {
      console.warn(`[AssetPipeline] Skipping ${key} (${url}):`, err?.message || err);
      return null;
    }
  }

  has(key) {
    return this.cache.has(key);
  }

  /**
   * Clones any loaded .glb model cleanly (supports skinned/rigged characters via SkeletonUtils!)
   * Returns { group, mixer } where mixer plays idle animation if embedded in the .glb.
   */
  instantiateModel(key, { cloneMaterials = false } = {}) {
    const cached = this.cache.get(key);
    if (!cached) return null;

    const anims = this.animations.get(key);
    const group = anims ? SkeletonUtils.clone(cached) : cached.clone(true);

    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
        if (cloneMaterials && obj.material && !Array.isArray(obj.material)) {
          obj.material = obj.material.clone();
          obj.material.userData.shared = false;
        }
      }
    });

    let mixer = null;
    if (anims && anims.length > 0) {
      mixer = new THREE.AnimationMixer(group);
      const idleClip = anims.find((a) => /idle|breath|stand/i.test(a.name)) || anims[0];
      mixer.clipAction(idleClip).play();
    }
    return { group, mixer };
  }

  instantiateCar(paintHex = "#0284c7", shadowTex = null, isTraffic = false) {
    const modelKey = isTraffic && this.cache.has("traffic-sedan") ? "traffic-sedan" : "starter-car";
    const cached = this.cache.get(modelKey);
    let carGroup;

    if (cached) {
      carGroup = cached.clone(true);
      const wheels = [];
      carGroup.traverse((obj) => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          const mName = obj.material?.name || "";
          if (mName === "CarPaint" || obj.name === "CarBodyPaint" || /paint|body/i.test(mName)) {
            obj.material = new THREE.MeshPhysicalMaterial({
              color: new THREE.Color(paintHex),
              metalness: 0.62,
              roughness: 0.20,
              clearcoat: 1.0,
              clearcoatRoughness: 0.09,
              envMapIntensity: 2.3,
            });
          } else if (mName === "TintedGlass" || obj.name === "CarGlass" || /glass|window/i.test(mName)) {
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
            obj.material.userData.shared = false;
            obj.material.envMapIntensity = 2.4;
          }
          if (obj.name.startsWith("Wheel_") || /wheel/i.test(obj.name)) {
            wheels.push(obj);
          }
        }
      });

      if (shadowTex) {
        const aoMat = new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.70,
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

    carGroup = new THREE.Group();
    const paintMat = new THREE.MeshPhysicalMaterial({ color: paintHex, metalness: 0.65, roughness: 0.22, clearcoat: 1.0, envMapIntensity: 2.0 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.56, 4.1), paintMat);
    body.position.y = 0.62; body.castShadow = true; body.receiveShadow = true;
    carGroup.add(body);
    carGroup.userData.wheels = [];
    return carGroup;
  }
}
