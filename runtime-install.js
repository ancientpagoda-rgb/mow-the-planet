import { createRuntimeFoundation } from "./runtime/foundation.js";

export const runtimeFoundation = globalThis.__mowRuntimeFoundation
  || createRuntimeFoundation({ seed: 7319, clock: { stepSeconds: 1 / 60, maxStepsPerFrame: 16, maxAccumulatedSeconds: 0.5 } });

globalThis.__mowRuntimeFoundation = runtimeFoundation;
globalThis.__mowRuntimeFoundationReady = true;

const diagnostics = globalThis.__mowRuntimeFoundationDiagnostics ||= {
  version: runtimeFoundation.version,
  clockPatched: false,
  worldPatched: false,
  civilianSpawnPatched: false,
  warnings: [],
};

function warn(message) {
  diagnostics.warnings.push(message);
  console.warn(`[runtime foundation] ${message}`);
}

function patchWorldContract(source) {
  const anchor = "let previous = performance.now();";
  if (!source.includes(anchor)) {
    warn("authoritative-world anchor not found; game will continue without the read-only world contract");
    return source;
  }

  const binding = String.raw`const mowAuthoritativeWorld = globalThis.__mowRuntimeFoundation?.world;
if (mowAuthoritativeWorld && !mowAuthoritativeWorld.isBound()) {
  mowAuthoritativeWorld.bindSnapshotProvider(() => ({
    id: "mow-main",
    version: 1,
    seed: seed >>> 0,
    elapsed,
    running,
    finished,
    simulationSpeed: SIMULATION_SPEED,
    timeScale: Math.max(0, globalThis.__mowTimeScale ?? 1),
    mower: {
      id: mower.id,
      x: mower.x,
      y: mower.y,
      angle: mower.angle,
      battery: mower.battery,
      level: mower.level,
      workerType: mower.workerType,
    },
    field: { width: FIELD_W, height: FIELD_H },
    map: (() => {
      const now = performance.now();
      const cached = globalThis.__mow2DMapCache;
      if (cached && now - cached.updatedAt < 900) return cached.map;
      const mapWidth = 180;
      const mapHeight = 90;
      const terrain = cached?.terrain || new Array(mapWidth * mapHeight);
      const cutCoverage = new Array(mapWidth * mapHeight);
      const blockWidth = COLS / mapWidth;
      const blockHeight = ROWS / mapHeight;
      for (let mapY = 0; mapY < mapHeight; mapY += 1) {
        for (let mapX = 0; mapX < mapWidth; mapX += 1) {
          const mapIndex = mapY * mapWidth + mapX;
          if (!cached) {
            const worldX = (mapX + 0.5) * FIELD_W / mapWidth;
            const worldY = (mapY + 0.5) * FIELD_H / mapHeight;
            const sample = scientificWorld.sample(worldX, worldY);
            const biome = sample.biome;
            terrain[mapIndex] = sample.water || sample.ocean || sample.lake > 0.22 || sample.river > 0.85
              ? 1
              : biome === "forest" || biome === "wetland" ? 2
                : biome === "alpine" || biome === "mountain" ? 3
                  : biome === "dryland" ? 4 : 0;
          }
          let cutCells = 0;
          let cuttableCells = 0;
          const startX = Math.floor(mapX * blockWidth);
          const startY = Math.floor(mapY * blockHeight);
          for (let y = startY; y < startY + blockHeight; y += 1) {
            for (let x = startX; x < startX + blockWidth; x += 1) {
              const cell = y * COLS + x;
              if (cuttable[cell]) {
                cuttableCells += 1;
                if (cut[cell]) cutCells += 1;
              }
            }
          }
          cutCoverage[mapIndex] = cuttableCells ? cutCells / cuttableCells : 0;
        }
      }
      const map = { width: mapWidth, height: mapHeight, terrain, cut: cutCoverage };
      globalThis.__mow2DMapCache = { updatedAt: now, terrain, map };
      return map;
    })(),
    entities: {
      workers: offspring.map((agent) => ({ id: agent.id, x: agent.x, y: agent.y })),
      dragons: dragons.map((agent) => ({ id: agent.id, x: agent.x, y: agent.y })),
      rocs: rocs.map((agent) => ({ id: agent.id, x: agent.x, y: agent.y })),
      castles: castles.map((castle) => ({ id: castle.id, x: castle.x, y: castle.y })),
    },
    populations: {
      workers: 1 + offspring.length,
      dragons: dragons.length,
      rocs: rocs.length,
    },
    progress: {
      cuttableCells: totalCuttable,
      currentlyCutCells: currentCutCount,
      mowedFraction: totalCuttable > 0 ? currentCutCount / totalCuttable : 0,
    },
    resources: {
      grainKg: grainStoredKg,
      timber: timberStock,
      stone: stoneStock,
      silver: silverCoins,
      gold: goldCoins,
    },
    settlement: {
      castleLevel: castles[0]?.level || 0,
      wallLevel: villageWallLevel,
      skills: { ...villageSkills },
      stronghold: { ...stronghold },
    },
  }));
}`;

  diagnostics.worldPatched = true;
  return source.replace(anchor, `${binding}\n\n${anchor}`);
}

function patchCivilianCastleSpawns(source) {
  const spawnAnchor = `  let spawnX = parent.x;\n  let spawnY = parent.y;\n  for (let attempt = 0; attempt < 12; attempt += 1) {\n    const angle = parent.angle + Math.PI * (0.45 + attempt * 0.37);\n    const distance = 18 + attempt * 2;\n    const candidateX = wrapX(parent.x + Math.cos(angle) * distance);\n    const candidateY = Math.max(clearance, Math.min(FIELD_H - clearance, parent.y + Math.sin(angle) * distance));\n    if (!pointIsBlocked(candidateX, candidateY, clearance)) {\n      spawnX = candidateX;\n      spawnY = candidateY;\n      break;\n    }\n  }`;

  if (!source.includes(spawnAnchor)) {
    warn("civilian-spawn anchor not found; workers will keep spawning near their parent");
    return source;
  }

  const castleSpawn = String.raw`  const spawnHome = castles[0] || granary;
  let spawnX = spawnHome.x;
  let spawnY = spawnHome.y;
  const spawnBaseAngle = ((childId * 2.399963229728653) + parent.id * 0.173) % (Math.PI * 2);
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const slot = attempt % 12;
    const ring = Math.floor(attempt / 12);
    const angle = spawnBaseAngle + (slot / 12) * Math.PI * 2 + ring * 0.17;
    const distance = 36 + ring * 18;
    const candidateX = wrapX(spawnHome.x + Math.cos(angle) * distance);
    const candidateY = Math.max(clearance, Math.min(FIELD_H - clearance, spawnHome.y + Math.sin(angle) * distance));
    if (!pointIsBlocked(candidateX, candidateY, clearance)) {
      spawnX = candidateX;
      spawnY = candidateY;
      break;
    }
  }`;

  let patched = source.replace(spawnAnchor, castleSpawn);
  const angleAnchor = "    angle: parent.angle + Math.PI * 0.62,";
  if (patched.includes(angleAnchor)) {
    patched = patched.replace(
      angleAnchor,
      "    angle: Math.atan2(spawnY - spawnHome.y, worldDeltaX(spawnX, spawnHome.x)),",
    );
  }
  diagnostics.civilianSpawnPatched = true;
  return patched;
}

function patchFixedStepClock(source) {
  const frameHeader = `let previous = performance.now();\nfunction frame(now) {\n  const dt = Math.min(0.033, (now - previous) / 1000 || 0);\n  previous = now;`;
  if (!source.includes(frameHeader)) {
    warn("frame-loop anchor not found; game will keep its existing variable-step simulation clock");
    return source;
  }

  const scaledUpdate = "  update(dt * SIMULATION_SPEED * Math.max(0, globalThis.__mowTimeScale ?? 1));";
  const baseUpdate = "  update(dt * SIMULATION_SPEED);";
  const updateLine = source.includes(scaledUpdate) ? scaledUpdate : source.includes(baseUpdate) ? baseUpdate : null;
  if (!updateLine) {
    warn("simulation-update anchor not found; game will keep its existing variable-step simulation clock");
    return source;
  }

  const replacement = String.raw`  const timeScale = Math.max(0, globalThis.__mowTimeScale ?? 1);
  const authoritativeClock = globalThis.__mowRuntimeFoundation?.clock;
  if (authoritativeClock) {
    const tick = authoritativeClock.advance(dt * SIMULATION_SPEED * timeScale);
    for (let runtimeStep = 0; runtimeStep < tick.steps; runtimeStep += 1) update(tick.stepSeconds);
  } else {
    update(dt * SIMULATION_SPEED * timeScale);
  }`;

  diagnostics.clockPatched = true;
  return source.replace(updateLine, replacement);
}

export function patchRuntimeCoreSource(input) {
  let source = String(input);
  source = patchWorldContract(source);
  source = patchCivilianCastleSpawns(source);
  source = patchFixedStepClock(source);
  return source;
}

let hooksInstalled = false;

export function installRuntimeFoundationHooks() {
  if (hooksInstalled) return runtimeFoundation;
  hooksInstalled = true;

  const previousPostPatch = globalThis.__mowPostPatchGameSource;
  globalThis.__mowPostPatchGameSource = (input) => {
    const source = typeof previousPostPatch === "function" ? previousPostPatch(input) : input;
    return patchRuntimeCoreSource(source);
  };

  return runtimeFoundation;
}

if (typeof window !== "undefined") {
  window.dispatchEvent(new CustomEvent("mow-runtime-foundation-ready", { detail: { version: runtimeFoundation.version } }));
}
