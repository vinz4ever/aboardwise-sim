import * as THREE from "three";

export const DRIVE_STOPS = [
  { id: "driveway", z: 0, side: "left", name: "Parents' House Driveway", short: "HOME", color: "#b45309" },
  { id: "fuel_local", z: -55, side: "left", name: "Local Petrol Forecourt", short: "FUEL", color: "#059669" },
  { id: "shop_budget", z: -110, side: "left", name: "Budget Mart", short: "BUDGET", color: "#0f766e" },
  { id: "shop_big", z: -165, side: "right", name: "Mega Market + Fuel", short: "MEGA", color: "#1d4ed8" },
  { id: "work", z: -220, side: "right", name: "Work Office", short: "WORK", color: "#334155" },
];

function addMesh(parent, geo, mat, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  return m;
}

function addTree(parent, textures, x, z, scale = 1.0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const trunkMat = new THREE.MeshStandardMaterial({ color: "#78350f", map: textures.maps.wood, roughness: 0.9 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: "#15803d", map: textures.maps.grass, roughness: 0.85 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: "#166534", map: textures.maps.grass, roughness: 0.88 });
  const leafMat3 = new THREE.MeshStandardMaterial({ color: "#22c55e", map: textures.maps.grass, roughness: 0.82 });

  addMesh(g, new THREE.CylinderGeometry(0.18 * scale, 0.24 * scale, 2.3 * scale, 10), trunkMat, { y: 1.15 * scale });
  addMesh(g, new THREE.DodecahedronGeometry(1.25 * scale, 1), leafMat1, { y: 2.85 * scale });
  addMesh(g, new THREE.DodecahedronGeometry(0.88 * scale, 1), leafMat2, { x: 0.72 * scale, y: 2.52 * scale, z: 0.52 * scale });
  addMesh(g, new THREE.DodecahedronGeometry(0.92 * scale, 1), leafMat3, { x: -0.65 * scale, y: 2.62 * scale, z: -0.48 * scale });
  parent.add(g);
  return g;
}

function addUKHouseExterior(engine, parent, cx, cz, isParentsHome = false, hour = 12) {
  const tex = engine.textures;
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);

  const brickMat = tex.getTiledMaterial("brick", 3.2, 2.2, { roughness: 0.88, bumpScale: 0.05 });
  const roofMat = tex.getTiledMaterial("roof", 4, 2, { roughness: 0.78 });
  const whiteTrim = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.45 });
  const winGlow = hour >= 18 ? 0.85 : 0.05;
  const winMat = new THREE.MeshStandardMaterial({
    map: tex.maps.window,
    color: hour >= 18 ? "#fef08a" : "#ffffff",
    emissive: hour >= 18 ? "#f59e0b" : "#000000",
    emissiveIntensity: winGlow,
    roughness: 0.12,
    metalness: 0.15,
  });

  addMesh(g, new THREE.BoxGeometry(8.6, 5.7, 7.4), brickMat, { y: 2.85 });
  if (isParentsHome) engine.addCollider(cx - 4.3, cx + 4.3, cz - 3.7, cz + 3.7);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-4.0, 0);
  roofShape.lineTo(4.0, 0);
  roofShape.lineTo(0, 2.3);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 9.1, bevelEnabled: false });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-4.55, 5.7, 0);
  addMesh(g, roofGeo, roofMat, {});

  addMesh(g, new THREE.BoxGeometry(9.1, 0.16, 0.2), whiteTrim, { y: 5.72, z: 3.92 });
  addMesh(g, new THREE.BoxGeometry(0.85, 1.9, 0.85), brickMat, { x: -2.8, y: 7.7, z: -0.5 });

  for (const wx of [-2.3, 2.3]) {
    addMesh(g, new THREE.BoxGeometry(1.9, 1.4, 0.1), winMat, { x: wx, y: 4.25, z: 3.74 });
    addMesh(g, new THREE.BoxGeometry(2.02, 0.1, 0.2), whiteTrim, { x: wx, y: 3.52, z: 3.78 });
  }
  addMesh(g, new THREE.BoxGeometry(2.4, 1.5, 0.28), winMat, { x: -2.2, y: 1.65, z: 3.84 });
  addMesh(g, new THREE.BoxGeometry(2.55, 0.12, 0.36), whiteTrim, { x: -2.2, y: 0.88, z: 3.92 });

  const doorMat = new THREE.MeshStandardMaterial({ map: tex.maps.door, roughness: 0.35, metalness: 0.1 });
  const doorMesh = addMesh(g, new THREE.BoxGeometry(1.15, 2.25, 0.14), doorMat, { x: 1.2, y: 1.15, z: 3.76 });

  if (isParentsHome) {
    addMesh(g, new THREE.BoxGeometry(1.95, 0.16, 1.15), roofMat, { x: 1.2, y: 2.55, z: 4.18, rx: 0.16 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#facc15", emissiveIntensity: 1.2 });
    addMesh(g, new THREE.SphereGeometry(0.11, 10, 8), bulbMat, { x: 1.2, y: 2.38, z: 4.45, cast: false });
    if (hour >= 17) {
      const porchLight = new THREE.PointLight(0xfde68a, 4.5, 11);
      porchLight.position.set(1.2, 2.35, 4.7);
      g.add(porchLight);
    }
    engine.registerInteractable(doorMesh, { action: "enter_home", range: 6.2, prompt: "Enter Parents' House" });
    engine.addLabel({ x: cx + 1.2, y: 2.85, z: cz + 3.9, text: "🏠 Front Door", sub: "Tap to go inside", color: "#ffffff", maxDist: 10 });
  }

  parent.add(g);
  return g;
}

function addHumanNPC(engine, parent, x, z, opts) {
  const { name, sub, shirtColor, trouserColor, hairColor, skinColor = "#e8b896", glasses = false, interact = null } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.78 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: trouserColor, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85 });

  addMesh(g, new THREE.CylinderGeometry(0.08, 0.08, 0.82, 10), trouserMat, { x: -0.12, y: 0.42 });
  addMesh(g, new THREE.CylinderGeometry(0.08, 0.08, 0.82, 10), trouserMat, { x: 0.12, y: 0.42 });

  const upper = new THREE.Group();
  addMesh(upper, new THREE.BoxGeometry(0.46, 0.64, 0.26), shirtMat, { y: 1.15 });
  const leftArm = addMesh(upper, new THREE.CylinderGeometry(0.065, 0.06, 0.56, 10), shirtMat, { x: -0.31, y: 1.10 });
  const rightArm = addMesh(upper, new THREE.CylinderGeometry(0.065, 0.06, 0.56, 10), shirtMat, { x: 0.31, y: 1.10 });
  addMesh(upper, new THREE.SphereGeometry(0.16, 14, 12), skinMat, { y: 1.66 });
  addMesh(upper, new THREE.SphereGeometry(0.168, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat, { y: 1.69 });
  if (glasses) {
    const glMat = new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.6, roughness: 0.2 });
    addMesh(upper, new THREE.BoxGeometry(0.24, 0.055, 0.04), glMat, { y: 1.67, z: 0.15 });
  }
  g.add(upper);

  if (interact) engine.registerInteractable(g, interact);
  engine.addCollider(x - 0.32, x + 0.32, z - 0.32, z + 0.32);
  if (name) engine.addLabel({ x, y: 2.1, z, text: name, sub, color: "#ffffff", maxDist: 9 });
  parent.add(g);
  return { root: g, upper, leftArm, rightArm, baseX: x, baseZ: z };
}

function addRainSystem(parent) {
  const count = 240;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * 26;
    positions[i * 3 + 1] = Math.random() * 14;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 26;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xcbd5e1, size: 0.12, transparent: true, opacity: 0.65 });
  const points = new THREE.Points(geo, mat);
  parent.add(points);
  return { points, positions, count };
}

function updateRain(rainObj, dt, camX, camZ, active) {
  if (!rainObj) return;
  rainObj.points.visible = active;
  if (!active) return;
  rainObj.points.position.set(camX, 0, camZ);
  const pos = rainObj.positions;
  for (let i = 0; i < rainObj.count; i++) {
    pos[i * 3 + 1] -= dt * 13.5;
    if (pos[i * 3 + 1] < 0) pos[i * 3 + 1] = 14;
  }
  rainObj.points.geometry.attributes.position.needsUpdate = true;
}

function buildRealProductGroup(engine, sku, isYellow) {
  const g = new THREE.Group();
  const mat = engine.textures.getProductMaterial(sku, isYellow);
  const accMat = new THREE.MeshStandardMaterial({ color: sku.accent || "#0284c7", roughness: 0.35, metalness: 0.15 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.4 });
  const metalMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.85, roughness: 0.25 });
  const darkTray = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.5 });

  const shape = sku.shape || "box";
  if (shape === "milk") {
    addMesh(g, new THREE.BoxGeometry(0.20, 0.34, 0.20), mat, { y: 0.17 });
    addMesh(g, new THREE.CylinderGeometry(0.045, 0.055, 0.05, 12), whiteMat, { y: 0.365 });
    addMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 0.045, 12), accMat, { y: 0.405 });
  } else if (shape === "jar") {
    addMesh(g, new THREE.CylinderGeometry(0.095, 0.095, 0.30, 14), mat, { y: 0.15 });
    addMesh(g, new THREE.CylinderGeometry(0.075, 0.075, 0.045, 14), new THREE.MeshStandardMaterial({ color: "#f59e0b", metalness: 0.75, roughness: 0.25 }), { y: 0.32 });
  } else if (shape === "bread") {
    addMesh(g, new THREE.BoxGeometry(0.24, 0.26, 0.38), mat, { y: 0.13 });
    addMesh(g, new THREE.BoxGeometry(0.21, 0.045, 0.34), new THREE.MeshStandardMaterial({ color: sku.tier === "premium" ? "#78350f" : "#d97706", roughness: 0.85 }), { y: 0.275 });
  } else if (shape === "tin") {
    addMesh(g, new THREE.CylinderGeometry(0.09, 0.09, 0.26, 14), mat, { y: 0.14 });
    addMesh(g, new THREE.CylinderGeometry(0.094, 0.094, 0.025, 14), metalMat, { y: 0.275 });
  } else if (shape === "tub") {
    addMesh(g, new THREE.CylinderGeometry(0.105, 0.088, 0.26, 14), mat, { y: 0.13 });
    addMesh(g, new THREE.CylinderGeometry(0.112, 0.112, 0.035, 14), accMat, { y: 0.275 });
  } else if (shape === "tray" || shape === "meal") {
    addMesh(g, new THREE.BoxGeometry(0.28, 0.08, 0.36), darkTray, { y: 0.04 });
    addMesh(g, new THREE.BoxGeometry(0.27, 0.10, 0.34), mat, { y: 0.11 });
  } else if (shape === "eggs") {
    addMesh(g, new THREE.BoxGeometry(0.26, 0.14, 0.32), new THREE.MeshStandardMaterial({ color: "#d6d3d1", roughness: 0.9 }), { y: 0.07 });
    addMesh(g, new THREE.BoxGeometry(0.25, 0.06, 0.30), mat, { y: 0.155 });
  } else if (shape === "meal_deal") {
    addMesh(g, new THREE.BoxGeometry(0.22, 0.24, 0.20), mat, { y: 0.12, z: -0.06 });
    addMesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.30, 12), new THREE.MeshStandardMaterial({ color: "#ec4899", roughness: 0.28 }), { y: 0.15, z: 0.11 });
  } else {
    const sy = shape === "pasta" ? 0.36 : 0.26;
    const sz = shape === "veg" || shape === "mushrooms" ? 0.32 : 0.24;
    addMesh(g, new THREE.BoxGeometry(0.22, sy, sz), mat, { y: sy / 2 });
  }
  return g;
}

export function buildSceneGraph(sceneName, engine, state, runtime) {
  engine.clearWorld();
  const root = engine.worldGroup;
  const tex = engine.textures;
  const hour = state.clock.hour;
  const weather = state.settings?.weather || "clear";

  if (sceneName === "driveway") {
    engine.configureAtmosphere(hour, { weather });

    addMesh(root, new THREE.PlaneGeometry(64, 52), tex.getTiledMaterial("grass", 18, 15, { roughness: 0.95 }), { rx: -Math.PI / 2, z: 2, cast: false });
    addMesh(root, new THREE.BoxGeometry(5.8, 0.05, 11.4), tex.getTiledMaterial("paving", 3, 6, { roughness: weather === "drizzle" ? 0.35 : 0.78 }), { x: 2.2, y: 0.02, z: 3.2, cast: false });
    addMesh(root, new THREE.BoxGeometry(1.9, 0.05, 3.3), tex.getTiledMaterial("paving", 1, 2, { roughness: 0.78 }), { x: 1.2, y: 0.025, z: -1.4, cast: false });
    addMesh(root, new THREE.BoxGeometry(64, 0.08, 2.0), new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.85 }), { y: 0.03, z: 9.2, cast: false });
    addMesh(root, new THREE.BoxGeometry(7.6, 0.05, 64), tex.getTiledMaterial("road", 1, 8, { roughness: weather === "drizzle" ? 0.22 : 0.72 }), { y: 0.01, z: 14.0, ry: Math.PI / 2, cast: false });

    addUKHouseExterior(engine, root, 0, -6.5, true, hour);
    addUKHouseExterior(engine, root, -11.5, -6.5, false, hour);
    addUKHouseExterior(engine, root, 11.5, -6.5, false, hour);
    addUKHouseExterior(engine, root, -6, 23.5, false, hour);
    addUKHouseExterior(engine, root, 7, 23.5, false, hour);

    const hedgeMat = tex.getTiledMaterial("grass", 4, 1, { color: "#15803d", roughness: 0.92 });
    const fenceMat = tex.getTiledMaterial("wood", 4, 1, { color: "#92400e", roughness: 0.88 });
    addMesh(root, new THREE.BoxGeometry(0.65, 1.3, 10.5), hedgeMat, { x: -5.4, y: 0.65, z: 2.2 });
    engine.addCollider(-5.7, -5.0, -3.0, 7.5);
    addMesh(root, new THREE.BoxGeometry(0.35, 1.3, 10.5), fenceMat, { x: 5.4, y: 0.65, z: 2.2 });
    engine.addCollider(5.1, 5.7, -3.0, 7.5);
    addMesh(root, new THREE.BoxGeometry(4.8, 1.1, 0.8), hedgeMat, { x: -2.4, y: 0.55, z: 7.8 });
    engine.addCollider(-4.8, 0.0, 7.4, 8.2);
    engine.addCollider(-5.5, 5.5, -3.2, -2.6);

    addTree(root, tex, -4.0, 5.2, 0.95);
    addTree(root, tex, 7.6, 7.0, 1.1);

    const binDark = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.65 });
    const binGreen = new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.65 });
    addMesh(root, new THREE.BoxGeometry(0.55, 1.04, 0.62), binDark, { x: 4.5, y: 0.52, z: -1.6 });
    addMesh(root, new THREE.BoxGeometry(0.55, 1.04, 0.62), binGreen, { x: 4.5, y: 0.52, z: -0.8 });
    engine.addCollider(4.1, 4.9, -2.0, -0.4);

    addMesh(root, new THREE.CylinderGeometry(0.07, 0.07, 1.2, 10), binDark, { x: -1.0, y: 0.6, z: 7.3 });
    const postBox = addMesh(root, new THREE.BoxGeometry(0.42, 0.36, 0.34), new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.35, metalness: 0.3 }), { x: -1.0, y: 1.28, z: 7.3 });
    engine.registerInteractable(postBox, { action: "check_postbox", range: 5.0, prompt: "Check Postbox & Flyers" });
    engine.addCollider(-1.25, -0.75, 7.05, 7.55);
    engine.addLabel({ x: -1.0, y: 1.82, z: 7.3, text: "📬 Postbox", sub: "Weekly Offers & Bills", color: "#fef08a", maxDist: 8 });

    const poleMat = new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.6, roughness: 0.4 });
    addMesh(root, new THREE.CylinderGeometry(0.07, 0.09, 5.2, 10), poleMat, { x: -5.8, y: 2.6, z: 8.6 });
    addMesh(root, new THREE.BoxGeometry(0.9, 0.1, 0.14), poleMat, { x: -5.4, y: 5.1, z: 8.6 });
    addMesh(root, new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#facc15", emissiveIntensity: hour >= 18 ? 1.5 : 0.1 }), { x: -5.0, y: 5.0, z: 8.6, cast: false });

    // Real .GLB Sculpted Metallic Blue Car
    const myCar = engine.assets.instantiateCar("#0284c7");
    myCar.position.set(2.75, 0.04, 3.6);
    root.add(myCar);
    engine.registerInteractable(myCar, { action: "enter_car", range: 6.5, prompt: "Get in Car & Drive" });
    engine.addCollider(1.7, 3.8, 1.4, 5.8);
    const fuelPct = Math.round((state.car.fuelLitres / state.car.tankCapacityLitres) * 100);
    const carLbl = engine.addLabel({ x: 2.75, y: 2.1, z: 3.6, text: "🚗 Your Car (AB26 SIM)", sub: `Fuel ${fuelPct}% • Tap to Drive`, color: "#38bdf8", maxDist: 12 });

    const rain = addRainSystem(root);
    return (dt, nowMs, st) => {
      carLbl.sub = `Fuel ${Math.round((st.car.fuelLitres / st.car.tankCapacityLitres) * 100)}% • Tap to Drive`;
      updateRain(rain, dt, engine.camState.x, engine.camState.z, (st.settings?.weather || "clear") === "drizzle");
    };
  }

  if (sceneName === "home") {
    engine.configureAtmosphere(hour, { isIndoor: true });

    const floorMat = tex.getTiledMaterial("wood", 5, 5, { roughness: 0.42, metalness: 0.05 });
    const wallMat = tex.getTiledMaterial("wallpaper", 4, 1.5, { roughness: 0.92 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.9 });

    addMesh(root, new THREE.BoxGeometry(11.4, 0.1, 10.8), floorMat, { y: -0.05, cast: false });
    addMesh(root, new THREE.BoxGeometry(11.4, 0.1, 10.8), ceilMat, { y: 3.05, cast: false });
    addMesh(root, new THREE.BoxGeometry(11.4, 3.0, 0.2), wallMat, { y: 1.5, z: -5.4, cast: false });
    addMesh(root, new THREE.BoxGeometry(11.4, 3.0, 0.2), wallMat, { y: 1.5, z: 5.4, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.2, 3.0, 10.8), wallMat, { x: -5.7, y: 1.5, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.2, 3.0, 10.8), wallMat, { x: 5.7, y: 1.5, cast: false });

    const warmLight1 = new THREE.PointLight(0xfffbeb, 5.5, 14);
    warmLight1.position.set(-2.2, 2.75, 0.4);
    const warmLight2 = new THREE.PointLight(0xfffbeb, 5.5, 14);
    warmLight2.position.set(2.8, 2.75, -0.8);
    root.add(warmLight1, warmLight2);

    const fDoor = addMesh(root, new THREE.BoxGeometry(1.15, 2.25, 0.12), new THREE.MeshStandardMaterial({ map: tex.maps.door, roughness: 0.4 }), { x: 0.8, y: 1.15, z: 5.26 });
    engine.registerInteractable(fDoor, { action: "exit_to_driveway", range: 4.8, prompt: "Step Out to Driveway" });
    engine.addLabel({ x: 0.8, y: 2.45, z: 5.1, text: "🚪 Front Door", sub: "Go outside to Car" });

    addMesh(root, new THREE.BoxGeometry(2.6, 1.4, 0.1), new THREE.MeshStandardMaterial({ map: tex.maps.window, emissive: hour >= 20 ? "#1e293b" : "#bae6fd", emissiveIntensity: 0.35, roughness: 0.1 }), { x: -2.6, y: 1.65, z: 5.26 });
    addMesh(root, new THREE.BoxGeometry(3.6, 0.03, 2.8), new THREE.MeshStandardMaterial({ map: tex.maps.rug, roughness: 0.95 }), { x: -2.6, y: 0.015, z: 0.8, cast: false });
    addMesh(root, new THREE.CylinderGeometry(0.04, 0.04, 1.7, 10), new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.7, roughness: 0.3 }), { x: -4.9, y: 0.85, z: -3.8 });
    addMesh(root, new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#fde047", emissiveIntensity: 1.2 }), { x: -4.9, y: 1.82, z: -3.8, cast: false });
    addMesh(root, new THREE.CylinderGeometry(0.21, 0.16, 0.46, 12), new THREE.MeshStandardMaterial({ color: "#b45309", roughness: 0.85 }), { x: -4.8, y: 0.25, z: 3.4 });
    addMesh(root, new THREE.DodecahedronGeometry(0.36, 1), new THREE.MeshStandardMaterial({ color: "#15803d", map: tex.maps.grass, roughness: 0.85 }), { x: -4.8, y: 0.72, z: 3.4 });

    const sofa = addMesh(root, new THREE.BoxGeometry(1.1, 0.55, 3.0), new THREE.MeshStandardMaterial({ color: "#1e3a5f", roughness: 0.9 }), { x: -4.8, y: 0.35, z: 0.8 });
    addMesh(root, new THREE.BoxGeometry(0.3, 0.65, 3.0), new THREE.MeshStandardMaterial({ color: "#172554", roughness: 0.92 }), { x: -5.2, y: 0.82, z: 0.8 });
    addMesh(root, new THREE.BoxGeometry(0.25, 0.32, 0.38), new THREE.MeshStandardMaterial({ color: "#f59e0b", roughness: 0.85 }), { x: -4.9, y: 0.72, z: 0.1 });
    addMesh(root, new THREE.BoxGeometry(0.25, 0.32, 0.38), new THREE.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.85 }), { x: -4.9, y: 0.72, z: 1.5 });
    engine.registerInteractable(sofa, { action: "sit_sofa", range: 4.2, prompt: "Sit on Sofa & Rest (30m)" });
    engine.addCollider(-5.4, -4.2, -0.7, 2.3);
    engine.addLabel({ x: -4.6, y: 1.38, z: 0.8, text: "🛋 Family Sofa", sub: "Tap to unwind (+12 Energy)", color: "#93c5fd", maxDist: 6.5 });

    const darkWood = tex.getTiledMaterial("wood", 1, 1, { color: "#78350f", roughness: 0.45 });
    addMesh(root, new THREE.BoxGeometry(1.1, 0.45, 1.5), darkWood, { x: -2.9, y: 0.26, z: 0.8 });
    engine.addCollider(-3.45, -2.35, 0.05, 1.55);
    addMesh(root, new THREE.CylinderGeometry(0.06, 0.055, 0.13, 12), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.2 }), { x: -2.8, y: 0.56, z: 0.6 });

    addMesh(root, new THREE.BoxGeometry(2.4, 0.65, 0.55), new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.5 }), { x: -3.2, y: 0.35, z: -4.8 });
    engine.addCollider(-4.4, -2.0, -5.2, -4.4);
    addMesh(root, new THREE.BoxGeometry(2.12, 1.18, 0.08), new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.25, metalness: 0.4 }), { x: -3.2, y: 1.38, z: -5.18 });
    const tvSign = tex.makeSignMaterial((ctx, w, h) => { ctx.fillStyle = "#090d16"; ctx.fillRect(0, 0, w, h); }, 256, 128, 0.9);
    const tvScreen = addMesh(root, new THREE.BoxGeometry(1.98, 1.06, 0.04), tvSign.material, { x: -3.2, y: 1.38, z: -5.11, cast: false });
    engine.registerInteractable(tvScreen, { action: "toggle_tv", range: 5.5, prompt: "Switch TV Channel" });
    const tvLabel = engine.addLabel({ x: -3.2, y: 2.18, z: -5.0, text: "📺 BBC News Live", sub: "Tap to change channel", color: "#38bdf8", maxDist: 7.0 });

    let lastTvCh = -1;
    const drawTvChannel = (ch) => {
      const ctx = tvSign.canvas.getContext("2d");
      const w = 256, h = 128;
      if (ch === 0) {
        ctx.fillStyle = "#090d16"; ctx.fillRect(0, 0, w, h); tvSign.material.emissiveIntensity = 0.05;
      } else if (ch === 1) {
        ctx.fillStyle = "#991b1b"; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 92, w, 36);
        ctx.fillStyle = "#ffffff"; ctx.font = "900 28px sans-serif"; ctx.fillText("UK NEWS LIVE", 22, 54);
        ctx.fillStyle = "#991b1b"; ctx.font = "bold 16px sans-serif"; ctx.fillText("Fuel prices & supermarket watch", 14, 116);
        tvSign.material.emissiveIntensity = 0.9;
      } else if (ch === 2) {
        ctx.fillStyle = "#0284c7"; ctx.fillRect(0, 0, w, 68);
        ctx.fillStyle = "#0369a1"; ctx.fillRect(0, 68, w, 60);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(72, 46, 112, 26);
        ctx.fillStyle = "#f59e0b"; ctx.fillRect(102, 26, 22, 20);
        ctx.fillStyle = "#fef08a"; ctx.font = "900 18px sans-serif"; ctx.fillText("CRUISE THE FJORDS", 34, 110);
        tvSign.material.emissiveIntensity = 0.9;
      } else {
        ctx.fillStyle = "#15803d"; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4; ctx.strokeRect(16, 16, w - 32, h - 32);
        ctx.fillStyle = "#fef08a"; ctx.font = "900 24px sans-serif"; ctx.fillText("MATCH DAY 2-1", 34, 72);
        tvSign.material.emissiveIntensity = 0.9;
      }
      tvSign.texture.needsUpdate = true;
      tvLabel.text = `📺 ${["TV Off", "BBC News Live", "Cruise Documentary", "Match Highlights"][ch]}`;
    };

    addMesh(root, new THREE.BoxGeometry(0.34, 0.08, 1.8), darkWood, { x: -5.42, y: 1.78, z: -2.2 });
    const souvs = state.player.souvenirs || [];
    if (souvs.length === 0) {
      engine.addLabel({ x: -5.2, y: 2.05, z: -2.2, text: "⚓ Souvenir Shelf", sub: "Book a cruise for keepsakes", color: "#cbd5e1", maxDist: 6 });
    } else {
      souvs.slice(0, 4).forEach((s, i) => {
        addMesh(root, new THREE.CylinderGeometry(0.08, 0.1, 0.28, 12), new THREE.MeshStandardMaterial({ color: "#f59e0b", metalness: 0.8, roughness: 0.2 }), { x: -5.42, y: 1.96, z: -2.75 + i * 0.38 });
      });
      engine.addLabel({ x: -5.2, y: 2.30, z: -2.2, text: `⚓ ${souvs.length} Cruise Souvenir${souvs.length > 1 ? "s" : ""}`, sub: souvs[0], color: "#fde047", maxDist: 6 });
    }

    const bedDoor = addMesh(root, new THREE.BoxGeometry(1.15, 2.3, 0.14), tex.getTiledMaterial("wood", 1, 2, { color: "#d97706" }), { x: -0.4, y: 1.18, z: -5.24 });
    engine.registerInteractable(bedDoor, { action: "open_bedroom_menu", range: 4.6, prompt: "Upstairs Bedroom (Sleep / Wait)" });
    engine.addLabel({ x: -0.4, y: 2.5, z: -5.1, text: "🛏 Bedroom Stairs", sub: "Sleep / Wait til 19:00" });

    addMesh(root, new THREE.BoxGeometry(1.0, 0.90, 5.4), new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.4 }), { x: 5.05, y: 0.45, z: -1.4 });
    addMesh(root, new THREE.BoxGeometry(1.06, 0.07, 5.45), tex.getTiledMaterial("wood", 1, 4, { color: "#b45309", roughness: 0.35 }), { x: 5.05, y: 0.93, z: -1.4 });
    addMesh(root, new THREE.BoxGeometry(0.55, 0.85, 5.0), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.4 }), { x: 5.25, y: 2.15, z: -1.4 });
    engine.addCollider(4.5, 5.6, -4.1, 1.3);

    const kettle = addMesh(root, new THREE.CylinderGeometry(0.10, 0.12, 0.30, 14), new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.85, roughness: 0.18 }), { x: 4.88, y: 1.12, z: 0.55 });
    engine.registerInteractable(kettle, { action: "boil_kettle", range: 4.2, prompt: "Boil Kettle for a Brew" });
    engine.addLabel({ x: 4.88, y: 1.56, z: 0.55, text: "🫖 Electric Kettle", sub: "Make Tea (+8 Energy, -4 Stress)", color: "#38bdf8", maxDist: 5.0 });

    const cooker = addMesh(root, new THREE.BoxGeometry(1.05, 0.96, 0.95), new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.5, roughness: 0.35 }), { x: 4.95, y: 0.48, z: -2.4 });
    engine.registerInteractable(cooker, { action: "cook_dinner", range: 4.4, prompt: "Cook Evening Meal" });
    engine.addLabel({ x: 4.8, y: 1.55, z: -2.4, text: "🍳 Cooker / Hob", sub: "Cook from Fridge (£0)", color: "#4ade80" });

    const fridge = addMesh(root, new THREE.BoxGeometry(0.95, 2.1, 0.95), new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.72, roughness: 0.24 }), { x: 4.95, y: 1.05, z: 2.35 });
    engine.registerInteractable(fridge, { action: "open_fridge", range: 4.6, prompt: "Inspect Fridge" });
    engine.addCollider(4.45, 5.5, 1.85, 2.85);
    const expCount = state.fridge.filter((f) => f.daysRemaining <= 1).length;
    engine.addLabel({ x: 4.7, y: 2.35, z: 2.35, text: `🧊 Fridge (${state.fridge.length})`, sub: expCount > 0 ? `${expCount} expiring soon!` : "Tap to check stock", color: expCount > 0 ? "#f87171" : "#38bdf8" });

    const table = addMesh(root, new THREE.BoxGeometry(1.4, 0.80, 2.0), darkWood, { x: 2.1, y: 0.40, z: 1.0 });
    engine.registerInteractable(table, { action: "view_bills_board", range: 4.2, prompt: "Check Bills & Milestones" });
    engine.addCollider(1.4, 2.8, 0.0, 2.0);
    engine.addLabel({ x: 2.1, y: 1.25, z: 1.0, text: "📋 Family Table", sub: "Bills & Milestones", color: "#fef08a", maxDist: 5.5 });

    const dad = addHumanNPC(engine, root, -1.4, -2.3, {
      name: "👨 Dad", sub: "Tap to chat", shirtColor: "#0f766e", trouserColor: "#334155", hairColor: "#475569", glasses: true,
      interact: { action: "talk_dad", range: 4.6, prompt: "Chat with Dad" },
    });
    const mum = addHumanNPC(engine, root, 3.3, -0.8, {
      name: "👩 Mum", sub: "Tap to chat", shirtColor: "#9d174d", trouserColor: "#1e293b", hairColor: "#1e1b4b",
      interact: { action: "talk_mum", range: 4.6, prompt: "Chat with Mum" },
    });

    return (dt, nowMs, st, rt) => {
      if (rt.tvChannel !== lastTvCh) { lastTvCh = rt.tvChannel; drawTvChannel(lastTvCh); }
      const cam = engine.camState;
      for (const npc of [dad, mum]) {
        npc.root.rotation.y = Math.atan2(cam.x - npc.baseX, cam.z - npc.baseZ);
        npc.upper.position.y = Math.sin(nowMs / 650 + npc.baseX) * 0.02;
        npc.leftArm.rotation.x = Math.sin(nowMs / 900 + npc.baseZ) * 0.08;
        npc.rightArm.rotation.x = -npc.leftArm.rotation.x;
      }
    };
  }

  if (sceneName === "drive") {
    engine.configureAtmosphere(hour, { weather });
    const d = runtime.drive;

    addMesh(root, new THREE.PlaneGeometry(150, 320), tex.getTiledMaterial("grass", 32, 70, { roughness: 0.95 }), { rx: -Math.PI / 2, z: -120, y: -0.05, cast: false });
    addMesh(root, new THREE.BoxGeometry(8.6, 0.05, 300), tex.getTiledMaterial("road", 1, 48, { roughness: weather === "drizzle" ? 0.18 : 0.72, bumpScale: 0.02 }), { z: -120, y: 0.0, cast: false });
    const pavMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.85 });
    addMesh(root, new THREE.BoxGeometry(2.0, 0.1, 300), pavMat, { x: -5.3, y: 0.05, z: -120, cast: false });
    addMesh(root, new THREE.BoxGeometry(2.0, 0.1, 300), pavMat, { x: 5.3, y: 0.05, z: -120, cast: false });

    addMesh(root, new THREE.BoxGeometry(9.0, 0.06, 6.2), tex.getTiledMaterial("paving", 4, 3), { x: -9.5, y: 0.03, z: 0, cast: false });
    addUKHouseExterior(engine, root, -15.5, -2.5, false, hour);
    engine.addLabel({ x: -7.0, y: 2.4, z: 0, text: "🏠 Home Driveway", sub: "Pull up & Park!", color: "#fef08a", maxDist: 42 });

    addMesh(root, new THREE.BoxGeometry(10.5, 0.06, 12), new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.8 }), { x: -10.5, y: 0.04, z: -55, cast: false });
    addMesh(root, new THREE.BoxGeometry(9.2, 0.65, 9.5), new THREE.MeshStandardMaterial({ color: "#059669", roughness: 0.4 }), { x: -10.5, y: 4.1, z: -55 });
    const pillMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.4, roughness: 0.4 });
    for (const [px, pz] of [[-7.2, -52], [-7.2, -58], [-13.8, -52], [-13.8, -58]]) {
      addMesh(root, new THREE.CylinderGeometry(0.18, 0.18, 4.0, 10), pillMat, { x: px, y: 2.0, z: pz });
    }
    const localTotem = tex.makeSignMaterial((ctx, w, h) => {
      ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 8; ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = "#94a3b8"; ctx.font = "bold 24px sans-serif"; ctx.fillText("LOCAL FUEL", 20, 38);
      ctx.fillStyle = "#4ade80"; ctx.font = "900 54px monospace"; ctx.fillText(`${state.fuelMarket.stations.local.toFixed(1)}p`, 20, 102);
    }, 256, 128, 0.75);
    addMesh(root, new THREE.BoxGeometry(1.8, 3.8, 0.4), localTotem.material, { x: -5.8, y: 2.4, z: -48.5 });
    engine.addLabel({ x: -7.2, y: 5.2, z: -55, text: `⛽ Local Fuel ${state.fuelMarket.stations.local.toFixed(1)}p/L`, sub: "Tap Park when close", color: "#4ade80", maxDist: 48 });

    addMesh(root, new THREE.BoxGeometry(11.5, 0.06, 16), new THREE.MeshStandardMaterial({ color: "#475569" }), { x: -11, y: 0.04, z: -110, cast: false });
    addMesh(root, new THREE.BoxGeometry(8.5, 6.4, 15), new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.7 }), { x: -16.5, y: 3.2, z: -110 });
    addMesh(root, new THREE.BoxGeometry(0.4, 1.5, 15), new THREE.MeshStandardMaterial({ color: "#0f766e", roughness: 0.4 }), { x: -12.1, y: 5.4, z: -110 });
    addMesh(root, new THREE.BoxGeometry(0.45, 0.28, 15), new THREE.MeshStandardMaterial({ color: "#f59e0b", emissive: "#f59e0b", emissiveIntensity: 0.25 }), { x: -12.0, y: 4.55, z: -110 });
    engine.addLabel({ x: -9.5, y: 6.8, z: -110, text: "🛒 BUDGET MART", sub: "Flat Low Everyday Prices", color: "#5eead4", maxDist: 52 });

    addMesh(root, new THREE.BoxGeometry(12.5, 0.06, 18), new THREE.MeshStandardMaterial({ color: "#475569" }), { x: 11.5, y: 0.04, z: -165, cast: false });
    addMesh(root, new THREE.BoxGeometry(9.0, 7.2, 17), new THREE.MeshStandardMaterial({ color: "#dbeafe", roughness: 0.6 }), { x: 17.5, y: 3.6, z: -165 });
    addMesh(root, new THREE.BoxGeometry(0.4, 1.6, 17), new THREE.MeshStandardMaterial({ color: "#1d4ed8", roughness: 0.35 }), { x: 12.9, y: 6.2, z: -165 });
    addMesh(root, new THREE.BoxGeometry(0.45, 0.35, 17), new THREE.MeshStandardMaterial({ color: hour >= 19 ? "#facc15" : "#ef4444", emissive: hour >= 19 ? "#facc15" : "#ef4444", emissiveIntensity: 0.5 }), { x: 12.8, y: 5.2, z: -165 });
    engine.addLabel({ x: 9.5, y: 7.8, z: -165, text: "🏪 MEGA MARKET", sub: hour >= 19 ? "YELLOW STICKERS LIVE!" : `Offers & Fuel ${state.fuelMarket.stations.supermarket.toFixed(1)}p`, color: hour >= 19 ? "#facc15" : "#93c5fd", maxDist: 52 });

    addMesh(root, new THREE.BoxGeometry(11, 0.06, 14), new THREE.MeshStandardMaterial({ color: "#475569" }), { x: 11, y: 0.04, z: -220, cast: false });
    addMesh(root, new THREE.BoxGeometry(8.5, 10.4, 13), new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.5 }), { x: 16.5, y: 5.2, z: -220 });
    addMesh(root, new THREE.BoxGeometry(0.2, 8.6, 11), tex.getTiledMaterial("window", 3, 3, { roughness: 0.1, metalness: 0.3 }), { x: 12.2, y: 5.2, z: -220 });
    engine.addLabel({ x: 9.5, y: 10.8, z: -220, text: "💼 WORK OFFICE", sub: "NHS / Day Shift", color: "#38bdf8", maxDist: 52 });

    const brickMat = tex.getTiledMaterial("brick", 2.5, 2, { roughness: 0.88 });
    const roofMat = tex.getTiledMaterial("roof", 3, 2, { roughness: 0.8 });
    const poleMat = new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.6, roughness: 0.4 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#facc15", emissiveIntensity: hour >= 17 ? 1.5 : 0.1 });
    const sign30Mat = new THREE.MeshStandardMaterial({ map: tex.maps.speed30, roughness: 0.4 });

    for (let z = -22; z >= -235; z -= 26) {
      const nearLeft = Math.abs(z) < 12 || Math.abs(z + 55) < 14 || Math.abs(z + 110) < 16;
      const nearRight = Math.abs(z + 165) < 18 || Math.abs(z + 220) < 16;
      if (!nearLeft) {
        addTree(root, tex, -7.2, z + 5, 1.0);
        addMesh(root, new THREE.BoxGeometry(7.0, 5.2, 6.5), brickMat, { x: -14.5, y: 2.6, z: z - 3 });
        addMesh(root, new THREE.ConeGeometry(5.1, 2.2, 4), roofMat, { x: -14.5, y: 6.3, z: z - 3, ry: Math.PI / 4 });
      }
      if (!nearRight) {
        addTree(root, tex, 7.2, z - 4, 1.05);
        addMesh(root, new THREE.BoxGeometry(7.0, 5.2, 6.5), brickMat, { x: 14.5, y: 2.6, z: z + 2 });
        addMesh(root, new THREE.ConeGeometry(5.1, 2.2, 4), roofMat, { x: 14.5, y: 6.3, z: z + 2, ry: Math.PI / 4 });
      }
      if (z === -22 || z === -126) {
        addMesh(root, new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), poleMat, { x: -4.9, y: 1.1, z: z - 6 });
        addMesh(root, new THREE.BoxGeometry(0.72, 0.72, 0.06), sign30Mat, { x: -4.9, y: 2.35, z: z - 6 });
      }
      const lx = (Math.abs(z) % 52 === 22) ? -4.8 : 4.8;
      addMesh(root, new THREE.CylinderGeometry(0.07, 0.08, 5.6, 8), poleMat, { x: lx, y: 2.8, z });
      addMesh(root, new THREE.BoxGeometry(1.1, 0.10, 0.14), poleMat, { x: lx * 0.85, y: 5.5, z });
      addMesh(root, new THREE.SphereGeometry(0.14, 8, 6), bulbMat, { x: lx * 0.72, y: 5.4, z, cast: false });
    }

    const trafficMeshes = d.traffic.map((tc) => {
      const m = engine.assets.instantiateCar(tc.color);
      m.position.set(tc.x, 0.04, tc.z);
      m.rotation.y = tc.dir > 0 ? 0 : Math.PI;
      root.add(m);
      return m;
    });

    const cockpit = new THREE.Group();
    const paintMat = new THREE.MeshStandardMaterial({ color: "#0284c7", metalness: 0.75, roughness: 0.20 });
    const darkMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.6 });
    const mirGlass = new THREE.MeshStandardMaterial({ color: "#7dd3fc", metalness: 0.9, roughness: 0.08 });

    addMesh(cockpit, new THREE.BoxGeometry(1.48, 0.10, 1.35), paintMat, { y: 0.70, z: -1.52, rx: 0.08, cast: false });
    for (const s of [-0.68, 0.68]) {
      addMesh(cockpit, new THREE.BoxGeometry(0.07, 0.92, 0.07), darkMat, { x: s, y: 1.38, z: -0.74, cast: false });
      addMesh(cockpit, new THREE.BoxGeometry(0.18, 0.12, 0.06), paintMat, { x: s * 1.18, y: 0.96, z: -0.88, cast: false });
      addMesh(cockpit, new THREE.BoxGeometry(0.15, 0.09, 0.02), mirGlass, { x: s * 1.18, y: 0.96, z: -0.84, cast: false });
    }
    addMesh(cockpit, new THREE.BoxGeometry(0.28, 0.09, 0.04), darkMat, { y: 1.66, z: -0.68, cast: false });
    addMesh(cockpit, new THREE.BoxGeometry(0.24, 0.07, 0.02), mirGlass, { y: 1.66, z: -0.65, cast: false });

    const wiperPivotL = new THREE.Group(); wiperPivotL.position.set(-0.32, 0.80, -0.86);
    const wiperPivotR = new THREE.Group(); wiperPivotR.position.set(0.22, 0.80, -0.86);
    addMesh(wiperPivotL, new THREE.BoxGeometry(0.54, 0.025, 0.025), darkMat, { x: 0.27, cast: false });
    addMesh(wiperPivotR, new THREE.BoxGeometry(0.54, 0.025, 0.025), darkMat, { x: 0.27, cast: false });
    cockpit.add(wiperPivotL, wiperPivotR);
    root.add(cockpit);

    const rain = addRainSystem(root);

    return (dt, nowMs, st, rt) => {
      const dr = rt.drive;
      cockpit.position.set(dr.x, 0, dr.z);
      cockpit.rotation.y = -dr.yaw;

      const isRain = (st.settings?.weather || "clear") === "drizzle";
      updateRain(rain, dt, dr.x, dr.z, isRain);
      if (isRain) {
        const sweep = 0.05 + Math.abs(Math.sin(nowMs / 480)) * 1.25;
        wiperPivotL.rotation.z = sweep;
        wiperPivotR.rotation.z = sweep;
      } else {
        wiperPivotL.rotation.z = 0.04;
        wiperPivotR.rotation.z = 0.04;
      }

      dr.traffic.forEach((tc, i) => {
        const m = trafficMeshes[i];
        m.position.set(tc.x, 0.04, tc.z);
        for (const w of m.userData.wheels || []) {
          w.rotation.x += dt * tc.speed * 2.5 * (tc.dir > 0 ? 1 : -1);
        }
      });
    };
  }

  if (sceneName === "forecourt") {
    engine.configureAtmosphere(hour, { weather });
    const f = runtime.forecourt;
    const brandCol = f.stationType === "supermarket" ? "#0284c7" : f.stationType === "mainRoad" ? "#dc2626" : "#059669";

    addMesh(root, new THREE.PlaneGeometry(42, 42), new THREE.MeshStandardMaterial({ color: "#334155", roughness: weather === "drizzle" ? 0.2 : 0.78 }), { rx: -Math.PI / 2, cast: false });
    addMesh(root, new THREE.BoxGeometry(14, 0.7, 12), new THREE.MeshStandardMaterial({ color: brandCol, roughness: 0.4 }), { y: 4.3, z: -1 });
    const canopyLight = new THREE.PointLight(0xfffbeb, 8, 18);
    canopyLight.position.set(0, 3.6, -1.5);
    root.add(canopyLight);

    const pillMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.5, roughness: 0.35 });
    for (const [px, pz] of [[-5.5, -5], [5.5, -5], [-5.5, 3], [5.5, 3]]) {
      addMesh(root, new THREE.CylinderGeometry(0.2, 0.2, 4.0, 12), pillMat, { x: px, y: 2.0, z: pz });
    }

    addMesh(root, new THREE.BoxGeometry(2.8, 0.2, 1.2), new THREE.MeshStandardMaterial({ color: "#94a3b8" }), { y: 0.1, z: -2.4 });
    addMesh(root, new THREE.BoxGeometry(1.15, 1.9, 0.65), new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.35, roughness: 0.35 }), { y: 1.15, z: -2.4 });
    addMesh(root, new THREE.BoxGeometry(1.25, 0.3, 0.72), new THREE.MeshStandardMaterial({ color: brandCol }), { y: 2.15, z: -2.4 });

    const lcd = tex.makeSignMaterial(() => {}, 256, 128, 0.95);
    addMesh(root, new THREE.BoxGeometry(0.96, 0.56, 0.04), lcd.material, { y: 1.48, z: -2.05, cast: false });
    const nozzleMat = new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.3 });
    addMesh(root, new THREE.BoxGeometry(0.14, 0.42, 0.18), nozzleMat, { x: 0.62, y: 1.15, z: -2.25 });

    const myCar = engine.assets.instantiateCar("#0284c7");
    myCar.position.set(-2.5, 0.02, -1.6);
    myCar.rotation.y = Math.PI / 2;
    root.add(myCar);

    addMesh(root, new THREE.BoxGeometry(11, 3.6, 4), new THREE.MeshStandardMaterial({ color: "#f1f5f9", roughness: 0.7 }), { y: 1.8, z: -9.5 });
    addMesh(root, new THREE.BoxGeometry(6.5, 2.0, 0.1), new THREE.MeshStandardMaterial({ map: tex.maps.window, emissive: "#bae6fd", emissiveIntensity: 0.35 }), { y: 1.4, z: -7.45 });

    let lastKey = "";
    const rain = addRainSystem(root);
    return (dt, nowMs, st, rt) => {
      const fc = rt.forecourt;
      const k = `${fc.costPence}_${fc.litresPumped.toFixed(2)}_${fc.pricePerLitre}`;
      if (k !== lastKey) {
        lastKey = k;
        const ctx = lcd.canvas.getContext("2d");
        ctx.fillStyle = "#0b1320"; ctx.fillRect(0, 0, 256, 128);
        ctx.strokeStyle = "#334155"; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 252, 124);
        ctx.fillStyle = "#94a3b8"; ctx.font = "bold 16px monospace"; ctx.fillText(`UNLEADED ${fc.pricePerLitre.toFixed(1)}p/L`, 14, 24);
        ctx.fillStyle = "#4ade80"; ctx.font = "900 44px monospace"; ctx.fillText(`£${(fc.costPence / 100).toFixed(2)}`, 14, 72);
        ctx.fillStyle = "#38bdf8"; ctx.font = "bold 28px monospace"; ctx.fillText(`${fc.litresPumped.toFixed(2)} L`, 14, 112);
        lcd.texture.needsUpdate = true;
      }
      nozzleMat.emissive.set(fc.isPumping ? "#22c55e" : "#000000");
      updateRain(rain, dt, 0, 0, (st.settings?.weather || "clear") === "drizzle");
    };
  }

  if (sceneName === "supermarket") {
    const shop = runtime.shop;
    const isBudget = shop.storeType === "budget";
    const brandCol = isBudget ? "#0f766e" : "#1d4ed8";
    const accentCol = isBudget ? "#f59e0b" : "#ef4444";

    engine.configureAtmosphere(hour, { isIndoor: true });

    addMesh(root, new THREE.BoxGeometry(28, 0.1, 9), new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.8 }), { y: -0.05, z: 12.5, cast: false });
    const parkedCar = engine.assets.instantiateCar("#0284c7");
    parkedCar.position.set(-4.4, 0.02, 12.6);
    parkedCar.rotation.y = Math.PI / 2;
    root.add(parkedCar);
    engine.registerInteractable(parkedCar, { action: "leave_supermarket", range: 5.8, prompt: "Get in Car & Drive" });
    engine.addCollider(-6.6, -2.2, 11.6, 13.6);
    engine.addLabel({ x: -4.4, y: 2.1, z: 12.6, text: "🚗 Your Car", sub: "Tap to leave store", maxDist: 9 });

    addMesh(root, new THREE.BoxGeometry(16.4, 0.1, 18.2), tex.getTiledMaterial("tile", 10, 11, { roughness: 0.24, metalness: 0.08 }), { y: -0.05, z: -0.5, cast: false });
    addMesh(root, new THREE.BoxGeometry(16.4, 0.12, 18.2), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.9 }), { y: 3.9, z: -0.5, cast: false });

    const stripMat = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 1.2 });
    for (const lx of [-4.6, 0, 4.6]) {
      for (const lz of [-6, -1.5, 3, 6.5]) {
        addMesh(root, new THREE.BoxGeometry(0.35, 0.06, 2.2), stripMat, { x: lx, y: 3.82, z: lz, cast: false });
      }
    }

    const wallMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.85 });
    const brandMat = new THREE.MeshStandardMaterial({ color: brandCol, roughness: 0.45 });
    const accentMat = new THREE.MeshStandardMaterial({ color: accentCol, roughness: 0.4 });
    addMesh(root, new THREE.BoxGeometry(16.6, 3.9, 0.25), wallMat, { y: 1.95, z: -9.6, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.25, 3.9, 18.4), wallMat, { x: -8.2, y: 1.95, z: -0.5, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.25, 3.9, 18.4), wallMat, { x: 8.2, y: 1.95, z: -0.5, cast: false });
    addMesh(root, new THREE.BoxGeometry(6.4, 3.9, 0.25), wallMat, { x: -5.0, y: 1.95, z: 8.5 });
    addMesh(root, new THREE.BoxGeometry(6.4, 3.9, 0.25), wallMat, { x: 5.0, y: 1.95, z: 8.5 });
    engine.addCollider(-8.2, -1.8, 8.3, 8.7);
    engine.addCollider(1.8, 8.2, 8.3, 8.7);

    addMesh(root, new THREE.BoxGeometry(16.6, 1.1, 0.35), brandMat, { y: 3.45, z: 8.75 });
    addMesh(root, new THREE.BoxGeometry(16.6, 0.2, 0.38), accentMat, { y: 2.82, z: 8.78 });
    engine.addLabel({
      x: 0, y: 3.65, z: 9.0,
      text: isBudget ? "🛒 BUDGET MART" : "🏪 MEGA MARKET",
      sub: !isBudget && hour >= 19 ? "YELLOW STICKER MARKDOWNS LIVE!" : "Walk through sliding doors",
      bg: isBudget ? "rgba(15,118,110,0.92)" : "rgba(29,78,216,0.92)", maxDist: 14,
    });

    const glassDoorMat = new THREE.MeshStandardMaterial({ map: tex.maps.window, color: "#e0f2fe", transparent: true, opacity: 0.72, roughness: 0.1, metalness: 0.2 });
    const doorL = addMesh(root, new THREE.BoxGeometry(1.75, 2.7, 0.08), glassDoorMat, { x: -0.9, y: 1.35, z: 8.5, cast: false });
    const doorR = addMesh(root, new THREE.BoxGeometry(1.75, 2.7, 0.08), glassDoorMat, { x: 0.9, y: 1.35, z: 8.5, cast: false });

    const promoStand = addMesh(root, new THREE.BoxGeometry(1.2, 1.44, 0.65), accentMat, { x: -3.2, y: 0.72, z: 6.0 });
    engine.registerInteractable(promoStand, { action: "view_store_promos", range: 4.5, prompt: "Check Weekly Offers Board" });
    engine.addCollider(-3.8, -2.6, 5.65, 6.35);
    engine.addLabel({ x: -3.2, y: 1.75, z: 6.0, text: isBudget ? "⭐ Fresh Picks Board" : "🏷 Weekly Deals Board", sub: "Tap for promos", color: "#fef08a", maxDist: 8 });

    const shopper = addHumanNPC(engine, root, 0.5, -1.5, { name: null, shirtColor: "#475569", trouserColor: "#1e293b", hairColor: "#78350f" });
    engine.colliders.pop();

    for (const ah of [
      { x: -4.6, title: "AISLE 1", sub: "Milk, Dairy & Bakery" },
      { x: 0.0,  title: "AISLE 2", sub: "Pasta, Sauces & Veg" },
      { x: 4.6,  title: "AISLE 3", sub: "Protein & Ready Meals" },
    ]) {
      addMesh(root, new THREE.BoxGeometry(2.4, 0.52, 0.14), brandMat, { x: ah.x, y: 3.25, z: 3.5 });
      engine.addLabel({ x: ah.x, y: 3.25, z: 3.6, text: ah.title, sub: ah.sub, bg: isBudget ? "rgba(15,118,110,0.9)" : "rgba(29,78,216,0.9)", maxDist: 14 });
    }

    const bayCoords = {
      bay_dairy:   { x: -6.8, faceDir: 1 },
      bay_bakery:  { x: -2.4, faceDir: -1 },
      bay_pasta:   { x: -2.1, faceDir: 1 },
      bay_produce: { x: 2.1,  faceDir: -1 },
      bay_protein: { x: 2.4,  faceDir: 1 },
      bay_meals:   { x: 6.8,  faceDir: -1 },
    };
    const ledgeMat = new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.45, roughness: 0.4 });
    for (const rs of [
      { x: -7.25, chilled: true }, { x: -2.25, chilled: false },
      { x: 2.25, chilled: true },  { x: 7.25, chilled: true },
    ]) {
      addMesh(root, new THREE.BoxGeometry(0.55, 2.5, 9.2), new THREE.MeshStandardMaterial({ color: rs.chilled ? "#dbeafe" : "#e2e8f0", roughness: 0.45 }), { x: rs.x, y: 1.25, z: -1.8 });
      addMesh(root, new THREE.BoxGeometry(0.85, 0.18, 9.3), brandMat, { x: rs.x, y: 2.56, z: -1.8 });
      for (const sy of [0.85, 1.55]) addMesh(root, new THREE.BoxGeometry(1.28, 0.06, 9.2), ledgeMat, { x: rs.x, y: sy, z: -1.8 });
      engine.addCollider(rs.x - 0.55, rs.x + 0.55, -6.5, 2.9);
    }

    const skuSlotRefs = [];
    for (const bay of runtime.bays) {
      const cfg = bayCoords[bay.id];
      if (!cfg) continue;
      const baySkus = runtime.getSkusForBay(bay.id, true);
      baySkus.forEach((sku, idx) => {
        if (isBudget && sku.inBudgetMart === false) return;
        const isTop = idx < 2;
        const zSlot = (idx % 2 === 0) ? 0.5 : -3.8;
        const shelfY = isTop ? 1.58 : 0.88;
        const prodX = cfg.x + cfg.faceDir * 0.05;

        const ticket = runtime.getTicket(sku);
        const isYellow = ticket.badge && ticket.badge.includes("YELLOW");
        const isLoyalty = ticket.badge && ticket.badge.includes("LOYALTY");
        const isMulti = ticket.badge && ticket.badge.includes("FOR");

        const unitGroups = [];
        for (let u = 0; u < 3; u++) {
          const uz = zSlot - 0.6 + u * 0.6;
          const pg = buildRealProductGroup(engine, sku, isYellow);
          pg.position.set(prodX, shelfY, uz);
          root.add(pg);
          engine.registerInteractable(pg, {
            action: "pick_3d_sku", skuId: sku.id, range: 5.5,
            prompt: `Pick ${sku.short} (£${(ticket.unitPricePence / 100).toFixed(2)})`,
          });
          unitGroups.push(pg);
        }

        const railCol = isYellow ? "#facc15" : isLoyalty ? "#2563eb" : isMulti ? "#dc2626" : "#ffffff";
        addMesh(root, new THREE.BoxGeometry(0.06, 0.09, 1.55), new THREE.MeshStandardMaterial({ color: railCol, emissive: isYellow ? "#eab308" : "#000000", emissiveIntensity: isYellow ? 0.5 : 0 }), { x: prodX + cfg.faceDir * 0.22, y: shelfY - 0.03, z: zSlot, cast: false });

        const lbl = engine.addLabel({
          x: prodX + cfg.faceDir * 0.25, y: shelfY + 0.50, z: zSlot,
          text: `${sku.short} • £${(ticket.unitPricePence / 100).toFixed(2)}`,
          sub: ticket.badge ? `${ticket.badge} (${ticket.shelfLifeDays}d)` : `${sku.brandTag} • ${ticket.pencePerServing}p/srv`,
          color: isYellow ? "#fef08a" : "#ffffff",
          bg: isYellow ? "rgba(133, 77, 14, 0.92)" : isLoyalty ? "rgba(29, 78, 216, 0.9)" : "rgba(15, 23, 42, 0.86)",
          maxDist: 5.8,
        });
        skuSlotRefs.push({ sku, ticket, unitGroups, lbl });
      });
    }

    const till = addMesh(root, new THREE.BoxGeometry(2.2, 1.1, 1.1), new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.45, metalness: 0.3 }), { x: 5.0, y: 0.55, z: 6.2 });
    addMesh(root, new THREE.BoxGeometry(0.65, 0.48, 0.08), new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#38bdf8", emissiveIntensity: 0.8 }), { x: 5.0, y: 1.38, z: 6.0 });
    addMesh(root, new THREE.CylinderGeometry(0.04, 0.04, 1.4, 8), ledgeMat, { x: 5.8, y: 1.6, z: 6.2 });
    addMesh(root, new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshStandardMaterial({ color: "#22c55e", emissive: "#22c55e", emissiveIntensity: 1.0 }), { x: 5.8, y: 2.35, z: 6.2, cast: false });
    engine.registerInteractable(till, { action: "checkout_3d", range: 5.0, prompt: "Scan & Pay at Self-Checkout" });
    engine.addCollider(3.9, 6.1, 5.65, 6.75);
    engine.addLabel({ x: 5.0, y: 2.1, z: 6.2, text: "🛒 Self-Checkout", sub: "Tap to scan & pay", color: "#4ade80", maxDist: 12 });

    const trolleyGroup = new THREE.Group();
    const wireMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.75, roughness: 0.25 });
    addMesh(trolleyGroup, new THREE.BoxGeometry(0.68, 0.05, 0.52), wireMat, { y: 0.68, z: -0.95, cast: false });
    addMesh(trolleyGroup, new THREE.BoxGeometry(0.72, 0.05, 0.05), accentMat, { y: 0.98, z: -0.68, cast: false });
    addMesh(trolleyGroup, new THREE.BoxGeometry(0.04, 0.32, 0.52), wireMat, { x: -0.34, y: 0.84, z: -0.95, cast: false });
    addMesh(trolleyGroup, new THREE.BoxGeometry(0.04, 0.32, 0.52), wireMat, { x: 0.34, y: 0.84, z: -0.95, cast: false });
    const trolleyItemsGroup = new THREE.Group();
    trolleyGroup.add(trolleyItemsGroup);
    root.add(trolleyGroup);

    let lastTrolleySig = "";

    return (dt, nowMs, st, rt) => {
      const cam = engine.camState;
      const distDoor = Math.abs(cam.z - 8.5) + Math.abs(cam.x) * 0.5;
      const slide = Math.max(0, Math.min(1, (4.4 - distDoor) / 2.2)) * 1.45;
      doorL.position.x = -0.9 - slide;
      doorR.position.x = 0.9 + slide;

      shopper.root.position.z = -1.5 + Math.sin(nowMs / 3500) * 3.4;
      shopper.root.rotation.y = Math.cos(nowMs / 3500) > 0 ? 0 : Math.PI;

      trolleyGroup.visible = cam.z < 9.5;
      if (trolleyGroup.visible) {
        trolleyGroup.position.set(cam.x, 0, cam.z);
        trolleyGroup.rotation.y = -cam.yaw;
      }

      const sig = JSON.stringify(rt.shop.trolley);
      if (sig !== lastTrolleySig) {
        lastTrolleySig = sig;
        const needed = new Set(rt.shop.shoppingList.filter((i) => !rt.isListGroupSatisfied(i.group)).map((x) => x.group));
        for (const sref of skuSlotRefs) {
          const taken = rt.shop.trolley[sref.sku.id] || 0;
          const rem = Math.max(0, 3 - taken);
          sref.unitGroups.forEach((ug, idx) => { ug.visible = idx < rem; });
          const onList = needed.has(sref.sku.listGroup);
          sref.lbl.text = `${onList ? "🎯 " : ""}${sref.sku.short} • £${(sref.ticket.unitPricePence / 100).toFixed(2)}`;
        }

        while (trolleyItemsGroup.children.length > 0) trolleyItemsGroup.remove(trolleyItemsGroup.children[0]);
        let slot = 0;
        for (const [skuId, qty] of Object.entries(rt.shop.trolley)) {
          const sku = rt.skusById[skuId];
          if (!sku || qty <= 0) continue;
          const pMat = tex.getProductMaterial(sku, false);
          for (let q = 0; q < qty && slot < 6; q++) {
            const ox = ((slot % 3) - 1) * 0.19;
            const oz = -0.95 + (Math.floor(slot / 3) - 0.3) * 0.18;
            addMesh(trolleyItemsGroup, new THREE.BoxGeometry(0.15, 0.21, 0.15), pMat, { x: ox, y: 0.82, z: oz, cast: false });
            slot++;
          }
        }
      }
    };
  }

  if (sceneName === "work") {
    engine.configureAtmosphere(hour, { isIndoor: true });
    addMesh(root, new THREE.BoxGeometry(10, 0.1, 9), new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.8 }), { y: -0.05, cast: false });
    addMesh(root, new THREE.BoxGeometry(10, 0.1, 9), new THREE.MeshStandardMaterial({ color: "#f8fafc" }), { y: 3.1, cast: false });
    const wMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.85 });
    addMesh(root, new THREE.BoxGeometry(10, 3.1, 0.2), wMat, { y: 1.55, z: -4.5, cast: false });
    addMesh(root, new THREE.BoxGeometry(10, 3.1, 0.2), wMat, { y: 1.55, z: 4.5, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.2, 3.1, 9), wMat, { x: -5, y: 1.55, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.2, 3.1, 9), wMat, { x: 5, y: 1.55, cast: false });
    addMesh(root, new THREE.BoxGeometry(5.5, 1.7, 0.08), new THREE.MeshStandardMaterial({ map: tex.maps.window, emissive: "#bae6fd", emissiveIntensity: 0.4 }), { y: 1.7, z: -4.36 });

    const desk = addMesh(root, new THREE.BoxGeometry(2.4, 0.80, 1.1), tex.getTiledMaterial("wood", 2, 1, { color: "#d97706", roughness: 0.45 }), { y: 0.40, z: -2.2 });
    const monFrame = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.3 });
    addMesh(root, new THREE.BoxGeometry(0.78, 0.48, 0.06), monFrame, { x: -0.45, y: 1.15, z: -2.4 });
    addMesh(root, new THREE.BoxGeometry(0.72, 0.42, 0.03), new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#38bdf8", emissiveIntensity: 0.85 }), { x: -0.45, y: 1.15, z: -2.35 });
    addMesh(root, new THREE.BoxGeometry(0.78, 0.48, 0.06), monFrame, { x: 0.45, y: 1.15, z: -2.4 });
    addMesh(root, new THREE.BoxGeometry(0.72, 0.42, 0.03), new THREE.MeshStandardMaterial({ color: "#4ade80", emissive: "#4ade80", emissiveIntensity: 0.75 }), { x: 0.45, y: 1.15, z: -2.35 });
    engine.registerInteractable(desk, { action: "work_terminal", range: 4.8, prompt: "Log Shift / Overtime" });
    engine.addCollider(-1.25, 1.25, -2.8, -1.6);
    engine.addLabel({ x: 0, y: 1.85, z: -2.2, text: "💻 Your Workstation", sub: "Shift, Overtime & Cash Side-Gig", color: "#38bdf8" });

    const exitDoor = addMesh(root, new THREE.BoxGeometry(1.2, 2.3, 0.14), new THREE.MeshStandardMaterial({ map: tex.maps.door }), { y: 1.15, z: 4.35 });
    engine.registerInteractable(exitDoor, { action: "leave_work", range: 4.6, prompt: "Exit to Car Park" });
    engine.addLabel({ x: 0, y: 2.45, z: 4.2, text: "🚪 Exit to Car Park", sub: "Drive home or to shops" });
    return () => {};
  }

  if (sceneName === "cruise_sea") {
    engine.configureAtmosphere(13, { isCruise: true });
    const cr = runtime.cruise;

    const ocean = addMesh(root, new THREE.PlaneGeometry(160, 160), tex.getTiledMaterial("water", 28, 28, { roughness: 0.14, metalness: 0.28 }), { rx: -Math.PI / 2, y: -3.2, z: -15, cast: false });
    addMesh(root, new THREE.BoxGeometry(8.6, 0.1, 24), tex.getTiledMaterial("wood", 4, 12, { roughness: 0.55 }), { y: -0.05, z: -1, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.6, 5.2, 24), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.35 }), { x: 4.4, y: 2.6, z: -1 });
    engine.addCollider(4.0, 4.8, -13, 11);
    addMesh(root, new THREE.CylinderGeometry(1.2, 1.5, 3.6, 16), new THREE.MeshStandardMaterial({ color: "#f59e0b", roughness: 0.35 }), { x: 6.2, y: 6.4, z: -5 });
    addMesh(root, new THREE.BoxGeometry(0.08, 1.0, 24), new THREE.MeshStandardMaterial({ color: "#7dd3fc", transparent: true, opacity: 0.45, roughness: 0.08 }), { x: -4.2, y: 0.55, z: -1, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.14, 0.08, 24), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.25 }), { x: -4.2, y: 1.08, z: -1 });
    engine.addCollider(-4.4, -4.0, -13, 11);

    const lounger = addMesh(root, new THREE.BoxGeometry(0.9, 0.35, 2.1), new THREE.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.6 }), { x: -2.4, y: 0.35, z: 2.2 });
    engine.registerInteractable(lounger, { action: "cruise_sea_act", actId: "balcony", range: 5.0, prompt: "Relax on Sun Lounger" });
    const lblBal = engine.addLabel({ x: -2.4, y: 1.35, z: 2.2, text: cr.booking.cabinType === "balcony" ? "🌊 Balcony Lounger" : "☀️ Promenade Lounger", sub: "£0 Included • -15 Stress", color: "#4ade80" });

    const buffet = addMesh(root, new THREE.BoxGeometry(0.35, 2.5, 2.6), new THREE.MeshStandardMaterial({ map: tex.maps.window, color: "#fef08a", emissive: "#f59e0b", emissiveIntensity: 0.35 }), { x: 3.95, y: 1.35, z: -1.5 });
    engine.registerInteractable(buffet, { action: "cruise_sea_act", actId: "buffet", range: 5.2, prompt: "Eat at Horizon Buffet" });
    const lblBuf = engine.addLabel({ x: 3.7, y: 2.95, z: -1.5, text: "🍽 Horizon Buffet", sub: "£0 Included • +30 Energy", color: "#4ade80" });

    const bar = addMesh(root, new THREE.BoxGeometry(1.8, 1.1, 2.6), new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.3, metalness: 0.4 }), { x: 2.8, y: 0.55, z: -6.5 });
    engine.registerInteractable(bar, { action: "cruise_sea_act", actId: "bar", range: 5.0, prompt: "Order Atrium Cocktail" });
    const lblBar = engine.addLabel({ x: 2.8, y: 1.9, z: -6.5, text: "🍹 Atrium Bar", sub: cr.booking.includeDrinksPackage ? "£0 (Drinks Pkg)" : "£7.25 PAYG • -14 Stress", color: "#fbbf24" });

    const coffee = addMesh(root, new THREE.BoxGeometry(1.5, 1.1, 2.0), new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.5 }), { x: 2.8, y: 0.55, z: 4.5 });
    engine.registerInteractable(coffee, { action: "cruise_sea_act", actId: "coffee", range: 5.0, prompt: "Order Speciality Coffee" });
    const lblCof = engine.addLabel({ x: 2.8, y: 1.9, z: 4.5, text: "☕ Speciality Coffee", sub: cr.booking.includeDrinksPackage ? "£0 (Drinks Pkg)" : "£4.50 PAYG • +15 Energy", color: "#fbbf24" });

    return (dt, nowMs, st, rt) => {
      ocean.position.y = -3.2 + Math.sin(nowMs / 800) * 0.14;
      const used = rt.cruise.usedActions;
      if (used.includes("balcony")) { lblBal.sub = "DONE ✓"; lblBal.color = "#94a3b8"; }
      if (used.includes("buffet"))  { lblBuf.sub = "DONE ✓"; lblBuf.color = "#94a3b8"; }
      if (used.includes("bar"))     { lblBar.sub = "DONE ✓"; lblBar.color = "#94a3b8"; }
      if (used.includes("coffee"))  { lblCof.sub = "DONE ✓"; lblCof.color = "#94a3b8"; }
    };
  }

  if (sceneName === "cruise_port") {
    engine.configureAtmosphere(11, { isCruise: true });
    const cr = runtime.cruise;

    addMesh(root, new THREE.PlaneGeometry(140, 140), tex.getTiledMaterial("water", 24, 24, { roughness: 0.14, metalness: 0.25 }), { rx: -Math.PI / 2, y: -1.4, z: -4, cast: false });
    addMesh(root, new THREE.BoxGeometry(14, 0.2, 26), tex.getTiledMaterial("paving", 6, 11, { roughness: 0.8 }), { y: -0.05, cast: false });

    addMesh(root, new THREE.BoxGeometry(8.5, 7.2, 28), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.35 }), { x: -12.5, y: 2.8, z: -2 });
    addMesh(root, new THREE.BoxGeometry(7.2, 3.0, 22), new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.35 }), { x: -12.5, y: 7.5, z: -2 });
    addMesh(root, new THREE.CylinderGeometry(1.3, 1.6, 3.6, 16), new THREE.MeshStandardMaterial({ color: "#f59e0b", roughness: 0.3 }), { x: -12.5, y: 10.6, z: -5 });

    const gangway = addMesh(root, new THREE.BoxGeometry(3.8, 0.2, 1.8), new THREE.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.4 }), { x: -6.8, y: 0.65, z: 6.5 });
    engine.registerInteractable(gangway, { action: "board_ship_home", range: 5.8, prompt: "Board Ship & Sail Home" });
    engine.addLabel({ x: -6.2, y: 2.1, z: 6.5, text: "🚢 Ship Gangway", sub: "Board before 16:30 All-Aboard!", color: "#4ade80", maxDist: 16 });

    for (const h of [{ z: -8, c: "#fbbf24" }, { z: -3, c: "#f87171" }, { z: 2, c: "#60a5fa" }, { z: 7, c: "#34d399" }]) {
      addMesh(root, new THREE.BoxGeometry(4.4, 6.4, 4.6), new THREE.MeshStandardMaterial({ color: h.c, roughness: 0.82 }), { x: 9.2, y: 3.2, z: h.z });
      addMesh(root, new THREE.ConeGeometry(3.5, 1.8, 4), tex.getTiledMaterial("roof", 2, 2), { x: 9.2, y: 7.3, z: h.z, ry: Math.PI / 4 });
      addMesh(root, new THREE.BoxGeometry(0.1, 1.5, 2.2), new THREE.MeshStandardMaterial({ map: tex.maps.window, roughness: 0.1 }), { x: 6.95, y: 3.8, z: h.z });
    }

    const coach = addMesh(root, new THREE.BoxGeometry(2.4, 2.6, 6.5), new THREE.MeshStandardMaterial({ color: "#1d4ed8", metalness: 0.4, roughness: 0.3 }), { x: -2.2, y: 1.35, z: -4.5 });
    engine.registerInteractable(coach, { action: "cruise_port_act", actId: "official_excursion", range: 6.0, prompt: "Board Official Excursion (£75)" });
    const lCoach = engine.addLabel({ x: -2.2, y: 3.1, z: -4.5, text: "🚌 Official Excursion", sub: "£75 • Guaranteed Return • 3h30m", color: "#fbbf24", maxDist: 16 });

    const bus = addMesh(root, new THREE.BoxGeometry(1.6, 2.2, 2.2), new THREE.MeshStandardMaterial({ color: "#059669", roughness: 0.4 }), { x: 2.6, y: 1.1, z: -6.5 });
    engine.registerInteractable(bus, { action: "cruise_port_act", actId: "diy_bus", range: 5.5, prompt: "Take DIY Local Bus (£6)" });
    const lBus = engine.addLabel({ x: 2.6, y: 2.65, z: -6.5, text: "🚏 DIY Local Bus (£6)", sub: "Watch 16:30 Clock! • 2h30m", color: "#4ade80", maxDist: 16 });

    const bakery = addMesh(root, new THREE.BoxGeometry(1.8, 2.2, 2.8), new THREE.MeshStandardMaterial({ color: "#b45309", roughness: 0.7 }), { x: 5.6, y: 1.1, z: 1.8 });
    engine.registerInteractable(bakery, { action: "cruise_port_act", actId: "backstreet_bakery", range: 5.5, prompt: "Visit Local Bakery (£4.50)" });
    const lBak = engine.addLabel({ x: 5.4, y: 2.65, z: 1.8, text: "🥐 Local Bakery (£4.50)", sub: "Skip £18 waterfront • 45m", color: "#fef08a", maxDist: 15 });

    const stall = addMesh(root, new THREE.BoxGeometry(1.6, 2.0, 2.4), new THREE.MeshStandardMaterial({ color: "#7c3aed", roughness: 0.6 }), { x: 5.6, y: 1.0, z: 6.5 });
    engine.registerInteractable(stall, { action: "cruise_port_act", actId: "souvenir", range: 5.5, prompt: "Buy Cruise Souvenir (£12)" });
    const lSouv = engine.addLabel({ x: 5.4, y: 2.55, z: 6.5, text: `🎁 ${cr.booking.souvenirName} (£12)`, sub: "3D trophy for home • 30m", color: "#f59e0b", maxDist: 15 });

    return (dt, nowMs, st, rt) => {
      const pu = rt.cruise.portUsed;
      if (pu.includes("official_excursion")) { lCoach.sub = "DONE ✓"; lCoach.color = "#94a3b8"; }
      if (pu.includes("diy_bus"))            { lBus.sub = "DONE ✓"; lBus.color = "#94a3b8"; }
      if (pu.includes("backstreet_bakery"))  { lBak.sub = "DONE ✓"; lBak.color = "#94a3b8"; }
      if (pu.includes("souvenir"))           { lSouv.sub = "ON BEDROOM SHELF ✓"; lSouv.color = "#94a3b8"; }
    };
  }

  return () => {};
}
