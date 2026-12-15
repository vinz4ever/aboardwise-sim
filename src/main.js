import "./styles.css";
import skusData from "./data/skus.json";
import fuelConfigData from "./data/fuelConfig.json";
import cruisesData from "./data/cruises.json";

import {
  generateWeeklySupermarketOffers,
  getShelfTicket,
  calculateBasketTotal,
} from "./engine/supermarketEngine.js";
import {
  tickWeeklyFuelPrices,
  calculateFuelPurchasePence,
  calculateTripFuelLitres,
} from "./engine/fuelEngine.js";
import {
  calculateMonthlyPayslip,
  calculatePendingPayslipForecast,
} from "./engine/payslipEngine.js";
import { calculateCruiseQuote } from "./engine/cruiseEngine.js";
import {
  saveGameState,
  loadGameState,
  clearGameState,
  exportSaveJson,
} from "./systems/storage.js";
import { sfx } from "./systems/audio.js";
import { ThreeEngine } from "./three/ThreeEngine.js";
import { getProductPreviewDataUrl } from "./three/TexturesPBR.js";
import { DRIVE_STOPS, buildSceneGraph } from "./three/WorldBuilder.js";

const DAY_NAMES = ["Mon", "Tue", "Thu", "Sat"];

const fmtGBP = (pence) => {
  const sign = pence < 0 ? "-" : "";
  return `${sign}£${(Math.abs(pence) / 100).toFixed(2)}`;
};

const SKUS = skusData.skus;
const BAYS = skusData.bays;
const SKUS_BY_ID = Object.fromEntries(SKUS.map((s) => [s.id, s]));
const BAYS_BY_ID = Object.fromEntries(BAYS.map((b) => [b.id, b]));
const FUEL_CFG = fuelConfigData;
const CRUISES_CFG = cruisesData;

let state = null;
let engine = null;
let miniMapCtx = null;
let toastTimer = null;
let activeSceneUpdater = () => {};

const SCENE_BOUNDS = {
  driveway: { minX: -5.0, maxX: 5.0, minZ: -2.4, maxZ: 8.6 },
  home: { minX: -5.2, maxX: 5.2, minZ: -4.9, maxZ: 4.9 },
  supermarket: { minX: -7.7, maxX: 7.7, minZ: -9.0, maxZ: 14.5 },
  work: { minX: -4.4, maxX: 4.4, minZ: -3.8, maxZ: 3.9 },
  cruise_sea: { minX: -3.6, maxX: 3.7, minZ: -11.5, maxZ: 9.5 },
  cruise_port: { minX: -5.8, maxX: 6.4, minZ: -11.5, maxZ: 11.5 },
};

const runtime = {
  scene: "driveway",
  skus: SKUS,
  skusById: SKUS_BY_ID,
  bays: BAYS,
  baysById: BAYS_BY_ID,
  phoneTab: "bank",
  workedToday: false,
  sideGigDoneToday: false,
  ateDinnerToday: false,
  chattedDadToday: false,
  chattedMumToday: false,
  tvWatchedToday: false,
  kettleUsedToday: false,
  bumpCooldown: 0,
  tvChannel: 1,
  walkBobPhase: 0,
  walkVelX: 0,
  walkVelZ: 0,
  targetYaw: 0,
  targetPitch: 0,
  joyInput: { x: 0, y: 0 },
  autoWalkTarget: null,
  centerFocus: null,
  drive: {
    x: -1.8,
    z: -4,
    yaw: 0,
    speed: 0,
    steerInput: 0,
    smoothSteer: 0,
    gasInput: 0,
    cruiseOn: false,
    autoDriveStopId: null,
    nearStop: null,
    isRushHour: false,
    distAccumulator: 0,
    traffic: [
      { x: 1.9, z: -30, dir: 1, speed: 9.5, color: "#ef4444" },
      { x: 1.9, z: -120, dir: 1, speed: 10.5, color: "#f59e0b" },
      { x: -1.9, z: -85, dir: -1, speed: 7.5, color: "#64748b" },
      { x: -1.9, z: -185, dir: -1, speed: 8.0, color: "#10b981" },
    ],
  },
  forecourt: {
    stationType: "local",
    stationName: "Local Forecourt",
    pricePerLitre: 139.9,
    litresPumped: 0,
    costPence: 0,
    isPumping: false,
    lastTickPence: 0,
    returnZ: -55,
  },
  shop: {
    storeType: "budget",
    trolley: {},
    shoppingList: [],
    showList: true,
    returnZ: -110,
  },
  cruise: {
    booking: null,
    zone: "Promenade Deck",
    drinksConsumed: 0,
    usedActions: [],
    portClockMins: 9 * 60,
    allAboardMins: 16 * 60 + 30,
    portUsed: [],
    onboardSpendPence: 0,
  },
  travelForm: {
    itineraryId: "mini_bruges_4n",
    cabinType: "inside",
    season: "shoulder",
    bookingWindow: "earlySaver",
    transferType: "coach",
    includeDrinksPackage: false,
    includeInsurance: true,
    plannedOfficialExcursions: 0,
  },
  getTicket(sku) {
    return getShelfTicket(
      sku,
      this.shop.storeType,
      state.weeklyOffers,
      state.clock.hour,
      state.player.hasLoyaltyCard
    );
  },
  getSkusForBay(bayId, includeUnstocked = false) {
    return SKUS.filter(
      (s) =>
        s.bayId === bayId &&
        (includeUnstocked || this.shop.storeType === "big" || s.inBudgetMart !== false)
    );
  },
  isListGroupSatisfied(group) {
    for (const [skuId, qty] of Object.entries(this.shop.trolley)) {
      if (qty > 0 && SKUS_BY_ID[skuId]?.listGroup === group) return true;
    }
    return false;
  },
};

const MILESTONE_DEFS = {
  forecourt_sniper: { title: "🎯 Forecourt Sniper", desc: "Stopped the petrol pump dead on a whole pound!" },
  savvy_shopper:    { title: "🏷 Savvy Bargain Hunter", desc: "Saved £3.00+ on offers in one supermarket shop" },
  family_first:     { title: "❤️ Family First", desc: "Caught up with both Mum & Dad in one day" },
  mot_ready:        { title: "🔧 MOT Ready", desc: "Built Rainy Day Pot to £240+ for your car MOT" },
  cruise_booked:    { title: "⚓ Holiday Locked In", desc: "Booked your first cruise via Aboardwise Travel" },
};

function showToast(msg, duration = 3200) {
  const el = document.getElementById("toastBanner");
  el.textContent = msg;
  el.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("visible"), duration);
}

function setSceneBadge(text) {
  document.getElementById("sceneBadge").textContent = text;
}

function logLedger(category, label, amountPence) {
  state.ledger.unshift({ day: state.clock.absoluteDay, category, label, amountPence });
  if (state.ledger.length > 80) state.ledger.pop();
}

function unlockMilestone(id) {
  if (!state.player.milestones) state.player.milestones = [];
  if (state.player.milestones.includes(id)) return;
  state.player.milestones.push(id);
  const def = MILESTONE_DEFS[id];
  if (def) {
    sfx.milestone();
    state.player.stress = Math.max(0, state.player.stress - 5);
    showToast(`🏆 Milestone: ${def.title} — ${def.desc} (-5 Stress!)`, 4400);
  }
}

function createInitialState() {
  return {
    schemaVersion: 1,
    settings: { soundEnabled: true, weather: "clear" },
    clock: { month: 1, week: 1, dayOfWeek: 0, absoluteDay: 1, hour: 9, minute: 30 },
    player: {
      currentAccountPence: 45000,
      cruisePotPence: 10000,
      rainyDayPotPence: 5000,
      annualSalaryPence: 2500000,
      overtimeHoursThisMonth: 0,
      pensionEnrolled: true,
      annualLeaveRemaining: 25,
      energy: 90,
      stress: 18,
      rechargedBuffDaysLeft: 0,
      hasLoyaltyCard: true,
      souvenirs: [],
      cruisesCompleted: 0,
      milestones: [],
      lastPayslip: null,
    },
    car: {
      fuelLitres: 18.5,
      tankCapacityLitres: FUEL_CFG.starterCar.tankCapacityLitres,
      milesDriven: 0,
      motDueDay: 11,
      motPaid: false,
    },
    fridge: [
      { skuId: "milk_2pt", servingsLeft: 4, daysRemaining: 3 },
      { skuId: "eggs_6", servingsLeft: 3, daysRemaining: 7 },
      { skuId: "bread_loaf", servingsLeft: 4, daysRemaining: 2 },
    ],
    activeCruiseBooking: null,
    fuelMarket: {
      basePricePence: 139.9,
      crunchWeeksRemaining: 0,
      newsHeadline: "Forecourt prices steady around 139.9p/L.",
      stations: { supermarket: 136.9, local: 139.9, mainRoad: 153.9 },
    },
    weeklyOffers: generateWeeklySupermarketOffers(SKUS),
    ledger: [
      { day: 1, category: "opening", label: "Opening Balance (Living with Parents)", amountPence: 45000 },
    ],
  };
}

function clampStats() {
  state.player.energy = Math.max(0, Math.min(100, Math.round(state.player.energy)));
  state.player.stress = Math.max(0, Math.min(100, Math.round(state.player.stress)));
  state.car.fuelLitres = Math.max(0, Math.min(state.car.tankCapacityLitres, Number(state.car.fuelLitres.toFixed(2))));
}

function updateGuideText() {
  const el = document.getElementById("guideText");
  if (!el || !state) return;
  const sc = runtime.scene;
  let txt = "";
  if (sc === "driveway") {
    txt = !runtime.workedToday && state.clock.hour < 16
      ? "🎯 Tap your Front Door to see Mum & Dad, check the Postbox, or tap your 3D Car to drive to Work."
      : "🎯 Home on the driveway! Walk to the Front Door to go inside, or tap your Car for evening errands.";
  } else if (sc === "home") {
    txt = !runtime.workedToday && state.clock.hour < 16
      ? "🎯 Chat with Mum or Dad, boil the Kettle, check the Fridge, then step out the Front Door to Work."
      : !runtime.ateDinnerToday
      ? "🎯 Walk to the Cooker to make dinner (£0), unwind on the Sofa/TV, or tap Bedroom Stairs."
      : "🎯 Dinner done! Tap Bedroom Stairs to rest til 19:00 (Yellow Stickers) or Sleep for tomorrow.";
  } else if (sc === "drive") {
    const d = runtime.drive;
    if (d.nearStop) txt = `🅿 Approaching ${d.nearStop.name}! Tap the green Pull In button above the dash to park.`;
    else if (d.autoDriveStopId) {
      const st = DRIVE_STOPS.find((s) => s.id === d.autoDriveStopId);
      txt = `🧭 Sat-Nav cruising to ${st?.name || "destination"}... Tap Brake or Steer anytime.`;
    } else if (!runtime.workedToday && state.clock.hour < 16) {
      txt = `🎯 Hold GAS to drive! Local Fuel (${state.fuelMarket.stations.local.toFixed(1)}p) is ahead, Work Office is at 220m — tap 🗺 Map for Sat-Nav.`;
    } else {
      txt = "🎯 Drive to Budget Mart, Mega Market (19:00 Yellow Stickers!), or tap Turn to head back to Home Driveway.";
    }
  } else if (sc === "forecourt") {
    txt = "🎯 Press & hold PUMP FUEL — stop dead on a whole pound (£20.00) for the Forecourt Sniper bonus!";
  } else if (sc === "supermarket") {
    if (engine.camState.z > 8.6) txt = "🎯 Walk forward — the automatic sliding glass doors open as you enter!";
    else {
      const done = runtime.shop.shoppingList.filter((i) => runtime.isListGroupSatisfied(i.group)).length;
      txt = done < runtime.shop.shoppingList.length
        ? `🎯 Browse Aisles 1–3 (${done}/${runtime.shop.shoppingList.length} list items). Tap 3D items on shelves or tap 🗺 MAP!`
        : "🎯 List complete! Walk to the green Self-Checkout (front-right on 🗺 MAP) to scan & pay.";
    }
  } else if (sc === "work") {
    txt = runtime.workedToday
      ? "🎯 Shift logged! Overtime pays on Payday (see Phone → Bank), or try an Instant Cash Parcel Drop."
      : "🎯 Walk to your Dual-Monitor Desk to log a Shift, bank Overtime for Payday, or take an Instant Cash Gig.";
  } else if (sc === "cruise_sea") {
    txt = "🎯 Sea Day! Lounger & Horizon Buffet are £0 included; Atrium Bar & Coffee test your Drinks budget.";
  } else if (sc === "cruise_port") {
    const minsLeft = Math.max(0, runtime.cruise.allAboardMins - runtime.cruise.portClockMins);
    txt = `🎯 Port Day (${minsLeft}m until 16:30 All-Aboard)! Weigh £6 DIY Bus vs £75 Coach, then return to Ship Gangway.`;
  }
  el.textContent = txt;
}

function updateHud() {
  clampStats();
  const c = state.clock;
  const dayLabel = DAY_NAMES[c.dayOfWeek] || "Mon";
  const timeStr = `${String(c.hour).padStart(2, "0")}:${String(c.minute).padStart(2, "0")}`;
  document.getElementById("hudClock").textContent = `M${c.month} W${c.week} ${dayLabel} (D${c.absoluteDay}) • ${timeStr}`;
  document.getElementById("hudCashBtn").textContent = fmtGBP(state.player.currentAccountPence);

  document.getElementById("hudEnergyVal").textContent = `${state.player.energy}%`;
  document.getElementById("hudEnergyBar").style.width = `${state.player.energy}%`;

  document.getElementById("hudStressVal").textContent = `${state.player.stress}%`;
  const stressBar = document.getElementById("hudStressBar");
  stressBar.style.width = `${state.player.stress}%`;
  stressBar.style.background = state.player.stress > 70 ? "#ef4444" : state.player.stress > 40 ? "#f59e0b" : "#22c55e";

  const ctxLabel = document.getElementById("hudCtxLabel");
  const ctxVal = document.getElementById("hudCtxVal");
  const ctxBar = document.getElementById("hudCtxBar");
  if (runtime.scene === "cruise_port") {
    const minsLeft = Math.max(0, runtime.cruise.allAboardMins - runtime.cruise.portClockMins);
    const pct = Math.min(100, Math.round((minsLeft / 450) * 100));
    ctxLabel.textContent = "All Aboard"; ctxVal.textContent = `${minsLeft}m`;
    ctxBar.style.width = `${pct}%`; ctxBar.style.background = minsLeft <= 60 ? "#ef4444" : "#38bdf8";
  } else {
    const fuelPct = Math.round((state.car.fuelLitres / state.car.tankCapacityLitres) * 100);
    ctxLabel.textContent = "Fuel"; ctxVal.textContent = `${fuelPct}%`;
    ctxBar.style.width = `${fuelPct}%`; ctxBar.style.background = fuelPct < 18 ? "#ef4444" : "#22c55e";
  }
  updateGuideText();
}

async function persist() {
  updateHud();
  await saveGameState(state);
}

function snapCamera(x, y, z, yaw, pitch = 0) {
  engine.camState.x = x; engine.camState.y = y; engine.camState.z = z;
  engine.camState.yaw = yaw; engine.camState.pitch = pitch; engine.camState.roll = 0;
  runtime.targetYaw = yaw; runtime.targetPitch = pitch;
  runtime.walkVelX = 0; runtime.walkVelZ = 0;
}

function mountScene(name) {
  runtime.scene = name;
  runtime.centerFocus = null;
  activeSceneUpdater = buildSceneGraph(name, engine, state, runtime);
  updateGuideText();
  renderThumbControls();
}

// ---------------------------------------------------------
// Scene Transitions
// ---------------------------------------------------------
function enterDriveway(fromHouse = false) {
  runtime.autoWalkTarget = null;
  sfx.updateEngineHum(false);
  if (fromHouse) snapCamera(0.4, 1.65, -1.6, Math.PI - 0.35, -0.06);
  else snapCamera(-1.8, 1.65, 6.4, 0.38, -0.02);
  setSceneBadge("🏡 Home Driveway");
  mountScene("driveway");
}

function enterHome(fromDriveway = true) {
  runtime.autoWalkTarget = null;
  sfx.updateEngineHum(false);
  if (fromDriveway) snapCamera(0.8, 1.65, 3.8, -0.15, 0);
  else snapCamera(-0.4, 1.65, -3.4, Math.PI, 0);
  setSceneBadge("🏠 Parents' House");
  mountScene("home");
}

function enterDriveMode(startZ = -3, headingHome = false) {
  if (state.car.fuelLitres <= 0.25) {
    sfx.alert(); showToast("Tank bone dry! Emergency roadside fuel (£25 for 12L).");
    state.player.currentAccountPence -= 2500; state.car.fuelLitres += 12;
    logLedger("fuel", "Emergency Fuel Rescue", -2500);
  }
  runtime.autoWalkTarget = null;
  const isRush = (state.clock.hour >= 8 && state.clock.hour <= 9) || (state.clock.hour >= 17 && state.clock.hour <= 18);
  runtime.drive.x = headingHome ? 1.8 : -1.8;
  runtime.drive.z = startZ;
  runtime.drive.yaw = headingHome ? Math.PI : 0;
  runtime.drive.speed = 0; runtime.drive.steerInput = 0; runtime.drive.smoothSteer = 0;
  runtime.drive.gasInput = 0; runtime.drive.cruiseOn = false;
  runtime.drive.autoDriveStopId = null; runtime.drive.nearStop = null;
  runtime.drive.isRushHour = isRush;
  snapCamera(runtime.drive.x, 1.24, runtime.drive.z, runtime.drive.yaw, -0.04);
  setSceneBadge("🚗 Driving • UK Road");
  mountScene("drive");
}

function enterForecourt(stationType = "local", returnZ = -55) {
  const names = { supermarket: "Mega Market Fuel", local: "Local Town Forecourt", mainRoad: "Main Road Express" };
  runtime.forecourt = {
    stationType, stationName: names[stationType] || "Local Forecourt",
    pricePerLitre: state.fuelMarket.stations[stationType] || 139.9,
    litresPumped: 0, costPence: 0, isPumping: false, lastTickPence: 0, returnZ,
  };
  sfx.updateEngineHum(false);
  snapCamera(0.0, 1.62, 0.65, 0, -0.06);
  setSceneBadge(`⛽ ${runtime.forecourt.stationName}`);
  mountScene("forecourt");
}

function enterSupermarket(storeType = "budget", returnZ = -110) {
  runtime.shop = {
    storeType, trolley: {},
    shoppingList: [
      { group: "milk", label: "Milk (Any variety)", aisle: 1 },
      { group: "bread", label: "Bread / Wraps", aisle: 1 },
      { group: "pasta", label: "Pasta", aisle: 2 },
      { group: "veg", label: "Fresh Veg", aisle: 2 },
      { group: "protein", label: "Eggs / Chicken / Halloumi", aisle: 3 },
    ],
    showList: true, returnZ,
  };
  runtime.autoWalkTarget = null;
  sfx.updateEngineHum(false);
  snapCamera(0.0, 1.65, 11.4, 0, 0);
  setSceneBadge(storeType === "budget" ? "🛒 Budget Mart" : "🏪 Mega Market");
  mountScene("supermarket");
}

function enterWork() {
  runtime.autoWalkTarget = null;
  sfx.updateEngineHum(false);
  snapCamera(0.0, 1.65, 2.6, 0, 0);
  setSceneBadge("💼 Work Office");
  mountScene("work");
}

function startCruiseSeaDay(booking) {
  sfx.updateEngineHum(false);
  sfx.shipHorn();
  runtime.cruise = {
    booking, zone: booking.cabinType === "balcony" ? "Balcony & Promenade" : "Promenade Deck",
    drinksConsumed: 0, usedActions: [], portClockMins: 9 * 60, allAboardMins: 16 * 60 + 30, portUsed: [], onboardSpendPence: 0,
  };
  state.player.energy = Math.max(40, state.player.energy - CRUISES_CFG.addons.portTransfer[booking.transferType].embarkEnergyCost);
  runtime.autoWalkTarget = null;
  snapCamera(0, 1.65, 7.2, -0.1, 0);
  setSceneBadge(`🚢 Sea Day • ${booking.title}`);
  mountScene("cruise_sea");
  updateHud();
}

function enterCruisePort() {
  sfx.shipHorn();
  runtime.autoWalkTarget = null;
  snapCamera(-3.0, 1.65, 6.5, 0.45, 0);
  setSceneBadge(`⚓ Port: ${runtime.cruise.booking.portName}`);
  mountScene("cruise_port");
  updateHud();
}

// ---------------------------------------------------------
// Mini-Map & Full Interactive Map
// ---------------------------------------------------------
function drawPlayerArrow(ctx, x, y, yaw, color = "#38bdf8") {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(yaw);
  ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.arc(0, 0, 14, -Math.PI / 2 - 0.45, -Math.PI / 2 + 0.45);
  ctx.closePath(); ctx.fillStyle = "rgba(56, 189, 248, 0.25)"; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 4.5); ctx.lineTo(0, 2); ctx.lineTo(-4.5, 4.5);
  ctx.closePath(); ctx.fillStyle = color; ctx.fill();
  ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1; ctx.stroke();
  ctx.restore();
}

function renderMiniMap() {
  if (!miniMapCtx) return;
  const ctx = miniMapCtx;
  const W = 104, H = 92, S = 92;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = "#0b1220"; ctx.fillRect(0, 0, W, H);
  const sc = runtime.scene;

  if (sc === "drive" || sc === "forecourt") {
    const roadX = W * 0.52;
    ctx.fillStyle = "#1e293b"; ctx.fillRect(roadX - 6, 6, 12, H - 14);
    ctx.strokeStyle = "#94a3b8"; ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.moveTo(roadX, 8); ctx.lineTo(roadX, H - 10); ctx.stroke(); ctx.setLineDash([]);
    for (const st of DRIVE_STOPS) {
      const sy = (H - 14) + (st.z / 220) * (H - 26);
      const sx = st.side === "left" ? roadX - 11 : roadX + 11;
      const isT = runtime.drive.autoDriveStopId === st.id;
      ctx.fillStyle = isT ? "#4ade80" : st.color; ctx.fillRect(sx - 4, sy - 3.5, 8, 7);
      ctx.fillStyle = isT ? "#fef08a" : "#e2e8f0"; ctx.font = "800 7.5px system-ui, sans-serif";
      ctx.textAlign = st.side === "left" ? "right" : "left";
      ctx.fillText(st.short, st.side === "left" ? sx - 6 : sx + 6, sy + 2.5);
    }
    ctx.textAlign = "left";
    const curZ = sc === "forecourt" ? runtime.forecourt.returnZ : runtime.drive.z;
    const py = (H - 14) + (curZ / 220) * (H - 26);
    const px = roadX + (sc === "drive" ? (runtime.drive.x / 6) * 5 : -6);
    drawPlayerArrow(ctx, px, Math.max(8, Math.min(H - 10, py)), sc === "drive" ? runtime.drive.yaw : 0);
    return;
  }

  if (sc === "supermarket") {
    const mx = (wx) => 10 + ((wx + 8.2) / 16.4) * (W - 20);
    const mz = (wz) => 6 + ((wz + 9.6) / 23.6) * (S - 12);
    ctx.fillStyle = "#1e293b"; ctx.fillRect(mx(-8), mz(-9.5), mx(8) - mx(-8), mz(8.5) - mz(-9.5));
    ctx.fillStyle = "#64748b";
    for (const rx of [-7.25, -2.25, 2.25, 7.25]) ctx.fillRect(mx(rx - 0.5), mz(-6.4), Math.max(3, mx(rx + 0.5) - mx(rx - 0.5)), mz(2.8) - mz(-6.4));
    const needed = new Set(runtime.shop.shoppingList.filter((i) => !runtime.isListGroupSatisfied(i.group)).map((x) => x.group));
    for (const bd of [
      { id: "bay_dairy", x: -5.8, z: -1.8 }, { id: "bay_bakery", x: -3.4, z: -1.8 },
      { id: "bay_pasta", x: -1.1, z: -1.8 }, { id: "bay_produce", x: 1.1, z: -1.8 },
      { id: "bay_protein", x: 3.4, z: -1.8 }, { id: "bay_meals", x: 5.8, z: -1.8 },
    ]) {
      if (runtime.getSkusForBay(bd.id).some((s) => needed.has(s.listGroup))) {
        ctx.beginPath(); ctx.arc(mx(bd.x), mz(bd.z), 3.5, 0, Math.PI * 2); ctx.fillStyle = "#22c55e"; ctx.fill();
      }
    }
    ctx.fillStyle = "#16a34a"; ctx.fillRect(mx(3.8), mz(5.4), 10, 7);
    drawPlayerArrow(ctx, mx(engine.camState.x), mz(engine.camState.z), engine.camState.yaw);
    return;
  }

  if (sc === "home") {
    const mx = (wx) => 12 + ((wx + 5.7) / 11.4) * (W - 24);
    const mz = (wz) => 8 + ((wz + 5.4) / 10.8) * (S - 16);
    ctx.strokeStyle = "#475569"; ctx.lineWidth = 1.5; ctx.strokeRect(10, 8, W - 20, S - 16);
    ctx.fillStyle = "#1e3a8a"; ctx.fillRect(mx(-5.2), mz(-0.7), 6, 18);
    ctx.fillStyle = "#cbd5e1"; ctx.fillRect(mx(4.4), mz(1.8), 6, 7);
    ctx.fillStyle = "#f97316"; ctx.fillRect(mx(4.4), mz(-2.9), 6, 7);
    ctx.fillStyle = "#ec4899"; ctx.beginPath(); ctx.arc(mx(3.3), mz(-0.8), 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#14b8a6"; ctx.beginPath(); ctx.arc(mx(-1.4), mz(-2.3), 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffffff"; ctx.font = "800 7px sans-serif";
    ctx.fillText("M", mx(3.3) - 3, mz(-0.8) + 2.5); ctx.fillText("D", mx(-1.4) - 2.5, mz(-2.3) + 2.5);
    drawPlayerArrow(ctx, mx(engine.camState.x), mz(engine.camState.z), engine.camState.yaw);
    return;
  }

  if (sc === "driveway") {
    const mx = (wx) => 12 + ((wx + 6) / 12) * (W - 24);
    const mz = (wz) => 8 + ((wz + 4) / 14) * (S - 16);
    ctx.fillStyle = "#14532d"; ctx.fillRect(6, 6, W - 12, H - 12);
    ctx.fillStyle = "#92400e"; ctx.fillRect(10, 6, W - 20, 14);
    ctx.fillStyle = "#64748b"; ctx.fillRect(mx(-0.5), mz(-2), 28, 48);
    ctx.fillStyle = "#0284c7"; ctx.fillRect(mx(1.7), mz(1.6), 11, 20);
    ctx.fillStyle = "#dc2626"; ctx.beginPath(); ctx.arc(mx(-1.0), mz(7.3), 3, 0, Math.PI * 2); ctx.fill();
    drawPlayerArrow(ctx, mx(engine.camState.x), mz(engine.camState.z), engine.camState.yaw);
    return;
  }

  const b = SCENE_BOUNDS[sc] || { minX: -6, maxX: 6, minZ: -12, maxZ: 12 };
  const mx = (wx) => 12 + ((wx - b.minX) / (b.maxX - b.minX)) * (W - 24);
  const mz = (wz) => 10 + ((wz - b.minZ) / (b.maxZ - b.minZ)) * (S - 20);
  ctx.fillStyle = sc.startsWith("cruise") ? "#0369a1" : "#1e293b"; ctx.fillRect(6, 6, W - 12, H - 12);
  ctx.fillStyle = sc.startsWith("cruise") ? "#92400e" : "#334155"; ctx.fillRect(14, 10, W - 28, H - 20);
  drawPlayerArrow(ctx, mx(engine.camState.x), mz(engine.camState.z), engine.camState.yaw);
}

function openFullMapModal() {
  sfx.click();
  const sc = runtime.scene;

  if (sc === "drive" || sc === "forecourt") {
    const curZ = sc === "forecourt" ? runtime.forecourt.returnZ : runtime.drive.z;
    const rows = DRIVE_STOPS.map((st) => {
      const distM = Math.round(Math.abs(st.z - curZ));
      const extra =
        st.id === "fuel_local" ? `${state.fuelMarket.stations.local.toFixed(1)}p/L`
        : st.id === "shop_big" ? (state.clock.hour >= 19 ? "Yellow Stickers Live!" : `Fuel ${state.fuelMarket.stations.supermarket.toFixed(1)}p/L`)
        : st.id === "shop_budget" ? "Flat Low Prices"
        : st.id === "driveway" ? "Mum, Dad & Fridge"
        : "Shift, Overtime & Cash Gig";
      return `<button class="btn" data-map-stop="${st.id}" style="justify-content:space-between;padding:11px 12px;">
        <span><strong>${st.name}</strong><br/><span class="text-muted" style="font-size:11px;">${extra}</span></span>
        <span class="mono text-gold">${distM}m 🧭</span></button>`;
    }).join("");
    openModal(`<div class="card-title">🗺 Town Road Map &amp; Sat-Nav</div><div class="text-muted">Tap any stop to cruise smoothly there.</div>${rows}<button class="btn btn-sm" id="mapCloseBtn" type="button">Close Map</button>`);
    document.querySelectorAll("[data-map-stop]").forEach((btn) => {
      btn.onclick = () => {
        const stop = DRIVE_STOPS.find((s) => s.id === btn.dataset.mapStop);
        closeModal();
        if (sc === "forecourt") enterDriveMode(runtime.forecourt.returnZ, stop.z > runtime.forecourt.returnZ);
        runtime.drive.autoDriveStopId = stop.id;
        runtime.drive.cruiseOn = true;
        runtime.drive.yaw = stop.z < runtime.drive.z ? 0 : Math.PI;
        runtime.drive.x = stop.z < runtime.drive.z ? -1.8 : 1.8;
        showToast(`🧭 Sat-Nav cruising to ${stop.name}...`);
        renderThumbControls();
      };
    });
    document.getElementById("mapCloseBtn").onclick = closeModal;
    return;
  }

  if (sc === "supermarket") {
    const needed = new Set(runtime.shop.shoppingList.filter((i) => !runtime.isListGroupSatisfied(i.group)).map((x) => x.group));
    const bayTargets = [
      { id: "bay_dairy", label: "Aisle 1 Left • Milk & Dairy", x: -4.8, z: -1.5, yaw: -Math.PI / 2 },
      { id: "bay_bakery", label: "Aisle 1 Right • Bread & Wraps", x: -4.4, z: -1.5, yaw: Math.PI / 2 },
      { id: "bay_pasta", label: "Aisle 2 Left • Pasta & Sauces", x: -0.2, z: -1.5, yaw: -Math.PI / 2 },
      { id: "bay_produce", label: "Aisle 2 Right • Fresh Veg & Tins", x: 0.2, z: -1.5, yaw: Math.PI / 2 },
      { id: "bay_protein", label: "Aisle 3 Left • Eggs, Chicken & Cheese", x: 4.4, z: -1.5, yaw: -Math.PI / 2 },
      { id: "bay_meals", label: "Aisle 3 Right • Ready Meals", x: 4.8, z: -1.5, yaw: Math.PI / 2 },
    ];
    const btns = bayTargets.map((b) => {
      const hasNeed = runtime.getSkusForBay(b.id).some((s) => needed.has(s.listGroup));
      return `<button class="btn btn-sm" data-walk-bay="${b.id}" style="justify-content:space-between;padding:10px 11px;"><span>${hasNeed ? "🎯 " : ""}${b.label}</span><span class="text-muted">Walk ➔</span></button>`;
    }).join("");
    openModal(`<div class="card-title">🗺 Store Map</div><div class="text-muted">🎯 marks aisles with items still on your list.</div>${btns}<button class="btn btn-green" id="mapWalkCheckout" type="button">🛒 Walk to Self-Checkout</button><button class="btn btn-sm" id="mapCloseBtn" type="button">Close Map</button>`);
    document.querySelectorAll("[data-walk-bay]").forEach((btn) => {
      btn.onclick = () => { const t = bayTargets.find((x) => x.id === btn.dataset.walkBay); closeModal(); if (t) walkTo3D(t.x, t.z, t.yaw); };
    });
    document.getElementById("mapWalkCheckout").onclick = () => { closeModal(); walkTo3D(4.6, 4.8, 0.2, () => checkoutSupermarket()); };
    document.getElementById("mapCloseBtn").onclick = closeModal;
    return;
  }

  if (sc === "home") {
    openModal(`
      <div class="card-title">🗺 Parents' House Floor Plan</div>
      <div class="btn-grid-2">
        <button class="btn btn-sm" id="mpMum" type="button">👩 Mum</button>
        <button class="btn btn-sm" id="mpDad" type="button">👨 Dad</button>
        <button class="btn btn-sm" id="mpFridge" type="button">🧊 Fridge</button>
        <button class="btn btn-sm" id="mpCook" type="button">🍳 Cooker</button>
        <button class="btn btn-sm" id="mpSofa" type="button">🛋 Sofa &amp; TV</button>
        <button class="btn btn-sm" id="mpBed" type="button">🛏 Bedroom</button>
      </div>
      <button class="btn btn-primary" id="mpOutCar" type="button">🚗 Step Out to Driveway &amp; Car</button>
      <button class="btn btn-sm" id="mapCloseBtn" type="button">Close Map</button>
    `);
    document.getElementById("mpMum").onclick = () => { closeModal(); walkTo3D(2.0, -0.8, Math.PI / 2, () => showParentChat("mum")); };
    document.getElementById("mpDad").onclick = () => { closeModal(); walkTo3D(-0.5, -1.3, -0.6, () => showParentChat("dad")); };
    document.getElementById("mpFridge").onclick = () => { closeModal(); walkTo3D(3.6, 2.3, Math.PI / 2, () => openPhone("fridge")); };
    document.getElementById("mpCook").onclick = () => { closeModal(); walkTo3D(3.6, -2.2, Math.PI / 2, () => showDinnerModal()); };
    document.getElementById("mpSofa").onclick = () => { closeModal(); walkTo3D(-3.2, 0.8, -Math.PI / 2); };
    document.getElementById("mpBed").onclick = () => { closeModal(); walkTo3D(-0.4, -3.8, 0, () => showBedroomModal()); };
    document.getElementById("mpOutCar").onclick = () => { closeModal(); walkTo3D(0.8, 4.2, Math.PI, () => enterDriveway(true)); };
    document.getElementById("mapCloseBtn").onclick = closeModal;
    return;
  }

  openModal(`
    <div class="card-title">🗺 Area Map (${sc.replace("_", " ").toUpperCase()})</div>
    ${
      sc === "driveway"
        ? `<button class="btn btn-primary" id="mpA" type="button">🏠 Walk to Front Door (Mum &amp; Dad)</button>
           <button class="btn btn-green" id="mpB" type="button">🚗 Walk to Your Car &amp; Drive</button>
           <button class="btn btn-sm" id="mpC" type="button">📬 Check Garden Postbox</button>`
        : sc === "cruise_sea"
        ? `<button class="btn btn-primary" id="mpA" type="button">🍽 Horizon Buffet (£0)</button>
           <button class="btn" id="mpB" type="button">🍹 Atrium Bar</button>
           <button class="btn btn-green" id="mpC" type="button">⚓ Next Day: Arrive at Port</button>`
        : sc === "cruise_port"
        ? `<button class="btn btn-primary" id="mpA" type="button">🚏 DIY Local Bus (£6)</button>
           <button class="btn" id="mpB" type="button">🥐 Local Bakery (£4.50)</button>
           <button class="btn btn-green" id="mpC" type="button">🚢 Walk to Ship Gangway</button>`
        : `<button class="btn btn-primary" id="mpA" type="button">💻 Walk to Workstation</button>
           <button class="btn" id="mpB" type="button">🚪 Exit to Car Park</button>`
    }
    <button class="btn btn-sm" id="mapCloseBtn" type="button">Close Map</button>
  `);
  const a = document.getElementById("mpA"), b = document.getElementById("mpB"), c = document.getElementById("mpC");
  if (sc === "driveway") {
    a.onclick = () => { closeModal(); walkTo3D(1.2, -1.5, 0, () => enterHome(true)); };
    b.onclick = () => { closeModal(); walkTo3D(0.9, 3.6, Math.PI / 2, () => enterDriveMode(-3, false)); };
    c.onclick = () => { closeModal(); walkTo3D(-0.8, 5.8, Math.PI, () => showPostboxModal()); };
  } else if (sc === "cruise_sea") {
    a.onclick = () => { closeModal(); walkTo3D(1.6, -1.5, Math.PI / 2); };
    b.onclick = () => { closeModal(); walkTo3D(0.8, -6.5, Math.PI / 2); };
    c.onclick = () => { closeModal(); enterCruisePort(); };
  } else if (sc === "cruise_port") {
    a.onclick = () => { closeModal(); walkTo3D(1.0, -5.2, 0.5); };
    b.onclick = () => { closeModal(); walkTo3D(3.2, 1.8, Math.PI / 2); };
    c.onclick = () => { closeModal(); walkTo3D(-4.2, 6.5, -Math.PI / 2, () => finishCruiseReturnHome()); };
  } else {
    a.onclick = () => { closeModal(); walkTo3D(0, -0.6, 0, () => showWorkShiftModal()); };
    b.onclick = () => { closeModal(); walkTo3D(0, 3.4, Math.PI, () => enterDriveMode(-216, true)); };
  }
  document.getElementById("mapCloseBtn").onclick = closeModal;
}

// ---------------------------------------------------------
// Modals (Overtime Forecast + Instant Cash Side-Gig + Family + Items)
// ---------------------------------------------------------
function openModal(html) {
  document.getElementById("modalCard").innerHTML = html;
  document.getElementById("modalBackdrop").classList.add("open");
}

function closeModal() {
  document.getElementById("modalBackdrop").classList.remove("open");
}

function showPostboxModal() {
  const loyaltyCount = Object.keys(state.weeklyOffers.bigLoyaltyDeals || {}).length;
  openModal(`
    <div class="card-title">📬 Morning Post &amp; Local Flyers</div>
    <div class="receipt-paper">
      <div><strong>1. MEGA MARKET FLYER</strong><br/>${loyaltyCount} Loyalty Deals active this week! Chilled Yellow Stickers drop at <strong>19:00</strong>.</div>
      <div style="margin-top:8px;"><strong>2. FORECOURT WATCH</strong><br/>Local Fuel: ${state.fuelMarket.stations.local.toFixed(1)}p/L • Mega Market Fuel: ${state.fuelMarket.stations.supermarket.toFixed(1)}p/L</div>
      <div style="margin-top:8px;"><strong>3. ABOARDWISE CRUISE BROCHURE</strong><br/>4-Night Bruges Mini-Cruise from £349 (10% deposit = £34.90 today!).</div>
    </div>
    <button class="btn btn-primary" id="postTravelBtn" type="button">⚓ Open Cruise Planner</button>
    <button class="btn btn-sm" id="postCloseBtn" type="button">Close Postbox</button>
  `);
  document.getElementById("postTravelBtn").onclick = () => { closeModal(); openPhone("travel"); };
  document.getElementById("postCloseBtn").onclick = closeModal;
}

function showBillsBoardModal() {
  openModal(`
    <div class="card-title">📋 Household Bills &amp; Life Milestones</div>
    <div class="receipt-paper">
      <div><strong>LIVING WITH PARENTS (Month ${state.clock.month})</strong></div>
      <div style="margin-top:6px;">Board / Household Contribution: £325.00/mo</div>
      <div>Car Insurance: £85.00/mo • VED Road Tax: £16.00/mo • SIM: £12.00/mo</div>
      <div style="border-top:1px dashed #64748b;margin-top:6px;padding-top:6px;"><strong>Total Monthly Direct Debits: £438.00</strong></div>
      <div style="margin-top:6px;color:#b45309;"><strong>Upcoming:</strong> Annual MOT &amp; Service (£240) on Day ${state.car.motDueDay} ${state.car.motPaid ? "(Paid ✓)" : "(Save in Rainy Day Pot!)"}</div>
      <div style="border-top:1px dashed #64748b;margin-top:8px;padding-top:6px;">
        <strong>🏆 LIFE MILESTONES (${(state.player.milestones || []).length}/5)</strong><br/>
        ${Object.entries(MILESTONE_DEFS).map(([k, m]) => `${(state.player.milestones || []).includes(k) ? "✅" : "⬜"} ${m.title}`).join("<br/>")}
      </div>
    </div>
    <button class="btn btn-primary" id="billsBankBtn" type="button">💷 Open Bank &amp; Payday Forecast</button>
    <button class="btn btn-sm" id="billsCloseBtn" type="button">Back to Room</button>
  `);
  document.getElementById("billsBankBtn").onclick = () => { closeModal(); openPhone("bank"); };
  document.getElementById("billsCloseBtn").onclick = closeModal;
}

function showStorePromosModal() {
  const isBudget = runtime.shop.storeType === "budget";
  const deals = [];
  for (const sku of SKUS) {
    if (isBudget && sku.inBudgetMart === false) continue;
    const t = runtime.getTicket(sku);
    if (t.badge) deals.push(`• <strong>${sku.short}</strong>: ${fmtGBP(t.unitPricePence)} (${t.badge})`);
  }
  openModal(`
    <div class="card-title">${isBudget ? "⭐ Budget Mart Fresh Picks" : "🏷 Mega Market Weekly Offers"}</div>
    <div class="receipt-paper">${deals.slice(0, 8).join("<br/>") || "Flat low everyday pricing active across all aisles!"}</div>
    <button class="btn btn-primary" id="promoMapBtn" type="button">🗺 Open Store Map</button>
    <button class="btn btn-sm" id="promoCloseBtn" type="button">Back to Store</button>
  `);
  document.getElementById("promoMapBtn").onclick = () => { closeModal(); openFullMapModal(); };
  document.getElementById("promoCloseBtn").onclick = closeModal;
}

function showParentChat(parent) {
  const isDad = parent === "dad";
  const line = isDad
    ? `“Alright! Local Fuel is ${state.fuelMarket.stations.local.toFixed(1)}p/L today — Mega Market forecourt is ${state.fuelMarket.stations.supermarket.toFixed(1)}p. Keep an eye on Day ${state.car.motDueDay} for your MOT!”`
    : `“Good to see you home! Remember your overtime builds up on your monthly payslip — check your Bank app anytime to see your next payday forecast!”`;
  const already = isDad ? runtime.chattedDadToday : runtime.chattedMumToday;
  openModal(`
    <div class="card-title">${isDad ? "👨 Chatting with Dad" : "👩 Chatting with Mum"}</div>
    <div style="font-size:14px;line-height:1.45;color:#f8fafc;">${line}</div>
    ${
      !already
        ? `<button class="btn btn-green" id="parentBondBtn" type="button">${isDad ? "☕ Cuppa & Chat (-8 Stress)" : "🍲 Mum's Home Snack (+15 Energy, -6 Stress)"}</button>`
        : `<div class="text-muted">Already caught up with ${isDad ? "Dad" : "Mum"} today.</div>`
    }
    <button class="btn btn-sm" id="parentCloseBtn" type="button">Back to Room</button>
  `);
  const bondBtn = document.getElementById("parentBondBtn");
  if (bondBtn) {
    bondBtn.onclick = () => {
      if (isDad) { runtime.chattedDadToday = true; state.player.stress -= 8; showToast("Good chat with Dad (-8 Stress)."); }
      else { runtime.chattedMumToday = true; state.player.energy += 15; state.player.stress -= 6; showToast("Warm snack from Mum (+15 Energy, -6 Stress)."); }
      if (runtime.chattedDadToday && runtime.chattedMumToday) unlockMilestone("family_first");
      sfx.click(); closeModal(); persist();
    };
  }
  document.getElementById("parentCloseBtn").onclick = closeModal;
}

function showBedroomModal() {
  openModal(`
    <div class="card-title">🛏 Upstairs Bedroom</div>
    <div class="text-muted">Rest until evening Yellow Stickers at Mega Market (19:00), or sleep for tomorrow.</div>
    <button class="btn btn-gold" id="bedWait19Btn" type="button">⏰ Rest til 19:05 (+8 Energy • Yellow Stickers Live)</button>
    <button class="btn btn-green" id="bedSleepBtn" type="button">🌙 Sleep → Next Morning (07:30)</button>
    <button class="btn btn-sm" id="bedCloseBtn" type="button">Stay Downstairs</button>
  `);
  document.getElementById("bedWait19Btn").onclick = () => {
    if (state.clock.hour >= 19) showToast("Already past 19:00 — Mega Market yellow stickers are live!");
    else { state.clock.hour = 19; state.clock.minute = 5; state.player.energy += 8; showToast("19:05 reached — Yellow Stickers are live at Mega Market!"); persist(); }
    closeModal();
  };
  document.getElementById("bedSleepBtn").onclick = () => { closeModal(); sleepToNextDay(); };
  document.getElementById("bedCloseBtn").onclick = closeModal;
}

function showWorkShiftModal() {
  const forecast = calculatePendingPayslipForecast(state.player, state.clock);
  const otDelta = calculateMonthlyPayslip({
    annualSalaryPence: state.player.annualSalaryPence,
    overtimeHours: (state.player.overtimeHoursThisMonth || 0) + 3,
    pensionEnrolled: state.player.pensionEnrolled,
  }).netTakeHomePence - forecast.netTakeHomePence;

  openModal(`
    <div class="card-title">💼 Work Terminal (£25,000 UK PAYE)</div>
    <div class="receipt-paper" style="font-size:11.5px;">
      <div><strong>Next Payday:</strong> in ${forecast.daysUntilPayday} day(s) • Est. Net: <strong>${fmtGBP(forecast.netTakeHomePence)}</strong></div>
      <div><strong>Accrued Overtime:</strong> ${forecast.overtimeHours}h (+${fmtGBP(forecast.overtimeNetBonusPence)} net queued for Payday)</div>
    </div>
    ${
      !runtime.workedToday
        ? `
          <button class="btn btn-primary" id="shiftStdPacked" type="button">Standard Shift + Packed Lunch (£1.60)</button>
          <button class="btn" id="shiftStdDeal" type="button">Standard Shift + Meal Deal (£5.50)</button>
          <button class="btn btn-gold" id="shiftOvertime" type="button">⚡ +3h Overtime (+${fmtGBP(otDelta)} net on Payday • Finishes 19:15)</button>
        `
        : `<div class="text-green" style="font-size:12px;font-weight:700;">✓ Day shift already logged today!</div>`
    }
    ${
      !runtime.sideGigDoneToday
        ? `<button class="btn btn-green" id="instantGigBtn" type="button">📦 Instant Cash Side-Gig: Local Parcel Run (+£45.00 Paid NOW • -35 Energy)</button>`
        : `<div class="text-muted">Already completed today's Instant Cash Side-Gig.</div>`
    }
    <button class="btn btn-sm" id="wkCloseBtn" type="button">Back to Office</button>
  `);

  const completeShift = (overtime, mealCost, mealLabel) => {
    state.player.currentAccountPence -= mealCost;
    logLedger("food", mealLabel, -mealCost);
    state.player.energy -= overtime ? 50 : 34;
    state.player.stress += overtime ? 16 : 8;
    if (overtime) state.player.overtimeHoursThisMonth += 3;
    runtime.workedToday = true;
    state.clock.hour = overtime ? 19 : 17;
    state.clock.minute = 15;
    sfx.cashRegister();
    closeModal();
    persist();
    showToast(
      overtime
        ? `⚡ +3h Overtime logged (+${fmtGBP(otDelta)} net queued for Payday — see Phone → Bank)!`
        : "Shift finished at 17:15! Drive to the shops or head home.",
      4200
    );
    enterDriveMode(-216, true);
  };

  const b1 = document.getElementById("shiftStdPacked");
  if (b1) b1.onclick = () => completeShift(false, 160, "Work Packed Lunch");
  const b2 = document.getElementById("shiftStdDeal");
  if (b2) b2.onclick = () => completeShift(false, 550, "Convenience Meal Deal");
  const b3 = document.getElementById("shiftOvertime");
  if (b3) b3.onclick = () => completeShift(true, 160, "Overtime Shift + Packed Lunch");

  const gigBtn = document.getElementById("instantGigBtn");
  if (gigBtn) {
    gigBtn.onclick = () => {
      if (state.player.energy < 25) { sfx.alert(); showToast("Too tired for a parcel run — eat or rest first!"); return; }
      runtime.sideGigDoneToday = true;
      state.player.currentAccountPence += 4500;
      state.player.energy -= 35;
      state.player.stress += 12;
      state.car.fuelLitres = Math.max(0, state.car.fuelLitres - 1.2);
      state.clock.hour = Math.min(20, state.clock.hour + 2);
      logLedger("gig", "Instant Cash Side-Gig (Parcel Drop)", 4500);
      sfx.cashRegister();
      closeModal();
      persist();
      showToast("📦 Paid +£45.00 instant cash into your Current Account!", 3800);
    };
  }
  document.getElementById("wkCloseBtn").onclick = closeModal;
}

function showHoldInHandModal(skuId) {
  const sku = SKUS_BY_ID[skuId];
  if (!sku) return;
  const ticket = runtime.getTicket(sku);
  const currentQty = runtime.shop.trolley[skuId] || 0;
  const remaining = Math.max(0, 3 - currentQty);
  const totalItems = Object.values(runtime.shop.trolley).reduce((a, b) => a + b, 0);
  const isYellow = ticket.badge && ticket.badge.includes("YELLOW");
  const imgUrl = getProductPreviewDataUrl(sku, isYellow);

  openModal(`
    <div class="ticket-box">
      <img src="${imgUrl}" alt="${sku.name}" class="product-preview-img" />
      <div style="flex:1;min-width:0;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:4px;flex-wrap:wrap;">
          <strong style="font-size:13px;">${sku.name}</strong>
          ${ticket.badge ? `<span class="badge-pill ${isYellow ? "yellow" : ""}">${ticket.badge}</span>` : ""}
        </div>
        <div class="ticket-price">${fmtGBP(ticket.unitPricePence)}</div>
        <div style="font-size:11px;color:#334155;line-height:1.35;">
          ${ticket.pencePerServing}p/srv (${sku.servings} srv) • <strong>${ticket.shelfLifeDays}d shelf life</strong>
          ${ticket.unitPricePence < ticket.standardPricePence ? `<br/>Was ${fmtGBP(ticket.standardPricePence)}` : ""}
          ${ticket.multiBuy ? `<br/>Offer: <strong>${ticket.multiBuy.qty} for ${fmtGBP(ticket.multiBuy.bundlePricePence)}</strong>` : ""}
        </div>
      </div>
    </div>
    <div class="kv-row">
      <span>In trolley: <strong>${currentQty}</strong> (${remaining} left on shelf)</span>
      <span class="text-muted">Boot: ${totalItems}/24</span>
    </div>
    <div class="btn-grid-2">
      <button class="btn" id="modPutBackBtn" type="button">↩ Put Back</button>
      <button class="btn btn-green" id="modDropTrolleyBtn" type="button">🛒 Put in Trolley</button>
    </div>
    <div class="btn-grid-2">
      <button class="btn btn-sm" id="modCheckFridgeBtn" type="button">Check Home Fridge 📱</button>
      <button class="btn btn-sm" id="modRemoveOneBtn" type="button">− Remove 1</button>
    </div>
  `);

  document.getElementById("modDropTrolleyBtn").onclick = () => {
    const count = Object.values(runtime.shop.trolley).reduce((a, b) => a + b, 0);
    if (count >= 24) { sfx.alert(); showToast("Car boot is full (24 items max)."); return; }
    if (remaining <= 0) { sfx.alert(); showToast("Shelf slot is empty!"); return; }
    const wasSat = runtime.isListGroupSatisfied(sku.listGroup);
    runtime.shop.trolley[skuId] = currentQty + 1;
    sfx.scanBeep(); closeModal();
    showToast(!wasSat && runtime.isListGroupSatisfied(sku.listGroup) ? `✓ ${sku.short} ticked off your list!` : `Dropped ${sku.short} into your 3D trolley!`);
    updateGuideText(); renderThumbControls();
  };
  document.getElementById("modPutBackBtn").onclick = () => { sfx.click(); closeModal(); };
  document.getElementById("modRemoveOneBtn").onclick = () => {
    if (currentQty > 0) {
      runtime.shop.trolley[skuId] = currentQty - 1;
      if (runtime.shop.trolley[skuId] === 0) delete runtime.shop.trolley[skuId];
      sfx.click(); showToast(`Returned 1x ${sku.short} to shelf.`);
      updateGuideText(); renderThumbControls();
    }
    closeModal();
  };
  document.getElementById("modCheckFridgeBtn").onclick = () => { closeModal(); openPhone("fridge"); };
}

function checkoutSupermarket() {
  const trolleyArr = Object.entries(runtime.shop.trolley).map(([skuId, qty]) => ({ skuId, qty }));
  if (trolleyArr.length === 0) { showToast("Your trolley is empty — walk down an aisle & pick 3D items!"); return; }
  const calc = calculateBasketTotal(trolleyArr, SKUS_BY_ID, runtime.shop.storeType, state.weeklyOffers, state.clock.hour, state.player.hasLoyaltyCard);
  if (state.player.currentAccountPence < calc.subtotalPence) { sfx.alert(); showToast("Not enough funds! Transfer from a pot in Phone → Bank."); return; }

  state.player.currentAccountPence -= calc.subtotalPence;
  state.player.energy -= 6;
  const storeName = runtime.shop.storeType === "budget" ? "Budget Mart" : "Mega Market";
  logLedger("groceries", `${storeName} Shop`, -calc.subtotalPence);
  for (const li of calc.lineItems) {
    for (let u = 0; u < li.qty; u++) state.fridge.push({ skuId: li.skuId, servingsLeft: li.servingsPerUnit, daysRemaining: li.shelfLifeDays });
  }
  const retZ = runtime.shop.returnZ;
  runtime.shop.trolley = {};
  state.clock.hour = Math.min(21, state.clock.hour + 1);
  sfx.cashRegister();
  if (calc.totalSavingsPence >= 300) unlockMilestone("savvy_shopper");
  persist();

  const linesHtml = calc.lineItems.map((li) => `<div style="display:flex;justify-content:space-between;"><span>${li.qty}x ${li.name.slice(0, 22)}</span><span>${fmtGBP(li.lineTotalPence)}</span></div>`).join("");
  openModal(`
    <div class="receipt-paper">
      <div style="text-align:center;font-weight:900;border-bottom:1px dashed #64748b;padding-bottom:6px;margin-bottom:6px;">
        ${storeName.toUpperCase()} SELF-CHECKOUT<br/>Day ${state.clock.absoluteDay} • ${state.clock.hour}:00
      </div>
      ${linesHtml}
      <div style="border-top:1px dashed #64748b;margin-top:8px;padding-top:6px;font-weight:900;display:flex;justify-content:space-between;"><span>TOTAL PAID</span><span>${fmtGBP(calc.subtotalPence)}</span></div>
      <div style="display:flex;justify-content:space-between;color:#15803d;font-weight:800;"><span>PROMO SAVINGS</span><span>${fmtGBP(calc.totalSavingsPence)}</span></div>
    </div>
    <button class="btn btn-primary" id="receiptDoneBtn" type="button">🚗 Load Boot &amp; Drive Home</button>
  `);
  document.getElementById("receiptDoneBtn").onclick = () => { closeModal(); enterDriveMode(retZ, true); };
}

function showDinnerModal() {
  const usable = state.fridge.filter((item) => item.servingsLeft > 0 && SKUS_BY_ID[item.skuId]);
  const sorted = [...usable].sort((a, b) => a.daysRemaining - b.daysRemaining);
  const itemsHtml = sorted.slice(0, 6).map((item) => {
    const sku = SKUS_BY_ID[item.skuId];
    return `<button class="btn btn-sm" data-cook-idx="${state.fridge.indexOf(item)}" style="justify-content:space-between;"><span>🍳 ${sku.short} (${item.servingsLeft} srv)</span><span class="${item.daysRemaining <= 1 ? "text-red" : "text-muted"}">${item.daysRemaining}d left</span></button>`;
  }).join("");
  openModal(`
    <div class="card-title">🍳 Parents' Kitchen • Cook Dinner</div>
    <div class="text-muted">Cook expiring fridge items first (£0 extra), or order a takeaway.</div>
    ${sorted.length ? itemsHtml : `<div class="text-red" style="font-size:13px;">Fridge is empty! Drive to Budget Mart or Mega Market.</div>`}
    <button class="btn btn-gold" id="takeawayBtn" type="button">Order Takeaway (£14.50 • +28 Energy • -6 Stress)</button>
    <button class="btn btn-sm" id="closeDinnerBtn" type="button">Back to Kitchen</button>
  `);
  document.querySelectorAll("[data-cook-idx]").forEach((btn) => {
    btn.onclick = () => {
      const i = Number(btn.getAttribute("data-cook-idx"));
      const item = state.fridge[i]; const sku = SKUS_BY_ID[item.skuId];
      item.servingsLeft -= 1; if (item.servingsLeft <= 0) state.fridge.splice(i, 1);
      state.player.energy += sku.energyRestore + 10; state.player.stress -= 4;
      runtime.ateDinnerToday = true; sfx.click(); closeModal();
      showToast(`Cooked ${sku.short} on the hob (£0 extra spend).`); persist();
    };
  });
  document.getElementById("takeawayBtn").onclick = () => {
    if (state.player.currentAccountPence < 1450) { sfx.alert(); showToast("Not enough funds for takeaway."); return; }
    state.player.currentAccountPence -= 1450; state.player.energy += 28; state.player.stress -= 6;
    runtime.ateDinnerToday = true; logLedger("food", "Evening Takeaway", -1450);
    sfx.cashRegister(); closeModal(); showToast("Takeaway arrived (-£14.50)."); persist();
  };
  document.getElementById("closeDinnerBtn").onclick = closeModal;
}

// ---------------------------------------------------------
// Overnight Tick & Cruise Logic
// ---------------------------------------------------------
function sleepToNextDay() {
  sfx.click();
  let alerts = [];
  let wastedCount = 0;
  state.fridge = state.fridge.filter((item) => {
    item.daysRemaining -= 1;
    if (item.daysRemaining <= 0) { wastedCount += 1; return false; }
    return true;
  });
  if (wastedCount > 0) alerts.push(`🗑 ${wastedCount} fridge item(s) expired overnight!`);
  if (!runtime.ateDinnerToday) { state.player.energy -= 12; state.player.stress += 6; alerts.push("Went to bed hungry (-12 Energy)."); }

  state.clock.absoluteDay += 1;
  state.clock.dayOfWeek += 1;
  state.clock.hour = 7; state.clock.minute = 30;
  runtime.workedToday = false; runtime.sideGigDoneToday = false; runtime.ateDinnerToday = false;
  runtime.chattedDadToday = false; runtime.chattedMumToday = false; runtime.tvWatchedToday = false; runtime.kettleUsedToday = false;

  // Dynamic UK weather roll (30% chance of light drizzle each morning!)
  state.settings.weather = Math.random() < 0.30 ? "drizzle" : "clear";

  state.player.energy = Math.min(100, state.player.energy + 48);
  state.player.stress = Math.max(0, state.player.stress - (state.player.rechargedBuffDaysLeft > 0 ? 12 : 6));
  if (state.player.rechargedBuffDaysLeft > 0) state.player.rechargedBuffDaysLeft -= 1;

  if (state.clock.dayOfWeek >= 4) {
    state.clock.dayOfWeek = 0; state.clock.week += 1;
    state.fuelMarket = tickWeeklyFuelPrices(state.fuelMarket, FUEL_CFG);
    state.weeklyOffers = generateWeeklySupermarketOffers(SKUS);
    alerts.push(`Monday Reset: Local fuel ${state.fuelMarket.stations.local.toFixed(1)}p/L & new Mega Market offers!`);
  }

  let showPayslipModal = false;
  let payslipObj = null;
  if (state.clock.week > 4) {
    state.clock.week = 1; state.clock.month += 1;
    payslipObj = calculateMonthlyPayslip({
      annualSalaryPence: state.player.annualSalaryPence,
      overtimeHours: state.player.overtimeHoursThisMonth,
      pensionEnrolled: state.player.pensionEnrolled,
    });
    state.player.overtimeHoursThisMonth = 0;
    state.player.lastPayslip = payslipObj;
    state.player.currentAccountPence += payslipObj.netTakeHomePence;
    logLedger("salary", `Month ${state.clock.month - 1} Net Pay (PAYE)`, payslipObj.netTakeHomePence);
    for (const d of [
      { label: "Board / Household Contribution", amt: 32500 },
      { label: "Car Insurance (Monthly)", amt: 8500 },
      { label: "Vehicle Tax (VED)", amt: 1600 },
      { label: "SIM-Only Mobile Plan", amt: 1200 },
    ]) {
      state.player.currentAccountPence -= d.amt;
      logLedger("bill", d.label, -d.amt);
    }
    showPayslipModal = true;
  }

  if (state.clock.absoluteDay === state.car.motDueDay && !state.car.motPaid) {
    state.car.motPaid = true;
    const motCost = 24000;
    if (state.player.rainyDayPotPence >= motCost) {
      state.player.rainyDayPotPence -= motCost;
      alerts.push("Annual MOT & Service (£240) paid smoothly from Rainy Day Pot!");
    } else {
      state.player.currentAccountPence -= motCost;
      alerts.push("Surprise Bill: Annual MOT & Service (-£240 from Current Account)!");
    }
    logLedger("car", "Annual MOT & Service", -motCost);
  }

  const bk = state.activeCruiseBooking;
  if (bk) {
    if (!bk.balancePaid && bk.balanceDueDay && state.clock.absoluteDay > bk.balanceDueDay) {
      alerts.push(`Missed cruise balance deadline! £${(bk.depositDueNowPence / 100).toFixed(2)} deposit forfeited.`);
      state.activeCruiseBooking = null; sfx.alert();
    } else if (bk.balancePaid && state.clock.absoluteDay >= bk.departureDay) {
      startCruiseSeaDay(bk); persist(); return;
    }
  }

  enterHome(false);
  persist();

  if (showPayslipModal && payslipObj) {
    sfx.cashRegister();
    openModal(`
      <div class="card-title">Monthly UK Payslip &amp; Direct Debits</div>
      <div class="receipt-paper">
        <div style="display:flex;justify-content:space-between;"><span>Base Gross Pay</span><span>${fmtGBP(payslipObj.baseMonthlyGrossPence)}</span></div>
        <div style="display:flex;justify-content:space-between;color:#15803d;"><span>Overtime Gross</span><span>+${fmtGBP(payslipObj.overtimeGrossPence)}</span></div>
        <div style="display:flex;justify-content:space-between;color:#dc2626;"><span>Income Tax (20%)</span><span>-${fmtGBP(payslipObj.incomeTaxPence)}</span></div>
        <div style="display:flex;justify-content:space-between;color:#dc2626;"><span>National Insurance (8%)</span><span>-${fmtGBP(payslipObj.nationalInsurancePence)}</span></div>
        <div style="display:flex;justify-content:space-between;color:#dc2626;"><span>Workplace Pension (5%)</span><span>-${fmtGBP(payslipObj.pensionPence)}</span></div>
        <div style="border-top:1px dashed #64748b;margin-top:6px;padding-top:6px;font-weight:900;display:flex;justify-content:space-between;"><span>NET TAKE-HOME</span><span>${fmtGBP(payslipObj.netTakeHomePence)}</span></div>
        <div style="margin-top:8px;color:#475569;font-size:11px;">Direct Debits cleared: Board (£325), Car Ins (£85), VED (£16), SIM (£12) = -£438.00</div>
      </div>
      <button class="btn btn-primary" id="closePayBtn" type="button">Start Month ${state.clock.month}</button>
    `);
    document.getElementById("closePayBtn").onclick = closeModal;
  } else if (alerts.length > 0) showToast(alerts[0], 4200);
}

function handleCruiseSeaAction(actId) {
  const cr = runtime.cruise;
  if (cr.usedActions.includes(actId)) return;
  cr.usedActions.push(actId);
  if (actId === "balcony") { const drop = cr.booking.cabinType === "balcony" ? 18 : 12; state.player.stress -= drop; showToast(`Ocean views (-${drop} Stress, £0).`); sfx.click(); }
  else if (actId === "buffet") { state.player.energy += 30; state.player.stress -= 6; showToast("Horizon Buffet lunch (+30 Energy, £0)."); sfx.click(); }
  else if (actId === "bar") {
    cr.drinksConsumed += 1; state.player.stress -= 14;
    if (!cr.booking.includeDrinksPackage) { state.player.currentAccountPence -= 725; cr.onboardSpendPence += 725; logLedger("cruise", "Atrium Cocktail", -725); showToast("Atrium Cocktail (-£7.25 PAYG)."); sfx.cashRegister(); }
    else { showToast("Covered by Drinks Package (£0)!"); sfx.click(); }
  } else if (actId === "coffee") {
    cr.drinksConsumed += 1; state.player.energy += 15;
    if (!cr.booking.includeDrinksPackage) { state.player.currentAccountPence -= 450; cr.onboardSpendPence += 450; logLedger("cruise", "Speciality Coffee", -450); showToast("Speciality Coffee (-£4.50 PAYG)."); sfx.cashRegister(); }
    else { showToast("Covered by Drinks Package (£0)!"); sfx.click(); }
  }
  persist();
}

function handleCruisePortAction(actId) {
  const cr = runtime.cruise;
  if (cr.portUsed.includes(actId)) return;
  cr.portUsed.push(actId);
  if (actId === "official_excursion") {
    cr.portClockMins += 210; state.player.stress -= 35;
    if (cr.booking.plannedOfficialExcursions === 0) { state.player.currentAccountPence -= 7500; cr.onboardSpendPence += 7500; logLedger("cruise", "Official Port Excursion", -7500); }
    showToast("Official Excursion complete — guaranteed return!"); sfx.cashRegister();
  } else if (actId === "diy_bus") {
    cr.portClockMins += 150; state.player.stress -= 28; state.player.currentAccountPence -= 600; cr.onboardSpendPence += 600;
    logLedger("cruise", "DIY Local Bus", -600); showToast("DIY Bus explored Old Town (£6)! Watch the 16:30 clock."); sfx.click();
  } else if (actId === "backstreet_bakery") {
    cr.portClockMins += 45; state.player.energy += 22; state.player.currentAccountPence -= 450; cr.onboardSpendPence += 450;
    logLedger("cruise", "Local Backstreet Bakery", -450); showToast("Local bakery lunch (£4.50 vs £18 seafront!)."); sfx.click();
  } else if (actId === "souvenir") {
    cr.portClockMins += 30; state.player.currentAccountPence -= 1200; cr.onboardSpendPence += 1200;
    if (!state.player.souvenirs.includes(cr.booking.souvenirName)) state.player.souvenirs.push(cr.booking.souvenirName);
    logLedger("cruise", `Souvenir: ${cr.booking.souvenirName}`, -1200); showToast(`Bought ${cr.booking.souvenirName} (£12)!`); sfx.cashRegister();
  }
  if (cr.portClockMins > cr.allAboardMins) { sfx.alert(); showToast("LATE FOR ALL ABOARD! £350 port rejoin fee!", 5000); }
  persist();
}

function finishCruiseReturnHome() {
  const cr = runtime.cruise;
  let penalty = 0;
  if (cr.portClockMins > cr.allAboardMins) {
    penalty = CRUISES_CFG.addons.missedShipPenaltyPence;
    state.player.currentAccountPence -= penalty;
    logLedger("cruise", "Missed Ship Penalty", -penalty);
  }
  state.player.stress = Math.max(0, state.player.stress - cr.booking.totalStressReset);
  state.player.energy = 100; state.player.rechargedBuffDaysLeft = 16; state.player.cruisesCompleted += 1;
  state.activeCruiseBooking = null;
  state.clock.absoluteDay += 2; state.clock.hour = 7; state.clock.minute = 30;
  runtime.workedToday = false; runtime.sideGigDoneToday = false; runtime.ateDinnerToday = false;
  sfx.shipHorn(); enterDriveway(false); persist();

  openModal(`
    <div class="card-title">Welcome Home • Cruise Summary</div>
    <div class="receipt-paper">
      <div><strong>${cr.booking.title}</strong></div>
      <div style="margin-top:6px;">Onboard &amp; Port Spend: <strong>${fmtGBP(cr.onboardSpendPence)}</strong></div>
      ${penalty > 0 ? `<div style="color:#dc2626;font-weight:800;">Missed Ship Penalty: -${fmtGBP(penalty)}</div>` : `<div style="color:#15803d;font-weight:800;">Back aboard on time! £0 penalty.</div>`}
      <div style="margin-top:6px;">Stress Reset: <strong>Now ${state.player.stress}%</strong> • Recharged (16d)</div>
    </div>
    <button class="btn btn-primary" id="cruiseHomeOkBtn" type="button">Walk Up Driveway to See Mum &amp; Dad</button>
  `);
  document.getElementById("cruiseHomeOkBtn").onclick = closeModal;
}

// ---------------------------------------------------------
// 3D Interaction Router
// ---------------------------------------------------------
function triggerInteraction(hit) {
  if (!hit) return;
  sfx.click();
  switch (hit.action) {
    case "enter_home": enterHome(true); break;
    case "exit_to_driveway": enterDriveway(true); break;
    case "enter_car": enterDriveMode(-3, false); break;
    case "check_postbox": showPostboxModal(); break;
    case "open_fridge": openPhone("fridge"); break;
    case "cook_dinner": showDinnerModal(); break;
    case "open_bedroom_menu": showBedroomModal(); break;
    case "talk_dad": showParentChat("dad"); break;
    case "talk_mum": showParentChat("mum"); break;
    case "toggle_tv": {
      runtime.tvChannel = (runtime.tvChannel + 1) % 4;
      const chNames = ["TV switched Off", "BBC News Live", "Cruise Documentary", "Match Highlights"];
      if (!runtime.tvWatchedToday && runtime.tvChannel > 0) {
        runtime.tvWatchedToday = true; state.player.stress -= 4; persist();
        showToast(`📺 ${chNames[runtime.tvChannel]} (-4 Stress unwind).`);
      } else showToast(`📺 ${chNames[runtime.tvChannel]}.`);
      break;
    }
    case "sit_sofa": {
      state.player.energy += 12; state.player.stress -= 6;
      state.clock.minute += 30;
      if (state.clock.minute >= 60) { state.clock.minute -= 60; state.clock.hour = Math.min(22, state.clock.hour + 1); }
      showToast("🛋 Rested 30 mins on the family sofa (+12 Energy, -6 Stress)."); persist();
      break;
    }
    case "view_bills_board": showBillsBoardModal(); break;
    case "boil_kettle": {
      if (runtime.kettleUsedToday) showToast("🫖 Kettle's still warm — you already had a home brew today!");
      else {
        runtime.kettleUsedToday = true; state.player.energy += 8; state.player.stress -= 4;
        sfx.kettle(); persist(); showToast("🫖 Boiled the kettle for a proper cuppa (+8 Energy, -4 Stress, £0)!");
      }
      break;
    }
    case "view_store_promos": showStorePromosModal(); break;
    case "pick_3d_sku": showHoldInHandModal(hit.skuId); break;
    case "checkout_3d": checkoutSupermarket(); break;
    case "leave_supermarket": enterDriveMode(runtime.shop.returnZ, true); break;
    case "work_terminal": showWorkShiftModal(); break;
    case "leave_work": enterDriveMode(-216, true); break;
    case "cruise_sea_act": handleCruiseSeaAction(hit.actId); break;
    case "cruise_port_act": handleCruisePortAction(hit.actId); break;
    case "board_ship_home": finishCruiseReturnHome(); break;
  }
}

// ---------------------------------------------------------
// Controls & Driving Dock
// ---------------------------------------------------------
function bindVirtualJoystick(baseEl, knobEl) {
  let activeId = null;
  const maxR = 32;
  const updateStick = (clientX, clientY) => {
    const rect = baseEl.getBoundingClientRect();
    let dx = clientX - (rect.left + rect.width / 2);
    let dy = clientY - (rect.top + rect.height / 2);
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
    knobEl.style.left = `${26 + dx}px`; knobEl.style.top = `${26 + dy}px`;
    runtime.joyInput.x = dx / maxR; runtime.joyInput.y = -dy / maxR;
    runtime.autoWalkTarget = null;
  };
  const resetStick = () => {
    activeId = null; knobEl.style.left = "26px"; knobEl.style.top = "26px";
    runtime.joyInput.x = 0; runtime.joyInput.y = 0;
  };
  baseEl.addEventListener("pointerdown", (e) => { e.preventDefault(); activeId = e.pointerId; baseEl.setPointerCapture?.(e.pointerId); updateStick(e.clientX, e.clientY); });
  baseEl.addEventListener("pointermove", (e) => { if (e.pointerId === activeId) updateStick(e.clientX, e.clientY); });
  baseEl.addEventListener("pointerup", (e) => { if (e.pointerId === activeId) resetStick(); });
  baseEl.addEventListener("pointercancel", resetStick);
}

function bindHoldButton(btn, onDown, onUp) {
  btn.addEventListener("pointerdown", (e) => { e.preventDefault(); onDown(); btn.classList.add("btn-gold"); });
  const end = (e) => { e.preventDefault(); onUp(); btn.classList.remove("btn-gold"); };
  btn.addEventListener("pointerup", end); btn.addEventListener("pointerleave", end); btn.addEventListener("pointercancel", end);
}

function walkTo3D(x, z, faceYaw = null, onArrive = null) {
  runtime.autoWalkTarget = { x, z, faceYaw, onArrive };
  sfx.click();
}

function parkAtDriveStop(stop) {
  sfx.click();
  if (stop.id === "driveway") { showToast("Pulled onto Parents' Driveway!"); enterDriveway(false); }
  else if (stop.id === "fuel_local") enterForecourt("local", -55);
  else if (stop.id === "shop_budget") enterSupermarket("budget", -110);
  else if (stop.id === "shop_big") {
    openModal(`
      <div class="card-title">🏪 Mega Market Retail Park</div>
      <div class="text-muted">Where would you like to park?</div>
      <button class="btn btn-primary" id="pkMegaStore" type="button">🛒 Park at Mega Market ${state.clock.hour >= 19 ? "(Yellow Stickers!)" : ""}</button>
      <button class="btn btn-green" id="pkSuperFuel" type="button">⛽ Pull Into Supermarket Forecourt (${state.fuelMarket.stations.supermarket.toFixed(1)}p/L)</button>
      <button class="btn btn-sm" id="pkCancel" type="button">Keep Driving</button>
    `);
    document.getElementById("pkMegaStore").onclick = () => { closeModal(); enterSupermarket("big", -165); };
    document.getElementById("pkSuperFuel").onclick = () => { closeModal(); enterForecourt("supermarket", -165); };
    document.getElementById("pkCancel").onclick = closeModal;
  } else if (stop.id === "work") enterWork();
}

function renderThumbControls() {
  const host = document.getElementById("thumbControls");
  const sc = runtime.scene;

  const parkOverlay = document.getElementById("parkOverlayBtn");
  if (parkOverlay) {
    if (sc === "drive" && runtime.drive.nearStop) {
      const stop = runtime.drive.nearStop;
      parkOverlay.textContent = `🅿 Pull Into ${stop.name}`;
      parkOverlay.classList.add("visible");
      parkOverlay.onclick = () => parkAtDriveStop(stop);
    } else {
      parkOverlay.classList.remove("visible");
      parkOverlay.onclick = null;
    }
  }

  if (sc === "drive") {
    const d = runtime.drive;
    host.innerHTML = `
      <div class="drive-main-row">
        <div class="drive-steer-pair">
          <button class="btn btn-hold drive-steer-btn" id="drvLeft" type="button">◀</button>
          <button class="btn btn-hold drive-steer-btn" id="drvRight" type="button">▶</button>
        </div>
        <button class="btn btn-green btn-hold drive-gas-btn" id="drvGas" type="button">⛽ GAS</button>
      </div>
      <div style="display:grid;grid-template-columns:1.1fr 0.75fr 0.9fr 1.15fr;gap:5px;">
        <button class="btn btn-sm btn-hold" id="drvBrake" type="button">🛑 Brake</button>
        <button class="btn btn-sm" id="drvHorn" type="button">📯</button>
        <button class="btn btn-sm" id="drvTurnAround" type="button">🔄 Turn</button>
        <button class="btn btn-primary btn-sm" id="drvMapBtn" type="button">🗺 Map</button>
      </div>
    `;
    bindHoldButton(document.getElementById("drvLeft"), () => { d.autoDriveStopId = null; d.steerInput = -1; }, () => { d.steerInput = 0; });
    bindHoldButton(document.getElementById("drvRight"), () => { d.autoDriveStopId = null; d.steerInput = 1; }, () => { d.steerInput = 0; });
    bindHoldButton(document.getElementById("drvGas"), () => { d.autoDriveStopId = null; d.gasInput = 1; }, () => { d.gasInput = 0; });
    bindHoldButton(document.getElementById("drvBrake"), () => { d.autoDriveStopId = null; d.cruiseOn = false; d.gasInput = -1; }, () => { d.gasInput = 0; });
    document.getElementById("drvTurnAround").onclick = () => {
      d.autoDriveStopId = null; d.yaw = Math.abs(d.yaw) < 1.5 ? Math.PI : 0; d.x = Math.abs(d.yaw) < 1.5 ? -1.8 : 1.8;
      sfx.click(); showToast(Math.abs(d.yaw) < 1.5 ? "Heading toward Town & Work" : "Heading back toward Home Driveway");
    };
    document.getElementById("drvMapBtn").onclick = openFullMapModal;
    document.getElementById("drvHorn").onclick = () => { sfx.horn(); showToast("📯 Beep beep!", 1000); };
    return;
  }

  if (sc === "forecourt") {
    host.innerHTML = `
      <button id="pumpHoldBtn" class="pump-hold-btn" type="button">⛽ PRESS &amp; HOLD TO PUMP FUEL</button>
      <div class="btn-grid-2">
        <button class="btn btn-primary btn-sm" id="pumpPayBtn" type="button">Pay ${fmtGBP(runtime.forecourt.costPence)} &amp; Drive</button>
        <button class="btn btn-sm" id="pumpFillBtn" type="button">Auto Fill Tank</button>
      </div>
    `;
    const btn = document.getElementById("pumpHoldBtn");
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); runtime.forecourt.isPumping = true; btn.classList.add("pumping"); });
    const stop = (e) => {
      e.preventDefault();
      if (runtime.forecourt.isPumping) {
        runtime.forecourt.isPumping = false; btn.classList.remove("pumping");
        const p = runtime.forecourt.costPence, mod = p % 100;
        if (p >= 500 && (mod <= 2 || mod >= 98)) {
          unlockMilestone("forecourt_sniper");
          showToast(`🎯 Forecourt Sniper! Stopped dead on ${fmtGBP(p)} (-5 Stress!)`, 3600);
        }
        renderThumbControls();
      }
    };
    btn.addEventListener("pointerup", stop); btn.addEventListener("pointerleave", stop); btn.addEventListener("pointercancel", stop);
    document.getElementById("pumpFillBtn").onclick = () => {
      const room = Math.max(0, state.car.tankCapacityLitres - state.car.fuelLitres - runtime.forecourt.litresPumped);
      if (room <= 0.05) { showToast("Tank is already full!"); return; }
      runtime.forecourt.litresPumped += room;
      runtime.forecourt.costPence = calculateFuelPurchasePence(runtime.forecourt.litresPumped, runtime.forecourt.pricePerLitre);
      sfx.pumpTick(); renderThumbControls();
    };
    document.getElementById("pumpPayBtn").onclick = () => {
      const f = runtime.forecourt;
      if (f.costPence > 0) {
        if (state.player.currentAccountPence < f.costPence) { sfx.alert(); showToast("Not enough funds! Transfer from a pot in Phone → Bank."); return; }
        state.player.currentAccountPence -= f.costPence;
        state.car.fuelLitres = Math.min(state.car.tankCapacityLitres, state.car.fuelLitres + f.litresPumped);
        logLedger("fuel", `${f.stationName} (${f.litresPumped.toFixed(1)}L @ ${f.pricePerLitre.toFixed(1)}p)`, -f.costPence);
        sfx.cashRegister();
      }
      persist(); enterDriveMode(f.returnZ, false);
    };
    return;
  }

  let chipsHtml = "", secondaryBtnHtml = "";
  if (sc === "driveway") {
    chipsHtml = `<button class="chip-btn" id="chWalkDoor" type="button">🏠 Front Door</button><button class="chip-btn" id="chWalkCar" type="button">🚗 Car</button><button class="chip-btn" id="chPost" type="button">📬 Postbox</button>`;
    secondaryBtnHtml = `<button class="btn btn-primary btn-sm" id="ctxFallbackBtn" type="button">🏠 Enter Parents' House</button>`;
  } else if (sc === "home") {
    chipsHtml = `<button class="chip-btn" id="chMum" type="button">👩 Mum</button><button class="chip-btn" id="chDad" type="button">👨 Dad</button><button class="chip-btn" id="chCook" type="button">🍳 Cook</button><button class="chip-btn" id="chBed" type="button">🛏 Sleep</button>`;
    secondaryBtnHtml = `<button class="btn btn-primary btn-sm" id="ctxFallbackBtn" type="button">🚗 Step Out to Driveway</button>`;
  } else if (sc === "supermarket") {
    const trolleyArr = Object.entries(runtime.shop.trolley).map(([skuId, qty]) => ({ skuId, qty }));
    const calc = calculateBasketTotal(trolleyArr, SKUS_BY_ID, runtime.shop.storeType, state.weeklyOffers, state.clock.hour, state.player.hasLoyaltyCard);
    const count = trolleyArr.reduce((s, x) => s + x.qty, 0);
    chipsHtml = `<button class="chip-btn" id="chA1" type="button">Aisle 1</button><button class="chip-btn" id="chA2" type="button">Aisle 2</button><button class="chip-btn" id="chA3" type="button">Aisle 3</button><button class="chip-btn" id="chList" type="button">📋 List</button>`;
    secondaryBtnHtml = `<button class="btn btn-green btn-sm" id="ctxFallbackBtn" type="button">🛒 Checkout (${count} • ${fmtGBP(calc.subtotalPence)})</button>`;
  } else if (sc === "work") {
    chipsHtml = `<button class="chip-btn" id="chDesk" type="button">💻 Walk to Desk</button>`;
    secondaryBtnHtml = `<button class="btn btn-primary btn-sm" id="ctxFallbackBtn" type="button">💼 Shift / Side-Gig</button>`;
  } else if (sc === "cruise_sea") {
    chipsHtml = `<button class="chip-btn" id="chBuffet" type="button">🍽 Buffet</button><button class="chip-btn" id="chBar" type="button">🍹 Bar</button>`;
    secondaryBtnHtml = `<button class="btn btn-primary btn-sm" id="ctxFallbackBtn" type="button">⚓ Next Day: Arrive at Port</button>`;
  } else if (sc === "cruise_port") {
    chipsHtml = `<button class="chip-btn" id="chBus" type="button">🚏 DIY Bus</button><button class="chip-btn" id="chBakery" type="button">🥐 Bakery</button>`;
    secondaryBtnHtml = `<button class="btn btn-green btn-sm" id="ctxFallbackBtn" type="button">🚢 Board Ship &amp; Sail Home</button>`;
  }

  const focusLabel = runtime.centerFocus?.prompt || "Drag screen to look • Tap 3D objects";
  host.innerHTML = `
    <div class="walk-layout">
      <div id="joyBase" class="joystick-base">
        <div class="joystick-hint">WALK<br/>&amp; TURN</div>
        <div id="joyKnob" class="joystick-knob"></div>
      </div>
      <div class="walk-right-col">
        <div class="chip-row">${chipsHtml}</div>
        <button class="btn ${runtime.centerFocus ? "btn-gold" : ""} btn-sm" id="ctxInteractBtn" type="button">
          ${runtime.centerFocus ? `👆 ${focusLabel}` : "👆 Tap Any 3D Object"}
        </button>
        ${secondaryBtnHtml}
      </div>
    </div>
  `;
  bindVirtualJoystick(document.getElementById("joyBase"), document.getElementById("joyKnob"));
  document.getElementById("ctxInteractBtn").onclick = () => {
    if (runtime.centerFocus) triggerInteraction(runtime.centerFocus);
    else showToast("Look at or tap any 3D object (Door, Mum, Dad, TV, Kettle, Shelf Pack, Car).");
  };

  if (sc === "driveway") {
    document.getElementById("chWalkDoor").onclick = () => walkTo3D(1.2, -1.5, 0, () => enterHome(true));
    document.getElementById("chWalkCar").onclick = () => walkTo3D(0.9, 3.6, Math.PI / 2, () => enterDriveMode(-3, false));
    document.getElementById("chPost").onclick = () => walkTo3D(-0.8, 5.8, Math.PI, () => showPostboxModal());
    document.getElementById("ctxFallbackBtn").onclick = () => walkTo3D(1.2, -1.5, 0, () => enterHome(true));
  } else if (sc === "home") {
    document.getElementById("chMum").onclick = () => walkTo3D(2.0, -0.8, Math.PI / 2, () => showParentChat("mum"));
    document.getElementById("chDad").onclick = () => walkTo3D(-0.5, -1.3, -0.6, () => showParentChat("dad"));
    document.getElementById("chCook").onclick = () => walkTo3D(3.6, -2.2, Math.PI / 2, () => showDinnerModal());
    document.getElementById("chBed").onclick = () => walkTo3D(-0.4, -3.8, 0, () => showBedroomModal());
    document.getElementById("ctxFallbackBtn").onclick = () => walkTo3D(0.8, 4.2, Math.PI, () => enterDriveway(true));
  } else if (sc === "supermarket") {
    document.getElementById("chA1").onclick = () => walkTo3D(-4.6, 0.2, -Math.PI / 2);
    document.getElementById("chA2").onclick = () => walkTo3D(0.0, 0.2, -Math.PI / 2);
    document.getElementById("chA3").onclick = () => walkTo3D(4.6, 0.2, -Math.PI / 2);
    document.getElementById("chList").onclick = () => { runtime.shop.showList = !runtime.shop.showList; sfx.click(); };
    document.getElementById("ctxFallbackBtn").onclick = () => walkTo3D(4.6, 4.8, 0.2, () => checkoutSupermarket());
  } else if (sc === "work") {
    document.getElementById("chDesk").onclick = () => walkTo3D(0, -0.6, 0, () => showWorkShiftModal());
    document.getElementById("ctxFallbackBtn").onclick = showWorkShiftModal;
  } else if (sc === "cruise_sea") {
    document.getElementById("chBuffet").onclick = () => walkTo3D(1.6, -1.5, Math.PI / 2);
    document.getElementById("chBar").onclick = () => walkTo3D(0.8, -6.5, Math.PI / 2);
    document.getElementById("ctxFallbackBtn").onclick = enterCruisePort;
  } else if (sc === "cruise_port") {
    document.getElementById("chBus").onclick = () => walkTo3D(1.0, -5.2, 0.5);
    document.getElementById("chBakery").onclick = () => walkTo3D(3.2, 1.8, Math.PI / 2);
    document.getElementById("ctxFallbackBtn").onclick = finishCruiseReturnHome;
  }
}

// ---------------------------------------------------------
// In-Game Phone Drawer (WITH LIVE PENDING PAYSLIP FORECAST & WEATHER TOGGLE!)
// ---------------------------------------------------------
function openPhone(tab = null) {
  if (tab) runtime.phoneTab = tab;
  document.getElementById("phoneDrawer").classList.add("open");
  document.getElementById("phoneDrawer").setAttribute("aria-hidden", "false");
  document.querySelectorAll(".phone-tab").forEach((t) => t.classList.toggle("active", t.dataset.tab === runtime.phoneTab));
  renderPhoneTab();
}

function closePhone() {
  document.getElementById("phoneDrawer").classList.remove("open");
  document.getElementById("phoneDrawer").setAttribute("aria-hidden", "true");
}

function renderPhoneTab() {
  const body = document.getElementById("phoneBody");
  const tab = runtime.phoneTab;

  if (tab === "bank") {
    const forecast = calculatePendingPayslipForecast(state.player, state.clock);
    const ledgerHtml = state.ledger.slice(0, 15).map((l) => `
      <div class="kv-row" style="border-bottom:1px solid rgba(148,163,184,0.1);padding:5px 0;">
        <div><div style="font-size:12px;font-weight:600;">${l.label}</div><div class="text-muted" style="font-size:10px;">Day ${l.day}</div></div>
        <span class="mono ${l.amountPence >= 0 ? "text-green" : "text-red"}">${l.amountPence >= 0 ? "+" : ""}${fmtGBP(l.amountPence)}</span>
      </div>`).join("");

    body.innerHTML = `
      <div class="card">
        <div class="card-title">UK Current Account &amp; Pots</div>
        <div class="kv-row"><span>Current Account</span><span class="mono text-green">${fmtGBP(state.player.currentAccountPence)}</span></div>
        <div class="kv-row"><span>Cruise Savings Pot</span><span class="mono text-gold">${fmtGBP(state.player.cruisePotPence)}</span></div>
        <div class="kv-row"><span>Rainy Day (MOT) Pot</span><span class="mono">${fmtGBP(state.player.rainyDayPotPence)}</span></div>
        <div class="btn-grid-2" style="margin-top:6px;">
          <button class="btn btn-sm" id="moveToCruise" type="button">+£50 → Cruise Pot</button>
          <button class="btn btn-sm" id="moveFromCruise" type="button">£50 ← Current</button>
          <button class="btn btn-sm" id="moveToRainy" type="button">+£50 → Rainy Day</button>
          <button class="btn btn-sm" id="moveFromRainy" type="button">£50 ← Current</button>
        </div>
      </div>
      <div class="card" style="border-color:rgba(56,189,248,0.5);">
        <div class="card-title">💷 Next Payday Forecast (in ${forecast.daysUntilPayday} days)</div>
        <div class="kv-row"><span>Base Monthly Gross</span><span class="mono">${fmtGBP(forecast.baseMonthlyGrossPence)}</span></div>
        <div class="kv-row"><span>Accrued Overtime (${forecast.overtimeHours}h)</span><span class="mono text-green">+${fmtGBP(forecast.overtimeGrossPence)} gross (+${fmtGBP(forecast.overtimeNetBonusPence)} net)</span></div>
        <div class="kv-row"><span>Est. Tax + NI + Pension</span><span class="mono text-red">-${fmtGBP(forecast.incomeTaxPence + forecast.nationalInsurancePence + forecast.pensionPence)}</span></div>
        <div class="kv-row" style="border-top:1px solid var(--aw-border);padding-top:6px;"><strong>Est. Net Payday</strong><strong class="mono text-green">${fmtGBP(forecast.netTakeHomePence)}</strong></div>
        <div class="text-muted">Overtime pays out on Monthly Payday (End of Week 4). Need cash today? Try the Instant Parcel Side-Gig at Work!</div>
      </div>
      <div class="card">
        <div class="card-title">Monthly Direct Debits (End of Week 4)</div>
        <div class="text-muted">Board (£325) • Car Ins (£85) • VED (£16) • SIM (£12) = <strong>£438/mo</strong></div>
        <div class="text-muted">Annual MOT (£240) due Day ${state.car.motDueDay} ${state.car.motPaid ? "(Paid ✓)" : "(Upcoming)"}</div>
      </div>
      <div class="card"><div class="card-title">Recent Ledger</div>${ledgerHtml}</div>
    `;
    document.getElementById("moveToCruise").onclick = () => { if (state.player.currentAccountPence >= 5000) { state.player.currentAccountPence -= 5000; state.player.cruisePotPence += 5000; sfx.click(); persist(); renderPhoneTab(); } };
    document.getElementById("moveFromCruise").onclick = () => { if (state.player.cruisePotPence >= 5000) { state.player.cruisePotPence -= 5000; state.player.currentAccountPence += 5000; sfx.click(); persist(); renderPhoneTab(); } };
    document.getElementById("moveToRainy").onclick = () => { if (state.player.currentAccountPence >= 5000) { state.player.currentAccountPence -= 5000; state.player.rainyDayPotPence += 5000; if (state.player.rainyDayPotPence >= 24000) unlockMilestone("mot_ready"); sfx.click(); persist(); renderPhoneTab(); } };
    document.getElementById("moveFromRainy").onclick = () => { if (state.player.rainyDayPotPence >= 5000) { state.player.rainyDayPotPence -= 5000; state.player.currentAccountPence += 5000; sfx.click(); persist(); renderPhoneTab(); } };
    return;
  }

  if (tab === "fridge") {
    const sorted = [...state.fridge].filter((i) => SKUS_BY_ID[i.skuId]).sort((a, b) => a.daysRemaining - b.daysRemaining);
    const list = sorted.map((item) => {
      const sku = SKUS_BY_ID[item.skuId];
      const cls = item.daysRemaining <= 1 ? "text-red" : item.daysRemaining === 2 ? "text-gold" : "text-green";
      return `<div class="kv-row" style="border-bottom:1px solid rgba(148,163,184,0.1);padding:6px 0;">
        <div><div style="font-weight:700;font-size:13px;">${sku.name}</div><div class="text-muted">${item.servingsLeft} servings left • ${sku.storage}</div></div>
        <span class="mono ${cls}">${item.daysRemaining}d left</span></div>`;
    }).join("");
    body.innerHTML = `<div class="card"><div class="card-title">Home Fridge &amp; Cupboard (${sorted.length})</div>${list || `<div class="text-muted">Empty! Drive to Budget Mart or Mega Market.</div>`}</div>`;
    return;
  }

  if (tab === "fuel") {
    const s = state.fuelMarket.stations;
    body.innerHTML = `
      <div class="card">
        <div class="card-title">UK Forecourt Watch (Updates Mondays)</div>
        <div class="kv-row"><span>Mega Market Forecourt</span><span class="mono text-green">${s.supermarket.toFixed(1)}p / L</span></div>
        <div class="kv-row"><span>Local Town Forecourt</span><span class="mono">${s.local.toFixed(1)}p / L</span></div>
        <div class="kv-row"><span>Main Road Express</span><span class="mono text-red">${s.mainRoad.toFixed(1)}p / L</span></div>
        <div class="text-muted" style="margin-top:6px;">${state.fuelMarket.newsHeadline || "Fuel prices drifting near 140p UK average."}</div>
      </div>
      <div class="card">
        <div class="card-title">Starter Car (42 MPG)</div>
        <div class="kv-row"><span>Tank Level</span><span class="mono">${state.car.fuelLitres.toFixed(1)}L / ${state.car.tankCapacityLitres}L</span></div>
        <div class="kv-row"><span>Full Tank Cost (Local)</span><span class="mono">${fmtGBP(calculateFuelPurchasePence(45, s.local))}</span></div>
      </div>
    `;
    return;
  }

  if (tab === "travel") {
    const bk = state.activeCruiseBooking;
    if (bk) {
      body.innerHTML = `
        <div class="card" style="border-color:#38bdf8;">
          <div class="card-title">⚓ Active Cruise Booking (Aboardwise)</div>
          <div style="font-size:15px;font-weight:800;">${bk.title}</div>
          <div class="kv-row"><span>Cabin</span><strong>${bk.cabinLabel}</strong></div>
          <div class="kv-row"><span>Departure</span><strong class="text-gold">Day ${bk.departureDay}</strong></div>
          <div class="kv-row"><span>Status</span><strong class="${bk.balancePaid ? "text-green" : "text-red"}">${bk.balancePaid ? "PAID IN FULL ✓" : `Balance Due Day ${bk.balanceDueDay}`}</strong></div>
          ${
            !bk.balancePaid
              ? `<button class="btn btn-green" id="payCruiseBalBtn" type="button">Pay Balance Now (${fmtGBP(bk.remainingDueOnBalancePence)})</button>`
              : `<button class="btn btn-primary" id="embarkNowTestBtn" type="button">🚢 Embark Now (3D Cruise)</button>`
          }
        </div>
      `;
      const payBtn = document.getElementById("payCruiseBalBtn");
      if (payBtn) payBtn.onclick = () => {
        const due = bk.remainingDueOnBalancePence;
        if (state.player.currentAccountPence + state.player.cruisePotPence < due) { sfx.alert(); showToast(`Need ${fmtGBP(due)}.`); return; }
        const fromPot = Math.min(state.player.cruisePotPence, due);
        state.player.cruisePotPence -= fromPot; state.player.currentAccountPence -= due - fromPot;
        bk.balancePaid = true; logLedger("cruise", `Cruise Balance: ${bk.title}`, -due);
        sfx.cashRegister(); persist(); renderPhoneTab();
      };
      const embBtn = document.getElementById("embarkNowTestBtn");
      if (embBtn) embBtn.onclick = () => { closePhone(); startCruiseSeaDay(bk); };
      return;
    }

    const f = runtime.travelForm;
    const itin = CRUISES_CFG.itineraries.find((i) => i.id === f.itineraryId) || CRUISES_CFG.itineraries[0];
    const quote = calculateCruiseQuote(itin, f, CRUISES_CFG, state.clock.absoluteDay);
    const dueLater = quote.remainingBalancePence + quote.addonsBreakdown.addonsTotalPence;
    body.innerHTML = `
      <div class="card">
        <div class="card-title">⚓ Aboardwise Cruise Planner</div>
        <div class="text-muted">Annual Leave left: <strong>${state.player.annualLeaveRemaining} days</strong></div>
        <label class="kv-row"><span>Itinerary</span><select id="trItin" class="select-input">${CRUISES_CFG.itineraries.map((i) => `<option value="${i.id}" ${i.id === f.itineraryId ? "selected" : ""}>${i.title}</option>`).join("")}</select></label>
        <label class="kv-row"><span>Cabin</span><select id="trCabin" class="select-input"><option value="inside" ${f.cabinType === "inside" ? "selected" : ""}>Inside (1.0x)</option><option value="seaview" ${f.cabinType === "seaview" ? "selected" : ""}>Sea View (1.25x)</option><option value="balcony" ${f.cabinType === "balcony" ? "selected" : ""}>Balcony (1.5x)</option></select></label>
        <label class="kv-row"><span>Deal</span><select id="trWin" class="select-input"><option value="earlySaver" ${f.bookingWindow === "earlySaver" ? "selected" : ""}>Early Saver (10% Deposit)</option><option value="lastMinute" ${f.bookingWindow === "lastMinute" ? "selected" : ""}>Last-Minute (-25% Full)</option></select></label>
        <label class="kv-row"><span>Transfer</span><select id="trTransfer" class="select-input"><option value="coach" ${f.transferType === "coach" ? "selected" : ""}>Coach (£55)</option><option value="parking" ${f.transferType === "parking" ? "selected" : ""}>Terminal Parking (£125)</option></select></label>
        <label class="kv-row"><span>Drinks Pkg (+${fmtGBP(CRUISES_CFG.addons.drinksPackagePerNightPence * itin.nights)})</span><input id="trDrinks" type="checkbox" ${f.includeDrinksPackage ? "checked" : ""} /></label>
        <label class="kv-row"><span>Travel Insurance (+£32)</span><input id="trIns" type="checkbox" ${f.includeInsurance ? "checked" : ""} /></label>
      </div>
      <div class="card" style="border-color:#f59e0b;">
        <div class="card-title">True All-In Cost</div>
        <div class="kv-row"><span>Headline Fare</span><span class="mono">${fmtGBP(quote.headlineFarePence)}</span></div>
        <div class="kv-row"><span>Add-ons</span><span class="mono">${fmtGBP(quote.addonsBreakdown.addonsTotalPence)}</span></div>
        <div class="kv-row"><strong>True Total</strong><strong class="mono text-gold">${fmtGBP(quote.trueTotalCostPence)}</strong></div>
        <button class="btn btn-primary" id="bookCruiseBtn" type="button">Book (${fmtGBP(f.bookingWindow === "lastMinute" ? quote.trueTotalCostPence : quote.depositDueNowPence)} Today)</button>
      </div>
    `;
    document.getElementById("trItin").onchange = (e) => { f.itineraryId = e.target.value; renderPhoneTab(); };
    document.getElementById("trCabin").onchange = (e) => { f.cabinType = e.target.value; renderPhoneTab(); };
    document.getElementById("trWin").onchange = (e) => { f.bookingWindow = e.target.value; renderPhoneTab(); };
    document.getElementById("trTransfer").onchange = (e) => { f.transferType = e.target.value; renderPhoneTab(); };
    document.getElementById("trDrinks").onchange = (e) => { f.includeDrinksPackage = e.target.checked; renderPhoneTab(); };
    document.getElementById("trIns").onchange = (e) => { f.includeInsurance = e.target.checked; renderPhoneTab(); };
    document.getElementById("bookCruiseBtn").onclick = () => {
      const payNow = f.bookingWindow === "lastMinute" ? quote.trueTotalCostPence : quote.depositDueNowPence;
      if (state.player.currentAccountPence + state.player.cruisePotPence < payNow) { sfx.alert(); showToast(`Need ${fmtGBP(payNow)}.`); return; }
      const fromPot = Math.min(state.player.cruisePotPence, payNow);
      state.player.cruisePotPence -= fromPot; state.player.currentAccountPence -= payNow - fromPot;
      state.player.annualLeaveRemaining -= quote.annualLeaveRequired;
      state.activeCruiseBooking = { ...quote, balancePaid: f.bookingWindow === "lastMinute", remainingDueOnBalancePence: f.bookingWindow === "lastMinute" ? 0 : dueLater };
      logLedger("cruise", `Cruise Booking: ${quote.title}`, -payNow);
      unlockMilestone("cruise_booked"); sfx.cashRegister(); persist(); renderPhoneTab();
    };
    return;
  }

  if (tab === "settings") {
    const isDrizzle = (state.settings.weather || "clear") === "drizzle";
    body.innerHTML = `
      <div class="card">
        <div class="card-title">Audio, Weather &amp; Save Backups</div>
        <label class="kv-row"><span>Sound Effects</span><input id="setSound" type="checkbox" ${state.settings.soundEnabled ? "checked" : ""} /></label>
        <label class="kv-row"><span>UK Rain &amp; Wipers (Wet Road)</span><input id="setWeather" type="checkbox" ${isDrizzle ? "checked" : ""} /></label>
        <div class="btn-grid-2">
          <button class="btn btn-sm" id="exportSaveBtn" type="button">⬇ Export Save JSON</button>
          <label class="btn btn-sm" style="cursor:pointer;">⬆ Import JSON<input id="importSaveInput" type="file" accept=".json" style="display:none;" /></label>
        </div>
        <button class="btn btn-danger btn-sm" id="resetSaveBtn" type="button">Reset Save</button>
      </div>
      <div class="card" style="border-color:rgba(245,158,11,0.5);">
        <div class="card-title">v0.6.0 Visual Overhaul Jump</div>
        <div class="btn-grid-2">
          <button class="btn btn-sm" id="devDriveway" type="button">🏡 Driveway</button>
          <button class="btn btn-sm" id="devDrive" type="button">🚗 3D Drive</button>
          <button class="btn btn-sm" id="devWalkMega" type="button">🏪 Mega Market</button>
          <button class="btn btn-sm" id="devLaunchCruise" type="button">🚢 3D Cruise</button>
        </div>
      </div>
      <div class="card">
        <div class="card-title">Three.js PBR Pipeline Status</div>
        <div class="kv-row"><span>Engine</span><span class="mono text-green">Three.js 2048px Shadows + Clearcoat ✓</span></div>
        <div class="kv-row"><span>.GLB Assets Loaded</span><span class="mono text-gold">${engine.assets.loadedNames.join(", ") || "Procedural Fallback"}</span></div>
        <div class="kv-row"><span>Network</span><span class="mono">${navigator.onLine ? "Online" : "Offline ✓"}</span></div>
        <div class="kv-row"><span>Build</span><span class="mono">v0.6.0 Visual Overhaul</span></div>
      </div>
    `;
    document.getElementById("setSound").onchange = (e) => { state.settings.soundEnabled = e.target.checked; sfx.enabled = e.target.checked; persist(); };
    document.getElementById("setWeather").onchange = (e) => {
      state.settings.weather = e.target.checked ? "drizzle" : "clear";
      persist();
      mountScene(runtime.scene);
      showToast(e.target.checked ? "🌧 UK Light Drizzle active — wipers ready!" : "☀️ Clear skies restored!");
    };
    document.getElementById("exportSaveBtn").onclick = () => exportSaveJson(state);
    document.getElementById("importSaveInput").onchange = async (e) => {
      const file = e.target.files?.[0]; if (!file) return;
      try { const p = JSON.parse(await file.text()); if (p?.player && p?.clock) { state = p; await persist(); showToast("Save restored!"); renderPhoneTab(); } } catch { showToast("Invalid JSON."); }
    };
    document.getElementById("resetSaveBtn").onclick = async () => {
      await clearGameState(); state = createInitialState(); enterDriveway(false); await persist(); closePhone(); showToast("Fresh v0.6.0 save started.");
    };
    document.getElementById("devDriveway").onclick = () => { closePhone(); enterDriveway(false); };
    document.getElementById("devDrive").onclick = () => { closePhone(); enterDriveMode(-3, false); };
    document.getElementById("devWalkMega").onclick = () => { closePhone(); enterSupermarket("big", -165); };
    document.getElementById("devLaunchCruise").onclick = () => {
      const demo = calculateCruiseQuote(CRUISES_CFG.itineraries[0], { cabinType: "balcony", includeDrinksPackage: false, transferType: "coach" }, CRUISES_CFG, state.clock.absoluteDay);
      closePhone(); startCruiseSeaDay(demo);
    };
  }
}

// ---------------------------------------------------------
// 2D Overlay Drawing (Analog Gauges, Crosshair, Shopping List)
// ---------------------------------------------------------
function drawHudOverlay(ctx, W, H) {
  if (runtime.scene === "drive") {
    const d = runtime.drive;
    const dashY = H - 76;
    const dashGrad = ctx.createLinearGradient(0, dashY - 12, 0, H);
    dashGrad.addColorStop(0, "#1e293b"); dashGrad.addColorStop(0.25, "#0f172a"); dashGrad.addColorStop(1, "#070b14");
    ctx.fillStyle = dashGrad;
    ctx.beginPath();
    ctx.moveTo(0, dashY + 18); ctx.quadraticCurveTo(W / 2, dashY - 16, W, dashY + 18);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#475569"; ctx.lineWidth = 2; ctx.stroke();

    const drawDial = (cx, cy, r, frac, valText, unitText, accentCol) => {
      ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.85, Math.PI * 2.15);
      ctx.strokeStyle = "#334155"; ctx.lineWidth = 5; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.85, Math.PI * (0.85 + 1.30 * Math.min(1, frac)));
      ctx.strokeStyle = accentCol; ctx.lineWidth = 5; ctx.stroke();
      const ang = Math.PI * (0.85 + 1.30 * Math.min(1, frac));
      ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * (r - 5), cy + Math.sin(ang) * (r - 5)); ctx.stroke();
      ctx.fillStyle = "#f8fafc"; ctx.font = "900 12px monospace"; ctx.textAlign = "center";
      ctx.fillText(valText, cx, cy + 8);
      ctx.fillStyle = "#94a3b8"; ctx.font = "700 8px sans-serif";
      ctx.fillText(unitText, cx, cy + 19);
    };

    const mph = Math.round(Math.abs(d.speed) * 2.4);
    const fuelPct = state.car.fuelLitres / state.car.tankCapacityLitres;
    drawDial(W * 0.19, H - 30, 26, fuelPct, `${Math.round(fuelPct * 100)}%`, "FUEL", fuelPct < 0.18 ? "#ef4444" : "#22c55e");
    drawDial(W * 0.81, H - 30, 26, mph / 50, `${mph}`, "MPH", mph > 33 ? "#f59e0b" : "#38bdf8");

    const blinkOn = Math.floor(performance.now() / 320) % 2 === 0;
    if (blinkOn && d.steerInput < -0.2) { ctx.fillStyle = "#22c55e"; ctx.font = "900 14px sans-serif"; ctx.textAlign = "center"; ctx.fillText("◀", W * 0.35, H - 48); }
    if (blinkOn && d.steerInput > 0.2) { ctx.fillStyle = "#22c55e"; ctx.font = "900 14px sans-serif"; ctx.textAlign = "center"; ctx.fillText("▶", W * 0.65, H - 48); }

    ctx.save();
    ctx.translate(W * 0.5, H - 10);
    ctx.rotate(d.smoothSteer * 0.65);
    ctx.beginPath(); ctx.arc(0, 0, 44, 0, Math.PI * 2);
    ctx.strokeStyle = "#111827"; ctx.lineWidth = 10; ctx.stroke();
    ctx.strokeStyle = "#64748b"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-40, 0); ctx.lineTo(40, 0); ctx.moveTo(0, 0); ctx.lineTo(0, 40);
    ctx.strokeStyle = "#334155"; ctx.lineWidth = 7; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = "#1e293b"; ctx.fill(); ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.restore();
    ctx.textAlign = "left";
    return;
  }

  const focused = Boolean(runtime.centerFocus);
  ctx.beginPath(); ctx.arc(W / 2, H / 2, focused ? 5.5 : 3, 0, Math.PI * 2);
  ctx.fillStyle = focused ? "#38bdf8" : "rgba(255,255,255,0.68)"; ctx.fill();
  ctx.strokeStyle = "rgba(15,23,42,0.88)"; ctx.lineWidth = 1.5; ctx.stroke();

  if (runtime.scene === "supermarket" && runtime.shop.showList) {
    const items = runtime.shop.shoppingList;
    const lw = Math.min(176, W * 0.48), lh = 24 + items.length * 15, lx = 10, ly = 36;
    ctx.beginPath(); ctx.roundRect(lx, ly, lw, lh, 9);
    ctx.fillStyle = "rgba(254, 252, 232, 0.93)"; ctx.fill();
    ctx.strokeStyle = "#ca8a04"; ctx.lineWidth = 1.5; ctx.stroke();
    const done = items.filter((i) => runtime.isListGroupSatisfied(i.group)).length;
    ctx.fillStyle = "#0f172a"; ctx.font = "900 9.5px system-ui, sans-serif";
    ctx.fillText(`📋 LIST (${done}/${items.length})`, lx + 8, ly + 14);
    items.forEach((it, idx) => {
      const ok = runtime.isListGroupSatisfied(it.group);
      ctx.fillStyle = ok ? "#15803d" : "#0f172a";
      ctx.font = ok ? "700 9px system-ui, sans-serif" : "800 9px system-ui, sans-serif";
      ctx.fillText(`${ok ? "✓" : "☐"} ${it.label} (A${it.aisle})`, lx + 8, ly + 29 + idx * 15);
    });
  }
}

// ---------------------------------------------------------
// Smooth 60 FPS Simulation Loop
// ---------------------------------------------------------
let lastFrameMs = performance.now();
let prevShopInside = false;

function updateDriving(dt) {
  const d = runtime.drive;
  const smoothK = 1 - Math.exp(-10 * dt);

  if (d.autoDriveStopId) {
    const target = DRIVE_STOPS.find((s) => s.id === d.autoDriveStopId);
    if (target) {
      const distZ = Math.abs(target.z - d.z);
      const desiredYaw = target.z < d.z ? 0 : Math.PI;
      d.yaw = desiredYaw;
      d.x += ((desiredYaw === 0 ? -1.8 : 1.8) - d.x) * Math.min(1, dt * 4);
      d.smoothSteer += (0 - d.smoothSteer) * smoothK;
      if (distZ > 7.5) d.speed = Math.min(15.5, d.speed + dt * 11);
      else {
        d.speed = Math.max(0, d.speed - dt * 18);
        if (d.speed <= 0.3) { d.autoDriveStopId = null; d.cruiseOn = false; parkAtDriveStop(target); return; }
      }
    }
  } else {
    d.smoothSteer += (d.steerInput - d.smoothSteer) * smoothK;
    if (d.gasInput > 0) d.speed = Math.min(16.5, d.speed + dt * 10.5);
    else if (d.gasInput < 0) d.speed = Math.max(-5, d.speed - dt * 15);
    else if (d.cruiseOn) d.speed += (12.0 - d.speed) * Math.min(1, dt * 3);
    else d.speed *= Math.exp(-2.2 * dt);
    if (Math.abs(d.speed) > 0.2) d.yaw += d.smoothSteer * dt * 1.45 * Math.sign(d.speed);
  }

  const move = d.speed * dt;
  d.x += Math.sin(d.yaw) * move;
  d.z -= Math.cos(d.yaw) * move;
  d.x = Math.max(-6.2, Math.min(6.2, d.x));
  d.z = Math.max(-232, Math.min(10, d.z));

  d.distAccumulator += Math.abs(move);
  if (d.distAccumulator >= 25) {
    const burned = calculateTripFuelLitres(0.6, FUEL_CFG.starterCar, d.isRushHour);
    state.car.fuelLitres = Math.max(0, state.car.fuelLitres - burned);
    state.car.milesDriven += 1;
    d.distAccumulator = 0;
    updateHud();
  }

  sfx.updateEngineHum(true, d.speed);
  if (runtime.bumpCooldown > 0) runtime.bumpCooldown -= dt;

  for (const car of d.traffic) {
    car.z += car.dir * car.speed * dt;
    if (car.z > 18) car.z = -240;
    if (car.z < -245) car.z = 12;
    if (!d.autoDriveStopId && runtime.bumpCooldown <= 0) {
      if (Math.abs(d.x - car.x) < 1.55 && Math.abs(d.z - car.z) < 3.6) {
        runtime.bumpCooldown = 2.5; d.speed = -2.2; state.player.stress += 6;
        sfx.alert(); showToast("💥 Close call! Brushed traffic (+6 Stress)!", 2800); updateHud();
      }
    }
  }

  engine.camState.x = d.x;
  engine.camState.y = 1.24 + Math.sin(d.z * 0.5) * 0.008;
  engine.camState.z = d.z;
  engine.camState.yaw = d.yaw;
  engine.camState.pitch = -0.04;
  engine.camState.roll = -d.smoothSteer * 0.025 * Math.min(1, Math.abs(d.speed) / 10);

  let foundStop = null;
  for (const s of DRIVE_STOPS) if (Math.abs(d.z - s.z) < 12.0) { foundStop = s; break; }
  if (foundStop?.id !== d.nearStop?.id) {
    d.nearStop = foundStop;
    updateGuideText();
    renderThumbControls();
  }
}

function updateWalking(dt) {
  const cam = engine.camState;
  const lookSmooth = 1 - Math.exp(-16 * dt);
  const velSmooth = 1 - Math.exp(-11 * dt);
  let desiredVx = 0, desiredVz = 0;

  if (runtime.autoWalkTarget) {
    const t = runtime.autoWalkTarget;
    const dx = t.x - cam.x, dz = t.z - cam.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.28) {
      if (t.faceYaw !== null && t.faceYaw !== undefined) runtime.targetYaw = t.faceYaw;
      const cb = t.onArrive; runtime.autoWalkTarget = null;
      if (cb) cb();
    } else {
      const spd = 3.5;
      desiredVx = (dx / dist) * spd; desiredVz = (dz / dist) * spd;
      const goalYaw = Math.atan2(dx, -dz);
      let diff = goalYaw - runtime.targetYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      runtime.targetYaw += diff * Math.min(1, dt * 8);
    }
  } else if (Math.abs(runtime.joyInput.x) > 0.06 || Math.abs(runtime.joyInput.y) > 0.06) {
    runtime.targetYaw += runtime.joyInput.x * dt * 2.15;
    const fwd = runtime.joyInput.y * 3.25;
    desiredVx = Math.sin(cam.yaw) * fwd;
    desiredVz = -Math.cos(cam.yaw) * fwd;
  }

  let yawDiff = runtime.targetYaw - cam.yaw;
  while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
  while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
  cam.yaw += yawDiff * lookSmooth;
  cam.pitch += (runtime.targetPitch - cam.pitch) * lookSmooth;
  cam.roll += (0 - cam.roll) * lookSmooth;

  runtime.walkVelX += (desiredVx - runtime.walkVelX) * velSmooth;
  runtime.walkVelZ += (desiredVz - runtime.walkVelZ) * velSmooth;

  const speed = Math.hypot(runtime.walkVelX, runtime.walkVelZ);
  if (speed > 0.04) {
    const res = engine.moveWithCollisions(cam.x, cam.z, runtime.walkVelX * dt, runtime.walkVelZ * dt, 0.34, SCENE_BOUNDS[runtime.scene]);
    cam.x = res.x; cam.z = res.z;
    runtime.walkBobPhase += dt * (4.5 + speed * 1.6);
    cam.y = 1.65 + Math.sin(runtime.walkBobPhase) * 0.038 * Math.min(1, speed / 2.2);
  } else {
    cam.y += (1.65 - cam.y) * Math.min(1, dt * 10);
  }
}

function tickFrame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastFrameMs) / 1000);
  lastFrameMs = nowMs;

  if (runtime.scene === "drive") {
    updateDriving(dt);
  } else if (runtime.scene === "forecourt") {
    if (runtime.forecourt.isPumping) {
      const f = runtime.forecourt;
      const room = state.car.tankCapacityLitres - state.car.fuelLitres - f.litresPumped;
      if (room > 0.02) {
        const added = Math.min(room, dt * 3.8);
        f.litresPumped += added;
        f.costPence = calculateFuelPurchasePence(f.litresPumped, f.pricePerLitre);
        if (f.costPence - f.lastTickPence >= 50) { f.lastTickPence = f.costPence; sfx.pumpTick(); }
        const payBtn = document.getElementById("pumpPayBtn");
        if (payBtn) payBtn.textContent = `Pay ${fmtGBP(f.costPence)} & Drive`;
      } else {
        f.isPumping = false; showToast("Click! Tank is completely full.");
      }
    }
  } else {
    updateWalking(dt);
    if (runtime.scene === "supermarket") {
      const nowInside = engine.camState.z <= 8.6;
      if (nowInside !== prevShopInside) { prevShopInside = nowInside; updateGuideText(); }
    }
  }

  // Run lightweight per-scene dynamic updater (zero geometry rebuilds!)
  activeSceneUpdater(dt, nowMs, state, runtime);

  engine.render(drawHudOverlay, dt);
  renderMiniMap();

  if (runtime.scene !== "drive" && runtime.scene !== "forecourt") {
    const newFocus = engine.raycastCenter(5.4);
    const oldKey = runtime.centerFocus ? `${runtime.centerFocus.action}_${runtime.centerFocus.skuId || runtime.centerFocus.actId || ""}` : "";
    const newKey = newFocus ? `${newFocus.action}_${newFocus.skuId || newFocus.actId || ""}` : "";
    runtime.centerFocus = newFocus;
    if (oldKey !== newKey) {
      const btn = document.getElementById("ctxInteractBtn");
      if (btn) {
        btn.textContent = newFocus ? `👆 ${newFocus.prompt || "Interact"}` : "👆 Tap Any 3D Object";
        btn.classList.toggle("btn-gold", Boolean(newFocus));
      }
    }
  }

  requestAnimationFrame(tickFrame);
}

// ---------------------------------------------------------
// Bootstrap (Preloads .glb Assets + Boots Three.js PBR Engine)
// ---------------------------------------------------------
async function init() {
  const loaded = await loadGameState();
  state = loaded && loaded.schemaVersion === 1 ? loaded : createInitialState();
  if (!state.settings) state.settings = { soundEnabled: true, weather: "clear" };
  if (!state.player.milestones) state.player.milestones = [];
  if (!state.weeklyOffers || Object.keys(state.weeklyOffers.bigLoyaltyDeals || {}).length < 4) {
    state.weeklyOffers = generateWeeklySupermarketOffers(SKUS);
  }
  sfx.enabled = state.settings.soundEnabled ?? true;

  const glCanvas = document.getElementById("glCanvas");
  const hudCanvas = document.getElementById("hudCanvas");
  miniMapCtx = document.getElementById("miniMapCanvas").getContext("2d");
  engine = new ThreeEngine(glCanvas, hudCanvas);

  // Preload real .glb models from public/models/ before building first scene
  await engine.assets.preloadCoreModels();

  // Touch-drag look + short tap Three.js raycast picking
  let lookDrag = null;
  glCanvas.addEventListener("pointerdown", (e) => {
    lookDrag = { id: e.pointerId, lastX: e.clientX, lastY: e.clientY, moved: 0 };
    glCanvas.setPointerCapture?.(e.pointerId);
  });
  glCanvas.addEventListener("pointermove", (e) => {
    if (!lookDrag || e.pointerId !== lookDrag.id) return;
    const dx = e.clientX - lookDrag.lastX, dy = e.clientY - lookDrag.lastY;
    lookDrag.lastX = e.clientX; lookDrag.lastY = e.clientY;
    lookDrag.moved += Math.hypot(dx, dy);
    if (runtime.scene !== "drive") {
      runtime.targetYaw -= dx * 0.0052;
      runtime.targetPitch = Math.max(-0.45, Math.min(0.42, runtime.targetPitch - dy * 0.0038));
      if (lookDrag.moved > 14) runtime.autoWalkTarget = null;
    }
  });
  glCanvas.addEventListener("pointerup", (e) => {
    if (!lookDrag || e.pointerId !== lookDrag.id) return;
    const wasTap = lookDrag.moved < 16; lookDrag = null;
    if (!wasTap || runtime.scene === "drive" || runtime.scene === "forecourt") return;
    const hit = engine.raycastTap(e.clientX, e.clientY, 8.8);
    if (hit) triggerInteraction(hit);
  });
  glCanvas.addEventListener("pointercancel", () => { lookDrag = null; });

  document.getElementById("miniMapBtn").onclick = openFullMapModal;
  document.getElementById("openPhoneBtn").onclick = () => { sfx.click(); openPhone(); };
  document.getElementById("hudCashBtn").onclick = () => { sfx.click(); openPhone("bank"); };
  document.getElementById("closePhoneBtn").onclick = () => { sfx.click(); closePhone(); };
  document.querySelectorAll(".phone-tab").forEach((btn) => {
    btn.onclick = () => {
      sfx.click(); runtime.phoneTab = btn.dataset.tab;
      document.querySelectorAll(".phone-tab").forEach((b) => b.classList.toggle("active", b === btn));
      renderPhoneTab();
    };
  });
  document.getElementById("modalBackdrop").addEventListener("click", (e) => {
    if (e.target.id === "modalBackdrop") closeModal();
  });

  enterDriveway(false);
  updateHud();
  await saveGameState(state);
  requestAnimationFrame(tickFrame);
}

init();
