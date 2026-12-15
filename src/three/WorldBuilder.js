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

function addContactShadow(parent, shadowTex, x, z, sx, sz, opacity = 0.52) {
  const mat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity, depthWrite: false });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.022, z);
  parent.add(m);
  return m;
}

// Fast Single-Pass Indoor Shadow SpotLight (1 GPU pass vs 6 cubemap passes for PointLight!)
function addIndoorShadowSpot(parent, x, y, z, tx, ty, tz, intensity = 22, distance = 18) {
  const spot = new THREE.SpotLight(0xfff7e6, intensity, distance, Math.PI / 2.2, 0.55, 1.3);
  spot.position.set(x, y, z);
  spot.target.position.set(tx, ty, tz);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0012;
  spot.shadow.normalBias = 0.025;
  parent.add(spot);
  parent.add(spot.target);
  return spot;
}

function addTree(engine, parent, x, z, scale = 1.0) {
  const textures = engine.textures;
  const glbTree = engine.assets.instantiateModel("tree");
  if (glbTree) {
    glbTree.group.position.set(x, 0, z);
    glbTree.group.scale.multiplyScalar(scale);
    addContactShadow(parent, textures.maps.shadow, x, z, 3.4 * scale, 3.4 * scale, 0.48);
    parent.add(glbTree.group);
    return glbTree.group;
  }

  const g = new THREE.Group();
  g.position.set(x, 0, z);
  addContactShadow(g, textures.maps.shadow, 0, 0, 3.6 * scale, 3.6 * scale, 0.50);

  const trunkMat = new THREE.MeshStandardMaterial({ color: "#78350f", map: textures.maps.wood, roughness: 0.92 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: "#166534", map: textures.maps.grass, roughness: 0.88 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: "#15803d", map: textures.maps.grass, roughness: 0.85 });
  const leafMat3 = new THREE.MeshStandardMaterial({ color: "#22c55e", map: textures.maps.grass, roughness: 0.82 });

  addMesh(g, new THREE.CylinderGeometry(0.16 * scale, 0.25 * scale, 2.4 * scale, 10), trunkMat, { y: 1.2 * scale });
  addMesh(g, new THREE.DodecahedronGeometry(1.32 * scale, 1), leafMat1, { y: 2.95 * scale });
  addMesh(g, new THREE.DodecahedronGeometry(0.92 * scale, 1), leafMat2, { x: 0.78 * scale, y: 2.55 * scale, z: 0.52 * scale });
  addMesh(g, new THREE.DodecahedronGeometry(0.95 * scale, 1), leafMat3, { x: -0.68 * scale, y: 2.68 * scale, z: -0.48 * scale });
  addMesh(g, new THREE.DodecahedronGeometry(0.76 * scale, 1), leafMat2, { x: 0.15 * scale, y: 3.72 * scale, z: -0.20 * scale });
  parent.add(g);
  return g;
}

function addFlowerbed(parent, x, z, sx, sz) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  addMesh(g, new THREE.BoxGeometry(sx, 0.14, sz), new THREE.MeshStandardMaterial({ color: "#451a03", roughness: 0.98 }), { y: 0.07 });
  const cols = ["#f43f5e", "#facc15", "#a855f7", "#fb923c", "#f472b6"];
  const bushMat = new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.88 });
  const count = Math.max(3, Math.floor(sx * 2.2));
  for (let i = 0; i < count; i++) {
    const fx = -sx / 2 + 0.35 + (i / Math.max(1, count - 1)) * (sx - 0.7);
    const fz = ((i % 2) - 0.5) * (sz * 0.35);
    addMesh(g, new THREE.DodecahedronGeometry(0.22, 0), bushMat, { x: fx, y: 0.22, z: fz });
    addMesh(g, new THREE.SphereGeometry(0.085, 8, 6), new THREE.MeshStandardMaterial({ color: cols[i % cols.length], roughness: 0.6 }), { x: fx + 0.05, y: 0.36, z: fz + 0.04, cast: false });
  }
  parent.add(g);
}

function addUKHouseExterior(engine, parent, cx, cz, isParentsHome = false, hour = 12, includeGarage = false) {
  const tex = engine.textures;
  const g = new THREE.Group();
  g.position.set(cx, 0, cz);

  // Drop-in Artist .GLB House Override if enabled in modelsManifest.json!
  const glbHouse = engine.assets.instantiateModel("house-exterior");
  if (glbHouse) {
    g.add(glbHouse.group);
    if (isParentsHome) {
      engine.addCollider(cx - 4.3, cx + 4.3, cz - 3.7, cz + 3.7);
      const hitDoor = addMesh(g, new THREE.BoxGeometry(1.6, 2.4, 0.6), new THREE.MeshBasicMaterial({ visible: false }), { x: 1.2, y: 1.2, z: 3.8, cast: false, receive: false });
      engine.registerInteractable(hitDoor, { action: "enter_home", range: 6.5, prompt: "Enter Parents' House (No. 42)" });
      engine.addLabel({ x: cx + 1.2, y: 2.8, z: cz + 3.9, text: "🏠 Front Door", sub: "Tap to enter", maxDist: 10 });
    }
    parent.add(g);
    return g;
  }

  const brickMat = tex.getTiledMaterial("brick", 3.4, 2.3, { roughness: 0.88, bumpScale: 0.07 });
  const roofMat = tex.getTiledMaterial("roof", 4, 2.2, { roughness: 0.78, bumpScale: 0.05 });
  const whiteTrim = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.40 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.45, metalness: 0.4 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: "#d6d3d1", roughness: 0.85 });

  const winGlow = hour >= 18 ? 0.90 : 0.04;
  const winMat = new THREE.MeshStandardMaterial({
    map: tex.maps.window,
    color: hour >= 18 ? "#fef08a" : "#ffffff",
    emissive: hour >= 18 ? "#f59e0b" : "#000000",
    emissiveIntensity: winGlow,
    roughness: 0.08,
    metalness: 0.20,
  });

  addMesh(g, new THREE.BoxGeometry(8.6, 5.7, 7.4), brickMat, { y: 2.85 });
  if (isParentsHome) engine.addCollider(cx - 4.3, cx + 4.3, cz - 3.7, cz + 3.7);

  for (const qx of [-4.28, 4.28]) {
    for (let qy = 0.4; qy < 5.5; qy += 0.65) {
      addMesh(g, new THREE.BoxGeometry(0.18, 0.34, 0.24), stoneMat, { x: qx, y: qy, z: 3.68 });
    }
  }

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-4.1, 0); roofShape.lineTo(4.1, 0); roofShape.lineTo(0, 2.4); roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 9.2, bevelEnabled: false });
  roofGeo.rotateY(Math.PI / 2);
  roofGeo.translate(-4.6, 5.7, 0);
  addMesh(g, roofGeo, roofMat, {});
  addMesh(g, new THREE.CylinderGeometry(0.12, 0.14, 9.25, 8), roofMat, { y: 8.12, rz: Math.PI / 2 });

  addMesh(g, new THREE.BoxGeometry(9.2, 0.18, 0.22), whiteTrim, { y: 5.72, z: 4.02 });
  addMesh(g, new THREE.CylinderGeometry(0.06, 0.06, 9.25, 8), darkMetal, { y: 5.66, z: 4.14, rz: Math.PI / 2 });
  addMesh(g, new THREE.CylinderGeometry(0.055, 0.055, 5.65, 8), darkMetal, { x: -4.25, y: 2.82, z: 3.78 });

  addMesh(g, new THREE.BoxGeometry(0.90, 2.0, 0.90), brickMat, { x: -2.8, y: 7.8, z: -0.5 });
  const potMat = new THREE.MeshStandardMaterial({ color: "#b45309", roughness: 0.82 });
  addMesh(g, new THREE.CylinderGeometry(0.12, 0.15, 0.45, 10), potMat, { x: -2.98, y: 8.95, z: -0.5 });
  addMesh(g, new THREE.CylinderGeometry(0.12, 0.15, 0.45, 10), potMat, { x: -2.62, y: 8.95, z: -0.5 });

  for (const wx of [-2.3, 2.3]) {
    addMesh(g, new THREE.BoxGeometry(2.05, 1.54, 0.12), whiteTrim, { x: wx, y: 4.25, z: 3.72 });
    addMesh(g, new THREE.BoxGeometry(1.88, 1.38, 0.15), winMat, { x: wx, y: 4.25, z: 3.74 });
    addMesh(g, new THREE.BoxGeometry(2.18, 0.12, 0.24), stoneMat, { x: wx, y: 3.48, z: 3.78 });
    addMesh(g, new THREE.BoxGeometry(2.14, 0.14, 0.18), stoneMat, { x: wx, y: 5.05, z: 3.76 });
  }

  addMesh(g, new THREE.BoxGeometry(2.65, 0.85, 0.56), brickMat, { x: -2.2, y: 0.42, z: 3.92 });
  addMesh(g, new THREE.BoxGeometry(2.72, 0.12, 0.62), stoneMat, { x: -2.2, y: 0.88, z: 3.95 });
  addMesh(g, new THREE.BoxGeometry(2.58, 1.54, 0.52), whiteTrim, { x: -2.2, y: 1.66, z: 3.90 });
  addMesh(g, new THREE.BoxGeometry(2.42, 1.40, 0.56), winMat, { x: -2.2, y: 1.66, z: 3.92 });
  addMesh(g, new THREE.BoxGeometry(2.78, 0.24, 0.72), roofMat, { x: -2.2, y: 2.50, z: 3.98, rx: 0.22 });

  if (includeGarage) {
    addMesh(g, new THREE.BoxGeometry(3.8, 3.0, 6.2), brickMat, { x: 6.1, y: 1.5, z: -0.4 });
    addMesh(g, new THREE.BoxGeometry(4.0, 0.22, 6.5), roofMat, { x: 6.1, y: 3.06, z: -0.4 });
    addMesh(g, new THREE.BoxGeometry(2.7, 2.25, 0.12), new THREE.MeshStandardMaterial({ map: tex.maps.garage_door, roughness: 0.42 }), { x: 6.1, y: 1.15, z: 2.72 });
  }

  const doorMat = new THREE.MeshStandardMaterial({ map: tex.maps.door, roughness: 0.32, metalness: 0.12 });
  const doorMesh = addMesh(g, new THREE.BoxGeometry(1.15, 2.25, 0.14), doorMat, { x: 1.2, y: 1.15, z: 3.76 });

  if (isParentsHome) {
    addMesh(g, new THREE.BoxGeometry(2.05, 0.22, 1.25), roofMat, { x: 1.2, y: 2.60, z: 4.22, rx: 0.18 });
    addMesh(g, new THREE.BoxGeometry(0.10, 0.55, 0.10), whiteTrim, { x: 0.35, y: 2.30, z: 4.55 });
    addMesh(g, new THREE.BoxGeometry(0.10, 0.55, 0.10), whiteTrim, { x: 2.05, y: 2.30, z: 4.55 });
    addMesh(g, new THREE.BoxGeometry(1.45, 0.12, 0.85), stoneMat, { x: 1.2, y: 0.06, z: 4.05 });
    addMesh(g, new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#facc15", emissiveIntensity: 1.4 }), { x: 1.2, y: 2.40, z: 4.52, cast: false });

    const plaque = tex.makeSignMaterial((ctx, w, h) => {
      ctx.fillStyle = "#1e293b"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#f59e0b"; ctx.lineWidth = 10; ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.fillStyle = "#fef08a"; ctx.font = "900 66px serif"; ctx.textAlign = "center";
      ctx.fillText("No. 42", w / 2, 88);
    }, 256, 128, 0.2);
    addMesh(g, new THREE.BoxGeometry(0.42, 0.22, 0.04), plaque.material, { x: 0.35, y: 1.72, z: 3.75, cast: false });

    if (hour >= 17) {
      const porchLight = new THREE.PointLight(0xfde68a, 5.5, 11);
      porchLight.position.set(1.2, 2.35, 4.75);
      g.add(porchLight);
    }
    engine.registerInteractable(doorMesh, { action: "enter_home", range: 6.4, prompt: "Enter Parents' House (No. 42)" });
    engine.addLabel({ x: cx + 1.2, y: 2.95, z: cz + 3.9, text: "🏠 Front Door (No. 42)", sub: "Tap to go inside", color: "#ffffff", maxDist: 10 });
  }

  parent.add(g);
  return g;
}

function addHumanNPC(engine, parent, x, z, opts) {
  const { name, sub, shirtColor, trouserColor, hairColor, skinColor = "#e8b896", glasses = false, interact = null } = opts;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  addContactShadow(g, engine.textures.maps.shadow, 0, 0, 0.95, 0.95, 0.44);

  // Drop-in Rigged Artist .GLB Character (e.g. Kenney Mini Characters / Quaternius) if enabled!
  const glbChar = engine.assets.instantiateModel("human-character", { cloneMaterials: true });
  if (glbChar) {
    g.add(glbChar.group);
    if (glbChar.mixer) engine.addMixer(glbChar.mixer);
    if (interact) engine.registerInteractable(g, interact);
    engine.addCollider(x - 0.32, x + 0.32, z - 0.32, z + 0.32);
    if (name) engine.addLabel({ x, y: 2.12, z, text: name, sub, color: "#ffffff", maxDist: 9 });
    parent.add(g);
    return { root: g, upper: null, leftArm: null, rightArm: null, baseX: x, baseZ: z };
  }

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.78 });
  const trouserMat = new THREE.MeshStandardMaterial({ color: trouserColor, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.62 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.7 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.2 });

  addMesh(g, new THREE.BoxGeometry(0.15, 0.09, 0.24), shoeMat, { x: -0.12, y: 0.05, z: 0.04 });
  addMesh(g, new THREE.BoxGeometry(0.15, 0.09, 0.24), shoeMat, { x:  0.12, y: 0.05, z: 0.04 });
  addMesh(g, new THREE.CylinderGeometry(0.08, 0.075, 0.78, 10), trouserMat, { x: -0.12, y: 0.46 });
  addMesh(g, new THREE.CylinderGeometry(0.08, 0.075, 0.78, 10), trouserMat, { x:  0.12, y: 0.46 });

  const upper = new THREE.Group();
  addMesh(upper, new THREE.BoxGeometry(0.46, 0.64, 0.26), shirtMat, { y: 1.15 });
  addMesh(upper, new THREE.CylinderGeometry(0.07, 0.08, 0.10, 10), skinMat, { y: 1.50 });
  const leftArm = addMesh(upper, new THREE.CylinderGeometry(0.065, 0.058, 0.56, 10), shirtMat, { x: -0.31, y: 1.12 });
  const rightArm = addMesh(upper, new THREE.CylinderGeometry(0.065, 0.058, 0.56, 10), shirtMat, { x: 0.31, y: 1.12 });
  addMesh(upper, new THREE.SphereGeometry(0.06, 8, 8), skinMat, { x: -0.31, y: 0.82 });
  addMesh(upper, new THREE.SphereGeometry(0.06, 8, 8), skinMat, { x:  0.31, y: 0.82 });
  addMesh(upper, new THREE.SphereGeometry(0.16, 16, 12), skinMat, { y: 1.66 });
  addMesh(upper, new THREE.SphereGeometry(0.022, 8, 6), eyeMat, { x: -0.055, y: 1.68, z: 0.145, cast: false });
  addMesh(upper, new THREE.SphereGeometry(0.022, 8, 6), eyeMat, { x:  0.055, y: 1.68, z: 0.145, cast: false });
  addMesh(upper, new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat, { y: 1.69 });
  if (glasses) {
    const glMat = new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.7, roughness: 0.2 });
    addMesh(upper, new THREE.BoxGeometry(0.24, 0.05, 0.03), glMat, { y: 1.68, z: 0.155 });
  }
  g.add(upper);

  if (interact) engine.registerInteractable(g, interact);
  engine.addCollider(x - 0.32, x + 0.32, z - 0.32, z + 0.32);
  if (name) engine.addLabel({ x, y: 2.12, z, text: name, sub, color: "#ffffff", maxDist: 9 });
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
  const mat = new THREE.PointsMaterial({ color: 0xdbeafe, size: 0.11, transparent: true, opacity: 0.65 });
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
  mat.userData.shared = true;
  const accMat = new THREE.MeshStandardMaterial({ color: sku.accent || "#0284c7", roughness: 0.35, metalness: 0.15 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.4 });
  const metalMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.85, roughness: 0.25 });
  const darkTray = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.5 });

  const shape = sku.shape || "box";
  if (shape === "milk") {
    addMesh(g, new THREE.BoxGeometry(0.20, 0.34, 0.20), mat, { y: 0.17 });
    addMesh(g, new THREE.CylinderGeometry(0.045, 0.055, 0.05, 10), whiteMat, { y: 0.365 });
    addMesh(g, new THREE.CylinderGeometry(0.045, 0.045, 0.045, 10), accMat, { y: 0.405 });
  } else if (shape === "jar") {
    addMesh(g, new THREE.CylinderGeometry(0.095, 0.095, 0.30, 12), mat, { y: 0.15 });
    addMesh(g, new THREE.CylinderGeometry(0.075, 0.075, 0.045, 12), new THREE.MeshStandardMaterial({ color: "#f59e0b", metalness: 0.75, roughness: 0.25 }), { y: 0.32 });
  } else if (shape === "bread") {
    addMesh(g, new THREE.BoxGeometry(0.24, 0.26, 0.38), mat, { y: 0.13 });
    addMesh(g, new THREE.BoxGeometry(0.21, 0.045, 0.34), new THREE.MeshStandardMaterial({ color: sku.tier === "premium" ? "#78350f" : "#d97706", roughness: 0.85 }), { y: 0.275 });
  } else if (shape === "tin") {
    addMesh(g, new THREE.CylinderGeometry(0.09, 0.09, 0.26, 12), mat, { y: 0.14 });
    addMesh(g, new THREE.CylinderGeometry(0.094, 0.094, 0.025, 12), metalMat, { y: 0.275 });
  } else if (shape === "tub") {
    addMesh(g, new THREE.CylinderGeometry(0.105, 0.088, 0.26, 12), mat, { y: 0.13 });
    addMesh(g, new THREE.CylinderGeometry(0.112, 0.112, 0.035, 12), accMat, { y: 0.275 });
  } else if (shape === "tray" || shape === "meal") {
    addMesh(g, new THREE.BoxGeometry(0.28, 0.08, 0.36), darkTray, { y: 0.04 });
    addMesh(g, new THREE.BoxGeometry(0.27, 0.10, 0.34), mat, { y: 0.11 });
  } else if (shape === "eggs") {
    addMesh(g, new THREE.BoxGeometry(0.26, 0.14, 0.32), new THREE.MeshStandardMaterial({ color: "#d6d3d1", roughness: 0.9 }), { y: 0.07 });
    addMesh(g, new THREE.BoxGeometry(0.25, 0.06, 0.30), mat, { y: 0.155 });
  } else if (shape === "meal_deal") {
    addMesh(g, new THREE.BoxGeometry(0.22, 0.24, 0.20), mat, { y: 0.12, z: -0.06 });
    addMesh(g, new THREE.CylinderGeometry(0.05, 0.05, 0.30, 10), new THREE.MeshStandardMaterial({ color: "#ec4899", roughness: 0.28 }), { y: 0.15, z: 0.11 });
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

  // -------------------------------------------------------
  // 1. DRIVEWAY SCENE
  // -------------------------------------------------------
  if (sceneName === "driveway") {
    engine.configureAtmosphere(hour, { weather });

    addMesh(root, new THREE.PlaneGeometry(78, 62), tex.getTiledMaterial("grass", 20, 16, { roughness: 0.95 }), { rx: -Math.PI / 2, z: 2, cast: false });
    addMesh(root, new THREE.BoxGeometry(6.0, 0.06, 11.4), tex.getTiledMaterial("paving", 3.5, 6.5, { roughness: weather === "drizzle" ? 0.28 : 0.78, bumpScale: 0.06 }), { x: 2.3, y: 0.02, z: 3.2, cast: false });
    addMesh(root, new THREE.BoxGeometry(1.9, 0.06, 3.3), tex.getTiledMaterial("paving", 1.2, 2.2, { roughness: 0.78 }), { x: 1.2, y: 0.025, z: -1.4, cast: false });
    const kerbMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.82 });
    addMesh(root, new THREE.BoxGeometry(0.14, 0.12, 11.4), kerbMat, { x: -0.72, y: 0.06, z: 3.2 });
    addMesh(root, new THREE.BoxGeometry(78, 0.10, 2.2), new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.85 }), { y: 0.04, z: 9.2, cast: false });
    addMesh(root, new THREE.BoxGeometry(7.8, 0.05, 78), tex.getTiledMaterial("road", 1, 9, { roughness: weather === "drizzle" ? 0.18 : 0.72, bumpScale: 0.04 }), { y: 0.01, z: 14.0, ry: Math.PI / 2, cast: false });

    addUKHouseExterior(engine, root, 0, -6.5, true, hour, true);
    addUKHouseExterior(engine, root, -12.2, -6.5, false, hour, false);
    addUKHouseExterior(engine, root, 13.8, -6.5, false, hour, false);
    addUKHouseExterior(engine, root, -6.5, 24.0, false, hour, false);
    addUKHouseExterior(engine, root, 7.5, 24.0, false, hour, false);

    const wallBrick = tex.getTiledMaterial("brick", 3, 0.6, { roughness: 0.9, bumpScale: 0.05 });
    addMesh(root, new THREE.BoxGeometry(4.9, 0.78, 0.34), wallBrick, { x: -2.85, y: 0.39, z: 7.9 });
    addMesh(root, new THREE.BoxGeometry(5.05, 0.10, 0.44), kerbMat, { x: -2.85, y: 0.82, z: 7.9 });
    addMesh(root, new THREE.BoxGeometry(0.50, 1.05, 0.50), wallBrick, { x: -0.45, y: 0.52, z: 7.9 });
    addMesh(root, new THREE.BoxGeometry(0.58, 0.12, 0.58), kerbMat, { x: -0.45, y: 1.08, z: 7.9 });
    engine.addCollider(-5.4, -0.2, 7.6, 8.2);

    addFlowerbed(root, -2.5, -2.1, 3.2, 0.9);
    addFlowerbed(root, -3.0, 7.1, 3.6, 0.85);

    const hedgeMat = tex.getTiledMaterial("grass", 4, 1, { color: "#15803d", roughness: 0.92 });
    const fenceMat = tex.getTiledMaterial("wood", 4, 1, { color: "#92400e", roughness: 0.88 });
    addMesh(root, new THREE.BoxGeometry(0.65, 1.35, 10.6), hedgeMat, { x: -5.4, y: 0.67, z: 2.2 });
    engine.addCollider(-5.7, -5.0, -3.0, 7.5);
    addMesh(root, new THREE.BoxGeometry(0.32, 1.45, 10.6), fenceMat, { x: 5.5, y: 0.72, z: 2.2 });
    engine.addCollider(5.2, 5.8, -3.0, 7.5);
    engine.addCollider(-5.5, 5.5, -3.2, -2.6);

    addTree(engine, root, -4.1, 4.4, 1.0);
    addTree(engine, root, 8.2, 6.8, 1.15);

    const binDark = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.65 });
    const binGreen = new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.65 });
    addMesh(root, new THREE.BoxGeometry(0.55, 1.04, 0.62), binDark, { x: 4.5, y: 0.52, z: -1.6 });
    addMesh(root, new THREE.BoxGeometry(0.55, 1.04, 0.62), binGreen, { x: 4.5, y: 0.52, z: -0.8 });
    engine.addCollider(4.1, 4.9, -2.0, -0.4);

    addMesh(root, new THREE.CylinderGeometry(0.07, 0.07, 1.2, 10), binDark, { x: -1.0, y: 0.6, z: 7.2 });
    const postBox = addMesh(root, new THREE.BoxGeometry(0.42, 0.36, 0.34), new THREE.MeshStandardMaterial({ color: "#dc2626", roughness: 0.32, metalness: 0.35 }), { x: -1.0, y: 1.28, z: 7.2 });
    engine.registerInteractable(postBox, { action: "check_postbox", range: 5.0, prompt: "Check Postbox & Flyers" });
    engine.addCollider(-1.25, -0.75, 6.95, 7.45);
    engine.addLabel({ x: -1.0, y: 1.82, z: 7.2, text: "📬 Postbox", sub: "Weekly Offers & Bills", color: "#fef08a", maxDist: 8 });

    const poleMat = new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.65, roughness: 0.35 });
    addMesh(root, new THREE.CylinderGeometry(0.07, 0.09, 5.2, 10), poleMat, { x: -5.8, y: 2.6, z: 8.6 });
    addMesh(root, new THREE.BoxGeometry(0.95, 0.1, 0.14), poleMat, { x: -5.4, y: 5.1, z: 8.6 });
    addMesh(root, new THREE.SphereGeometry(0.14, 10, 8), new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#facc15", emissiveIntensity: hour >= 18 ? 1.8 : 0.1 }), { x: -5.0, y: 5.0, z: 8.6, cast: false });

    const myCar = engine.assets.instantiateCar("#0284c7", tex.maps.shadow, false);
    myCar.position.set(2.8, 0.04, 3.6);
    root.add(myCar);
    engine.registerInteractable(myCar, { action: "enter_car", range: 6.5, prompt: "Get in Car & Drive" });
    engine.addCollider(1.75, 3.85, 1.4, 5.8);
    const fuelPct = Math.round((state.car.fuelLitres / state.car.tankCapacityLitres) * 100);
    const carLbl = engine.addLabel({ x: 2.8, y: 2.1, z: 3.6, text: "🚗 Your Car (AB26 SIM)", sub: `Fuel ${fuelPct}% • Tap to Drive`, color: "#38bdf8", maxDist: 12 });

    const rain = addRainSystem(root);
    return (dt, nowMs, st) => {
      carLbl.sub = `Fuel ${Math.round((st.car.fuelLitres / st.car.tankCapacityLitres) * 100)}% • Tap to Drive`;
      updateRain(rain, dt, engine.camState.x, engine.camState.z, (st.settings?.weather || "clear") === "drizzle");
    };
  }

  // -------------------------------------------------------
  // 2. PARENTS' HOUSE INTERIOR (Real .GLB Sofa & Fridge + Fast 1-Pass SpotLight Shadows!)
  // -------------------------------------------------------
  if (sceneName === "home") {
    engine.configureAtmosphere(hour, { isIndoor: true });

    const floorMat = tex.getTiledMaterial("wood", 5, 5, { roughness: 0.42, metalness: 0.05, bumpScale: 0.03 });
    const wallMat = tex.getTiledMaterial("wallpaper", 4, 1.5, { roughness: 0.92 });
    const ceilMat = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.9 });
    const skirtMat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.45 });

    addMesh(root, new THREE.BoxGeometry(11.4, 0.1, 10.8), floorMat, { y: -0.05, cast: false });
    addMesh(root, new THREE.BoxGeometry(11.4, 0.1, 10.8), ceilMat, { y: 3.05, cast: false });
    addMesh(root, new THREE.BoxGeometry(11.4, 3.0, 0.2), wallMat, { y: 1.5, z: -5.4, cast: false });
    addMesh(root, new THREE.BoxGeometry(11.4, 3.0, 0.2), wallMat, { y: 1.5, z: 5.4, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.2, 3.0, 10.8), wallMat, { x: -5.7, y: 1.5, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.2, 3.0, 10.8), wallMat, { x: 5.7, y: 1.5, cast: false });

    addMesh(root, new THREE.BoxGeometry(11.2, 0.14, 0.04), skirtMat, { y: 0.07, z: -5.28, cast: false });
    addMesh(root, new THREE.BoxGeometry(11.2, 0.14, 0.04), skirtMat, { y: 0.07, z: 5.28, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.04, 0.14, 10.6), skirtMat, { x: -5.58, y: 0.07, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.04, 0.14, 10.6), skirtMat, { x: 5.58, y: 0.07, cast: false });

    // Fast 1-Pass Shadow-Casting Overhead SpotLight + Soft Unshadowed Warm Fill!
    addIndoorShadowSpot(root, 0.0, 2.92, 0.4, 0.0, 0.0, -0.3, 24, 16);
    const kitchenFill = new THREE.PointLight(0xfef9c3, 4.2, 11);
    kitchenFill.position.set(3.4, 2.75, -1.2);
    root.add(kitchenFill);

    const fDoor = addMesh(root, new THREE.BoxGeometry(1.15, 2.25, 0.12), new THREE.MeshStandardMaterial({ map: tex.maps.door, roughness: 0.35 }), { x: 0.8, y: 1.15, z: 5.26 });
    engine.registerInteractable(fDoor, { action: "exit_to_driveway", range: 4.8, prompt: "Step Out to Driveway" });
    engine.addLabel({ x: 0.8, y: 2.45, z: 5.1, text: "🚪 Front Door", sub: "Go outside to Car" });

    addMesh(root, new THREE.BoxGeometry(2.6, 1.45, 0.1), new THREE.MeshStandardMaterial({ map: tex.maps.window, emissive: hour >= 20 ? "#1e293b" : "#bae6fd", emissiveIntensity: 0.4, roughness: 0.1 }), { x: -2.6, y: 1.65, z: 5.26 });
    const curtainMat = tex.getTiledMaterial("curtain", 2, 1, { roughness: 0.92 });
    addMesh(root, new THREE.CylinderGeometry(0.025, 0.025, 3.4, 8), new THREE.MeshStandardMaterial({ color: "#b45309", metalness: 0.7, roughness: 0.3 }), { x: -2.6, y: 2.48, z: 5.14, rz: Math.PI / 2 });
    addMesh(root, new THREE.BoxGeometry(0.45, 2.25, 0.12), curtainMat, { x: -4.05, y: 1.35, z: 5.16 });
    addMesh(root, new THREE.BoxGeometry(0.45, 2.25, 0.12), curtainMat, { x: -1.15, y: 1.35, z: 5.16 });
    addMesh(root, new THREE.BoxGeometry(0.06, 1.0, 1.35), new THREE.MeshStandardMaterial({ map: tex.maps.art_cruise, roughness: 0.35 }), { x: -5.56, y: 1.85, z: 0.8 });

    addMesh(root, new THREE.BoxGeometry(3.6, 0.03, 2.8), new THREE.MeshStandardMaterial({ map: tex.maps.rug, roughness: 0.95 }), { x: -2.6, y: 0.015, z: 0.8, cast: false });
    addMesh(root, new THREE.CylinderGeometry(0.04, 0.04, 1.7, 10), new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.7, roughness: 0.3 }), { x: -4.9, y: 0.85, z: -3.8 });
    addMesh(root, new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#fde047", emissiveIntensity: 1.2 }), { x: -4.9, y: 1.82, z: -3.8, cast: false });
    addMesh(root, new THREE.CylinderGeometry(0.21, 0.16, 0.46, 12), new THREE.MeshStandardMaterial({ color: "#b45309", roughness: 0.85 }), { x: -4.8, y: 0.25, z: 3.4 });
    addMesh(root, new THREE.DodecahedronGeometry(0.36, 1), new THREE.MeshStandardMaterial({ color: "#15803d", map: tex.maps.grass, roughness: 0.85 }), { x: -4.8, y: 0.72, z: 3.4 });

    // Real Sculpted .GLB Sofa (or fallback)
    const glbSofa = engine.assets.instantiateModel("sofa");
    if (glbSofa) {
      glbSofa.group.position.set(-4.85, 0.0, 0.8);
      root.add(glbSofa.group);
      engine.registerInteractable(glbSofa.group, { action: "sit_sofa", range: 4.2, prompt: "Sit on Sofa & Unwind (+12 Energy)" });
    } else {
      const sofa = addMesh(root, new THREE.BoxGeometry(1.1, 0.52, 3.0), new THREE.MeshStandardMaterial({ color: "#1e3a5f", roughness: 0.9 }), { x: -4.8, y: 0.34, z: 0.8 });
      engine.registerInteractable(sofa, { action: "sit_sofa", range: 4.2, prompt: "Sit on Sofa & Unwind (+12 Energy)" });
    }
    engine.addCollider(-5.4, -4.2, -0.7, 2.3);
    engine.addLabel({ x: -4.6, y: 1.38, z: 0.8, text: "🛋 Family Sofa", sub: "Tap to unwind (+12 Energy)", color: "#93c5fd", maxDist: 6.5 });

    const darkWood = tex.getTiledMaterial("wood", 1, 1, { color: "#78350f", roughness: 0.42 });
    addMesh(root, new THREE.BoxGeometry(1.1, 0.45, 1.5), darkWood, { x: -2.9, y: 0.26, z: 0.8 });
    engine.addCollider(-3.45, -2.35, 0.05, 1.55);
    addMesh(root, new THREE.CylinderGeometry(0.06, 0.055, 0.13, 12), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.2 }), { x: -2.8, y: 0.56, z: 0.6 });

    // 65" Smart TV + Soundbar
    addMesh(root, new THREE.BoxGeometry(2.4, 0.65, 0.55), new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.45 }), { x: -3.2, y: 0.35, z: -4.8 });
    addMesh(root, new THREE.BoxGeometry(1.4, 0.08, 0.12), new THREE.MeshStandardMaterial({ color: "#0f172a", metalness: 0.5, roughness: 0.3 }), { x: -3.2, y: 0.72, z: -4.65 });
    engine.addCollider(-4.4, -2.0, -5.2, -4.4);
    addMesh(root, new THREE.BoxGeometry(2.12, 1.18, 0.08), new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.25, metalness: 0.4 }), { x: -3.2, y: 1.42, z: -5.18 });
    const tvSign = tex.makeSignMaterial((ctx, w, h) => { ctx.fillStyle = "#090d16"; ctx.fillRect(0, 0, w, h); }, 256, 128, 0.9);
    const tvScreen = addMesh(root, new THREE.BoxGeometry(1.98, 1.06, 0.04), tvSign.material, { x: -3.2, y: 1.42, z: -5.11, cast: false });
    engine.registerInteractable(tvScreen, { action: "toggle_tv", range: 5.5, prompt: "Switch TV Channel" });
    const tvLabel = engine.addLabel({ x: -3.2, y: 2.22, z: -5.0, text: "📺 BBC News Live", sub: "Tap to change channel", color: "#38bdf8", maxDist: 7.0 });

    let lastTvCh = -1;
    const drawTvChannel = (ch) => {
      const ctx = tvSign.canvas.getContext("2d");
      const w = 256, h = 128;
      if (ch === 0) { ctx.fillStyle = "#090d16"; ctx.fillRect(0, 0, w, h); tvSign.material.emissiveIntensity = 0.05; }
      else if (ch === 1) {
        ctx.fillStyle = "#991b1b"; ctx.fillRect(0, 0, w, h); ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 92, w, 36);
        ctx.fillStyle = "#ffffff"; ctx.font = "900 28px sans-serif"; ctx.fillText("UK NEWS LIVE", 22, 54);
        ctx.fillStyle = "#991b1b"; ctx.font = "bold 16px sans-serif"; ctx.fillText("Fuel prices & supermarket watch", 14, 116);
        tvSign.material.emissiveIntensity = 0.9;
      } else if (ch === 2) {
        ctx.fillStyle = "#0284c7"; ctx.fillRect(0, 0, w, 68); ctx.fillStyle = "#0369a1"; ctx.fillRect(0, 68, w, 60);
        ctx.fillStyle = "#ffffff"; ctx.fillRect(72, 46, 112, 26); ctx.fillStyle = "#f59e0b"; ctx.fillRect(102, 26, 22, 20);
        ctx.fillStyle = "#fef08a"; ctx.font = "900 18px sans-serif"; ctx.fillText("CRUISE THE FJORDS", 34, 110);
        tvSign.material.emissiveIntensity = 0.9;
      } else {
        ctx.fillStyle = "#15803d"; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4; ctx.strokeRect(16, 16, w - 32, h - 32);
        ctx.fillStyle = "#fef08a"; ctx.font = "900 24px sans-serif"; ctx.fillText("MATCH DAY 2-1", 34, 72);
        tvSign.material.emissiveIntensity = 0.9;
      }
      tvSign.texture.needsUpdate = true;
      tvLabel.text = `📺 ${["TV Off", "BBC News Live", "Cruise Documentary", "Match Highlights"][ch]}`;
    };

    addMesh(root, new THREE.BoxGeometry(0.34, 0.08, 1.8), darkWood, { x: -5.42, y: 1.78, z: -2.2 });
    const souvs = state.player.souvenirs || [];
    if (souvs.length === 0) engine.addLabel({ x: -5.2, y: 2.05, z: -2.2, text: "⚓ Souvenir Shelf", sub: "Book a cruise for keepsakes", color: "#cbd5e1", maxDist: 6 });
    else {
      souvs.slice(0, 4).forEach((s, i) => addMesh(root, new THREE.CylinderGeometry(0.08, 0.1, 0.28, 12), new THREE.MeshStandardMaterial({ color: "#f59e0b", metalness: 0.8, roughness: 0.2 }), { x: -5.42, y: 1.96, z: -2.75 + i * 0.38 }));
      engine.addLabel({ x: -5.2, y: 2.30, z: -2.2, text: `⚓ ${souvs.length} Cruise Souvenir${souvs.length > 1 ? "s" : ""}`, sub: souvs[0], color: "#fde047", maxDist: 6 });
    }

    const bedDoor = addMesh(root, new THREE.BoxGeometry(1.15, 2.3, 0.14), tex.getTiledMaterial("wood", 1, 2, { color: "#d97706" }), { x: -0.4, y: 1.18, z: -5.24 });
    engine.registerInteractable(bedDoor, { action: "open_bedroom_menu", range: 4.6, prompt: "Upstairs Bedroom (Sleep / Wait)" });
    engine.addLabel({ x: -0.4, y: 2.5, z: -5.1, text: "🛏 Bedroom Stairs", sub: "Sleep / Wait til 19:00" });

    // Kitchen Counters, Subway Backsplash, Kettle, Cooker & Real .GLB Stainless Fridge!
    addMesh(root, new THREE.BoxGeometry(1.0, 0.90, 5.4), new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.35 }), { x: 5.05, y: 0.45, z: -1.4 });
    addMesh(root, new THREE.BoxGeometry(1.06, 0.07, 5.45), tex.getTiledMaterial("wood", 1, 4, { color: "#b45309", roughness: 0.35 }), { x: 5.05, y: 0.93, z: -1.4 });
    addMesh(root, new THREE.BoxGeometry(0.06, 0.82, 5.2), tex.getTiledMaterial("backsplash", 6, 1.2, { roughness: 0.25 }), { x: 5.56, y: 1.38, z: -1.4, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.55, 0.85, 5.0), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.35 }), { x: 5.25, y: 2.22, z: -1.4 });
    addMesh(root, new THREE.BoxGeometry(0.42, 0.30, 0.54), new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.5, roughness: 0.25 }), { x: 5.10, y: 1.12, z: -3.55 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.9, roughness: 0.15 });
    addMesh(root, new THREE.BoxGeometry(0.52, 0.04, 0.72), chromeMat, { x: 5.05, y: 0.98, z: -0.4 });
    addMesh(root, new THREE.CylinderGeometry(0.025, 0.025, 0.26, 8), chromeMat, { x: 5.34, y: 1.12, z: -0.4 });
    engine.addCollider(4.5, 5.6, -4.1, 1.3);

    const kettle = addMesh(root, new THREE.CylinderGeometry(0.10, 0.12, 0.30, 14), chromeMat, { x: 4.88, y: 1.12, z: 0.55 });
    engine.registerInteractable(kettle, { action: "boil_kettle", range: 4.2, prompt: "Boil Kettle for a Brew" });
    engine.addLabel({ x: 4.88, y: 1.56, z: 0.55, text: "🫖 Electric Kettle", sub: "Make Tea (+8 Energy, -4 Stress)", color: "#38bdf8", maxDist: 5.0 });

    const cooker = addMesh(root, new THREE.BoxGeometry(1.05, 0.96, 0.95), new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.5, roughness: 0.35 }), { x: 4.95, y: 0.48, z: -2.4 });
    engine.registerInteractable(cooker, { action: "cook_dinner", range: 4.4, prompt: "Cook Evening Meal (£0)" });
    engine.addLabel({ x: 4.8, y: 1.55, z: -2.4, text: "🍳 Cooker / Hob", sub: "Cook from Fridge (£0)", color: "#4ade80" });

    const expCount = state.fridge.filter((f) => f.daysRemaining <= 1).length;
    const glbFridge = engine.assets.instantiateModel("fridge");
    if (glbFridge) {
      glbFridge.group.position.set(5.0, 0.0, 2.35);
      root.add(glbFridge.group);
      engine.registerInteractable(glbFridge.group, { action: "open_fridge", range: 4.8, prompt: `Inspect Fridge (${state.fridge.length} items)` });
    } else {
      const fridge = addMesh(root, new THREE.BoxGeometry(0.95, 2.1, 0.95), new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.78, roughness: 0.22 }), { x: 4.95, y: 1.05, z: 2.35 });
      engine.registerInteractable(fridge, { action: "open_fridge", range: 4.8, prompt: `Inspect Fridge (${state.fridge.length} items)` });
    }
    engine.addCollider(4.45, 5.5, 1.85, 2.85);
    engine.addLabel({ x: 4.7, y: 2.35, z: 2.35, text: `🧊 Fridge (${state.fridge.length})`, sub: expCount > 0 ? `${expCount} expiring soon!` : "Tap to check stock", color: expCount > 0 ? "#f87171" : "#38bdf8" });

    // Family Dining Table (Drop-in .GLB override supported!)
    const glbTable = engine.assets.instantiateModel("dining-table");
    if (glbTable) {
      glbTable.group.position.set(2.1, 0.0, 1.0);
      root.add(glbTable.group);
      engine.registerInteractable(glbTable.group, { action: "view_bills_board", range: 4.4, prompt: "Check Bills & Milestones" });
    } else {
      const table = addMesh(root, new THREE.BoxGeometry(1.4, 0.08, 2.0), darkWood, { x: 2.1, y: 0.78, z: 1.0 });
      for (const [lx, lz] of [[1.48, 0.1], [2.72, 0.1], [1.48, 1.9], [2.72, 1.9]]) addMesh(root, new THREE.BoxGeometry(0.08, 0.76, 0.08), darkWood, { x: lx, y: 0.38, z: lz });
      for (const [cx, cz, backOff] of [[1.22, 0.55, -0.18], [1.22, 1.45, -0.18], [2.98, 0.55, 0.18], [2.98, 1.45, 0.18]]) {
        addMesh(root, new THREE.BoxGeometry(0.42, 0.06, 0.42), darkWood, { x: cx, y: 0.45, z: cz });
        addMesh(root, new THREE.BoxGeometry(0.06, 0.55, 0.42), darkWood, { x: cx + backOff, y: 0.72, z: cz });
        addMesh(root, new THREE.BoxGeometry(0.36, 0.44, 0.36), darkWood, { x: cx, y: 0.22, z: cz });
      }
      addMesh(root, new THREE.CylinderGeometry(0.20, 0.12, 0.10, 12), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.2 }), { x: 2.1, y: 0.86, z: 0.75 });
      addMesh(root, new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: "#ef4444", roughness: 0.4 }), { x: 2.05, y: 0.94, z: 0.72 });
      addMesh(root, new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshStandardMaterial({ color: "#22c55e", roughness: 0.4 }), { x: 2.16, y: 0.94, z: 0.78 });
      engine.registerInteractable(table, { action: "view_bills_board", range: 4.4, prompt: "Check Bills & Milestones" });
    }
    engine.addCollider(1.25, 2.95, 0.0, 2.0);
    engine.addLabel({ x: 2.1, y: 1.32, z: 1.0, text: "📋 Family Table", sub: "Bills & Milestones", color: "#fef08a", maxDist: 5.5 });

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
        if (npc.upper) {
          npc.upper.position.y = Math.sin(nowMs / 650 + npc.baseX) * 0.02;
          npc.leftArm.rotation.x = Math.sin(nowMs / 900 + npc.baseZ) * 0.08;
          npc.rightArm.rotation.x = -npc.leftArm.rotation.x;
        }
      }
    };
  }

  // -------------------------------------------------------
  // 3. 3D DRIVING (Landmark Beacons Enabled + Zero Visual Clutter!)
  // -------------------------------------------------------
  if (sceneName === "drive") {
    engine.configureAtmosphere(hour, { weather });
    const d = runtime.drive;

    addMesh(root, new THREE.PlaneGeometry(170, 340), tex.getTiledMaterial("grass", 36, 72, { roughness: 0.95 }), { rx: -Math.PI / 2, z: -120, y: -0.05, cast: false });
    addMesh(root, new THREE.BoxGeometry(8.6, 0.05, 310), tex.getTiledMaterial("road", 1, 50, { roughness: weather === "drizzle" ? 0.16 : 0.72, bumpScale: 0.04 }), { z: -120, y: 0.0, cast: false });
    const pavMat = new THREE.MeshStandardMaterial({ color: "#94a3b8", roughness: 0.85 });
    const kerbMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", roughness: 0.8 });
    addMesh(root, new THREE.BoxGeometry(2.2, 0.12, 310), pavMat, { x: -5.4, y: 0.06, z: -120, cast: false });
    addMesh(root, new THREE.BoxGeometry(2.2, 0.12, 310), pavMat, { x:  5.4, y: 0.06, z: -120, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.18, 0.14, 310), kerbMat, { x: -4.32, y: 0.07, z: -120, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.18, 0.14, 310), kerbMat, { x:  4.32, y: 0.07, z: -120, cast: false });

    const stripeWhite = new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.6 });
    for (let sx = -3.4; sx <= 3.4; sx += 1.12) addMesh(root, new THREE.BoxGeometry(0.55, 0.06, 2.8), stripeWhite, { x: sx, y: 0.015, z: -82, cast: false });
    const beaconMats = [];
    for (const bx of [-4.6, 4.6]) {
      addMesh(root, new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), new THREE.MeshStandardMaterial({ color: "#0f172a" }), { x: bx, y: 1.3, z: -82 });
      const bm = new THREE.MeshStandardMaterial({ color: "#f59e0b", emissive: "#f59e0b", emissiveIntensity: 1.5 });
      beaconMats.push(bm);
      addMesh(root, new THREE.SphereGeometry(0.24, 12, 10), bm, { x: bx, y: 2.75, z: -82, cast: false });
    }

    const tlPole = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.5, roughness: 0.4 });
    addMesh(root, new THREE.CylinderGeometry(0.08, 0.09, 3.6, 8), tlPole, { x: -4.7, y: 1.8, z: -142 });
    addMesh(root, new THREE.BoxGeometry(0.42, 1.1, 0.34), tlPole, { x: -4.7, y: 3.3, z: -142 });
    addMesh(root, new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: "#450a0a" }), { x: -4.7, y: 3.62, z: -141.82, cast: false });
    addMesh(root, new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: "#451a03" }), { x: -4.7, y: 3.30, z: -141.82, cast: false });
    addMesh(root, new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshStandardMaterial({ color: "#22c55e", emissive: "#22c55e", emissiveIntensity: 1.8 }), { x: -4.7, y: 2.98, z: -141.82, cast: false });

    // 5 Road Landmark Beacons (beacon: true so players can spot stops cleanly down the road!)
    addMesh(root, new THREE.BoxGeometry(9.0, 0.06, 6.2), tex.getTiledMaterial("paving", 4, 3), { x: -9.5, y: 0.03, z: 0, cast: false });
    addUKHouseExterior(engine, root, -15.5, -2.5, false, hour, true);
    engine.addLabel({ beacon: true, x: -7.0, y: 2.6, z: 0, text: "🏠 Home Driveway", color: "#fef08a", maxDist: 42 });

    addMesh(root, new THREE.BoxGeometry(10.5, 0.06, 12), new THREE.MeshStandardMaterial({ color: "#475569" }), { x: -10.5, y: 0.04, z: -55, cast: false });
    addMesh(root, new THREE.BoxGeometry(9.2, 0.65, 9.5), new THREE.MeshStandardMaterial({ color: "#059669", roughness: 0.4 }), { x: -10.5, y: 4.1, z: -55 });
    const pillMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.4, roughness: 0.4 });
    for (const [px, pz] of [[-7.2, -52], [-7.2, -58], [-13.8, -52], [-13.8, -58]]) addMesh(root, new THREE.CylinderGeometry(0.18, 0.18, 4.0, 10), pillMat, { x: px, y: 2.0, z: pz });
    const localTotem = tex.makeSignMaterial((ctx, w, h) => {
      ctx.fillStyle = "#0f172a"; ctx.fillRect(0, 0, w, h); ctx.strokeStyle = "#22c55e"; ctx.lineWidth = 8; ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = "#94a3b8"; ctx.font = "bold 24px sans-serif"; ctx.fillText("LOCAL FUEL", 20, 38);
      ctx.fillStyle = "#4ade80"; ctx.font = "900 54px monospace"; ctx.fillText(`${state.fuelMarket.stations.local.toFixed(1)}p`, 20, 102);
    }, 256, 128, 0.75);
    addMesh(root, new THREE.BoxGeometry(1.8, 3.8, 0.4), localTotem.material, { x: -5.8, y: 2.4, z: -48.5 });
    engine.addLabel({ beacon: true, x: -7.2, y: 5.2, z: -55, text: `⛽ Local Fuel ${state.fuelMarket.stations.local.toFixed(1)}p`, color: "#4ade80", maxDist: 48 });

    addMesh(root, new THREE.BoxGeometry(11.5, 0.06, 16), new THREE.MeshStandardMaterial({ color: "#475569" }), { x: -11, y: 0.04, z: -110, cast: false });
    addMesh(root, new THREE.BoxGeometry(8.5, 6.4, 15), new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.7 }), { x: -16.5, y: 3.2, z: -110 });
    addMesh(root, new THREE.BoxGeometry(0.4, 1.5, 15), new THREE.MeshStandardMaterial({ color: "#0f766e", roughness: 0.4 }), { x: -12.1, y: 5.4, z: -110 });
    addMesh(root, new THREE.BoxGeometry(0.45, 0.28, 15), new THREE.MeshStandardMaterial({ color: "#f59e0b", emissive: "#f59e0b", emissiveIntensity: 0.3 }), { x: -12.0, y: 4.55, z: -110 });
    engine.addLabel({ beacon: true, x: -9.5, y: 6.8, z: -110, text: "🛒 BUDGET MART", color: "#5eead4", maxDist: 52 });

    addMesh(root, new THREE.BoxGeometry(12.5, 0.06, 18), new THREE.MeshStandardMaterial({ color: "#475569" }), { x: 11.5, y: 0.04, z: -165, cast: false });
    addMesh(root, new THREE.BoxGeometry(9.0, 7.2, 17), new THREE.MeshStandardMaterial({ color: "#dbeafe", roughness: 0.6 }), { x: 17.5, y: 3.6, z: -165 });
    addMesh(root, new THREE.BoxGeometry(0.4, 1.6, 17), new THREE.MeshStandardMaterial({ color: "#1d4ed8", roughness: 0.35 }), { x: 12.9, y: 6.2, z: -165 });
    addMesh(root, new THREE.BoxGeometry(0.45, 0.35, 17), new THREE.MeshStandardMaterial({ color: hour >= 19 ? "#facc15" : "#ef4444", emissive: hour >= 19 ? "#facc15" : "#ef4444", emissiveIntensity: 0.5 }), { x: 12.8, y: 5.2, z: -165 });
    engine.addLabel({ beacon: true, x: 9.5, y: 7.8, z: -165, text: "🏪 MEGA MARKET", sub: hour >= 19 ? "YELLOW STICKERS LIVE!" : "", color: hour >= 19 ? "#facc15" : "#93c5fd", maxDist: 52 });

    addMesh(root, new THREE.BoxGeometry(11, 0.06, 14), new THREE.MeshStandardMaterial({ color: "#475569" }), { x: 11, y: 0.04, z: -220, cast: false });
    addMesh(root, new THREE.BoxGeometry(8.5, 10.4, 13), new THREE.MeshStandardMaterial({ color: "#334155", roughness: 0.5 }), { x: 16.5, y: 5.2, z: -220 });
    addMesh(root, new THREE.BoxGeometry(0.2, 8.6, 11), tex.getTiledMaterial("window", 3, 3, { roughness: 0.1, metalness: 0.3 }), { x: 12.2, y: 5.2, z: -220 });
    engine.addLabel({ beacon: true, x: 9.5, y: 10.8, z: -220, text: "💼 WORK OFFICE", color: "#38bdf8", maxDist: 52 });

    const brickMat = tex.getTiledMaterial("brick", 2.5, 2, { roughness: 0.88, bumpScale: 0.05 });
    const roofMat = tex.getTiledMaterial("roof", 3, 2, { roughness: 0.8 });
    const poleMat = new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.6, roughness: 0.4 });
    const bulbMat = new THREE.MeshStandardMaterial({ color: "#fef08a", emissive: "#facc15", emissiveIntensity: hour >= 17 ? 1.8 : 0.1 });
    const sign30Mat = new THREE.MeshStandardMaterial({ map: tex.maps.speed30, roughness: 0.4 });

    for (let z = -22; z >= -235; z -= 26) {
      const nearLeft = Math.abs(z) < 12 || Math.abs(z + 55) < 14 || Math.abs(z + 110) < 16;
      const nearRight = Math.abs(z + 165) < 18 || Math.abs(z + 220) < 16;
      if (!nearLeft) {
        addTree(engine, root, -7.4, z + 5, 1.0);
        addMesh(root, new THREE.BoxGeometry(7.0, 5.2, 6.5), brickMat, { x: -14.8, y: 2.6, z: z - 3 });
        addMesh(root, new THREE.ConeGeometry(5.1, 2.2, 4), roofMat, { x: -14.8, y: 6.3, z: z - 3, ry: Math.PI / 4 });
      }
      if (!nearRight) {
        addTree(engine, root, 7.4, z - 4, 1.05);
        addMesh(root, new THREE.BoxGeometry(7.0, 5.2, 6.5), brickMat, { x: 14.8, y: 2.6, z: z + 2 });
        addMesh(root, new THREE.ConeGeometry(5.1, 2.2, 4), roofMat, { x: 14.8, y: 6.3, z: z + 2, ry: Math.PI / 4 });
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
      const m = engine.assets.instantiateCar(tc.color, tex.maps.shadow, true);
      m.position.set(tc.x, 0.04, tc.z);
      m.rotation.y = tc.dir > 0 ? 0 : Math.PI;
      root.add(m);
      return m;
    });

    // Sleek 3D Cockpit Interior (Bonnet + A-Pillars + Wing Mirrors + Sat-Nav + Wipers!)
    const cockpit = new THREE.Group();
    const paintMat = new THREE.MeshPhysicalMaterial({ color: "#0284c7", metalness: 0.65, roughness: 0.22, clearcoat: 1.0, clearcoatRoughness: 0.10, envMapIntensity: 2.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.62 });
    const mirGlass = new THREE.MeshPhysicalMaterial({ color: "#7dd3fc", metalness: 0.9, roughness: 0.05, envMapIntensity: 2.5 });

    addMesh(cockpit, new THREE.BoxGeometry(1.48, 0.10, 1.38), paintMat, { y: 0.69, z: -1.52, rx: 0.09, cast: false });
    addMesh(cockpit, new THREE.BoxGeometry(0.10, 0.04, 1.25), paintMat, { x: -0.44, y: 0.76, z: -1.48, rx: 0.09, cast: false });
    addMesh(cockpit, new THREE.BoxGeometry(0.10, 0.04, 1.25), paintMat, { x:  0.44, y: 0.76, z: -1.48, rx: 0.09, cast: false });
    addMesh(cockpit, new THREE.BoxGeometry(1.48, 0.18, 0.42), darkMat, { y: 0.74, z: -0.78, cast: false });

    const navSign = tex.makeSignMaterial((ctx, w, h) => {
      ctx.fillStyle = "#0b1220"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 6; ctx.strokeRect(4, 4, w - 8, h - 8);
      ctx.fillStyle = "#38bdf8"; ctx.font = "900 22px sans-serif"; ctx.fillText("ABOARDWISE NAV", 22, 42);
      ctx.fillStyle = "#4ade80"; ctx.font = "bold 26px monospace"; ctx.fillText("UK 30 MPH", 22, 92);
    }, 256, 128, 0.85);
    addMesh(cockpit, new THREE.BoxGeometry(0.28, 0.16, 0.03), navSign.material, { x: 0.24, y: 0.86, z: -0.72, ry: -0.22, cast: false });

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

      const bFlash = Math.floor(nowMs / 480) % 2 === 0 ? 1.8 : 0.2;
      for (const bm of beaconMats) bm.emissiveIntensity = bFlash;

      const isRain = (st.settings?.weather || "clear") === "drizzle";
      updateRain(rain, dt, dr.x, dr.z, isRain);
      if (isRain) {
        const sweep = 0.05 + Math.abs(Math.sin(nowMs / 480)) * 1.25;
        wiperPivotL.rotation.z = sweep; wiperPivotR.rotation.z = sweep;
      } else {
        wiperPivotL.rotation.z = 0.04; wiperPivotR.rotation.z = 0.04;
      }

      dr.traffic.forEach((tc, i) => {
        const m = trafficMeshes[i];
        m.position.set(tc.x, 0.04, tc.z);
        for (const w of m.userData.wheels || []) w.rotation.x += dt * tc.speed * 2.5 * (tc.dir > 0 ? 1 : -1);
      });
    };
  }

  // -------------------------------------------------------
  // 4. PETROL FORECOURT
  // -------------------------------------------------------
  if (sceneName === "forecourt") {
    engine.configureAtmosphere(hour, { weather });
    const f = runtime.forecourt;
    const brandCol = f.stationType === "supermarket" ? "#0284c7" : f.stationType === "mainRoad" ? "#dc2626" : "#059669";

    addMesh(root, new THREE.PlaneGeometry(46, 46), new THREE.MeshStandardMaterial({ color: "#334155", roughness: weather === "drizzle" ? 0.18 : 0.78 }), { rx: -Math.PI / 2, cast: false });
    addMesh(root, new THREE.BoxGeometry(14, 0.7, 12), new THREE.MeshStandardMaterial({ color: brandCol, roughness: 0.4 }), { y: 4.3, z: -1 });
    const canopyLight = new THREE.PointLight(0xfffbeb, 10, 20);
    canopyLight.position.set(0, 3.6, -1.5);
    root.add(canopyLight);

    const pillMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.5, roughness: 0.35 });
    for (const [px, pz] of [[-5.5, -5], [5.5, -5], [-5.5, 3], [5.5, 3]]) addMesh(root, new THREE.CylinderGeometry(0.2, 0.2, 4.0, 12), pillMat, { x: px, y: 2.0, z: pz });

    addMesh(root, new THREE.BoxGeometry(2.8, 0.2, 1.2), new THREE.MeshStandardMaterial({ color: "#94a3b8" }), { y: 0.1, z: -2.4 });
    const glbPump = engine.assets.instantiateModel("petrol-pump");
    if (glbPump) {
      glbPump.group.position.set(0, 0.2, -2.4);
      root.add(glbPump.group);
    } else {
      addMesh(root, new THREE.BoxGeometry(1.15, 1.9, 0.65), new THREE.MeshStandardMaterial({ color: "#e2e8f0", metalness: 0.35, roughness: 0.35 }), { y: 1.15, z: -2.4 });
      addMesh(root, new THREE.BoxGeometry(1.25, 0.3, 0.72), new THREE.MeshStandardMaterial({ color: brandCol }), { y: 2.15, z: -2.4 });
    }

    const lcd = tex.makeSignMaterial(() => {}, 256, 128, 0.95);
    addMesh(root, new THREE.BoxGeometry(0.96, 0.56, 0.04), lcd.material, { y: 1.48, z: -2.02, cast: false });
    const nozzleMat = new THREE.MeshStandardMaterial({ color: "#15803d", roughness: 0.3 });
    addMesh(root, new THREE.BoxGeometry(0.14, 0.42, 0.18), nozzleMat, { x: 0.62, y: 1.15, z: -2.25 });

    const myCar = engine.assets.instantiateCar("#0284c7", tex.maps.shadow, false);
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
        ctx.fillStyle = "#0b1320"; ctx.fillRect(0, 0, 256, 128); ctx.strokeStyle = "#334155"; ctx.lineWidth = 4; ctx.strokeRect(2, 2, 252, 124);
        ctx.fillStyle = "#94a3b8"; ctx.font = "bold 16px monospace"; ctx.fillText(`UNLEADED ${fc.pricePerLitre.toFixed(1)}p/L`, 14, 24);
        ctx.fillStyle = "#4ade80"; ctx.font = "900 44px monospace"; ctx.fillText(`£${(fc.costPence / 100).toFixed(2)}`, 14, 72);
        ctx.fillStyle = "#38bdf8"; ctx.font = "bold 28px monospace"; ctx.fillText(`${fc.litresPumped.toFixed(2)} L`, 14, 112);
        lcd.texture.needsUpdate = true;
      }
      nozzleMat.emissive.set(fc.isPumping ? "#22c55e" : "#000000");
      updateRain(rain, dt, 0, 0, (st.settings?.weather || "clear") === "drizzle");
    };
  }

  // -------------------------------------------------------
  // 5. SUPERMARKET (Fast 1-Pass SpotLight Shadows + Uncluttered Clean Aisles!)
  // -------------------------------------------------------
  if (sceneName === "supermarket") {
    const shop = runtime.shop;
    const isBudget = shop.storeType === "budget";
    const brandCol = isBudget ? "#0f766e" : "#1d4ed8";
    const accentCol = isBudget ? "#f59e0b" : "#ef4444";

    engine.configureAtmosphere(hour, { isIndoor: true });

    // Fast 1-pass ceiling shadow SpotLight + bright unshadowed retail fill
    addIndoorShadowSpot(root, 0, 3.85, 0.5, 0, 0, -1.5, 30, 24);
    const retailFill = new THREE.PointLight(0xffffff, 8, 26);
    retailFill.position.set(0, 3.5, 5.5);
    root.add(retailFill);

    addMesh(root, new THREE.BoxGeometry(28, 0.1, 9), new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.8 }), { y: -0.05, z: 12.5, cast: false });
    const parkedCar = engine.assets.instantiateCar("#0284c7", tex.maps.shadow, false);
    parkedCar.position.set(-4.4, 0.02, 12.6);
    parkedCar.rotation.y = Math.PI / 2;
    root.add(parkedCar);
    engine.registerInteractable(parkedCar, { action: "leave_supermarket", range: 5.8, prompt: "Get in Car & Drive" });
    engine.addCollider(-6.6, -2.2, 11.6, 13.6);
    engine.addLabel({ x: -4.4, y: 2.1, z: 12.6, text: "🚗 Your Car", sub: "Tap to leave store", maxDist: 9 });

    addMesh(root, new THREE.BoxGeometry(16.4, 0.1, 18.2), tex.getTiledMaterial("tile", 10, 11, { roughness: 0.20, metalness: 0.08 }), { y: -0.05, z: -0.5, cast: false });
    addMesh(root, new THREE.BoxGeometry(16.4, 0.12, 18.2), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.9 }), { y: 3.9, z: -0.5, cast: false });

    const stripMat = new THREE.MeshStandardMaterial({ color: "#ffffff", emissive: "#ffffff", emissiveIntensity: 1.3 });
    for (const lx of [-4.6, 0, 4.6]) {
      for (const lz of [-6, -1.5, 3, 6.5]) addMesh(root, new THREE.BoxGeometry(0.35, 0.06, 2.2), stripMat, { x: lx, y: 3.82, z: lz, cast: false });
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
      beacon: true, x: 0, y: 3.65, z: 9.0,
      text: isBudget ? "🛒 BUDGET MART" : "🏪 MEGA MARKET",
      sub: !isBudget && hour >= 19 ? "YELLOW STICKERS LIVE!" : "",
      bg: isBudget ? "rgba(15,118,110,0.92)" : "rgba(29,78,216,0.92)", maxDist: 14,
    });

    const glassDoorMat = new THREE.MeshStandardMaterial({ map: tex.maps.window, color: "#e0f2fe", transparent: true, opacity: 0.72, roughness: 0.08, metalness: 0.25 });
    const doorL = addMesh(root, new THREE.BoxGeometry(1.75, 2.7, 0.08), glassDoorMat, { x: -0.9, y: 1.35, z: 8.5, cast: false });
    const doorR = addMesh(root, new THREE.BoxGeometry(1.75, 2.7, 0.08), glassDoorMat, { x: 0.9, y: 1.35, z: 8.5, cast: false });

    const promoStand = addMesh(root, new THREE.BoxGeometry(1.2, 1.44, 0.65), accentMat, { x: -3.2, y: 0.72, z: 6.0 });
    engine.registerInteractable(promoStand, { action: "view_store_promos", range: 4.5, prompt: "Check Weekly Offers Board" });
    engine.addCollider(-3.8, -2.6, 5.65, 6.35);
    engine.addLabel({ x: -3.2, y: 1.75, z: 6.0, text: isBudget ? "⭐ Fresh Picks Board" : "🏷 Weekly Deals Board", color: "#fef08a", maxDist: 8 });

    const shopper = addHumanNPC(engine, root, 0.5, -1.5, { name: null, shirtColor: "#475569", trouserColor: "#1e293b", hairColor: "#78350f" });
    engine.colliders.pop();

    // Physical Printed 3D Overhead Aisle Banners (no floating overlay spam!)
    for (const ah of [
      { x: -4.6, title: "AISLE 1", sub: "DAIRY & BAKERY" },
      { x: 0.0,  title: "AISLE 2", sub: "PASTA & PRODUCE" },
      { x: 4.6,  title: "AISLE 3", sub: "PROTEIN & MEALS" },
    ]) {
      const sign = tex.makeSignMaterial((ctx, w, h) => {
        ctx.fillStyle = brandCol; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 6; ctx.strokeRect(4, 4, w - 8, h - 8);
        ctx.fillStyle = "#ffffff"; ctx.font = "900 42px sans-serif"; ctx.textAlign = "center"; ctx.fillText(ah.title, w / 2, 56);
        ctx.fillStyle = "#fef08a"; ctx.font = "800 22px sans-serif"; ctx.fillText(ah.sub, w / 2, 102);
      }, 256, 128, 0.45);
      addMesh(root, new THREE.BoxGeometry(2.4, 0.62, 0.10), sign.material, { x: ah.x, y: 3.22, z: 3.5, cast: false });
    }

    const bayCoords = {
      bay_dairy:   { x: -6.8, faceDir: 1 },  bay_bakery:  { x: -2.4, faceDir: -1 },
      bay_pasta:   { x: -2.1, faceDir: 1 },  bay_produce: { x: 2.1,  faceDir: -1 },
      bay_protein: { x: 2.4,  faceDir: 1 },  bay_meals:   { x: 6.8,  faceDir: -1 },
    };
    const ledgeMat = new THREE.MeshStandardMaterial({ color: "#64748b", metalness: 0.45, roughness: 0.4 });
    const chillerLed = new THREE.MeshStandardMaterial({ color: "#bae6fd", emissive: "#38bdf8", emissiveIntensity: 1.1 });
    for (const rs of [
      { x: -7.25, chilled: true }, { x: -2.25, chilled: false },
      { x: 2.25, chilled: true },  { x: 7.25, chilled: true },
    ]) {
      addMesh(root, new THREE.BoxGeometry(0.55, 2.5, 9.2), new THREE.MeshStandardMaterial({ color: rs.chilled ? "#dbeafe" : "#e2e8f0", roughness: 0.42 }), { x: rs.x, y: 1.25, z: -1.8 });
      addMesh(root, new THREE.BoxGeometry(0.85, 0.18, 9.3), brandMat, { x: rs.x, y: 2.56, z: -1.8 });
      if (rs.chilled) addMesh(root, new THREE.BoxGeometry(1.22, 0.04, 9.1), chillerLed, { x: rs.x, y: 2.42, z: -1.8, cast: false });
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
          const tagSuffix = ticket.badge ? ` • ${ticket.badge}` : "";
          engine.registerInteractable(pg, {
            action: "pick_3d_sku",
            skuId: sku.id,
            range: 5.5,
            prompt: `Pick ${sku.short} • £${(ticket.unitPricePence / 100).toFixed(2)}${tagSuffix}`,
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
          bg: isYellow ? "rgba(133, 77, 14, 0.92)" : isLoyalty ? "rgba(29, 78, 216, 0.9)" : "rgba(15, 23, 42, 0.86)", maxDist: 5.5,
        });
        skuSlotRefs.push({ sku, ticket, unitGroups, lbl });
      });
    }

    const till = addMesh(root, new THREE.BoxGeometry(2.3, 1.05, 1.15), new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.4, metalness: 0.3 }), { x: 5.0, y: 0.52, z: 6.2 });
    addMesh(root, new THREE.BoxGeometry(1.1, 0.04, 0.62), new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.9 }), { x: 4.5, y: 1.06, z: 6.2 });
    addMesh(root, new THREE.BoxGeometry(0.32, 0.04, 0.36), new THREE.MeshStandardMaterial({ color: "#ef4444", emissive: "#ef4444", emissiveIntensity: 0.9 }), { x: 5.3, y: 1.06, z: 6.2, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.65, 0.48, 0.08), new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#38bdf8", emissiveIntensity: 0.8 }), { x: 5.1, y: 1.38, z: 6.0 });
    addMesh(root, new THREE.CylinderGeometry(0.04, 0.04, 1.4, 8), ledgeMat, { x: 5.8, y: 1.6, z: 6.2 });
    addMesh(root, new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshStandardMaterial({ color: "#22c55e", emissive: "#22c55e", emissiveIntensity: 1.2 }), { x: 5.8, y: 2.35, z: 6.2, cast: false });
    engine.registerInteractable(till, { action: "checkout_3d", range: 5.0, prompt: "Scan & Pay at Self-Checkout" });
    engine.addCollider(3.85, 6.15, 5.6, 6.8);
    engine.addLabel({ beacon: true, x: 5.0, y: 2.2, z: 6.2, text: "🛒 Self-Checkout", color: "#4ade80", maxDist: 12 });

    const trolleyGroup = new THREE.Group();
    const glbTrolley = engine.assets.instantiateModel("shopping-trolley");
    if (glbTrolley) {
      glbTrolley.group.position.set(0, 0.0, -0.95);
      trolleyGroup.add(glbTrolley.group);
    } else {
      const wireMat = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.80, roughness: 0.22 });
      addMesh(trolleyGroup, new THREE.BoxGeometry(0.68, 0.05, 0.52), wireMat, { y: 0.68, z: -0.95, cast: false });
      addMesh(trolleyGroup, new THREE.BoxGeometry(0.72, 0.05, 0.05), accentMat, { y: 0.98, z: -0.68, cast: false });
      addMesh(trolleyGroup, new THREE.BoxGeometry(0.04, 0.32, 0.52), wireMat, { x: -0.34, y: 0.84, z: -0.95, cast: false });
      addMesh(trolleyGroup, new THREE.BoxGeometry(0.04, 0.32, 0.52), wireMat, { x: 0.34, y: 0.84, z: -0.95, cast: false });
    }
    const trolleyItemsGroup = new THREE.Group();
    trolleyGroup.add(trolleyItemsGroup);
    root.add(trolleyGroup);

    let lastTrolleySig = "";
    return (dt, nowMs, st, rt) => {
      const cam = engine.camState;
      const distDoor = Math.abs(cam.z - 8.5) + Math.abs(cam.x) * 0.5;
      const slide = Math.max(0, Math.min(1, (4.4 - distDoor) / 2.2)) * 1.45;
      doorL.position.x = -0.9 - slide; doorR.position.x = 0.9 + slide;

      shopper.root.position.z = -1.5 + Math.sin(nowMs / 3500) * 3.4;
      shopper.root.rotation.y = Math.cos(nowMs / 3500) > 0 ? 0 : Math.PI;

      trolleyGroup.visible = cam.z < 9.5;
      if (trolleyGroup.visible) { trolleyGroup.position.set(cam.x, 0, cam.z); trolleyGroup.rotation.y = -cam.yaw; }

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
          const sku = rt.skusById[skuId]; if (!sku || qty <= 0) continue;
          const pMat = tex.getProductMaterial(sku, false);
          for (let q = 0; q < qty && slot < 6; q++) {
            const ox = ((slot % 3) - 1) * 0.19, oz = -0.95 + (Math.floor(slot / 3) - 0.3) * 0.18;
            addMesh(trolleyItemsGroup, new THREE.BoxGeometry(0.15, 0.21, 0.15), pMat, { x: ox, y: 0.82, z: oz, cast: false });
            slot++;
          }
        }
      }
    };
  }

  // -------------------------------------------------------
  // 6. WORK OFFICE
  // -------------------------------------------------------
  if (sceneName === "work") {
    engine.configureAtmosphere(hour, { isIndoor: true });
    addIndoorShadowSpot(root, 0, 2.95, -0.5, 0, 0, -2.0, 20, 14);

    addMesh(root, new THREE.BoxGeometry(10, 0.1, 9), new THREE.MeshStandardMaterial({ color: "#475569", roughness: 0.85 }), { y: -0.05, cast: false });
    addMesh(root, new THREE.BoxGeometry(10, 0.1, 9), new THREE.MeshStandardMaterial({ color: "#f8fafc" }), { y: 3.1, cast: false });
    const wMat = new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.85 });
    addMesh(root, new THREE.BoxGeometry(10, 3.1, 0.2), wMat, { y: 1.55, z: -4.5, cast: false });
    addMesh(root, new THREE.BoxGeometry(10, 3.1, 0.2), wMat, { y: 1.55, z: 4.5, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.2, 3.1, 9), wMat, { x: -5, y: 1.55, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.2, 3.1, 9), wMat, { x: 5, y: 1.55, cast: false });
    addMesh(root, new THREE.BoxGeometry(5.5, 1.7, 0.08), new THREE.MeshStandardMaterial({ map: tex.maps.window, emissive: "#bae6fd", emissiveIntensity: 0.45 }), { y: 1.7, z: -4.36 });

    const desk = addMesh(root, new THREE.BoxGeometry(2.4, 0.80, 1.1), tex.getTiledMaterial("wood", 2, 1, { color: "#d97706", roughness: 0.45 }), { y: 0.40, z: -2.2 });
    const monFrame = new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.3 });
    addMesh(root, new THREE.BoxGeometry(0.78, 0.48, 0.06), monFrame, { x: -0.45, y: 1.15, z: -2.4 });
    addMesh(root, new THREE.BoxGeometry(0.72, 0.42, 0.03), new THREE.MeshStandardMaterial({ color: "#38bdf8", emissive: "#38bdf8", emissiveIntensity: 0.85 }), { x: -0.45, y: 1.15, z: -2.35 });
    addMesh(root, new THREE.BoxGeometry(0.78, 0.48, 0.06), monFrame, { x: 0.45, y: 1.15, z: -2.4 });
    addMesh(root, new THREE.BoxGeometry(0.72, 0.42, 0.03), new THREE.MeshStandardMaterial({ color: "#4ade80", emissive: "#4ade80", emissiveIntensity: 0.75 }), { x: 0.45, y: 1.15, z: -2.35 });
    engine.registerInteractable(desk, { action: "work_terminal", range: 4.8, prompt: "Log Shift / Overtime / Side-Gig" });
    engine.addCollider(-1.25, 1.25, -2.8, -1.6);
    engine.addLabel({ x: 0, y: 1.85, z: -2.2, text: "💻 Your Workstation", sub: "Shift, Overtime & Cash Side-Gig", color: "#38bdf8" });

    const exitDoor = addMesh(root, new THREE.BoxGeometry(1.2, 2.3, 0.14), new THREE.MeshStandardMaterial({ map: tex.maps.door }), { y: 1.15, z: 4.35 });
    engine.registerInteractable(exitDoor, { action: "leave_work", range: 4.6, prompt: "Exit to Car Park" });
    engine.addLabel({ x: 0, y: 2.45, z: 4.2, text: "🚪 Exit to Car Park", sub: "Drive home or to shops" });
    return () => {};
  }

  // -------------------------------------------------------
  // 7A. CRUISE SHIP SEA DAY
  // -------------------------------------------------------
  if (sceneName === "cruise_sea") {
    engine.configureAtmosphere(13, { isCruise: true });
    const cr = runtime.cruise;

    const ocean = addMesh(root, new THREE.PlaneGeometry(180, 180), tex.getTiledMaterial("water", 30, 30, { roughness: 0.12, metalness: 0.30 }), { rx: -Math.PI / 2, y: -3.2, z: -15, cast: false });
    addMesh(root, new THREE.BoxGeometry(9.0, 0.1, 25), tex.getTiledMaterial("wood", 4, 12, { roughness: 0.52 }), { y: -0.05, z: -1, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.6, 5.4, 25), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.35 }), { x: 4.6, y: 2.7, z: -1 });
    addMesh(root, new THREE.BoxGeometry(2.2, 0.18, 25), new THREE.MeshStandardMaterial({ color: "#e2e8f0" }), { x: 3.6, y: 3.6, z: -1 });
    addMesh(root, new THREE.CylinderGeometry(1.25, 1.55, 3.8, 18), new THREE.MeshStandardMaterial({ color: "#f59e0b", roughness: 0.3 }), { x: 6.4, y: 6.8, z: -5 });
    engine.addCollider(4.2, 5.0, -13, 11);

    addMesh(root, new THREE.BoxGeometry(2.6, 0.14, 4.4), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.4 }), { x: -1.4, y: 0.04, z: -3.2, cast: false });
    addMesh(root, new THREE.BoxGeometry(2.2, 0.16, 4.0), new THREE.MeshStandardMaterial({ color: "#06b6d4", emissive: "#0891b2", emissiveIntensity: 0.35, roughness: 0.08 }), { x: -1.4, y: 0.05, z: -3.2, cast: false });
    addMesh(root, new THREE.CylinderGeometry(0.42, 0.42, 3.2, 12), new THREE.MeshStandardMaterial({ color: "#f97316", roughness: 0.35 }), { x: -4.8, y: 0.85, z: -7.5, rx: Math.PI / 2 });
    addMesh(root, new THREE.BoxGeometry(0.08, 1.0, 25), new THREE.MeshStandardMaterial({ color: "#7dd3fc", transparent: true, opacity: 0.42, roughness: 0.08 }), { x: -4.4, y: 0.55, z: -1, cast: false });
    addMesh(root, new THREE.BoxGeometry(0.14, 0.08, 25), new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.25 }), { x: -4.4, y: 1.08, z: -1 });
    engine.addCollider(-4.6, -4.2, -13, 11);

    const lounger = addMesh(root, new THREE.BoxGeometry(0.95, 0.35, 2.15), new THREE.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.6 }), { x: -2.5, y: 0.35, z: 2.2 });
    addMesh(root, new THREE.BoxGeometry(0.88, 0.06, 1.45), new THREE.MeshStandardMaterial({ map: tex.maps.awning, roughness: 0.9 }), { x: -2.5, y: 0.54, z: 2.1 });
    engine.registerInteractable(lounger, { action: "cruise_sea_act", actId: "balcony", range: 5.0, prompt: "Relax on Sun Lounger (£0)" });
    const lblBal = engine.addLabel({ beacon: true, x: -2.5, y: 1.35, z: 2.2, text: cr.booking.cabinType === "balcony" ? "🌊 Balcony Lounger" : "☀️ Lounger (£0)", color: "#4ade80", maxDist: 14 });

    const buffet = addMesh(root, new THREE.BoxGeometry(0.35, 2.5, 2.6), new THREE.MeshStandardMaterial({ map: tex.maps.window, color: "#fef08a", emissive: "#f59e0b", emissiveIntensity: 0.35 }), { x: 4.15, y: 1.35, z: -1.5 });
    engine.registerInteractable(buffet, { action: "cruise_sea_act", actId: "buffet", range: 5.2, prompt: "Eat at Horizon Buffet (£0)" });
    const lblBuf = engine.addLabel({ beacon: true, x: 3.9, y: 2.95, z: -1.5, text: "🍽 Horizon Buffet (£0)", color: "#4ade80", maxDist: 14 });

    const bar = addMesh(root, new THREE.BoxGeometry(1.8, 1.1, 2.6), new THREE.MeshStandardMaterial({ color: "#0f172a", roughness: 0.3, metalness: 0.4 }), { x: 2.8, y: 0.55, z: -6.5 });
    engine.registerInteractable(bar, { action: "cruise_sea_act", actId: "bar", range: 5.0, prompt: cr.booking.includeDrinksPackage ? "Atrium Cocktail (£0 Pkg)" : "Atrium Cocktail (£7.25)" });
    const lblBar = engine.addLabel({ beacon: true, x: 2.8, y: 1.9, z: -6.5, text: "🍹 Atrium Bar", color: "#fbbf24", maxDist: 14 });

    const coffee = addMesh(root, new THREE.BoxGeometry(1.5, 1.1, 2.0), new THREE.MeshStandardMaterial({ color: "#78350f", roughness: 0.5 }), { x: 2.8, y: 0.55, z: 4.5 });
    engine.registerInteractable(coffee, { action: "cruise_sea_act", actId: "coffee", range: 5.0, prompt: cr.booking.includeDrinksPackage ? "Speciality Coffee (£0 Pkg)" : "Speciality Coffee (£4.50)" });
    const lblCof = engine.addLabel({ beacon: true, x: 2.8, y: 1.9, z: 4.5, text: "☕ Coffee Bar", color: "#fbbf24", maxDist: 14 });

    return (dt, nowMs, st, rt) => {
      ocean.position.y = -3.2 + Math.sin(nowMs / 800) * 0.14;
      const used = rt.cruise.usedActions;
      if (used.includes("balcony")) { lblBal.sub = "DONE ✓"; lblBal.color = "#94a3b8"; }
      if (used.includes("buffet"))  { lblBuf.sub = "DONE ✓"; lblBuf.color = "#94a3b8"; }
      if (used.includes("bar"))     { lblBar.sub = "DONE ✓"; lblBar.color = "#94a3b8"; }
      if (used.includes("coffee"))  { lblCof.sub = "DONE ✓"; lblCof.color = "#94a3b8"; }
    };
  }

  // -------------------------------------------------------
  // 7B. CRUISE PORT DAY
  // -------------------------------------------------------
  if (sceneName === "cruise_port") {
    engine.configureAtmosphere(11, { isCruise: true });
    const cr = runtime.cruise;

    addMesh(root, new THREE.PlaneGeometry(160, 160), tex.getTiledMaterial("water", 26, 26, { roughness: 0.12, metalness: 0.28 }), { rx: -Math.PI / 2, y: -1.4, z: -4, cast: false });
    addMesh(root, new THREE.BoxGeometry(14, 0.2, 26), tex.getTiledMaterial("paving", 6, 11, { roughness: 0.78, bumpScale: 0.05 }), { y: -0.05, cast: false });

    const bollardMat = new THREE.MeshStandardMaterial({ color: "#1e293b", metalness: 0.6, roughness: 0.4 });
    for (const bz of [-9, -3, 3, 9]) addMesh(root, new THREE.CylinderGeometry(0.18, 0.22, 0.55, 10), bollardMat, { x: -6.4, y: 0.28, z: bz });

    addMesh(root, new THREE.BoxGeometry(8.5, 7.2, 28), new THREE.MeshStandardMaterial({ color: "#f8fafc", roughness: 0.32 }), { x: -12.5, y: 2.8, z: -2 });
    addMesh(root, new THREE.BoxGeometry(7.2, 3.0, 22), new THREE.MeshStandardMaterial({ color: "#e2e8f0", roughness: 0.35 }), { x: -12.5, y: 7.5, z: -2 });
    addMesh(root, new THREE.CylinderGeometry(1.3, 1.6, 3.6, 16), new THREE.MeshStandardMaterial({ color: "#f59e0b", roughness: 0.3 }), { x: -12.5, y: 10.6, z: -5 });

    const gangway = addMesh(root, new THREE.BoxGeometry(3.8, 0.2, 1.8), new THREE.MeshStandardMaterial({ color: "#38bdf8", roughness: 0.4 }), { x: -6.8, y: 0.65, z: 6.5 });
    engine.registerInteractable(gangway, { action: "board_ship_home", range: 5.8, prompt: "Board Ship & Sail Home" });
    engine.addLabel({ beacon: true, x: -6.2, y: 2.1, z: 6.5, text: "🚢 Ship Gangway", sub: "All-Aboard 16:30", color: "#4ade80", maxDist: 16 });

    const awningMat = new THREE.MeshStandardMaterial({ map: tex.maps.awning, roughness: 0.85 });
    for (const h of [{ z: -8, c: "#fbbf24" }, { z: -3, c: "#f87171" }, { z: 2, c: "#60a5fa" }, { z: 7, c: "#34d399" }]) {
      addMesh(root, new THREE.BoxGeometry(4.4, 6.4, 4.6), new THREE.MeshStandardMaterial({ color: h.c, roughness: 0.82 }), { x: 9.2, y: 3.2, z: h.z });
      addMesh(root, new THREE.ConeGeometry(3.5, 1.8, 4), tex.getTiledMaterial("roof", 2, 2), { x: 9.2, y: 7.3, z: h.z, ry: Math.PI / 4 });
      addMesh(root, new THREE.BoxGeometry(0.1, 1.5, 2.2), new THREE.MeshStandardMaterial({ map: tex.maps.window, roughness: 0.1 }), { x: 6.95, y: 3.8, z: h.z });
      addMesh(root, new THREE.BoxGeometry(1.4, 0.12, 3.6), awningMat, { x: 6.4, y: 2.45, z: h.z, rz: 0.28 });
    }

    const coach = addMesh(root, new THREE.BoxGeometry(2.4, 2.6, 6.5), new THREE.MeshStandardMaterial({ color: "#1d4ed8", metalness: 0.4, roughness: 0.3 }), { x: -2.2, y: 1.35, z: -4.5 });
    engine.registerInteractable(coach, { action: "cruise_port_act", actId: "official_excursion", range: 6.0, prompt: "Board Official Excursion (£75)" });
    const lCoach = engine.addLabel({ beacon: true, x: -2.2, y: 3.1, z: -4.5, text: "🚌 Official Excursion (£75)", color: "#fbbf24", maxDist: 16 });

    const bus = addMesh(root, new THREE.BoxGeometry(1.6, 2.2, 2.2), new THREE.MeshStandardMaterial({ color: "#059669", roughness: 0.4 }), { x: 2.6, y: 1.1, z: -6.5 });
    engine.registerInteractable(bus, { action: "cruise_port_act", actId: "diy_bus", range: 5.5, prompt: "Take DIY Local Bus (£6)" });
    const lBus = engine.addLabel({ beacon: true, x: 2.6, y: 2.65, z: -6.5, text: "🚏 DIY Local Bus (£6)", color: "#4ade80", maxDist: 16 });

    const bakery = addMesh(root, new THREE.BoxGeometry(1.8, 2.2, 2.8), new THREE.MeshStandardMaterial({ color: "#b45309", roughness: 0.7 }), { x: 5.6, y: 1.1, z: 1.8 });
    engine.registerInteractable(bakery, { action: "cruise_port_act", actId: "backstreet_bakery", range: 5.5, prompt: "Visit Local Bakery (£4.50)" });
    const lBak = engine.addLabel({ beacon: true, x: 5.4, y: 2.65, z: 1.8, text: "🥐 Local Bakery (£4.50)", color: "#fef08a", maxDist: 15 });

    const stall = addMesh(root, new THREE.BoxGeometry(1.6, 2.0, 2.4), new THREE.MeshStandardMaterial({ color: "#7c3aed", roughness: 0.6 }), { x: 5.6, y: 1.0, z: 6.5 });
    engine.registerInteractable(stall, { action: "cruise_port_act", actId: "souvenir", range: 5.5, prompt: "Buy Cruise Souvenir (£12)" });
    const lSouv = engine.addLabel({ beacon: true, x: 5.4, y: 2.55, z: 6.5, text: `🎁 ${cr.booking.souvenirName} (£12)`, color: "#f59e0b", maxDist: 15 });

    return (dt, nowMs, st, rt) => {
      const pu = rt.cruise.portUsed;
      if (pu.includes("official_excursion")) { lCoach.sub = "DONE ✓"; lCoach.color = "#94a3b8"; }
      if (pu.includes("diy_bus"))            { lBus.sub = "DONE ✓"; lBus.color = "#94a3b8"; }
      if (pu.includes("backstreet_bakery"))  { lBak.sub = "DONE ✓"; lBak.color = "#94a3b8"; }
      if (pu.includes("souvenir"))           { lSouv.sub = "ON SHELF ✓"; lSouv.color = "#94a3b8"; }
    };
  }

  return () => {};
}
