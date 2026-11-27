import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  installDomMocks,
  MockCanvasRenderingContext2D,
  withDeterministicRandom
} from './mock-dom.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(__dirname, '..');
const PUBLIC_SPRITES_DIR = path.join(PROJECT_ROOT, 'public', 'assets', 'sprites');

const dom = installDomMocks();

// Load esbuild.transformSync directly from workspace node_modules (works regardless of CWD or ACLs on parent dirs)
const esbuildUrl = pathToFileURL(
  path.join(PROJECT_ROOT, 'node_modules', 'esbuild', 'lib', 'main.js')
).href;
const esbuild = await import(esbuildUrl);

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      context.parentURL?.startsWith('file:')
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const candidate = path.resolve(parentDir, specifier);
      if (!path.extname(candidate) && fs.existsSync(`${candidate}.ts`)) {
        return nextResolve(pathToFileURL(`${candidate}.ts`).href, context);
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('file:') && url.endsWith('.css')) {
      return { format: 'module', shortCircuit: true, source: 'export default "";' };
    }
    if (url.startsWith('file:') && url.endsWith('.ts')) {
      const filePath = fileURLToPath(url);
      const rawTs = fs.readFileSync(filePath, 'utf8');
      const { code } = esbuild.transformSync(rawTs, {
        loader: 'ts',
        format: 'esm',
        target: 'es2022',
        sourcemap: 'inline',
        sourcefile: filePath
      });
      return { format: 'module', shortCircuit: true, source: code };
    }
    return nextLoad(url, context);
  }
});

async function importSrc(relPath) {
  return import(pathToFileURL(path.join(PROJECT_ROOT, relPath)).href);
}

const results = [];
let totalChecks = 0;

function check(condition, message) {
  totalChecks++;
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function checkFinite(value, label) {
  totalChecks++;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Expected finite number for ${label}, got ${String(value)}`);
  }
}

async function runSection(id, title, fn) {
  const t0 = performance.now();
  try {
    const details = await fn();
    const ms = (performance.now() - t0).toFixed(1);
    results.push({ id, title, status: 'PASS', ms, details: details || '' });
    console.log(`✅ [PASS] ${id} · ${title} (${ms} ms)${details ? ` — ${details}` : ''}`);
  } catch (err) {
    const ms = (performance.now() - t0).toFixed(1);
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ id, title, status: 'FAIL', ms, details: msg });
    console.error(`❌ [FAIL] ${id} · ${title} (${ms} ms)\n   ↳ ${msg}`);
  }
}

console.log('======================================================================');
console.log(' BISTRÔ DOS BICHOS · SUÍTE DETERMINÍSTICA DE QA & VALIDAÇÃO (SLOT 03)');
console.log('======================================================================');

// Import TS source modules directly via Node 24 module hooks + esbuild.transformSync
const hasLightingFile = fs.existsSync(
  path.join(PROJECT_ROOT, 'src', 'engine', 'lightingSystem.ts')
);
const hasMapVisualsFile = fs.existsSync(
  path.join(PROJECT_ROOT, 'src', 'data', 'mapVisuals.ts')
);
const hasPetsFile = fs.existsSync(path.join(PROJECT_ROOT, 'src', 'data', 'pets.ts'));
const hasPetRendererFile = fs.existsSync(path.join(PROJECT_ROOT, 'src', 'art', 'petRenderer.ts'));
const hasEconomyFile = fs.existsSync(path.join(PROJECT_ROOT, 'src', 'engine', 'economy.ts'));
const hasPetSystemFile = fs.existsSync(path.join(PROJECT_ROOT, 'src', 'engine', 'petSystem.ts'));
const hasCustomerAIFile = fs.existsSync(path.join(PROJECT_ROOT, 'src', 'engine', 'customerAI.ts'));

let gameMod;
try {
  const [
    saveMod,
    audioMod,
    palMod,
    ingMod,
    recMod,
    restMod,
    mapVisMod,
    upgMod,
    custCosmMod,
    achMod,
    decoMod,
    customersMod,
    petsMod,
    economyMod,
    petSysMod,
    custAIMod,
    engineMod,
    rendererMod,
    roomMod,
    vecMod,
    chefMod,
    petRenMod,
    stationMod,
    lightingMod,
    recipeGuideMod,
    titleMod,
    hudMod,
    hubMod,
    summaryMod
  ] = await Promise.all([
    importSrc('src/core/save.ts'),
    importSrc('src/core/audio.ts'),
    importSrc('src/data/palette.ts'),
    importSrc('src/data/ingredients.ts'),
    importSrc('src/data/recipes.ts'),
    importSrc('src/data/restaurants.ts'),
    hasMapVisualsFile
      ? importSrc('src/data/mapVisuals.ts')
      : Promise.resolve({ MAP_VISUALS: null }),
    importSrc('src/data/upgrades.ts'),
    importSrc('src/data/customization.ts'),
    importSrc('src/data/achievements.ts'),
    importSrc('src/data/decorations.ts'),
    importSrc('src/data/customers.ts'),
    hasPetsFile ? importSrc('src/data/pets.ts') : Promise.resolve({}),
    hasEconomyFile ? importSrc('src/engine/economy.ts') : Promise.resolve({}),
    hasPetSystemFile ? importSrc('src/engine/petSystem.ts') : Promise.resolve({}),
    hasCustomerAIFile ? importSrc('src/engine/customerAI.ts') : Promise.resolve({}),
    importSrc('src/engine/gameEngine.ts'),
    importSrc('src/engine/renderer.ts'),
    importSrc('src/art/roomRenderer.ts'),
    importSrc('src/art/vectorSprites.ts'),
    importSrc('src/art/chefRenderer.ts'),
    hasPetRendererFile ? importSrc('src/art/petRenderer.ts') : Promise.resolve({}),
    importSrc('src/art/stationRenderer.ts'),
    hasLightingFile
      ? importSrc('src/engine/lightingSystem.ts')
      : Promise.resolve({ LightingSystem: null }),
    importSrc('src/ui/recipeGuide.ts'),
    importSrc('src/ui/titleScreen.ts'),
    importSrc('src/ui/hud.ts'),
    importSrc('src/ui/hubModal.ts'),
    importSrc('src/ui/daySummary.ts')
  ]);

  gameMod = {
    ...saveMod,
    ...audioMod,
    ...palMod,
    ...ingMod,
    ...recMod,
    ...restMod,
    ...mapVisMod,
    ...upgMod,
    ...custCosmMod,
    ...achMod,
    ...decoMod,
    ...customersMod,
    ...petsMod,
    ...economyMod,
    ...petSysMod,
    ...custAIMod,
    ...engineMod,
    ...rendererMod,
    ...roomMod,
    ...vecMod,
    ...chefMod,
    ...petRenMod,
    ...stationMod,
    ...lightingMod,
    ...recipeGuideMod,
    ...titleMod,
    ...hudMod,
    ...hubMod,
    ...summaryMod
  };
} catch (bundleErr) {
  console.error('❌ Falha crítica ao carregar módulos TS:', bundleErr);
  process.exit(1);
}

const EXPECTED_RESTAURANTS = [
  'diner',
  'cafe',
  'pizzeria',
  'bakery',
  'beach',
  'sushi_bar',
  'steakhouse',
  'michelin'
];

const EXPECTED_DIFFICULTIES = ['cozy', 'normal', 'hard', 'extreme'];

const EXPECTED_ACCESSORIES = [
  'double_tray',
  'fast_shoes',
  'smart_bell',
  'welcome_chime',
  'anti_burn_seal',
  'magnetic_tray',
  'turbo_skates',
  'golden_tip_jar',
  'irresistible_aroma',
  'express_cleaner'
];

function createTestSave(overrides = {}) {
  dom.localStorage.clear();
  const base = gameMod.createDefaultSave();
  base.initialized = true;
  base.soundEnabled = false;
  base.musicEnabled = false;
  base.vibrationEnabled = false;
  return Object.assign(base, overrides);
}

function assertEngineStateHealthy(engine, ctxLabel) {
  checkFinite(engine.chefX, `${ctxLabel}.chefX`);
  checkFinite(engine.chefY, `${ctxLabel}.chefY`);
  checkFinite(engine.timeElapsed, `${ctxLabel}.timeElapsed`);
  checkFinite(engine.simTime, `${ctxLabel}.simTime`);
  checkFinite(engine.dayCoins, `${ctxLabel}.dayCoins`);
  checkFinite(engine.dayTips, `${ctxLabel}.dayTips`);
  checkFinite(engine.dishesServed, `${ctxLabel}.dishesServed`);
  checkFinite(engine.combo, `${ctxLabel}.combo`);
  checkFinite(engine.comboTimer, `${ctxLabel}.comboTimer`);
  if (typeof engine.getTimeOfDayRatio === 'function') {
    const r = engine.getTimeOfDayRatio();
    checkFinite(r, `${ctxLabel}.getTimeOfDayRatio()`);
    check(r >= 0 && r <= 1, `${ctxLabel}: time ratio out of [0,1]: ${r}`);
  }
  for (const c of engine.customers) {
    checkFinite(c.x, `${ctxLabel}.cust(${c.id}).x`);
    checkFinite(c.y, `${ctxLabel}.cust(${c.id}).y`);
    checkFinite(c.patience, `${ctxLabel}.cust(${c.id}).patience`);
    checkFinite(c.maxPatience, `${ctxLabel}.cust(${c.id}).maxPatience`);
    check(c.maxPatience > 0, `${ctxLabel}.cust(${c.id}).maxPatience > 0`);
  }
  for (const st of engine.stations) {
    if (st.burners) {
      for (const b of st.burners) {
        checkFinite(b.progress, `${ctxLabel}.burner.progress`);
        checkFinite(b.burnProgress, `${ctxLabel}.burner.burnProgress`);
        checkFinite(b.cookDuration, `${ctxLabel}.burner.cookDuration`);
        checkFinite(b.burnDuration, `${ctxLabel}.burner.burnDuration`);
      }
    }
  }
}

/* =========================================================================
 * BLOCO 1 · BUG CRÍTICO DE SPAWN, HORA EXTRA, ANTI-STALL & MECÂNICAS DO MOTOR
 * ========================================================================= */

await runSection(
  '1A',
  'Spawn contínuo e Hora Extra (diner Dia 1 e Dia 3 até 131s)',
  () =>
    withDeterministicRandom(20261125, () => {
      const stats = [];

      for (const dayNum of [1, 3]) {
        const save = createTestSave({
          currentRestaurant: 'diner',
          controlMode: 'teleport',
          difficultyMode: 'normal'
        });
        save.restaurantDays.diner = dayNum;

        const forecast = gameMod.buildForecast(save);
        let dayResult = null;
        let lastSnap = null;

        const engine = new gameMod.GameEngine(
          save,
          forecast,
          (snap) => {
            lastSnap = snap;
          },
          (res) => {
            dayResult = res;
          }
        );

        const sink = engine.stations.find((s) => s.bp.type === 'sink');
        let reachedQuotaAt = null;
        let spawnsAfterQuota = 0;
        let latestSpawnTime = 0;
        let spawnsInClosingWindow = 0;
        const seenCustomerIds = new Set();

        for (let step = 0; step < 1355 && !engine.shiftEnded; step++) {
          engine.update(0.1);

          for (const c of engine.customers) {
            if (!seenCustomerIds.has(c.id)) {
              seenCustomerIds.add(c.id);
              latestSpawnTime = engine.timeElapsed;
              if (reachedQuotaAt !== null && engine.timeElapsed < 131) {
                spawnsAfterQuota++;
                check(
                  Boolean(c.isOvertimeBonus),
                  `Dia ${dayNum}: cliente #${c.id} após meta deveria ter isOvertimeBonus=true`
                );
              }
              if (engine.timeElapsed >= 131.25) {
                spawnsInClosingWindow++;
              }
            }
          }

          if (reachedQuotaAt === null && engine.dishesServed >= forecast.expectedCustomers) {
            reachedQuotaAt = engine.timeElapsed;
          }

          // Clean any dirty tables immediately so tables remain free
          if (engine.dirtyTables.size > 0 && sink) {
            for (const tbId of Array.from(engine.dirtyTables)) {
              const tb = engine.rest.tables.find((t) => t.id === tbId);
              if (tb) {
                engine.holding = [];
                engine.handleWorldTap(tb.x, tb.y);
                engine.handleWorldTap(sink.bp.x + sink.bp.w / 2, sink.bp.y + sink.bp.h / 2);
                engine.handleWorldTap(sink.bp.x + sink.bp.w / 2, sink.bp.y + sink.bp.h / 2);
              }
            }
          }

          // Serve waiting customers immediately via real teleport tap
          for (const c of [...engine.customers]) {
            if (c.state === 'waiting') {
              const tb = engine.rest.tables.find((t) => t.id === c.tableId);
              if (tb) {
                engine.holding = [c.order];
                engine.handleWorldTap(tb.x, tb.y);
              }
            }
          }
        }

        assertEngineStateHealthy(engine, `diner_d${dayNum}`);
        check(engine.shiftEnded, `Dia ${dayNum}: turno deveria encerrar aos 135s`);
        check(dayResult !== null, `Dia ${dayNum}: DaySummaryResult não emitido`);
        check(reachedQuotaAt !== null && reachedQuotaAt < 90, `Dia ${dayNum}: meta atingida cedo (${reachedQuotaAt}s)`);
        check(
          spawnsAfterQuota >= 3,
          `Dia ${dayNum}: esperava >=3 clientes extras após bater a meta, obteve ${spawnsAfterQuota}`
        );
        check(
          latestSpawnTime > 115 && latestSpawnTime <= 131.2,
          `Dia ${dayNum}: último spawn (${latestSpawnTime.toFixed(1)}s) deveria ocorrer perto do novo corte de 129s-131s`
        );
        check(
          spawnsInClosingWindow === 0,
          `Dia ${dayNum}: nenhum cliente deve surgir na janela final >=131.25s (obteve ${spawnsInClosingWindow})`
        );
        check(
          engine.isOvertimeBonus === true,
          `Dia ${dayNum}: engine.isOvertimeBonus deve ser true`
        );
        check(
          engine.overtimeDishes > 0,
          `Dia ${dayNum}: engine.overtimeDishes deve ser > 0 (obteve ${engine.overtimeDishes})`
        );
        check(
          dayResult.overtimeDishes === engine.overtimeDishes,
          `Dia ${dayNum}: summary.overtimeDishes (${dayResult.overtimeDishes}) !== engine.overtimeDishes (${engine.overtimeDishes})`
        );
        check(
          engine.dishesServed > forecast.expectedCustomers + 2,
          `Dia ${dayNum}: dishesServed (${engine.dishesServed}) deve superar antigo teto (${forecast.expectedCustomers + 2})`
        );
        check(lastSnap && typeof lastSnap.isOvertime === 'boolean', `Dia ${dayNum}: HudSnapshot.isOvertime presente`);

        stats.push(
          `D${dayNum}: meta=${forecast.expectedCustomers}, servidos=${engine.dishesServed}, horaExtra=${engine.overtimeDishes}, ultSpawn=${latestSpawnTime.toFixed(1)}s`
        );
      }

      return stats.join(' | ');
    })
);

await runSection(
  '1B',
  'Anti-stall ao limpar mesa suja com salão vazio (Chef & Garçom Bento)',
  () =>
    withDeterministicRandom(424242, () => {
      // Case 1: Chef cleans a dirty table when all tables are dirty and dining room is empty
      const save = createTestSave({
        currentRestaurant: 'diner',
        controlMode: 'teleport',
        difficultyMode: 'normal'
      });
      save.restaurantDays.diner = 3;
      const forecast = gameMod.buildForecast(save);
      const engine = new gameMod.GameEngine(save, forecast, () => {}, () => {});

      engine.customers = [];
      engine.timeElapsed = 45;
      engine.spawnTimer = 8.5;
      for (const tb of engine.rest.tables) {
        engine.dirtyTables.add(tb.id);
      }

      // Tick while all tables are dirty -> nobody can spawn
      for (let i = 0; i < 15; i++) engine.update(0.1);
      check(engine.customers.length === 0, 'Nenhum cliente deve sentar com 100% das mesas sujas');

      // Reset spawnTimer high to prove cleaning table actively accelerates it to <= 1.4s
      engine.spawnTimer = 8.5;
      const firstTable = engine.rest.tables[0];
      engine.holding = [];
      engine.handleWorldTap(firstTable.x, firstTable.y);

      check(!engine.dirtyTables.has(firstTable.id), 'Mesa t1 deveria ter sido limpa pela Chef');
      check(
        engine.spawnTimer <= 1.4001,
        `spawnTimer deveria ser acelerado para <= 1.4s ao limpar mesa (obteve ${engine.spawnTimer})`
      );

      let elapsedUntilSpawn = 0;
      while (elapsedUntilSpawn < 2.0 && engine.customers.length === 0) {
        engine.update(0.1);
        elapsedUntilSpawn += 0.1;
      }
      check(
        engine.customers.length >= 1 && elapsedUntilSpawn < 2.0,
        `Cliente deveria surgir em < 2.0s após Chef limpar mesa (tempo=${elapsedUntilSpawn.toFixed(1)}s, clientes=${engine.customers.length})`
      );

      // Case 2: Waiter Bento cleans a dirty table when all tables are dirty and dining room is empty
      const saveBento = createTestSave({
        currentRestaurant: 'diner',
        controlMode: 'walk',
        difficultyMode: 'normal'
      });
      saveBento.restaurantDays.diner = 3;
      saveBento.staff.waiter = { hired: true, level: 3, uniformColor: '#FFFFFF' };
      const engineBento = new gameMod.GameEngine(
        saveBento,
        gameMod.buildForecast(saveBento),
        () => {},
        () => {}
      );
      engineBento.customers = [];
      engineBento.timeElapsed = 40;
      for (const tb of engineBento.rest.tables) {
        engineBento.dirtyTables.add(tb.id);
      }
      const waiter = engineBento.staffEntities.find((s) => s.role === 'waiter');
      check(Boolean(waiter), 'Garçom Bento instanciado');
      const tb0 = engineBento.rest.tables[0];
      waiter.x = tb0.standX;
      waiter.y = tb0.standY;
      waiter.targetX = tb0.standX;
      waiter.targetY = tb0.standY;
      waiter.waypoints = [];
      waiter.task = 'pickup_dirty';
      waiter.targetTableId = tb0.id;
      waiter.actionTimer = 0.05;
      engineBento.spawnTimer = 8.5;

      engineBento.update(0.1);
      check(!engineBento.dirtyTables.has(tb0.id), 'Garçom Bento deveria recolher prato sujo da mesa');
      check(
        engineBento.spawnTimer <= 1.4001,
        `Bento limpando mesa com salão vazio deve acelerar spawnTimer <= 1.4s (obteve ${engineBento.spawnTimer})`
      );

      let bentoSpawnTime = 0;
      while (bentoSpawnTime < 2.0 && engineBento.customers.length === 0) {
        engineBento.update(0.1);
        bentoSpawnTime += 0.1;
      }
      check(
        engineBento.customers.length >= 1 && bentoSpawnTime < 2.0,
        `Cliente deveria surgir em < 2.0s após Bento limpar mesa`
      );

      return `Chef spawn em ${elapsedUntilSpawn.toFixed(1)}s | Bento spawn em ${bentoSpawnTime.toFixed(1)}s`;
    })
);

await runSection(
  '1C',
  'Simulação 8 restaurantes × 4 dificuldades + 6 novos acessórios + VIP',
  () =>
    withDeterministicRandom(987654, () => {
      let combosTested = 0;

      for (const restId of EXPECTED_RESTAURANTS) {
        check(Boolean(gameMod.RESTAURANTS[restId]), `Restaurante ausente em RESTAURANTS: ${restId}`);
        for (const diff of EXPECTED_DIFFICULTIES) {
          const save = createTestSave({
            currentRestaurant: restId,
            unlockedRestaurants: [...EXPECTED_RESTAURANTS],
            difficultyMode: diff,
            controlMode: diff === 'extreme' ? 'teleport' : 'walk',
            accessories: [...EXPECTED_ACCESSORIES]
          });
          save.restaurantDays[restId] = 4;

          const forecast = gameMod.buildForecast(save);
          check(
            forecast.difficultyMode === diff,
            `forecast.difficultyMode esperado ${diff}, obteve ${forecast.difficultyMode}`
          );
          check(typeof forecast.shiftEvent === 'string', `forecast.shiftEvent ausente em ${restId}/${diff}`);

          let lastHud = null;
          const engine = new gameMod.GameEngine(
            save,
            forecast,
            (snap) => {
              lastHud = snap;
            },
            () => {}
          );

          const ingSt = engine.stations.find((s) => s.bp.type === 'ingredient');
          const prepSt = engine.stations.find((s) => s.bp.type === 'prep');
          const cookSt = engine.stations.find((s) => s.bp.type === 'cooking');
          const asmSt = engine.stations.find((s) => s.bp.type === 'assembly');

          for (let tick = 0; tick < 300; tick++) {
            engine.update(0.1);
            if (tick === 10 && ingSt) engine.handleWorldTap(ingSt.bp.x + 20, ingSt.bp.y + 20);
            if (tick === 45 && prepSt) engine.handleWorldTap(prepSt.bp.x + 20, prepSt.bp.y + 20);
            if (tick === 90 && cookSt) engine.handleWorldTap(cookSt.bp.x + 20, cookSt.bp.y + 20);
            if (tick === 140 && asmSt) engine.handleWorldTap(asmSt.bp.x + 20, asmSt.bp.y + 20);
            if (tick === 180) {
              const waiting = engine.customers.find((c) => c.state === 'waiting');
              if (waiting) {
                const tb = engine.rest.tables.find((t) => t.id === waiting.tableId);
                if (tb) {
                  engine.holding = [waiting.order];
                  engine.handleWorldTap(tb.x, tb.y);
                }
              }
            }
          }

          assertEngineStateHealthy(engine, `${restId}_${diff}`);
          check(lastHud !== null, `HudSnapshot emitido em ${restId}/${diff}`);
          check(lastHud.maxCarry === 3, `HudSnapshot.maxCarry deve ser 3 com magnetic_tray`);
          check(lastHud.difficultyMode === diff, `HudSnapshot.difficultyMode === ${diff}`);
          combosTested++;
        }
      }

      // Explicit functional verification of the 6 new accessories & VIP 3x payout
      // 1) magnetic_tray -> maxCarry=3 & +18px table tap reach
      const eBase = new gameMod.GameEngine(
        createTestSave({ accessories: [], controlMode: 'teleport' }),
        gameMod.buildForecast(createTestSave()),
        () => {},
        () => {}
      );
      const eMag = new gameMod.GameEngine(
        createTestSave({ accessories: ['magnetic_tray'], controlMode: 'teleport' }),
        gameMod.buildForecast(createTestSave()),
        () => {},
        () => {}
      );
      check(eBase.getMaxCarry() === 1, 'Sem bandeja: getMaxCarry() === 1');
      check(eMag.getMaxCarry() === 3, 'Com magnetic_tray: getMaxCarry() === 3');

      const t1 = eMag.rest.tables[0];
      eBase.dirtyTables.add(t1.id);
      eMag.dirtyTables.add(t1.id);
      // Tap 70px to the left of table t1 (outside base 60px, inside magnetic_tray 78px)
      eBase.handleWorldTap(t1.x - 70, t1.y + 2);
      eMag.handleWorldTap(t1.x - 70, t1.y + 2);
      check(eBase.dirtyTables.has(t1.id), 'Sem magnetic_tray, toque a 70px não deve alcançar a mesa');
      check(!eMag.dirtyTables.has(t1.id), 'Com magnetic_tray (+18px), toque a 70px deve alcançar a mesa');

      // 2) anti_burn_seal -> +45% burnDuration
      const cookBase = eBase.stations.find((s) => s.bp.type === 'cooking');
      const eSeal = new gameMod.GameEngine(
        createTestSave({ accessories: ['anti_burn_seal'], controlMode: 'teleport' }),
        gameMod.buildForecast(createTestSave()),
        () => {},
        () => {}
      );
      const cookSeal = eSeal.stations.find((s) => s.bp.type === 'cooking');
      eBase.holding = ['prep_potato'];
      eSeal.holding = ['prep_potato'];
      eBase.handleWorldTap(cookBase.bp.x + 20, cookBase.bp.y + 20);
      eSeal.handleWorldTap(cookSeal.bp.x + 20, cookSeal.bp.y + 20);
      const ratioBurn = cookSeal.burners[0].burnDuration / cookBase.burners[0].burnDuration;
      check(
        Math.abs(ratioBurn - 1.45) < 0.02,
        `anti_burn_seal deve multiplicar burnDuration por 1.45x (obteve ${ratioBurn.toFixed(3)}x)`
      );

      // 3) turbo_skates -> hasTurboSkates() === true & chefTrail populated when walking
      const eSkates = new gameMod.GameEngine(
        createTestSave({ accessories: ['turbo_skates'], controlMode: 'walk' }),
        gameMod.buildForecast(createTestSave()),
        () => {},
        () => {}
      );
      check(eSkates.hasTurboSkates() === true, 'hasTurboSkates() deve ser true');
      eSkates.handleWorldTap(t1.x, t1.y);
      for (let i = 0; i < 8; i++) eSkates.update(0.05);
      check(
        Array.isArray(eSkates.chefTrail) && eSkates.chefTrail.length > 0,
        'turbo_skates deve emitir chefTrail ao caminhar'
      );

      // 4 & 5) golden_tip_jar (comboTimer=21) & irresistible_aroma (AromaWave + +15% patience on combo 2)
      const eCombo = new gameMod.GameEngine(
        createTestSave({
          accessories: ['golden_tip_jar', 'irresistible_aroma'],
          controlMode: 'teleport'
        }),
        gameMod.buildForecast(createTestSave()),
        () => {},
        () => {}
      );
      const tbs = eCombo.rest.tables;
      eCombo.customers = [
        {
          id: 101,
          animalId: 'cat_orange',
          name: 'Mingau',
          tableId: tbs[0].id,
          x: tbs[0].x - 40,
          y: tbs[0].y + 4,
          targetX: tbs[0].x - 40,
          targetY: tbs[0].y + 4,
          state: 'waiting',
          order: 'dish_salad',
          patience: 30,
          maxPatience: 40,
          eatTimer: 0,
          animPhase: 0,
          isRegularSpecial: false,
          speechTimer: 0
        },
        {
          id: 102,
          animalId: 'bunny',
          name: 'Pipoca',
          tableId: tbs[1].id,
          x: tbs[1].x - 40,
          y: tbs[1].y + 4,
          targetX: tbs[1].x - 40,
          targetY: tbs[1].y + 4,
          state: 'waiting',
          order: 'dish_salad',
          patience: 30,
          maxPatience: 40,
          eatTimer: 0,
          animPhase: 0,
          isRegularSpecial: false,
          speechTimer: 0
        },
        {
          id: 103,
          animalId: 'fox',
          name: 'Foxy',
          tableId: tbs[2].id,
          x: tbs[2].x - 40,
          y: tbs[2].y + 4,
          targetX: tbs[2].x - 40,
          targetY: tbs[2].y + 4,
          state: 'waiting',
          order: 'dish_fries',
          patience: 20,
          maxPatience: 40,
          eatTimer: 0,
          animPhase: 0,
          isRegularSpecial: false,
          speechTimer: 0
        }
      ];
      eCombo.holding = ['dish_salad'];
      eCombo.handleWorldTap(tbs[0].x, tbs[0].y);
      check(
        Math.abs(eCombo.comboTimer - 21) < 0.01,
        `golden_tip_jar deve definir comboTimer=21 (obteve ${eCombo.comboTimer})`
      );
      eCombo.holding = ['dish_salad'];
      eCombo.handleWorldTap(tbs[1].x, tbs[1].y);
      check(eCombo.aromaWaves.length >= 1, 'irresistible_aroma deve emitir AromaWave no combo 2');
      check(
        eCombo.customers[2].patience > 25.5,
        `irresistible_aroma deve restaurar +15% maxPatience no cliente aguardando (paciência=${eCombo.customers[2].patience})`
      );

      // 6) express_cleaner -> washes entire pile in 1 tap on Lv1 sink
      const eClean = new gameMod.GameEngine(
        createTestSave({ accessories: ['express_cleaner'], controlMode: 'teleport' }),
        gameMod.buildForecast(createTestSave()),
        () => {},
        () => {}
      );
      const sinkClean = eClean.stations.find((s) => s.bp.type === 'sink');
      sinkClean.dirtyCount = 3;
      eClean.holding = [];
      eClean.handleWorldTap(sinkClean.bp.x + 20, sinkClean.bp.y + 20);
      check(
        sinkClean.dirtyCount === 0,
        `express_cleaner deve lavar toda a pilha (3->0) em 1 toque (obteve ${sinkClean.dirtyCount})`
      );

      // 7) VIP customer pays 3x dishCoins with -60% global coin multiplier (0.4x) and increments vipsServed
      const eVip = new gameMod.GameEngine(
        createTestSave({ controlMode: 'teleport' }),
        gameMod.buildForecast(createTestSave()),
        () => {},
        () => {}
      );
      eVip.customers = [
        {
          id: 201,
          animalId: 'bear',
          name: 'Barnabé VIP',
          tableId: tbs[0].id,
          x: tbs[0].x - 40,
          y: tbs[0].y + 4,
          targetX: tbs[0].x - 40,
          targetY: tbs[0].y + 4,
          state: 'waiting',
          order: 'dish_salad',
          patience: 30,
          maxPatience: 30,
          eatTimer: 0,
          animPhase: 0,
          isRegularSpecial: false,
          isVip: true,
          speechTimer: 0
        }
      ];
      eVip.holding = ['dish_salad'];
      eVip.handleWorldTap(tbs[0].x, tbs[0].y);
      check(eVip.vipsServed === 1, `vipsServed esperado 1, obteve ${eVip.vipsServed}`);
      const expectedVipDishCoins = Math.max(1, Math.round(18 * 3 * (gameMod.COIN_GAIN_MULTIPLIER ?? 0.4)));
      check(
        eVip.dayCoins === expectedVipDishCoins,
        `Cliente VIP deve pagar 3x moedas com multiplicador -60% (esperado ${expectedVipDishCoins}, obteve ${eVip.dayCoins})`
      );

      return `${combosTested} turnos (8×4) sem exceções/NaN + 6 acessórios e VIP 3x validados`;
    })
);

/* =========================================================================
 * BLOCO 2 · MIGRAÇÃO SEGURA DE SAVE v1 → v2 & FALLBACK ANTI-CORRUPÇÃO
 * ========================================================================= */

await runSection('2', 'Migração segura de Save v1/v2 → v3, persistência v3 e fallback de corrupção', () => {
  const SAVE_KEY = 'bistro_dos_bichos_save_v1';
  dom.localStorage.clear();

  const legacyV1 = {
    version: 1,
    initialized: true,
    playerName: 'Chef Jessy',
    restaurantName: 'Bistrô Estrela',
    favoriteAnimal: 'fox',
    coins: 1234,
    reputation: 99,
    totalDishesServed: 87,
    totalTipsEarned: 310,
    daysCompleted: 14,
    currentRestaurant: 'pizzeria',
    unlockedRestaurants: ['diner', 'cafe', 'pizzeria'],
    restaurantDays: { diner: 8, cafe: 5, pizzeria: 3, bakery: 2, beach: 1 },
    equipment: {
      diner: {
        cookingLevel: 3,
        cookingSpec: 'four_burner',
        prepLevel: 2,
        prepSpec: 'none',
        warmingLevel: 2,
        sinkLevel: 3,
        fridgeLevel: 2
      },
      cafe: {
        cookingLevel: 2,
        cookingSpec: 'none',
        prepLevel: 1,
        prepSpec: 'none',
        warmingLevel: 1,
        sinkLevel: 1,
        fridgeLevel: 1
      },
      pizzeria: {
        cookingLevel: 3,
        cookingSpec: 'turbo_oven',
        prepLevel: 3,
        prepSpec: 'fast_cut',
        warmingLevel: 2,
        sinkLevel: 2,
        fridgeLevel: 2
      },
      bakery: {
        cookingLevel: 1,
        cookingSpec: 'none',
        prepLevel: 1,
        prepSpec: 'none',
        warmingLevel: 1,
        sinkLevel: 1,
        fridgeLevel: 1
      },
      beach: {
        cookingLevel: 1,
        cookingSpec: 'none',
        prepLevel: 1,
        prepSpec: 'none',
        warmingLevel: 1,
        sinkLevel: 1,
        fridgeLevel: 1
      }
    },
    accessories: ['double_tray', 'smart_bell'],
    difficultyMode: 'cozy',
    recipeCounts: { dish_salad: 12, dish_pizza_margherita: 7 },
    bestStars: { diner_1: 3, pizzeria_1: 3 },
    claimedAchievements: ['first_dish', 'empire_2']
  };

  dom.localStorage.setItem(SAVE_KEY, JSON.stringify(legacyV1));
  const migrated = gameMod.loadSave();

  check(migrated.version === 3, `Save migrado deve ter version === 3 (obteve ${migrated.version})`);
  check(migrated.musicEnabled === true, 'Save v1 migrado para v3 deve ligar música (musicEnabled=true)');
  check(migrated.musicSource === 'game', `Save migrado deve usar musicSource='game' (obteve ${migrated.musicSource})`);
  check(
    migrated.musicVolume >= 0.35,
    `Save migrado deve garantir musicVolume >= 0.35 (obteve ${migrated.musicVolume})`
  );
  check(migrated.coins === 1234, `Moedas preservadas: 1234 !== ${migrated.coins}`);
  check(migrated.reputation === 99, `Reputação preservada: 99 !== ${migrated.reputation}`);
  check(migrated.playerName === 'Chef Jessy', 'playerName preservado');
  check(migrated.currentRestaurant === 'pizzeria', 'currentRestaurant preservado');
  check(migrated.difficultyMode === 'cozy', 'difficultyMode cozy preservado');
  check(
    migrated.graphicsQuality === 'high',
    `graphicsQuality default deve ser 'high' (obteve ${migrated.graphicsQuality})`
  );
  check(
    migrated.unlockedRestaurants.includes('pizzeria') &&
      migrated.unlockedRestaurants.includes('cafe') &&
      !migrated.unlockedRestaurants.includes('michelin'),
    'unlockedRestaurants preservados sem desbloquear restaurantes pagos indevidamente'
  );
  check(migrated.equipment.diner.cookingLevel === 3, 'Upgrade de equipamento diner preservado');
  check(migrated.equipment.pizzeria.cookingSpec === 'turbo_oven', 'cookingSpec pizzeria preservado');

  for (const newRest of ['sushi_bar', 'steakhouse', 'michelin']) {
    check(
      migrated.restaurantDays[newRest] === 1,
      `Backfill restaurantDays.${newRest} === 1 (obteve ${migrated.restaurantDays[newRest]})`
    );
    check(
      migrated.equipment[newRest]?.cookingLevel === 1 &&
        migrated.equipment[newRest]?.cookingSpec === 'none',
      `Backfill equipment.${newRest} válido`
    );
  }
  check(migrated.recipeCounts.dish_salad === 12, 'recipeCounts preservado');
  check(migrated.bestStars.pizzeria_1 === 3, 'bestStars preservado');
  check(migrated.claimedAchievements.includes('empire_2'), 'claimedAchievements preservado');
  check(
    migrated.equippedPet === 'clara',
    `Save v1 migrado deve equipar pet padrão 'clara' (obteve '${String(migrated.equippedPet)}')`
  );
  check(
    Array.isArray(migrated.unlockedPets) &&
      migrated.unlockedPets.includes('none') &&
      migrated.unlockedPets.includes('clara'),
    `Save v1 migrado deve incluir ['none', 'clara'] em unlockedPets (obteve ${JSON.stringify(migrated.unlockedPets)})`
  );

  // Legacy v2 save with music OFF / quiet 0.28 migrates cleanly to v3 with music ON & audible volume >= 0.35
  dom.localStorage.setItem(
    SAVE_KEY,
    JSON.stringify({
      ...legacyV1,
      version: 2,
      musicEnabled: false,
      musicVolume: 0.28,
      musicSource: 'spotify'
    })
  );
  const migratedV2 = gameMod.loadSave();
  check(
    migratedV2.version === 3 &&
      migratedV2.musicEnabled === true &&
      migratedV2.musicSource === 'game' &&
      migratedV2.musicVolume >= 0.35,
    `Migração v2→v3 deveria ligar música e elevar volume (obteve v=${migratedV2.version}, on=${migratedV2.musicEnabled}, src=${migratedV2.musicSource}, vol=${migratedV2.musicVolume})`
  );

  // Roundtrip v3 save preserves explicit musicEnabled=false & custom volume, difficulty, graphicsQuality, accessories & pets
  migrated.difficultyMode = 'extreme';
  migrated.graphicsQuality = 'medium';
  migrated.currentRestaurant = 'michelin';
  migrated.unlockedRestaurants.push('sushi_bar', 'steakhouse', 'michelin');
  migrated.accessories = [...EXPECTED_ACCESSORIES];
  migrated.equippedPet = 'mochi';
  migrated.unlockedPets.push('mochi');
  migrated.musicEnabled = false;
  migrated.musicVolume = 0.2;
  gameMod.persistSave(migrated);

  const reloaded = gameMod.loadSave();
  check(reloaded.version === 3, 'Roundtrip v3 mantém version 3');
  check(reloaded.musicEnabled === false, 'Roundtrip v3 respeita musicEnabled=false escolhido pelo usuário');
  check(
    Math.abs(reloaded.musicVolume - 0.2) < 0.001,
    `Roundtrip v3 preserva musicVolume customizado (obteve ${reloaded.musicVolume})`
  );
  check(reloaded.difficultyMode === 'extreme', 'Roundtrip preserva difficultyMode extreme');
  check(reloaded.graphicsQuality === 'medium', 'Roundtrip preserva graphicsQuality medium');
  check(reloaded.currentRestaurant === 'michelin', 'Roundtrip preserva currentRestaurant michelin');
  check(
    reloaded.accessories.length === 10,
    `Roundtrip preserva todos os 10 acessórios (obteve ${reloaded.accessories.length})`
  );
  check(reloaded.equippedPet === 'mochi', `Roundtrip preserva equippedPet='mochi' (obteve '${reloaded.equippedPet}')`);
  check(reloaded.unlockedPets.includes('mochi'), 'Roundtrip preserva unlockedPets com mochi');

  // Corrupted payloads fallback cleanly without throwing
  for (const badPayload of [
    '{corrupted_json:',
    '[]',
    'null',
    JSON.stringify({
      version: 99,
      coins: -999,
      reputation: 'NaN',
      currentRestaurant: 'alien_diner',
      difficultyMode: 'impossible',
      graphicsQuality: 'rtx_9090',
      equippedPet: 'alien_dragon',
      unlockedPets: ['hacked_pet'],
      equipment: { diner: null }
    })
  ]) {
    dom.localStorage.setItem(SAVE_KEY, badPayload);
    const safe = gameMod.loadSave();
    check(safe && typeof safe === 'object', 'Fallback retornou objeto válido');
    check(safe.coins >= 0 && Number.isFinite(safe.coins), 'Fallback coins finito >= 0');
    check(EXPECTED_RESTAURANTS.includes(safe.currentRestaurant), 'Fallback currentRestaurant válido');
    check(EXPECTED_DIFFICULTIES.includes(safe.difficultyMode), 'Fallback difficultyMode válido');
    check(
      ['high', 'medium', 'low'].includes(safe.graphicsQuality),
      'Fallback graphicsQuality válido'
    );
    check(
      safe.equippedPet === 'clara' &&
        Array.isArray(safe.unlockedPets) &&
        safe.unlockedPets.includes('none') &&
        safe.unlockedPets.includes('clara'),
      `Fallback de pet inválido deve restaurar 'clara' e ['none','clara'] (obteve equipped=${safe.equippedPet})`
    );
  }

  return 'Migração v1/v2→v3 (1234 moedas, música ON >=0.35), roundtrip v3 (mute persistido) e 4 cargas corrompidas OK';
});

/* =========================================================================
 * BLOCO 3 · INTEGRIDADE DE DADOS, RECEITAS (ALCANÇABILIDADE & COLISÃO) & GEOMETRIA
 * ========================================================================= */

await runSection(
  '3',
  'Integridade dos 8 restaurantes, alcançabilidade das receitas, upgrades e geometria',
  () => {
    const {
      RESTAURANTS,
      RESTAURANT_ORDER,
      RECIPES,
      INGREDIENTS,
      PREP_CONVERSIONS,
      COOK_CONVERSIONS,
      ASSEMBLY_RULES,
      COOKING_SPECS,
      ACCESSORIES,
      HAT_OPTIONS,
      OUTFIT_OPTIONS,
      ACCESSORY_COSMETICS,
      CELEBRATION_OPTIONS,
      OUTFIT_SETS,
      getUnlockedRecipesForDay
    } = gameMod;

    // 3A: 8 restaurants in exact canonical order
    check(
      RESTAURANT_ORDER.length === 8,
      `RESTAURANT_ORDER deve ter 8 restaurantes (obteve ${RESTAURANT_ORDER.length})`
    );
    for (let i = 0; i < EXPECTED_RESTAURANTS.length; i++) {
      check(
        RESTAURANT_ORDER[i] === EXPECTED_RESTAURANTS[i],
        `RESTAURANT_ORDER[${i}] esperado ${EXPECTED_RESTAURANTS[i]}, obteve ${RESTAURANT_ORDER[i]}`
      );
    }

    // Check every conversion/assembly item exists in INGREDIENTS and zero duplicate assembly multisets
    for (const [inId, conv] of Object.entries(PREP_CONVERSIONS)) {
      check(Boolean(INGREDIENTS[inId]), `PREP_CONVERSIONS input ausente em INGREDIENTS: ${inId}`);
      check(
        Boolean(INGREDIENTS[conv.output]),
        `PREP_CONVERSIONS output ausente em INGREDIENTS: ${conv.output}`
      );
    }
    for (const [inId, conv] of Object.entries(COOK_CONVERSIONS)) {
      check(Boolean(INGREDIENTS[inId]), `COOK_CONVERSIONS input ausente em INGREDIENTS: ${inId}`);
      check(
        Boolean(INGREDIENTS[conv.output]),
        `COOK_CONVERSIONS output ausente em INGREDIENTS: ${conv.output}`
      );
    }

    const assemblyMultisetMap = new Map();
    for (const rule of ASSEMBLY_RULES) {
      check(
        rule.inputs.length >= 2 && rule.inputs.length <= 3,
        `Regra para ${rule.output} deve ter 2..3 inputs (obteve ${rule.inputs.length})`
      );
      for (const inp of rule.inputs) {
        check(Boolean(INGREDIENTS[inp]), `ASSEMBLY_RULES input ausente em INGREDIENTS: ${inp}`);
      }
      check(
        Boolean(INGREDIENTS[rule.output]),
        `ASSEMBLY_RULES output ausente em INGREDIENTS: ${rule.output}`
      );
      const sig = [...rule.inputs].sort().join('+');
      const prevOut = assemblyMultisetMap.get(sig);
      check(
        prevOut === undefined || prevOut === rule.output,
        `Colisão ambígua em ASSEMBLY_RULES para [${sig}]: ${prevOut} vs ${rule.output}`
      );
      assemblyMultisetMap.set(sig, rule.output);
    }

    // 3B: Per-restaurant reachability closure from pantryItems
    let totalRecipesVerified = 0;
    for (const restId of RESTAURANT_ORDER) {
      const rest = RESTAURANTS[restId];
      check(Boolean(rest), `RESTAURANTS.${restId} definido`);
      check(rest.recipes.length >= 6, `${restId} deve ter >= 6 receitas (obteve ${rest.recipes.length})`);
      check(
        getUnlockedRecipesForDay(restId, 1).length >= 1,
        `${restId} deve ter pelo menos 1 receita desbloqueada no Dia 1`
      );

      const stationTypes = new Set(rest.stations.map((s) => s.type));
      for (const reqType of [
        'ingredient',
        'prep',
        'cooking',
        'assembly',
        'warming',
        'sink',
        'plate_stack',
        'trash'
      ]) {
        check(stationTypes.has(reqType), `${restId} não possui estação obrigatória '${reqType}'`);
      }

      for (const p of rest.pantryItems) {
        check(Boolean(INGREDIENTS[p.itemId]), `${restId} pantryItem ausente em INGREDIENTS: ${p.itemId}`);
        check(
          rest.stations.some((s) => s.type === 'ingredient' && s.itemId === p.itemId),
          `${restId} não possui estação de ingrediente para ${p.itemId}`
        );
      }

      // Compute exact reachable item closure from this restaurant's pantryItems
      const reachable = new Set(rest.pantryItems.map((p) => p.itemId));
      let changed = true;
      while (changed) {
        changed = false;
        for (const item of Array.from(reachable)) {
          const prep = PREP_CONVERSIONS[item];
          if (prep && !reachable.has(prep.output)) {
            reachable.add(prep.output);
            changed = true;
          }
          const cook = COOK_CONVERSIONS[item];
          if (cook && !reachable.has(cook.output)) {
            reachable.add(cook.output);
            changed = true;
          }
        }
        for (const rule of ASSEMBLY_RULES) {
          if (!reachable.has(rule.output) && rule.inputs.every((inp) => reachable.has(inp))) {
            reachable.add(rule.output);
            changed = true;
          }
        }
      }

      for (const rId of rest.recipes) {
        const rec = RECIPES[rId];
        check(Boolean(rec), `Receita ${rId} de ${restId} não existe em RECIPES`);
        check(
          rec.restaurant === restId,
          `Receita ${rId} tem restaurant='${rec.restaurant}', esperado '${restId}'`
        );
        check(
          Boolean(INGREDIENTS[rId]?.isDish),
          `Receita ${rId} deve existir em INGREDIENTS com isDish: true`
        );
        check(
          reachable.has(rId),
          `Receita ${rId} (${restId}) NÃO é alcançável a partir de pantryItems [${rest.pantryItems.map((p) => p.itemId).join(', ')}]`
        );
        totalRecipesVerified++;
      }

      // CheckCOOKING_SPECS coverage
      const specsForRest = COOKING_SPECS.filter((sp) => sp.forRestaurants.includes(restId));
      check(
        specsForRest.length >= 2,
        `COOKING_SPECS deve cobrir ${restId} com >=2 especializações (obteve ${specsForRest.length})`
      );

      // Station non-overlap & world bounds check
      for (let i = 0; i < rest.stations.length; i++) {
        const a = rest.stations[i];
        check(
          a.x >= 18 && a.x + a.w <= 945 && a.y >= 60 && a.y + a.h <= 525,
          `Estação ${a.id} em ${restId} fora dos limites seguros do mundo`
        );
        // Pass doorway clearance around (460, 290)
        const overlapsDoor =
          a.x < 485 && a.x + a.w > 435 && a.y < 332 && a.y + a.h > 248;
        check(!overlapsDoor, `Estação ${a.id} em ${restId} obstrui o corredor da porta (460, 290)`);

        for (let j = i + 1; j < rest.stations.length; j++) {
          const b = rest.stations[j];
          const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          check(
            overlapX <= 2 || overlapY <= 2,
            `Estações sobrepostas em ${restId}: ${a.id} e ${b.id} (${overlapX}x${overlapY}px)`
          );
        }
      }
    }

    // 3C: New restaurants table spacing (> 120px) & count === 5
    let minNewRestTableDist = Infinity;
    for (const newRestId of ['sushi_bar', 'steakhouse', 'michelin']) {
      const rest = RESTAURANTS[newRestId];
      check(
        rest.recipes.length === 6,
        `${newRestId} deve ter 6 receitas exclusivas (obteve ${rest.recipes.length})`
      );
      check(
        rest.tables.length === 5,
        `${newRestId} deve ter 5 mesas (obteve ${rest.tables.length})`
      );
      for (let i = 0; i < rest.tables.length; i++) {
        for (let j = i + 1; j < rest.tables.length; j++) {
          const d = Math.hypot(
            rest.tables[i].x - rest.tables[j].x,
            rest.tables[i].y - rest.tables[j].y
          );
          if (d < minNewRestTableDist) minNewRestTableDist = d;
          check(
            d > 120,
            `Mesas ${rest.tables[i].id} e ${rest.tables[j].id} em ${newRestId} muito próximas (${d.toFixed(1)}px <= 120px)`
          );
        }
      }
    }

    // 3D: 10 Accessories & sprite files on disk + Cosmetics contract
    check(
      ACCESSORIES.length === 10,
      `ACCESSORIES deve conter 10 itens (obteve ${ACCESSORIES.length})`
    );
    for (const accId of EXPECTED_ACCESSORIES) {
      const def = ACCESSORIES.find((a) => a.id === accId);
      check(Boolean(def), `Acessório ${accId} ausente em ACCESSORIES`);
      check(def.cost > 0, `Acessório ${accId} com custo inválido`);
      const pngPath = path.join(PUBLIC_SPRITES_DIR, `${def.spritePath}.png`);
      check(
        fs.existsSync(pngPath),
        `Sprite '${def.spritePath}.png' do acessório ${accId} não existe em public/assets/sprites/`
      );
    }

    const hatIds = new Set(HAT_OPTIONS.map((h) => h.id));
    const outfitIds = new Set(OUTFIT_OPTIONS.map((o) => o.id));
    const accCosIds = new Set(ACCESSORY_COSMETICS.map((a) => a.id));
    const celIds = new Set(CELEBRATION_OPTIONS.map((c) => c.id));
    const setIds = new Set(OUTFIT_SETS.map((s) => s.id));

    for (const id of ['sushi_headband', 'grill_bandana', 'michelin_toque', 'cyber_visor']) {
      check(hatIds.has(id), `Chapéu cosmético ausente: ${id}`);
    }
    for (const id of ['sushi_neon', 'steak_master', 'michelin_gold', 'cyber_holo']) {
      check(outfitIds.has(id), `Roupa cosmética ausente: ${id}`);
    }
    for (const id of ['neon_pin', 'gold_medal', 'holo_wings']) {
      check(accCosIds.has(id), `Acessório cosmético ausente: ${id}`);
    }
    for (const id of ['neon_sparks', 'gold_flambe']) {
      check(celIds.has(id), `Celebração cosmética ausente: ${id}`);
    }
    for (const id of ['sushi_set', 'steak_set', 'michelin_set', 'cyber_holo_set']) {
      check(setIds.has(id), `Conjunto OUTFIT_SETS ausente: ${id}`);
    }

    return `${totalRecipesVerified} receitas alcançáveis sem colisão | minDistMesas=${minNewRestTableDist.toFixed(1)}px | 10 acessórios + 4 sets novos OK`;
  }
);

/* =========================================================================
 * BLOCO 4 · SMOKE DO LIGHTINGSYSTEM, GAMERENDERER, ARTE & BALÕES ANTI-COLISÃO
 * ========================================================================= */

await runSection(
  '4A',
  'Smoke do LightingSystem & GameRenderer (3 qualidades × 8 restaurantes × 4 horários)',
  () =>
    withDeterministicRandom(13579, () => {
      check(Boolean(gameMod.LightingSystem), 'LightingSystem não encontrado em src/engine/lightingSystem.ts');

      const canvas = dom.createCanvas(960, 540);
      const ctx = canvas.getContext('2d');
      const lighting = new gameMod.LightingSystem();
      const renderer = new gameMod.GameRenderer(canvas);
      renderer.resize();

      const qualities = ['high', 'medium', 'low'];
      const timeRatios = [0.1, 0.45, 0.7, 0.92];
      let renderPasses = 0;

      for (const q of qualities) {
        lighting.setQuality(q);
        check(
          lighting.getQuality() === q,
          `lighting.getQuality() esperado '${q}', obteve '${lighting.getQuality()}'`
        );
        if (typeof renderer.setQuality === 'function') {
          renderer.setQuality(q);
        }

        for (const restId of EXPECTED_RESTAURANTS) {
          const save = createTestSave({
            currentRestaurant: restId,
            graphicsQuality: q,
            accessories: ['turbo_skates', 'smart_bell', 'irresistible_aroma'],
            decorations: {
              floor: 'floor_marble',
              wall: 'wall_starry',
              table: 'table_vip',
              cornerItems: [
                'corner_lamps',
                'corner_jukebox',
                'corner_fireplace',
                'corner_neon_sign',
                'corner_chandelier'
              ]
            }
          });
          // Activate emissive cyber_holo skin on half the restaurants and sushi_neon on sushi_bar
          save.chef.outfit = restId === 'sushi_bar' ? 'sushi_neon' : 'cyber_holo';
          save.chef.hat = 'cyber_visor';
          save.chef.accessory = 'holo_wings';
          save.chef.celebration = 'gold_flambe';
          save.restaurantDays[restId] = 5; // triggers festival lanterns too

          const forecast = gameMod.buildForecast(save);
          const engine = new gameMod.GameEngine(save, forecast, () => {}, () => {});

          // Populate active burners, combo, customers, flying coins, aroma waves & trail
          const cookSt = engine.stations.find((s) => s.bp.type === 'cooking');
          if (cookSt?.burners?.[0]) {
            cookSt.burners[0].state = 'burning';
            cookSt.burners[0].outputItem = engine.rest.recipes[0];
            cookSt.burners[0].burnProgress = 0.7;
          }
          const warmSt = engine.stations.find((s) => s.bp.type === 'warming');
          if (warmSt?.warmingItems) {
            warmSt.warmingItems.push(engine.rest.recipes[0]);
          }
          engine.combo = 4;
          engine.comboTimer = 12;
          engine.holding = engine.rest.recipes.slice(0, 3);
          engine.screenShakeTimer = 0.1;
          engine.screenShakeIntensity = 2.5;
          engine.update(0.2);

          // Seat 2 customers (1 waiting VIP, 1 eating)
          const tb0 = engine.rest.tables[0];
          const tb1 = engine.rest.tables[1];
          engine.customers = [
            {
              id: 1,
              animalId: 'cat_orange',
              name: 'Mingau VIP',
              tableId: tb0.id,
              x: tb0.x - 40,
              y: tb0.y + 4,
              targetX: tb0.x - 40,
              targetY: tb0.y + 4,
              state: 'waiting',
              order: engine.rest.recipes[0],
              secondOrder: engine.rest.recipes[1],
              patience: 12,
              maxPatience: 40,
              eatTimer: 0,
              animPhase: 1.2,
              isRegularSpecial: true,
              isVip: true,
              sitBounceTimer: 0.2,
              reactionTimer: 0.5,
              reactionKind: 'impatient',
              speechTimer: 0
            },
            {
              id: 2,
              animalId: 'fox',
              name: 'Foxy',
              tableId: tb1.id,
              x: tb1.x - 40,
              y: tb1.y + 4,
              targetX: tb1.x - 40,
              targetY: tb1.y + 4,
              state: 'eating',
              order: engine.rest.recipes[1] || engine.rest.recipes[0],
              patience: 35,
              maxPatience: 40,
              eatTimer: 1.5,
              animPhase: 0.6,
              isRegularSpecial: false,
              reactionTimer: 0.4,
              reactionKind: 'happy',
              speechText: 'Delícia! ♥',
              speechTimer: 1.0
            }
          ];

          for (const ratio of timeRatios) {
            const dur = engine.dayDuration || 135;
            engine.timeElapsed = ratio * dur;
            engine.simTime += 0.25;
            ctx.resetTelemetry();

            lighting.renderFloorReflections(ctx, engine);
            lighting.renderDynamicShadows(ctx, engine);
            lighting.renderLightingAndAtmosphere(ctx, engine);
            check(
              ctx.stackDepth === 0,
              `Desbalanceamento save/restore no LightingSystem (${q}, ${restId}, t=${ratio}): depth=${ctx.stackDepth}`
            );

            renderer.render(engine);
            check(
              ctx.stackDepth === 0,
              `Desbalanceamento save/restore no GameRenderer (${q}, ${restId}, t=${ratio}): depth=${ctx.stackDepth}`
            );
            check(
              ctx.nanArgCount === 0,
              `Coordenada NaN detectada no Canvas (${q}, ${restId}, t=${ratio}): ${ctx.nanSamples.join('; ')}`
            );
            renderPasses++;
          }
        }
      }

      // Also smoke-render every single ItemId icon & all 9 ChefPoses / 4 ChefExpressions
      ctx.resetTelemetry();
      const allItemIds = Object.keys(gameMod.INGREDIENTS);
      for (const itemId of allItemIds) {
        gameMod.drawItemIcon(ctx, itemId, 120, 120, 36);
      }
      const allPoses = [
        'idle',
        'walking',
        'chopping',
        'stirring',
        'carrying',
        'celebrating',
        'worried',
        'washing',
        'serving'
      ];
      const allExpressions = ['neutral', 'focused', 'happy', 'scared'];
      for (const setDef of gameMod.OUTFIT_SETS) {
        for (let i = 0; i < allPoses.length; i++) {
          gameMod.drawChef(ctx, 200, 200, {
            appearance: {
              skin: '#FFE0C4',
              hairStyle: 'bob',
              hairColor: '#5C3317',
              eyeStyle: 'classic',
              celebration: 'gold_flambe',
              ...setDef.apply
            },
            pose: allPoses[i],
            expression: allExpressions[i % allExpressions.length],
            hasEmissiveGlow: true,
            time: 1.25,
            facing: i % 2 === 0 ? 1 : -1,
            holding: ['dish_salmon_sushi', 'dish_grilled_ribeye', 'dish_tasting_menu'],
            scale: 1.0
          });
        }
      }
      check(
        ctx.nanArgCount === 0,
        `NaN detectado em drawItemIcon/drawChef: ${ctx.nanSamples.join('; ')}`
      );

      return `${renderPasses} passadas completas RT2D+Renderer + ${allItemIds.length} ícones vetoriais + 9 poses sem erros/NaN`;
    })
);

await runSection(
  '4B',
  'Anti-colisão de balões de pedido (getResolvedOrderBubblePositions + alinhamento 1:1 de toque)',
  () => {
    let minPairDist = Infinity;
    let minYSeen = Infinity;

    for (const restId of EXPECTED_RESTAURANTS) {
      const save = createTestSave({ currentRestaurant: restId });
      const engine = new gameMod.GameEngine(
        save,
        gameMod.buildForecast(save),
        () => {},
        () => {}
      );

      check(
        typeof engine.getResolvedOrderBubblePositions === 'function',
        'Método público engine.getResolvedOrderBubblePositions() não encontrado'
      );

      // Seat waiting customers at ALL tables simultaneously (4 or 5 tables)
      engine.customers = engine.rest.tables.map((tb, idx) => ({
        id: idx + 1,
        animalId: 'cat_orange',
        name: `Cliente ${idx + 1}`,
        tableId: tb.id,
        x: tb.x - 40,
        y: tb.y + 4,
        targetX: tb.x - 40,
        targetY: tb.y + 4,
        state: 'waiting',
        order: engine.rest.recipes[idx % engine.rest.recipes.length],
        patience: 35,
        maxPatience: 40,
        eatTimer: 0,
        animPhase: 0,
        isRegularSpecial: false,
        speechTimer: 0
      }));

      const positions = engine.getResolvedOrderBubblePositions();
      check(
        positions instanceof Map && positions.size === engine.customers.length,
        `${restId}: getResolvedOrderBubblePositions deve retornar ${engine.customers.length} posições`
      );

      const pts = Array.from(positions.entries());
      for (let i = 0; i < pts.length; i++) {
        const [idA, pA] = pts[i];
        checkFinite(pA.x, `${restId}.bubble(${idA}).x`);
        checkFinite(pA.y, `${restId}.bubble(${idA}).y`);
        if (pA.y < minYSeen) minYSeen = pA.y;
        check(
          pA.y >= 54,
          `${restId}: balão #${idA} invadiu margem do HUD superior (y=${pA.y.toFixed(1)} < 54)`
        );
        check(
          pA.x >= 30 && pA.x <= 930,
          `${restId}: balão #${idA} fora da margem horizontal (x=${pA.x.toFixed(1)})`
        );

        for (let j = i + 1; j < pts.length; j++) {
          const [idB, pB] = pts[j];
          const dist = Math.hypot(pA.x - pB.x, pA.y - pB.y);
          if (dist < minPairDist) minPairDist = dist;
          check(
            dist >= 45,
            `${restId}: colisão de balões #${idA} e #${idB} (dist=${dist.toFixed(1)}px < 45px)`
          );
        }

        // Verify 1:1 hitbox alignment: tapping resolved bubble opens Recipe Guide for that exact customer
        engine.holding = [];
        engine.selectedGuideCustomerId = null;
        engine.handleWorldTap(pA.x, pA.y);
        check(
          engine.selectedGuideCustomerId === idA,
          `${restId}: toque no balão resolvido (${pA.x.toFixed(1)}, ${pA.y.toFixed(1)}) selecionou ${engine.selectedGuideCustomerId} em vez de #${idA}`
        );
      }
    }

    // Stress test: 5 customers artificially clustered near top-left corner (y ~ 95, x ~ 120..160)
    const stressEngine = new gameMod.GameEngine(
      createTestSave({ currentRestaurant: 'sushi_bar' }),
      gameMod.buildForecast(createTestSave({ currentRestaurant: 'sushi_bar' })),
      () => {},
      () => {}
    );
    stressEngine.customers = [0, 1, 2, 3, 4].map((idx) => ({
      id: 500 + idx,
      animalId: 'bunny',
      name: `Cluster ${idx}`,
      tableId: `t${idx + 1}`,
      x: 120 + idx * 8,
      y: 96 + (idx % 2) * 6,
      targetX: 120 + idx * 8,
      targetY: 96 + (idx % 2) * 6,
      state: 'waiting',
      order: 'dish_salmon_sushi',
      patience: 30,
      maxPatience: 40,
      eatTimer: 0,
      animPhase: 0,
      isRegularSpecial: false,
      speechTimer: 0
    }));
    const stressPos = Array.from(stressEngine.getResolvedOrderBubblePositions().values());
    for (let i = 0; i < stressPos.length; i++) {
      check(stressPos[i].y >= 54, `Stress cluster y=${stressPos[i].y.toFixed(1)} < 54`);
      for (let j = i + 1; j < stressPos.length; j++) {
        const d = Math.hypot(stressPos[i].x - stressPos[j].x, stressPos[i].y - stressPos[j].y);
        check(d >= 45, `Stress cluster balões colidiram: dist=${d.toFixed(1)}px < 45px`);
      }
    }

    return `8 restaurantes + cluster extremo OK | minPairDist=${minPairDist.toFixed(1)}px (>=45px), minY=${minYSeen.toFixed(1)}px (>=54px)`;
  }
);

/* =========================================================================
 * BLOCO 5 · PREPARO FÍSICO DAS 51 RECEITAS NAS ESTAÇÕES, ASSETS & MODAIS UI
 * ========================================================================= */

await runSection(
  '5A',
  'Execução real em estações das 51 receitas + RecipeGuide + cobertura vetorial/PNG',
  () =>
    withDeterministicRandom(777888, () => {
      const {
        RESTAURANTS,
        RESTAURANT_ORDER,
        INGREDIENTS,
        PREP_CONVERSIONS,
        COOK_CONVERSIONS,
        ASSEMBLY_RULES,
        COOKING_SPECS,
        PREP_SPECS,
        STAFF_DEFS,
        OUTFIT_SETS,
        HAT_OPTIONS,
        OUTFIT_OPTIONS,
        ACCESSORY_COSMETICS,
        DECORATIONS,
        resolveRecipePlan
      } = gameMod;

      // 1) Verify every procedural ItemId without spriteKey has explicit vector art case in vectorSprites.ts
      const vecSrc = fs.readFileSync(
        path.join(PROJECT_ROOT, 'src', 'art', 'vectorSprites.ts'),
        'utf8'
      );
      for (const [itemId, def] of Object.entries(INGREDIENTS)) {
        if (def.spriteKey) {
          const png = path.join(PUBLIC_SPRITES_DIR, 'foods', `${def.spriteKey}.png`);
          check(fs.existsSync(png), `PNG ausente para ingrediente ${itemId}: foods/${def.spriteKey}.png`);
        } else {
          check(
            vecSrc.includes(`case '${itemId}':`),
            `ItemId '${itemId}' sem spriteKey e sem case dedicado em vectorSprites.ts`
          );
        }
      }

      // 2) Verify all spritePath / spriteKey references across upgrades, staff, outfits & decorations exist on disk
      const assetRefs = [
        ...COOKING_SPECS.map((s) => `stoves/${s.spriteKey}`),
        ...PREP_SPECS.map((s) => s.spritePath),
        ...STAFF_DEFS.map((s) => s.spritePath),
        ...OUTFIT_SETS.filter((s) => s.spritePath).map((s) => s.spritePath),
        ...HAT_OPTIONS.filter((h) => h.spritePath).map((h) => h.spritePath),
        ...OUTFIT_OPTIONS.filter((o) => o.spritePath).map((o) => o.spritePath),
        ...ACCESSORY_COSMETICS.filter((a) => a.spritePath).map((a) => a.spritePath),
        ...DECORATIONS.filter((d) => d.spritePath).map((d) => d.spritePath),
        ...(gameMod.PET_CATALOG || []).filter((p) => p.spritePath).map((p) => p.spritePath)
      ];
      for (const rel of assetRefs) {
        check(
          fs.existsSync(path.join(PUBLIC_SPRITES_DIR, `${rel}.png`)),
          `Sprite referenciado não existe em disco: public/assets/sprites/${rel}.png`
        );
      }

      // 3) Physically craft & serve every single recipe (all 51!) using real GameEngine station taps
      const revPrep = new Map();
      for (const [inp, c] of Object.entries(PREP_CONVERSIONS)) {
        if (c && !revPrep.has(c.output)) revPrep.set(c.output, inp);
      }
      const revCook = new Map();
      for (const [inp, c] of Object.entries(COOK_CONVERSIONS)) {
        if (c && !revCook.has(c.output)) revCook.set(c.output, inp);
      }

      let craftedCount = 0;
      for (const restId of RESTAURANT_ORDER) {
        const rest = RESTAURANTS[restId];
        const pantrySet = new Set(rest.pantryItems.map((p) => p.itemId));

        for (const dishId of rest.recipes) {
          // Verify RecipeGuide plan resolves strictly to this restaurant's pantry
          const plan = resolveRecipePlan(dishId, []);
          check(plan.steps.length >= 1, `RecipeGuide sem passos para ${dishId}`);
          check(plan.baseIngredients.length >= 1, `RecipeGuide sem ingredientes base para ${dishId}`);
          for (const bi of plan.baseIngredients) {
            check(
              pantrySet.has(bi.itemId),
              `RecipeGuide de ${dishId} (${restId}) apontou ingrediente fora da despensa: ${bi.itemId}`
            );
          }

          // Fresh engine in teleport mode to physically craft dishId via station taps
          const save = createTestSave({
            currentRestaurant: restId,
            controlMode: 'teleport',
            accessories: ['anti_burn_seal']
          });
          save.restaurantDays[restId] = 10;
          const engine = new gameMod.GameEngine(
            save,
            gameMod.buildForecast(save),
            () => {},
            () => {}
          );
          engine.customers = []; // freeze customer noise while crafting

          const prepSt = engine.stations.find((s) => s.bp.type === 'prep');
          const cookSt = engine.stations.find((s) => s.bp.type === 'cooking');
          const asmSt = engine.stations.find((s) => s.bp.type === 'assembly');

          const craftItem = (targetId, depth = 0) => {
            check(depth <= 10, `Profundidade excessiva ao produzir ${targetId} em ${restId}`);
            if (pantrySet.has(targetId)) {
              const crate = engine.stations.find(
                (s) => s.bp.type === 'ingredient' && s.bp.itemId === targetId
              );
              check(Boolean(crate), `Caixa de ingrediente ${targetId} não encontrada em ${restId}`);
              engine.holding = [];
              engine.handleWorldTap(crate.bp.x + crate.bp.w / 2, crate.bp.y + crate.bp.h / 2);
              check(
                engine.holding[0] === targetId,
                `Toque na despensa ${targetId} falhou em ${restId} (holding=${engine.holding.join(',')})`
              );
              return;
            }

            if (revPrep.has(targetId) && pantrySet.has(revPrep.get(targetId))) {
              craftItem(revPrep.get(targetId), depth + 1);
              engine.handleWorldTap(prepSt.bp.x + prepSt.bp.w / 2, prepSt.bp.y + prepSt.bp.h / 2);
              for (let t = 0; t < 30 && prepSt.prepSlots[0].state === 'prepping'; t++) {
                engine.update(0.1);
              }
              engine.holding = [];
              engine.handleWorldTap(prepSt.bp.x + prepSt.bp.w / 2, prepSt.bp.y + prepSt.bp.h / 2);
              check(
                engine.holding[0] === targetId,
                `Bancada de preparo não produziu ${targetId} em ${restId}`
              );
              return;
            }

            if (revCook.has(targetId)) {
              craftItem(revCook.get(targetId), depth + 1);
              engine.handleWorldTap(cookSt.bp.x + cookSt.bp.w / 2, cookSt.bp.y + cookSt.bp.h / 2);
              for (let t = 0; t < 80 && cookSt.burners[0].state === 'cooking'; t++) {
                engine.update(0.1);
              }
              engine.holding = [];
              engine.handleWorldTap(cookSt.bp.x + cookSt.bp.w / 2, cookSt.bp.y + cookSt.bp.h / 2);
              check(
                engine.holding[0] === targetId,
                `Fogão não produziu ${targetId} em ${restId} (holding=${engine.holding.join(',')})`
              );
              return;
            }

            const rules = ASSEMBLY_RULES.filter((r) => r.output === targetId);
            check(rules.length > 0, `Sem regra de montagem para ${targetId} em ${restId}`);
            const chosenRule = rules[0];
            const subItems = [];
            for (const inp of chosenRule.inputs) {
              // Stash already-built subItems temporarily off-board so sub-assemblies can use assembly_main cleanly
              const savedAsm = [...(asmSt.assemblyItems || [])];
              asmSt.assemblyItems = [];
              craftItem(inp, depth + 1);
              subItems.push(engine.holding.pop());
              asmSt.assemblyItems = savedAsm;
            }

            asmSt.assemblyItems = [];
            engine.holding = [];
            for (let i = 0; i < subItems.length; i++) {
              if (engine.holding.length > 0) {
                engine.handleWorldTap(asmSt.bp.x + asmSt.bp.w / 2, asmSt.bp.y + asmSt.bp.h / 2);
              }
              engine.holding = [subItems[i]];
              engine.handleWorldTap(asmSt.bp.x + asmSt.bp.w / 2, asmSt.bp.y + asmSt.bp.h / 2);
            }
            if (!engine.holding.includes(targetId)) {
              engine.holding = [];
              engine.handleWorldTap(asmSt.bp.x + asmSt.bp.w / 2, asmSt.bp.y + asmSt.bp.h / 2);
            }
            check(
              engine.holding.includes(targetId),
              `Montagem real falhou para ${targetId} em ${restId} (inputs=[${subItems.join(',')}], holding=[${engine.holding.join(',')}], board=[${asmSt.assemblyItems.join(',')}])`
            );
          };

          craftItem(dishId, 0);

          // Deliver crafted dish to customer at table t1
          const tb = engine.rest.tables[0];
          engine.customers = [
            {
              id: 900,
              animalId: 'cat_orange',
              name: 'Cliente Teste',
              tableId: tb.id,
              x: tb.x - 40,
              y: tb.y + 4,
              targetX: tb.x - 40,
              targetY: tb.y + 4,
              state: 'waiting',
              order: dishId,
              patience: 40,
              maxPatience: 40,
              eatTimer: 0,
              animPhase: 0,
              isRegularSpecial: false,
              speechTimer: 0
            }
          ];
          engine.handleWorldTap(tb.x, tb.y);
          check(
            engine.dishesServed === 1 && engine.customers[0].state === 'eating',
            `Entrega do prato produzido ${dishId} falhou em ${restId}`
          );
          craftedCount++;
        }
      }

      return `${craftedCount}/51 pratos produzidos e servidos via estações reais + RecipeGuide + ${assetRefs.length} PNGs verificados`;
    })
);

await runSection(
  '5B',
  'Fluxo 2º pedido (Chef Master) & Smoke de todos os Modais UI (Title, HUD, Hub 9 abas, Summary)',
  () => {
    // 1) Extreme mode 2-course secondOrder delivery flow
    const saveExt = createTestSave({
      currentRestaurant: 'michelin',
      unlockedRestaurants: [...EXPECTED_RESTAURANTS],
      difficultyMode: 'extreme',
      controlMode: 'teleport'
    });
    const engineExt = new gameMod.GameEngine(
      saveExt,
      gameMod.buildForecast(saveExt),
      () => {},
      () => {}
    );
    const tb = engineExt.rest.tables[0];
    engineExt.customers = [
      {
        id: 701,
        animalId: 'fox',
        name: 'Crítica Foxy',
        tableId: tb.id,
        x: tb.x - 40,
        y: tb.y + 4,
        targetX: tb.x - 40,
        targetY: tb.y + 4,
        state: 'waiting',
        order: 'dish_truffle_risotto',
        secondOrder: 'dish_flambe_dessert',
        patience: 20,
        maxPatience: 36,
        eatTimer: 0,
        animPhase: 0,
        isRegularSpecial: false,
        isVip: true,
        speechTimer: 0
      }
    ];
    engineExt.holding = ['dish_truffle_risotto'];
    engineExt.handleWorldTap(tb.x, tb.y);
    check(engineExt.dishesServed === 1, '1ª etapa deve incrementar dishesServed para 1');
    check(
      engineExt.customers[0].state === 'waiting' &&
        engineExt.customers[0].order === 'dish_flambe_dessert' &&
        engineExt.customers[0].secondOrder === undefined,
      'Após 1º prato em extreme, cliente deve aguardar o secondOrder'
    );
    check(engineExt.vipsServed === 0, 'vipsServed só deve incrementar ao concluir 2ª etapa');

    engineExt.holding = ['dish_flambe_dessert'];
    engineExt.handleWorldTap(tb.x, tb.y);
    check(engineExt.dishesServed === 2, '2ª etapa deve incrementar dishesServed para 2');
    check(engineExt.customers[0].state === 'eating', 'Após 2º prato, cliente deve entrar em eating');
    check(engineExt.vipsServed === 1, 'vipsServed deve incrementar para 1 após concluir 2º prato');

    // 2) UI Modals smoke test
    const uiRoot = dom.document.createElement('div');
    const title = new gameMod.TitleScreen(uiRoot);
    title.open(createTestSave({ initialized: false }), () => {}, () => {});
    check(
      uiRoot.innerHTML.includes('>Jogar</button>') && !uiRoot.innerHTML.includes('id="inp-player"'),
      'Entrada direta para a primeira cozinha'
    );
    title.stop();
    title.open(createTestSave({ initialized: true, lessonPending: false }), () => {}, () => {});
    check(uiRoot.innerHTML.includes('Ray Tracing 2D'), 'TitleScreen recorrente deve exibir seção Ray Tracing 2D');
    title.stop();

    const hudRoot = dom.document.createElement('div');
    const hud = new gameMod.HudView(hudRoot, () => 'walk', () => {}, () => {}, () => {});
    hud.show();
    hud.render(
      {
        timeLeft: 42,
        totalTime: 135,
        dayCoins: 320,
        dayTips: 95,
        dishesServed: 14,
        expectedCustomers: 10,
        combo: 4,
        holding: ['dish_salmon_sushi', 'dish_ramen', 'dish_tempura'],
        tutorialHint: 'Combo ativo!',
        actionFeedback: 'Combo x4!',
        isRush: true,
        selectedGuide: {
          customerId: 1,
          customerName: 'Mingau',
          animalId: 'cat_orange',
          order: 'dish_tasting_menu'
        },
        kitchenItems: ['prep_truffle'],
        difficultyMode: 'extreme',
        shiftEvent: 'vip_wave',
        shiftEventTitle: 'Onda de Clientes VIP',
        isOvertime: true,
        overtimeDishes: 4,
        maxCarry: 3
      },
      1500,
      280
    );
    hud.hide();

    const hub = new gameMod.HubModal(uiRoot);
    const fullSave = createTestSave({
      coins: 99999,
      reputation: 999,
      unlockedRestaurants: [...EXPECTED_RESTAURANTS],
      currentRestaurant: 'sushi_bar'
    });
    const tabs = [
      'open',
      'upgrades',
      'staff',
      'wardrobe',
      'decor',
      'map',
      'book',
      'achievements',
      'settings'
    ];
    for (const tab of tabs) {
      hub.open(fullSave, tab, () => {}, () => {}, () => {});
      check(uiRoot.innerHTML.length > 100, `HubModal aba '${tab}' renderizou vazio`);
    }
    hub.close();

    const summary = new gameMod.DaySummaryModal(uiRoot);
    let summaryRes = null;
    const sumEngine = new gameMod.GameEngine(
      saveExt,
      gameMod.buildForecast(saveExt),
      () => {},
      (r) => {
        summaryRes = r;
      }
    );
    sumEngine.dishesServed = 12;
    sumEngine.overtimeDishes = 4;
    sumEngine.vipsServed = 2;
    sumEngine.dayCoins = 480;
    sumEngine.dayTips = 140;
    sumEngine.finishDay();
    summary.open(saveExt, summaryRes, () => {});
    check(uiRoot.innerHTML.includes('Hora Extra'), 'DaySummaryModal deve exibir linha de Hora Extra');
    check(uiRoot.innerHTML.includes('VIPs Atendidos'), 'DaySummaryModal deve exibir VIPs Atendidos');
    summary.close();

    return '2º pedido Chef Master OK + TitleScreen, HudView (3 itens + RecipeGuide), HubModal (9 abas) e DaySummaryModal OK';
  }
);

/* =========================================================================
 * BLOCO 6 · REGRESSÕES DA REVISÃO CRÍTICA (P0 / P1 / P2)
 * ========================================================================= */

await runSection(
  '6',
  'Regressões pós-revisão (Y-sort P0-1, HUD Hora Extra P0-2, Extreme/Crítico P1-1, Save XSS P1-6, RT2D/Staff/Anti-Exploit P2)',
  () => {
    // P0-1: Y-sort places dining tables strictly behind seated customers (tb.y < tb.y + 4 < eating_plate)
    const yCanvas = dom.createCanvas(960, 540);
    const yRenderer = new gameMod.GameRenderer(yCanvas);
    yRenderer.resize();
    const ySave = createTestSave({ currentRestaurant: 'michelin' });
    const yEngine = new gameMod.GameEngine(ySave, gameMod.buildForecast(ySave), () => {}, () => {});
    const yTb = yEngine.rest.tables[0];
    yEngine.customers = [
      {
        id: 801,
        animalId: 'cat_orange',
        name: 'Mingau',
        tableId: yTb.id,
        x: yTb.x - 40,
        y: yTb.y + 4,
        targetX: yTb.x - 40,
        targetY: yTb.y + 4,
        state: 'eating',
        order: 'dish_truffle_risotto',
        patience: 30,
        maxPatience: 40,
        eatTimer: 2,
        animPhase: 0,
        isRegularSpecial: false,
        speechTimer: 0
      }
    ];
    yRenderer.render(yEngine);
    const q = yRenderer.drawQueue;
    const tblIdx = q.findIndex((d) => d.kind === 'table' && d.table?.id === yTb.id);
    const custIdx = q.findIndex((d) => d.kind === 'customer' && d.customer?.id === 801);
    const plateIdx = q.findIndex((d) => d.kind === 'eating_plate' && d.customer?.id === 801);
    check(
      tblIdx >= 0 && custIdx > tblIdx && plateIdx > custIdx,
      `P0-1 Y-sort inválido: table=${tblIdx}, customer=${custIdx}, plate=${plateIdx}`
    );

    // P0-2: HudView updates overtime counter dynamically across 0 -> 1 -> 3 transitions
    const hudRoot = dom.document.createElement('div');
    const hud = new gameMod.HudView(hudRoot, () => 'walk', () => {}, () => {}, () => {});
    hud.show();
    const baseSnap = {
      timeLeft: 40,
      totalTime: 135,
      dayCoins: 100,
      dayTips: 20,
      dishesServed: 10,
      expectedCustomers: 10,
      combo: 2,
      holding: [],
      tutorialHint: '',
      actionFeedback: '',
      isRush: false,
      selectedGuide: null,
      kitchenItems: [],
      difficultyMode: 'normal',
      shiftEvent: 'none',
      isOvertime: false,
      overtimeDishes: 0,
      maxCarry: 1
    };
    hud.render(baseSnap, 200, 30);
    const overtimeEl = hudRoot.querySelector('#hud-overtime-pill');
    check(Boolean(overtimeEl), 'P0-2 #hud-overtime-pill não encontrado');
    check(overtimeEl.classList.contains('hidden'), 'P0-2 badge deve começar oculta');

    hud.render({ ...baseSnap, isOvertime: true, overtimeDishes: 0 }, 200, 30);
    check(!overtimeEl.classList.contains('hidden'), 'P0-2 badge deve ficar visível na Hora Extra');
    check(
      overtimeEl.textContent === '⭐ Hora Extra!',
      `P0-2 texto inicial esperado '⭐ Hora Extra!', obteve '${overtimeEl.textContent}'`
    );

    hud.render({ ...baseSnap, isOvertime: true, overtimeDishes: 1 }, 220, 30);
    check(
      overtimeEl.textContent === '⭐ Hora Extra (+1)',
      `P0-2 texto não atualizou para (+1): '${overtimeEl.textContent}'`
    );

    hud.render({ ...baseSnap, isOvertime: true, overtimeDishes: 3 }, 260, 30);
    check(
      overtimeEl.textContent === '⭐ Hora Extra (+3)',
      `P0-2 texto não atualizou para (+3): '${overtimeEl.textContent}'`
    );
    hud.hide();

    // P1-1: Extreme mode allows vip_wave (day 4) & critic_inspection (day 6) + critic prestige bonus (+12)
    const extSave = createTestSave({ currentRestaurant: 'diner', difficultyMode: 'extreme' });
    extSave.restaurantDays.diner = 4;
    check(
      gameMod.buildForecast(extSave).shiftEvent === 'vip_wave',
      'P1-1 extreme dia 4 deve disparar vip_wave'
    );
    extSave.restaurantDays.diner = 5;
    check(
      gameMod.buildForecast(extSave).shiftEvent === 'food_festival',
      'P1-1 extreme dia 5 deve disparar food_festival'
    );
    extSave.restaurantDays.diner = 6;
    const criticFc = gameMod.buildForecast(extSave);
    check(
      criticFc.shiftEvent === 'critic_inspection',
      `P1-1 extreme dia 6 deve disparar critic_inspection (obteve ${criticFc.shiftEvent})`
    );
    extSave.restaurantDays.diner = 7;
    check(
      gameMod.buildForecast(extSave).shiftEvent === 'double_rush',
      'P1-1 extreme dia 7 deve disparar double_rush'
    );

    let criticCleanRes = null;
    const sClean = createTestSave({ currentRestaurant: 'diner', difficultyMode: 'extreme' });
    sClean.restaurantDays.diner = 6;
    const eClean = new gameMod.GameEngine(sClean, gameMod.buildForecast(sClean), () => {}, (r) => {
      criticCleanRes = r;
    });
    eClean.dishesServed = 4;
    eClean.burntCount = 0;
    eClean.timeElapsed = 135;
    eClean.finishDay();

    let criticBurntRes = null;
    const sBurnt = createTestSave({ currentRestaurant: 'diner', difficultyMode: 'extreme' });
    sBurnt.restaurantDays.diner = 6;
    const eBurnt = new gameMod.GameEngine(sBurnt, gameMod.buildForecast(sBurnt), () => {}, (r) => {
      criticBurntRes = r;
    });
    eBurnt.dishesServed = 4;
    eBurnt.burntCount = 1;
    eBurnt.timeElapsed = 135;
    eBurnt.finishDay();

    check(
      criticCleanRes.repEarned - criticBurntRes.repEarned >= 12,
      `P1-1 critic_inspection sem queimados deve render +12 prestígio (limpo=${criticCleanRes.repEarned}, queimado=${criticBurntRes.repEarned})`
    );

    // P1-6: Sanitize corrupted/injection payloads in chef, staff uniformColor, helperIngredient & decorations
    const SAVE_KEY = 'bistro_dos_bichos_save_v1';
    dom.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: 2,
        helperIngredient: 'not_a_real_item;alert(1)',
        staff: { waiter: { hired: true, level: 2, uniformColor: '" onclick="alert(1)' } },
        chef: {
          skin: 12345,
          hairStyle: 'injected_hair',
          hairColor: 'red;background:url(x)',
          eyeStyle: null,
          hat: '<script>',
          outfit: 'unknown_outfit',
          outfitColor: 'expression(evil)',
          pattern: 99,
          accessory: 'bad_acc',
          celebration: 'bad_cel'
        },
        decorations: {
          floor: 'bad_floor',
          wall: 'bad_wall',
          table: 'bad_table',
          cornerItems: ['corner_lamps', 'injected_deco']
        }
      })
    );
    const sanitized = gameMod.loadSave();
    check(/^#[0-9a-fA-F]{6}$/.test(sanitized.chef.skin), 'P1-6 chef.skin sanitizado');
    check(/^#[0-9a-fA-F]{6}$/.test(sanitized.chef.hairColor), 'P1-6 chef.hairColor sanitizado');
    check(/^#[0-9a-fA-F]{6}$/.test(sanitized.chef.outfitColor), 'P1-6 chef.outfitColor sanitizado');
    check(/^#[0-9a-fA-F]{6}$/.test(sanitized.staff.waiter.uniformColor), 'P1-6 uniformColor sanitizado');
    check(sanitized.helperIngredient === 'raw_tomato', 'P1-6 helperIngredient inválido revertido');
    check(sanitized.chef.hat === 'straw', 'P1-6 chef.hat inválido revertido');
    check(sanitized.decorations.floor === 'floor_default', 'P1-6 decorations.floor sanitizado');
    check(
      sanitized.decorations.cornerItems.length === 1 &&
        sanitized.decorations.cornerItems[0] === 'corner_lamps',
      'P1-6 cornerItems inválidos removidos'
    );
    // Ensure drawChef renders sanitized appearance cleanly
    gameMod.drawChef(yCanvas.getContext('2d'), 100, 100, {
      appearance: sanitized.chef,
      pose: 'idle',
      time: 0.5
    });

    // P2-1: LightingSystem low-quality draws minimal flame halos when stove active + single collectDynamicLights/frame
    const lCanvas = dom.createCanvas(960, 540);
    const lCtx = lCanvas.getContext('2d');
    const ls = new gameMod.LightingSystem();
    const lSave = createTestSave({ currentRestaurant: 'steakhouse', graphicsQuality: 'low' });
    const lEngine = new gameMod.GameEngine(lSave, gameMod.buildForecast(lSave), () => {}, () => {});
    ls.setQuality('low');
    lCtx.resetTelemetry();
    ls.renderLightingAndAtmosphere(lCtx, lEngine);
    const idleCalls = lCtx.drawCalls;
    const cookSt = lEngine.stations.find((s) => s.bp.type === 'cooking');
    cookSt.burners[0].state = 'cooking';
    lCtx.resetTelemetry();
    ls.renderLightingAndAtmosphere(lCtx, lEngine);
    check(
      lCtx.drawCalls > idleCalls,
      `P2-1 modo 'low' deve desenhar halo simples na chama ativa (idle=${idleCalls}, ativo=${lCtx.drawCalls})`
    );

    ls.setQuality('high');
    let collectCalls = 0;
    const origCollect = ls.collectDynamicLights.bind(ls);
    ls.collectDynamicLights = (...args) => {
      collectCalls++;
      return origCollect(...args);
    };
    ls.renderFloorReflections(lCtx, lEngine);
    ls.renderLightingAndAtmosphere(lCtx, lEngine);
    check(
      collectCalls === 1,
      `P2-1 collectDynamicLights deve rodar apenas 1 vez por frame (rodou ${collectCalls}x)`
    );

    // P2-2: Chef & Staff initial positions never collide with any station across all 8 restaurants
    for (const restId of EXPECTED_RESTAURANTS) {
      const sStaff = createTestSave({ currentRestaurant: restId });
      for (const role of ['waiter', 'helper', 'dishwasher', 'host', 'subchef']) {
        sStaff.staff[role].hired = true;
      }
      const eStaff = new gameMod.GameEngine(sStaff, gameMod.buildForecast(sStaff), () => {}, () => {});
      const actors = [
        { name: 'chef', x: eStaff.chefX, y: eStaff.chefY },
        ...eStaff.staffEntities.map((s) => ({ name: s.role, x: s.x, y: s.y }))
      ];
      for (const actor of actors) {
        for (const st of eStaff.stations) {
          const inside =
            actor.x > st.bp.x + 2 &&
            actor.x < st.bp.x + st.bp.w - 2 &&
            actor.y > st.bp.y + 2 &&
            actor.y < st.bp.y + st.bp.h - 2;
          check(
            !inside,
            `P2-2 ${restId}: ${actor.name} (${actor.x},${actor.y}) spawnou dentro de ${st.bp.id}`
          );
        }
      }
    }

    // P2-3: Emissive helper identifies neon/cyber appearances
    check(
      gameMod.isEmissiveChefAppearance({ ...sanitized.chef, outfit: 'cyber_holo' }) === true &&
        gameMod.isEmissiveChefAppearance({ ...sanitized.chef, outfit: 'sushi_neon' }) === true &&
        gameMod.isEmissiveChefAppearance({ ...sanitized.chef, hat: 'cyber_visor' }) === true &&
        gameMod.isEmissiveChefAppearance({ ...sanitized.chef, accessory: 'holo_wings' }) === true &&
        gameMod.isEmissiveChefAppearance(sanitized.chef) === false,
      'P2-3 isEmissiveChefAppearance falhou na detecção de skins emissivas'
    );

    // P2-4: RecipeGuide matcha tea uses 'Preparar Infusão'
    const matchaPlan = gameMod.resolveRecipePlan('dish_matcha_tea', []);
    check(
      matchaPlan.steps.some((s) => s.text.includes('Preparar Infusão')),
      `P2-4 RecipeGuide de dish_matcha_tea deve usar 'Preparar Infusão' (obteve: ${matchaPlan.steps.map((s) => s.text).join(' | ')})`
    );

    // P2-5: Early abort with 1 dish in extreme does NOT grant extremeDaysCompleted
    const sAbort = createTestSave({ currentRestaurant: 'diner', difficultyMode: 'extreme' });
    const eAbort = new gameMod.GameEngine(sAbort, gameMod.buildForecast(sAbort), () => {}, () => {});
    eAbort.dishesServed = 1;
    eAbort.timeElapsed = 25;
    eAbort.finishDay();
    check(
      (sAbort.extremeDaysCompleted || 0) === 0,
      `P2-5 abort antecipado com 1 prato não deve incrementar extremeDaysCompleted (obteve ${sAbort.extremeDaysCompleted})`
    );

    const sLegit = createTestSave({ currentRestaurant: 'diner', difficultyMode: 'extreme' });
    const eLegit = new gameMod.GameEngine(sLegit, gameMod.buildForecast(sLegit), () => {}, () => {});
    eLegit.dishesServed = 2;
    eLegit.timeElapsed = 135;
    eLegit.finishDay();
    check(
      sLegit.extremeDaysCompleted === 1,
      `P2-5 turno completo em extreme deve incrementar extremeDaysCompleted para 1 (obteve ${sLegit.extremeDaysCompleted})`
    );

    return 'P0-1 Y-sort, P0-2 HUD (+N), P1-1 Extreme/Crítico, P1-6 Save Sanitization, P2-1..P2-5 OK';
  }
);

/* =========================================================================
 * BLOCO 7 · FIDELIDADE GRÁFICA, 8 MAPAS, CACHE & ORÇAMENTO 60 FPS
 * ========================================================================= */

function isValidCssColorString(val) {
  if (typeof val !== 'string') return false;
  const s = val.trim();
  if (!s || s.includes('NaN') || s.includes('undefined')) return false;
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s)) {
    return true;
  }
  const num = '(?:0?\\.\\d+|\\d+(?:\\.\\d+)?)';
  const rgbaRe = new RegExp(
    `^rgba?\\(\\s*${num}\\s*,\\s*${num}\\s*,\\s*${num}(?:\\s*,\\s*${num})?\\s*\\)$`
  );
  if (rgbaRe.test(s)) return true;
  const hslaRe = new RegExp(
    `^hsla?\\(\\s*${num}(?:deg)?\\s*,\\s*${num}%\\s*,\\s*${num}%(?:\\s*,\\s*${num})?\\s*\\)$`
  );
  return hslaRe.test(s);
}

await runSection(
  '7A',
  'Integridade Visual dos 8 Mapas, MAP_VISUALS & Combinações de Decoração (8×7×7×5)',
  async () => {
    // 1) Self-check additive MockCanvasRenderingContext2D telemetry & array radii NaN guard
    const probeCv = dom.createCanvas(64, 64);
    const probeCtx = probeCv.getContext('2d');
    probeCtx.resetTelemetry();
    probeCtx.createLinearGradient(0, 0, 10, 10);
    probeCtx.createRadialGradient(5, 5, 1, 5, 5, 10);
    probeCtx.createConicGradient(0, 5, 5);
    probeCtx.drawImage(probeCv, 0, 0);
    probeCtx.roundRect(2, 2, 20, 12, [6, 6, 3, 3]);
    check(probeCtx.gradientCalls === 3, `probe gradientCalls esperado 3, obteve ${probeCtx.gradientCalls}`);
    check(probeCtx.imageDrawCalls === 1, `probe imageDrawCalls esperado 1, obteve ${probeCtx.imageDrawCalls}`);
    check(probeCtx.nanArgCount === 0, 'probe roundRect com array válido não deve acusar NaN');
    probeCtx.roundRect(2, 2, 20, 12, [6, Number.NaN, 3, 3]);
    check(probeCtx.nanArgCount === 1, 'probe roundRect com NaN em array de raios deve incrementar nanArgCount');
    probeCtx.resetTelemetry();
    MockCanvasRenderingContext2D.resetGlobalTelemetry();
    check(
      probeCtx.gradientCalls === 0 &&
        probeCtx.imageDrawCalls === 0 &&
        probeCtx.nanArgCount === 0,
      'probe resetTelemetry() deve zerar contadores'
    );

    // 2) Validate all 8 restaurant palettes
    const paletteFields = [
      'floorDining',
      'floorDiningAlt',
      'floorKitchen',
      'floorKitchenAlt',
      'wallTop',
      'awningA',
      'awningB',
      'accent',
      'counterWood',
      'counterTop'
    ];
    for (const restId of EXPECTED_RESTAURANTS) {
      const pal = gameMod.RESTAURANTS[restId]?.palette;
      check(Boolean(pal), `Paleta ausente em RESTAURANTS.${restId}`);
      for (const f of paletteFields) {
        check(
          isValidCssColorString(pal[f]),
          `Cor inválida em RESTAURANTS.${restId}.palette.${f}: '${String(pal[f])}'`
        );
      }
    }

    // 3) Conditional deep validation of src/data/mapVisuals.ts (parallel-safe guard)
    const mapVisualsDiskPath = path.join(PROJECT_ROOT, 'src', 'data', 'mapVisuals.ts');
    let mapVisuals = gameMod.MAP_VISUALS;
    if (!mapVisuals && fs.existsSync(mapVisualsDiskPath)) {
      const dynMapMod = await importSrc('src/data/mapVisuals.ts');
      mapVisuals = dynMapMod.MAP_VISUALS;
      gameMod.MAP_VISUALS = mapVisuals;
    }

    let mapVisualsStatus = 'aguardando Frente A (guarda condicional ativa)';
    if (mapVisuals) {
      const allowedFloors = new Set([
        'herringbone_oak',
        'retro_bistro',
        'terracotta',
        'rose_parquet',
        'coastal_deck',
        'obsidian_hinoki',
        'smoked_oak',
        'versailles_marble'
      ]);
      const allowedWindows = new Set([
        'arched_garden',
        'retro_diner',
        'trattoria_arch',
        'patisserie_arch',
        'tropical_ocean',
        'shoji_twilight',
        'hearth_iron',
        'french_salon'
      ]);
      const allowedFoliage = new Set([
        'cafe_ivy',
        'diner_herbs',
        'trattoria_basil',
        'bakery_blossom',
        'tropical_palm',
        'izakaya_bamboo',
        'steak_rosemary',
        'michelin_gold'
      ]);
      const allowedArtworks = new Set([
        'latte',
        'burger',
        'pizza',
        'cupcake',
        'wave',
        'koi',
        'steak',
        'crest'
      ]);
      const allowedCenterpieces = new Set([
        'flowers',
        'condiments',
        'candle',
        'none',
        'lantern'
      ]);
      const colorProps = [
        'kitchenTileA',
        'kitchenTileB',
        'kitchenGrout',
        'frameWoodDark',
        'frameWoodMid',
        'frameWoodLight',
        'wainscotWood',
        'wainscotRail',
        'foliageAccent',
        'tableRimColor',
        'tableTopColor',
        'tableChairWood',
        'tableCushionColor',
        'shadowTint'
      ];

      let sconceTotal = 0;
      for (const restId of EXPECTED_RESTAURANTS) {
        const prof = mapVisuals[restId];
        check(Boolean(prof), `MAP_VISUALS.${restId} ausente`);
        check(prof.id === restId, `MAP_VISUALS.${restId}.id esperado '${restId}', obteve '${prof.id}'`);
        check(allowedFloors.has(prof.floorStyle), `MAP_VISUALS.${restId}.floorStyle inválido: '${prof.floorStyle}'`);
        check(allowedWindows.has(prof.windowStyle), `MAP_VISUALS.${restId}.windowStyle inválido: '${prof.windowStyle}'`);
        check(allowedFoliage.has(prof.foliageTheme), `MAP_VISUALS.${restId}.foliageTheme inválido: '${prof.foliageTheme}'`);
        check(allowedArtworks.has(prof.artworkTheme), `MAP_VISUALS.${restId}.artworkTheme inválido: '${prof.artworkTheme}'`);
        check(
          allowedCenterpieces.has(prof.tableCenterpiece),
          `MAP_VISUALS.${restId}.tableCenterpiece inválido: '${prof.tableCenterpiece}'`
        );

        for (const cp of colorProps) {
          check(
            isValidCssColorString(prof[cp]),
            `MAP_VISUALS.${restId}.${cp} cor inválida: '${String(prof[cp])}'`
          );
        }

        check(
          Array.isArray(prof.jarColors) && prof.jarColors.length === 3,
          `MAP_VISUALS.${restId}.jarColors deve ter 3 cores`
        );
        for (let j = 0; j < 3; j++) {
          check(
            isValidCssColorString(prof.jarColors[j]),
            `MAP_VISUALS.${restId}.jarColors[${j}] cor inválida: '${String(prof.jarColors[j])}'`
          );
        }

        check(
          Array.isArray(prof.sunbeamRgb) && prof.sunbeamRgb.length === 3,
          `MAP_VISUALS.${restId}.sunbeamRgb deve ter 3 canais RGB`
        );
        for (let ch = 0; ch < 3; ch++) {
          const cVal = prof.sunbeamRgb[ch];
          checkFinite(cVal, `MAP_VISUALS.${restId}.sunbeamRgb[${ch}]`);
          check(cVal >= 0 && cVal <= 255, `MAP_VISUALS.${restId}.sunbeamRgb[${ch}] fora de [0,255]: ${cVal}`);
        }

        checkFinite(prof.sunbeamStrength, `MAP_VISUALS.${restId}.sunbeamStrength`);
        check(
          prof.sunbeamStrength >= 0 && prof.sunbeamStrength <= 1,
          `MAP_VISUALS.${restId}.sunbeamStrength fora de [0,1]: ${prof.sunbeamStrength}`
        );
        checkFinite(prof.goboStrength, `MAP_VISUALS.${restId}.goboStrength`);
        check(
          prof.goboStrength >= 0 && prof.goboStrength <= 1,
          `MAP_VISUALS.${restId}.goboStrength fora de [0,1]: ${prof.goboStrength}`
        );
        checkFinite(prof.ambientWarmLift, `MAP_VISUALS.${restId}.ambientWarmLift`);

        check(
          Array.isArray(prof.sconces) && prof.sconces.length >= 1,
          `MAP_VISUALS.${restId}.sconces deve conter >=1 arandela`
        );
        for (let si = 0; si < prof.sconces.length; si++) {
          const sc = prof.sconces[si];
          sconceTotal++;
          checkFinite(sc.x, `MAP_VISUALS.${restId}.sconces[${si}].x`);
          checkFinite(sc.y, `MAP_VISUALS.${restId}.sconces[${si}].y`);
          check(
            sc.x >= 24 && sc.x <= 936 && sc.y >= 40 && sc.y <= 88,
            `MAP_VISUALS.${restId}.sconces[${si}] (${sc.x}, ${sc.y}) fora da parede superior [24..936]×[40..88]`
          );
          for (const chKey of ['r', 'g', 'b']) {
            checkFinite(sc[chKey], `MAP_VISUALS.${restId}.sconces[${si}].${chKey}`);
            check(
              sc[chKey] >= 0 && sc[chKey] <= 255,
              `MAP_VISUALS.${restId}.sconces[${si}].${chKey} fora de [0,255]: ${sc[chKey]}`
            );
          }
          checkFinite(sc.radius, `MAP_VISUALS.${restId}.sconces[${si}].radius`);
          check(sc.radius > 0, `MAP_VISUALS.${restId}.sconces[${si}].radius deve ser > 0`);
          checkFinite(sc.intensity, `MAP_VISUALS.${restId}.sconces[${si}].intensity`);
          check(
            sc.intensity >= 0 && sc.intensity <= 2,
            `MAP_VISUALS.${restId}.sconces[${si}].intensity fora de [0,2]: ${sc.intensity}`
          );

          if (!sc.skipWhenCornerLamps) {
            const distLampL = Math.hypot(sc.x - 145, sc.y - 78);
            const distLampR = Math.hypot(sc.x - 315, sc.y - 78);
            check(
              distLampL >= 15 && distLampR >= 15,
              `MAP_VISUALS.${restId}.sconces[${si}] (${sc.x}, ${sc.y}) colide com corner_lamps (145,78 / 315,78) sem skipWhenCornerLamps`
            );
          }
        }
      }
      mapVisualsStatus = `MAP_VISUALS 8/8 OK (${sconceTotal} arandelas)`;
    }

    // 4) Exhaustive RoomRenderer smoke across 8 restaurants × 7 floors × 7 walls × 5 tables = 1960 combos
    check(Boolean(gameMod.RoomRenderer), 'RoomRenderer não exportado em src/art/roomRenderer.ts');
    const floorIds = gameMod.DECORATIONS.filter((d) => d.category === 'floor').map((d) => d.id);
    const wallIds = gameMod.DECORATIONS.filter((d) => d.category === 'wall').map((d) => d.id);
    const tableIds = gameMod.DECORATIONS.filter((d) => d.category === 'table').map((d) => d.id);
    const allCornerIds = gameMod.DECORATIONS.filter((d) => d.category === 'corner').map((d) => d.id);

    check(floorIds.length === 7, `Esperava 7 pisos em DECORATIONS, obteve ${floorIds.length}`);
    check(wallIds.length === 7, `Esperava 7 paredes em DECORATIONS, obteve ${wallIds.length}`);
    check(tableIds.length === 5, `Esperava 5 mesas em DECORATIONS, obteve ${tableIds.length}`);

    const rCanvas = dom.createCanvas(960, 540);
    const rCtx = rCanvas.getContext('2d');
    const roomRenderer = new gameMod.RoomRenderer();
    MockCanvasRenderingContext2D.resetGlobalTelemetry();

    let combosRendered = 0;
    for (const restId of EXPECTED_RESTAURANTS) {
      const rest = gameMod.RESTAURANTS[restId];
      const dirtySet = new Set([rest.tables[0].id]);
      for (const floorId of floorIds) {
        for (const wallId of wallIds) {
          // Exercise all 5 table styles while baking each (rest, floor, wall) room configuration
          for (let ti = 0; ti < tableIds.length; ti++) {
            const tableId = tableIds[ti];
            const cornerItems =
              ti === 0 ? allCornerIds : ti === 1 ? [] : ['corner_lamps', 'corner_plant'];
            const isFestival = ti === 2;
            const deco = { floor: floorId, wall: wallId, table: tableId, cornerItems };
            rCtx.resetTelemetry();
            roomRenderer.drawRoomBackground(rCtx, rest, deco, isFestival, 0.85 + ti * 0.4);
            roomRenderer.drawTables(rCtx, rest, deco, dirtySet);

            if (rCtx.stackDepth !== 0 || rCtx.nanArgCount !== 0) {
              check(
                false,
                `RoomRenderer falhou em ${restId}/${floorId}/${wallId}/${tableId}: stack=${rCtx.stackDepth}, nan=${rCtx.nanSamples.join('; ')}`
              );
            }
            combosRendered++;
          }
        }
      }
      check(
        MockCanvasRenderingContext2D.globalNanArgCount === 0,
        `RoomRenderer offscreen NaN em ${restId}: ${MockCanvasRenderingContext2D.globalNanSamples.join('; ')}`
      );
    }

    // 5) Geometric & solar-alignment regression guards (Fase 4 consolidation)
    const roomSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'art', 'roomRenderer.ts'), 'utf8');
    const lightSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'engine', 'lightingSystem.ts'), 'utf8');
    check(
      /const fx = 18;[\s\S]{0,60}const fw = 442;/.test(roomSrc),
      'bakeDiningFloor deve estender fw=442 (18..460) para eliminar vão escuro na passagem da porta'
    );
    check(
      /ctx\.moveTo\(x \+ curW, lobeBaseY\);[\s\S]{0,120}ctx\.ellipse\(/.test(roomSrc),
      'Contorno da bainha do toldo deve usar moveTo antes de cada lobo para evitar linha horizontal'
    );
    check(
      lightSrc.includes('ctx.rect(18, 84, 924, 434)'),
      'LightingSystem.renderFloorReflections deve usar clip unificado cobrindo o vão da porta (18..942)'
    );
    const skewMatches = lightSrc.match(/const skew = lerp\((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),\s*timeRatio\)/g) || [];
    check(
      skewMatches.length >= 2,
      `LightingSystem deve declarar skew solar no gobo e god-rays (encontrados: ${skewMatches.length})`
    );
    for (const sm of skewMatches) {
      const m = sm.match(/lerp\((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)/);
      const startSkew = Number(m[1]);
      const endSkew = Number(m[2]);
      check(
        startSkew > 0 && endSkew < 0,
        `skew solar invertido (${sm}): deve começar positivo (manhã baixo-direita) e terminar negativo como shiftX`
      );
    }
    if (mapVisuals?.michelin) {
      check(
        mapVisuals.michelin.goboStrength <= 0.55 && mapVisuals.michelin.sunbeamStrength <= 0.65,
        `MAP_VISUALS.michelin excessivamente estourado (gobo=${mapVisuals.michelin.goboStrength}, sunbeam=${mapVisuals.michelin.sunbeamStrength})`
      );
    }

    return `${mapVisualsStatus} | ${combosRendered} combinações RoomRenderer (8×7×7×5) + guardas geométricas/solares OK`;
  }
);

await runSection(
  '7B',
  'Estações 2.5D (8 Mapas × Níveis 1..3 × Especializações × Estados Ativos & Alinhamento de Bocas)',
  () => {
    const sCanvas = dom.createCanvas(960, 540);
    const sCtx = sCanvas.getContext('2d');
    MockCanvasRenderingContext2D.resetGlobalTelemetry();

    const prepSpecs = ['none', 'fast_cut', 'prep_assist'];
    const buildEqProfilesForRest = (restId) => {
      const validCookingSpecs = gameMod.COOKING_SPECS.filter((sp) =>
        sp.forRestaurants.includes(restId)
      ).map((sp) => sp.id);
      const lv3Specs = ['none', ...validCookingSpecs];
      return [
        {
          cookingLevel: 1,
          cookingSpec: 'none',
          prepLevel: 1,
          prepSpec: 'none',
          warmingLevel: 1,
          sinkLevel: 1,
          fridgeLevel: 1
        },
        {
          cookingLevel: 2,
          cookingSpec: 'none',
          prepLevel: 2,
          prepSpec: 'none',
          warmingLevel: 2,
          sinkLevel: 2,
          fridgeLevel: 2
        },
        ...lv3Specs.map((cSpec, idx) => ({
          cookingLevel: 3,
          cookingSpec: cSpec,
          prepLevel: 3,
          prepSpec: prepSpecs[idx % prepSpecs.length],
          warmingLevel: 3,
          sinkLevel: ((idx % 3) + 1),
          fridgeLevel: 3
        }))
      ];
    };

    const expectedStoveStyles = [
      'pizza_single',
      'pizza_double',
      'espresso',
      'griddle',
      'precision',
      'four_burner',
      'red_two',
      'vintage_one',
      'sushi_wok',
      'steak_hearth',
      'michelin_induction'
    ];
    const seenStoveStyles = new Set();
    let stationDraws = 0;

    for (const restId of EXPECTED_RESTAURANTS) {
      const rest = gameMod.RESTAURANTS[restId];
      const sampleRaw = rest.pantryItems[0].itemId;
      const sampleDish = rest.recipes[0];
      const sampleDishAlt = rest.recipes[1] || sampleDish;

      const eqProfiles = buildEqProfilesForRest(restId);
      for (let pi = 0; pi < eqProfiles.length; pi++) {
        const eq = eqProfiles[pi];
        const save = createTestSave({ currentRestaurant: restId });
        save.equipment[restId] = { ...eq };
        const engine = new gameMod.GameEngine(save, gameMod.buildForecast(save), () => {}, () => {});

        const style = gameMod.getStoveStyle(restId, eq);
        seenStoveStyles.add(style);

        const cookSt = engine.stations.find((s) => s.bp.type === 'cooking');
        check(Boolean(cookSt && cookSt.burners), `${restId}: estação de cozimento ausente`);

        // Validate getBurnerPosition bounds & pairwise separation for the real runtime burner count
        const actualCount = cookSt.burners.length;
        const coords = [];
        for (let bi = 0; bi < actualCount; bi++) {
          const pos = gameMod.getBurnerPosition(cookSt.bp, actualCount, bi, restId, eq);
          checkFinite(pos.x, `${restId}/${style}/c${actualCount}[${bi}].x`);
          checkFinite(pos.y, `${restId}/${style}/c${actualCount}[${bi}].y`);
          check(
            pos.x > cookSt.bp.x + 2 &&
              pos.x < cookSt.bp.x + cookSt.bp.w - 2 &&
              pos.y > cookSt.bp.y + 2 &&
              pos.y < cookSt.bp.y + cookSt.bp.h - 2,
            `getBurnerPosition fora dos limites de ${cookSt.bp.id} (${restId}/${style}, n=${actualCount}, idx=${bi}): (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`
          );
          for (const prev of coords) {
            const sep = Math.hypot(pos.x - prev.x, pos.y - prev.y);
            check(
              sep >= 10,
              `Bocas colapsadas em ${restId}/${style} (n=${actualCount}): sep=${sep.toFixed(1)}px`
            );
          }
          coords.push(pos);
        }

        // Pass 1: Render all stations in clean idle state
        for (const st of engine.stations) {
          sCtx.resetTelemetry();
          gameMod.drawStation(sCtx, st, restId, eq, 0.5, false, {
            isQueued: false,
            targetBurnerIdx: null,
            warmingCap: engine.getWarmingCapacity()
          });
          check(
            sCtx.stackDepth === 0 && sCtx.nanArgCount === 0,
            `drawStation idle falhou (${restId}/${st.bp.id}/p${pi}): stack=${sCtx.stackDepth}, nan=${sCtx.nanSamples.join('; ')}`
          );
          stationDraws++;
        }

        // Pass 2: Populate active states across every station type
        const burnerStates = ['idle', 'cooking', 'ready', 'burning'];
        for (const st of engine.stations) {
          st.highlightTimer = pi % 2 === 0 ? 0.35 : 0;
          st.actionHint = 'Interagir';

          if (st.bp.type === 'cooking' && st.burners) {
            for (let b = 0; b < st.burners.length; b++) {
              const stName = burnerStates[(b + pi) % burnerStates.length];
              const slot = st.burners[b];
              slot.state = stName;
              slot.inputItem = stName === 'idle' ? null : sampleRaw;
              slot.outputItem =
                stName === 'idle' ? null : stName === 'burning' ? 'burnt_food' : sampleDish;
              slot.progress = stName === 'cooking' ? 0.62 : stName !== 'idle' ? 1 : 0;
              slot.burnProgress = stName === 'ready' ? (b % 2 === 0 ? 0.25 : 0.84) : stName === 'burning' ? 1 : 0;
            }
            // Exercise all 4 states explicitly even on 1-burner Lv1 stoves!
            for (const forcedState of burnerStates) {
              st.burners[0].state = forcedState;
              st.burners[0].inputItem = forcedState === 'idle' ? null : sampleRaw;
              st.burners[0].outputItem =
                forcedState === 'idle'
                  ? null
                  : forcedState === 'burning'
                    ? 'burnt_food'
                    : sampleDish;
              st.burners[0].progress = forcedState === 'cooking' ? 0.55 : forcedState !== 'idle' ? 1 : 0;
              st.burners[0].burnProgress =
                forcedState === 'ready' ? 0.82 : forcedState === 'burning' ? 1 : 0;

              sCtx.resetTelemetry();
              gameMod.drawStation(sCtx, st, restId, eq, 1.35, forcedState === 'ready', {
                isQueued: forcedState === 'cooking',
                targetBurnerIdx: 0
              });
              check(
                sCtx.stackDepth === 0 && sCtx.nanArgCount === 0,
                `drawStation cooking (${forcedState}) falhou em ${restId}/${style}`
              );
              stationDraws++;
            }
          } else if (st.bp.type === 'prep' && st.prepSlots) {
            const prepStates = ['idle', 'prepping', 'done'];
            for (const pState of prepStates) {
              for (let k = 0; k < st.prepSlots.length; k++) {
                const sl = st.prepSlots[k];
                const cur = prepStates[(k + prepStates.indexOf(pState)) % prepStates.length];
                sl.state = cur;
                sl.inputItem = cur === 'idle' ? null : sampleRaw;
                sl.outputItem = cur === 'done' ? sampleDish : null;
                sl.progress = cur === 'prepping' ? 0.58 : cur === 'done' ? 1 : 0;
              }
              sCtx.resetTelemetry();
              gameMod.drawStation(sCtx, st, restId, eq, 0.08, pState === 'done', {
                isQueued: pState === 'prepping'
              });
              check(
                sCtx.stackDepth === 0 && sCtx.nanArgCount === 0,
                `drawStation prep (${pState}) falhou em ${restId}/Lv${eq.prepLevel}/${eq.prepSpec}`
              );
              stationDraws++;
            }
          } else if (st.bp.type === 'assembly') {
            st.assemblyItems = [sampleRaw, sampleDish, sampleDishAlt];
            st.actionHint = 'Montar Prato';
            sCtx.resetTelemetry();
            gameMod.drawStation(sCtx, st, restId, eq, 1.1, true, {});
            check(sCtx.stackDepth === 0 && sCtx.nanArgCount === 0, `drawStation assembly falhou em ${restId}`);
            stationDraws++;
          } else if (st.bp.type === 'warming') {
            const cap = engine.getWarmingCapacity();
            st.warmingItems = Array.from({ length: cap }, (_, idx) =>
              idx % 2 === 0 ? sampleDish : sampleDishAlt
            );
            sCtx.resetTelemetry();
            gameMod.drawStation(sCtx, st, restId, eq, 1.6, pi % 2 === 0, { warmingCap: cap });
            check(sCtx.stackDepth === 0 && sCtx.nanArgCount === 0, `drawStation warming falhou em ${restId}`);
            stationDraws++;
          } else if (st.bp.type === 'sink') {
            for (const [dCount, wProg] of [
              [1, 0.35],
              [4, 0.78]
            ]) {
              st.dirtyCount = dCount;
              st.washProgress = wProg;
              sCtx.resetTelemetry();
              gameMod.drawStation(sCtx, st, restId, eq, 2.1, dCount === 4, {});
              check(sCtx.stackDepth === 0 && sCtx.nanArgCount === 0, `drawStation sink falhou em ${restId}`);
              stationDraws++;
            }
          } else if (st.bp.type === 'plate_stack') {
            for (let plates = 0; plates <= 5; plates++) {
              st.cleanPlates = plates;
              sCtx.resetTelemetry();
              gameMod.drawStation(sCtx, st, restId, eq, 0.9, plates === 0, {});
              check(
                sCtx.stackDepth === 0 && sCtx.nanArgCount === 0,
                `drawStation plate_stack (plates=${plates}) falhou em ${restId}`
              );
              stationDraws++;
            }
          } else {
            sCtx.resetTelemetry();
            gameMod.drawStation(sCtx, st, restId, eq, 1.0, true, { isQueued: true });
            check(
              sCtx.stackDepth === 0 && sCtx.nanArgCount === 0,
              `drawStation ${st.bp.type} falhou em ${restId}`
            );
            stationDraws++;
          }
        }
      }
    }

    for (const reqStyle of expectedStoveStyles) {
      check(seenStoveStyles.has(reqStyle), `StoveStyle '${reqStyle}' não foi coberto no teste 7B`);
    }
    check(
      MockCanvasRenderingContext2D.globalNanArgCount === 0,
      `NaN em canvas offscreen durante 7B: ${MockCanvasRenderingContext2D.globalNanSamples.join('; ')}`
    );

    return `${stationDraws} renders de estações | ${seenStoveStyles.size}/11 StoveStyles | cleanPlates 0..5 + bocas alinhadas OK`;
  }
);

await runSection(
  '7C',
  'Orçamento de Performance Steady-State (Zero Gradient Leak por Frame & Cache Hit em High)',
  () =>
    withDeterministicRandom(20261126, () => {
      const heroMaps = ['cafe', 'sushi_bar', 'steakhouse', 'michelin'];
      const perfReport = [];

      for (const restId of EXPECTED_RESTAURANTS) {
        const pCanvas = dom.createCanvas(960, 540);
        const ctx = pCanvas.getContext('2d');
        const renderer = new gameMod.GameRenderer(pCanvas);
        renderer.resize();
        renderer.setQuality('high');
        check(renderer.getQuality() === 'high', `${restId}: qualidade do GameRenderer deve ser 'high'`);

        const save = createTestSave({
          currentRestaurant: restId,
          graphicsQuality: 'high',
          accessories: ['smart_bell', 'magnetic_tray', 'turbo_skates'],
          decorations: {
            floor: 'floor_default',
            wall: 'wall_default',
            table: 'table_default',
            cornerItems: ['corner_plant', 'corner_fireplace']
          }
        });
        save.staff.waiter = { hired: true, level: 2, uniformColor: '#2A9D8F' };
        save.staff.subchef = { hired: true, level: 2, uniformColor: '#F59E0B' };
        save.equipment[restId].warmingLevel = 2;

        const engine = new gameMod.GameEngine(save, gameMod.buildForecast(save), () => {}, () => {});
        engine.timeElapsed = 42;
        engine.simTime = 3.0;
        engine.combo = 3;
        engine.comboTimer = 14;
        engine.holding = [engine.rest.recipes[0]];

        const cookSt = engine.stations.find((s) => s.bp.type === 'cooking');
        if (cookSt?.burners?.[0]) {
          cookSt.burners[0].state = 'cooking';
          cookSt.burners[0].inputItem = engine.rest.pantryItems[0].itemId;
          cookSt.burners[0].outputItem = engine.rest.recipes[0];
          cookSt.burners[0].progress = 0.5;
        }
        const prepSt = engine.stations.find((s) => s.bp.type === 'prep');
        if (prepSt?.prepSlots?.[0]) {
          prepSt.prepSlots[0].state = 'prepping';
          prepSt.prepSlots[0].inputItem = engine.rest.pantryItems[0].itemId;
          prepSt.prepSlots[0].progress = 0.45;
        }
        const warmSt = engine.stations.find((s) => s.bp.type === 'warming');
        if (warmSt?.warmingItems) {
          warmSt.warmingItems.push(engine.rest.recipes[0]);
        }
        const sinkSt = engine.stations.find((s) => s.bp.type === 'sink');
        if (sinkSt) {
          sinkSt.dirtyCount = 2;
          sinkSt.washProgress = 0.5;
        }

        const tb0 = engine.rest.tables[0];
        const tb1 = engine.rest.tables[1];
        const tb2 = engine.rest.tables[2];
        engine.dirtyTables.add(tb2.id);
        engine.customers = [
          {
            id: 301,
            animalId: 'cat_orange',
            name: 'Mingau',
            tableId: tb0.id,
            x: tb0.x - 40,
            y: tb0.y + 4,
            targetX: tb0.x - 40,
            targetY: tb0.y + 4,
            state: 'waiting',
            order: engine.rest.recipes[0],
            secondOrder: engine.rest.recipes[1],
            patience: 28,
            maxPatience: 40,
            eatTimer: 0,
            animPhase: 0.8,
            isRegularSpecial: true,
            isVip: true,
            isOvertimeBonus: true,
            speechTimer: 0
          },
          {
            id: 302,
            animalId: 'bunny',
            name: 'Pipoca',
            tableId: tb1.id,
            x: tb1.x - 40,
            y: tb1.y + 4,
            targetX: tb1.x - 40,
            targetY: tb1.y + 4,
            state: 'eating',
            order: engine.rest.recipes[1] || engine.rest.recipes[0],
            patience: 35,
            maxPatience: 40,
            eatTimer: 1.8,
            animPhase: 0.4,
            isRegularSpecial: false,
            speechText: 'Que capricho! ♥',
            speechTimer: 1.2
          }
        ];
        engine.selectedGuideCustomerId = 301;
        engine.floatingTexts.push({
          x: tb1.x,
          y: tb1.y - 24,
          text: '+32',
          color: '#FACC15',
          life: 0.2,
          maxLife: 1.0
        });

        // Frame 1 (warmup): populate RoomRenderer, tableCache, stationCache, plateStampCache & LightingSystem stamps
        renderer.render(engine);
        check(ctx.stackDepth === 0, `${restId} warmup: stackDepth=${ctx.stackDepth}`);
        check(
          ctx.nanArgCount === 0,
          `${restId} warmup NaN: ${ctx.nanSamples.join('; ')}`
        );

        // Frame 2 (steady-state, advancing simTime += 0.016)
        engine.simTime += 0.016;
        ctx.resetTelemetry();
        MockCanvasRenderingContext2D.resetGlobalTelemetry();
        dom.resetCanvasAllocations();

        renderer.render(engine);

        check(
          ctx.gradientCalls === 0,
          `${restId} steady-state vazou ${ctx.gradientCalls} chamadas create*Gradient no canvas principal (esperado 0)!`
        );
        check(
          ctx.stackDepth === 0,
          `${restId} steady-state stackDepth=${ctx.stackDepth} (esperado 0)`
        );
        check(
          ctx.nanArgCount === 0 && MockCanvasRenderingContext2D.globalNanArgCount === 0,
          `${restId} steady-state NaN detectado: ${[...ctx.nanSamples, ...MockCanvasRenderingContext2D.globalNanSamples].join('; ')}`
        );
        check(
          ctx.drawCalls > 15 && ctx.drawCalls < 450,
          `${restId} steady-state drawCalls=${ctx.drawCalls} fora do orçamento saudável (15 < drawCalls < 450)`
        );
        const minExpectedStampBlits = 1 + engine.stations.length + engine.rest.tables.length;
        check(
          ctx.imageDrawCalls >= minExpectedStampBlits,
          `${restId} steady-state imageDrawCalls=${ctx.imageDrawCalls} abaixo dos caches esperados (>=${minExpectedStampBlits})`
        );

        // Sustain frames 3..8 (+0.016s each): verify zero main-canvas gradients & zero cache-thrashing canvas allocations
        ctx.resetTelemetry();
        dom.resetCanvasAllocations();
        for (let f = 0; f < 6; f++) {
          engine.simTime += 0.016;
          renderer.render(engine);
        }
        check(
          ctx.gradientCalls === 0,
          `${restId} sustain (6 frames) alocou ${ctx.gradientCalls} gradientes no canvas principal`
        );
        check(
          dom.getCanvasAllocations() <= 2,
          `${restId} sustain (6 frames) realocou ${dom.getCanvasAllocations()} canvases offscreen (thrashing de cache!)`
        );

        if (heroMaps.includes(restId)) {
          // Measure single steady-state call count for concise reporting
          ctx.resetTelemetry();
          engine.simTime += 0.016;
          renderer.render(engine);
          check(ctx.gradientCalls === 0, `${restId} report pass gradientCalls !== 0`);
          perfReport.push(`${restId}:${ctx.drawCalls}dc/${ctx.imageDrawCalls}img/0grad`);
        }
      }

      return `8/8 mapas steady-state 0 grad/frame (<450 dc) | ${perfReport.join(', ')}`;
    })
);

await runSection(
  '7D',
  'Regressão de HUD (14 IDs DOM + estados), Integridade CSS & Balões de Pedido Polidos',
  () => {
    // 1) HudView DOM IDs & full reactive state transitions
    let mode = 'walk';
    let pauseClicks = 0;
    const hudRoot = dom.document.createElement('div');
    const hud = new gameMod.HudView(
      hudRoot,
      () => mode,
      () => {
        mode = mode === 'walk' ? 'teleport' : 'walk';
      },
      () => {
        pauseClicks++;
      },
      () => {}
    );
    void pauseClicks;

    hud.show();
    const snapA = {
      timeLeft: 95,
      totalTime: 135,
      dayCoins: 45,
      dayTips: 15,
      dishesServed: 4,
      expectedCustomers: 10,
      combo: 1,
      holding: [],
      tutorialHint: '',
      actionFeedback: '',
      isRush: false,
      selectedGuide: null,
      kitchenItems: [],
      difficultyMode: 'normal',
      shiftEvent: 'none',
      isOvertime: false,
      overtimeDishes: 0,
      maxCarry: 1
    };
    hud.render(snapA, 200, 50);

    const requiredHudIds = [
      'hud-timer-pill',
      'hud-timer-text',
      'hud-coins-text',
      'hud-rep-text',
      'hud-dishes-text',
      'hud-combo-pill',
      'hud-overtime-pill',
      'hud-diff-pill',
      'hud-event-pill',
      'hud-ctrl-btn',
      'hud-pause-btn',
      'hud-hands-text',
      'hud-sep',
      'hud-hint-text'
    ];
    for (const id of requiredHudIds) {
      check(
        hudRoot.innerHTML.includes(`id="${id}"`),
        `HudView template perdeu o ID obrigatório #${id}`
      );
      check(Boolean(hudRoot.querySelector(`#${id}`)), `hudRoot.querySelector('#${id}') retornou nulo`);
    }

    check(
      hudRoot.querySelector('#hud-timer-text').textContent === '1:35',
      `#hud-timer-text esperado '1:35', obteve '${hudRoot.querySelector('#hud-timer-text').textContent}'`
    );
    check(
      hudRoot.querySelector('#hud-coins-text').textContent === '260',
      `#hud-coins-text esperado '260', obteve '${hudRoot.querySelector('#hud-coins-text').textContent}'`
    );
    check(
      hudRoot.querySelector('#hud-rep-text').textContent === '⭐ 50',
      `#hud-rep-text esperado '⭐ 50', obteve '${hudRoot.querySelector('#hud-rep-text').textContent}'`
    );
    check(
      hudRoot.querySelector('#hud-dishes-text').textContent === '🍽️ 4/10',
      `#hud-dishes-text esperado '🍽️ 4/10', obteve '${hudRoot.querySelector('#hud-dishes-text').textContent}'`
    );
    check(
      hudRoot.querySelector('#hud-hands-text').textContent === '👐 Mãos livres',
      `#hud-hands-text esperado '👐 Mãos livres', obteve '${hudRoot.querySelector('#hud-hands-text').textContent}'`
    );
    check(
      hudRoot.querySelector('#hud-hint-text').classList.contains('hidden'),
      '#hud-hint-text deve iniciar oculto quando tutorialHint está vazio'
    );
    check(
      String(hudRoot.querySelector('#hud-ctrl-btn').getAttribute('aria-label') || '').includes('Andar'),
      '#hud-ctrl-btn aria-label deve refletir Modo Andar'
    );

    // Transition to Teleport + Rush + Overtime (+2) + Combo x5 + Extreme + Event + Holding + Hint
    mode = 'teleport';
    hud.render(
      {
        ...snapA,
        timeLeft: 18,
        dayCoins: 140,
        dayTips: 35,
        dishesServed: 12,
        combo: 5,
        holding: ['raw_coffee', 'raw_milk'],
        tutorialHint: 'Entregue o Latte na mesa 1!',
        isRush: true,
        difficultyMode: 'extreme',
        shiftEvent: 'vip_wave',
        shiftEventTitle: 'Onda VIP',
        isOvertime: true,
        overtimeDishes: 2,
        maxCarry: 2
      },
      200,
      64
    );

    check(
      hudRoot.querySelector('#hud-timer-pill').classList.contains('rush') &&
        hudRoot.querySelector('#hud-timer-text').textContent === '0:18 🔥',
      'HudView deve ativar classe .rush e sufixo 🔥 no timer'
    );
    check(
      hudRoot.querySelector('#hud-coins-text').textContent === '375',
      `#hud-coins-text esperado '375', obteve '${hudRoot.querySelector('#hud-coins-text').textContent}'`
    );
    check(
      hudRoot.querySelector('#hud-rep-text').textContent === '⭐ 64',
      `#hud-rep-text esperado '⭐ 64', obteve '${hudRoot.querySelector('#hud-rep-text').textContent}'`
    );
    check(
      hudRoot.querySelector('#hud-dishes-text').textContent === '🍽️ 12/10',
      `#hud-dishes-text esperado '🍽️ 12/10', obteve '${hudRoot.querySelector('#hud-dishes-text').textContent}'`
    );
    check(
      !hudRoot.querySelector('#hud-combo-pill').classList.contains('hidden') &&
        hudRoot.querySelector('#hud-combo-pill').textContent === 'Combo x5',
      'HudView deve exibir Combo x5'
    );
    check(
      !hudRoot.querySelector('#hud-overtime-pill').classList.contains('hidden') &&
        hudRoot.querySelector('#hud-overtime-pill').textContent === '⭐ Hora Extra (+2)',
      'HudView deve exibir ⭐ Hora Extra (+2)'
    );
    check(
      !hudRoot.querySelector('#hud-hint-text').classList.contains('hidden') &&
        hudRoot.querySelector('#hud-hint-text').textContent === 'Entregue o Latte na mesa 1!',
      '#hud-hint-text deve exibir dica ativa'
    );
    check(
      hudRoot.querySelector('#hud-hands-text').textContent.startsWith('👐 ') &&
        !hudRoot.querySelector('#hud-hands-text').textContent.includes('Mãos livres'),
      '#hud-hands-text deve listar itens carregados'
    );
    check(
      String(hudRoot.querySelector('#hud-ctrl-btn').getAttribute('aria-label') || '').includes('Teleporte'),
      '#hud-ctrl-btn aria-label deve refletir Modo Teleporte'
    );
    hud.hide();

    // 2) CSS syntax balance & required HUD classes in src/styles/main.css & recipeGuide.css
    for (const cssRel of ['src/styles/main.css', 'src/styles/recipeGuide.css']) {
      const rawCss = fs.readFileSync(path.join(PROJECT_ROOT, cssRel), 'utf8');
      const openComments = (rawCss.match(/\/\*/g) || []).length;
      const closeComments = (rawCss.match(/\*\//g) || []).length;
      check(
        openComments === closeComments,
        `${cssRel}: comentário CSS '/*' não fechado (${openComments} vs ${closeComments})`
      );

      const stripped = rawCss
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/"(?:\\.|[^"\\])*"/g, '""')
        .replace(/'(?:\\.|[^'\\])*'/g, "''");

      let braceDepth = 0;
      let parenDepth = 0;
      for (let i = 0; i < stripped.length; i++) {
        const ch = stripped[i];
        if (ch === '{') braceDepth++;
        else if (ch === '}') {
          braceDepth--;
          check(braceDepth >= 0, `${cssRel}: chave '}' extra inesperada`);
        } else if (ch === '(') parenDepth++;
        else if (ch === ')') {
          parenDepth--;
          check(parenDepth >= 0, `${cssRel}: parêntese ')' extra inesperado`);
        }
      }
      check(braceDepth === 0, `${cssRel}: chaves '{}' desbalanceadas (saldo=${braceDepth})`);
      check(parenDepth === 0, `${cssRel}: parênteses '()' desbalanceados (saldo=${parenDepth})`);
      check(!/\bNaN\b|\bundefined\b/.test(stripped), `${cssRel}: contém token inválido NaN/undefined`);

      if (cssRel === 'src/styles/main.css') {
        for (const reqClass of ['.hud-pill', '.hud-btn', '.hud-bottom-pill', '.hud-hands']) {
          const escaped = reqClass.replace('.', '\\.');
          check(
            new RegExp(`${escaped}\\b`).test(stripped),
            `main.css não contém seletor obrigatório '${reqClass}'`
          );
        }
      }
    }

    // 3) Order bubbles boundary states (patience = 0, urgent, mid, full, VIP + Overtime + +1 + selected)
    const bCanvas = dom.createCanvas(960, 540);
    const bCtx = bCanvas.getContext('2d');
    const bRenderer = new gameMod.GameRenderer(bCanvas);
    bRenderer.resize();
    bRenderer.setQuality('high');

    const bSave = createTestSave({ currentRestaurant: 'cafe', graphicsQuality: 'high' });
    const bEngine = new gameMod.GameEngine(bSave, gameMod.buildForecast(bSave), () => {}, () => {});
    const patiences = [0, 6, 16, 40];
    bEngine.customers = bEngine.rest.tables.map((tb, idx) => ({
      id: 600 + idx,
      animalId: 'fox',
      name: `Bubble ${idx}`,
      tableId: tb.id,
      x: tb.x - 40,
      y: tb.y + 4,
      targetX: tb.x - 40,
      targetY: tb.y + 4,
      state: 'waiting',
      order: bEngine.rest.recipes[idx % bEngine.rest.recipes.length],
      secondOrder: idx === 0 ? bEngine.rest.recipes[1] : undefined,
      patience: patiences[idx % patiences.length],
      maxPatience: 40,
      eatTimer: 0,
      animPhase: 1.5,
      isRegularSpecial: idx === 1,
      isVip: idx === 0,
      isOvertimeBonus: idx === 2,
      speechTimer: 0
    }));
    bEngine.selectedGuideCustomerId = 600;

    // Warmup + steady-state check on polished bubbles
    bRenderer.render(bEngine);
    bEngine.simTime += 0.016;
    bCtx.resetTelemetry();
    MockCanvasRenderingContext2D.resetGlobalTelemetry();
    bRenderer.render(bEngine);
    check(bCtx.stackDepth === 0, `Balões polidos stackDepth=${bCtx.stackDepth}`);
    check(
      bCtx.nanArgCount === 0 && MockCanvasRenderingContext2D.globalNanArgCount === 0,
      `Balões polidos NaN (incluindo patience=0): ${bCtx.nanSamples.join('; ')}`
    );
    check(
      bCtx.gradientCalls === 0,
      `Balões polidos alocaram ${bCtx.gradientCalls} gradientes por frame em steady-state`
    );

    return '14 IDs DOM do HudView + transições OK | main.css & recipeGuide.css balanceados | balões polidos (patience 0..100%) 0 grad/frame';
  }
);

/* =========================================================================
 * BLOCO 8 · POLIMENTO VISUAL COMPLETO, BANCADA EM "U", LUZ, ÍCONES & TOQUE
 * ========================================================================= */

await runSection(
  '8',
  'Polimento Visual Completo: Escalas (Chef/Mesas/Vasos), Bancada U, Luz Solar, Estações/Ícones (0 grad/frame) & Toque Desktop/Mobile',
  () => {
    const rendererSrc = fs.readFileSync(
      path.join(PROJECT_ROOT, 'src', 'engine', 'renderer.ts'),
      'utf8'
    );
    const chefSrc = fs.readFileSync(
      path.join(PROJECT_ROOT, 'src', 'art', 'chefRenderer.ts'),
      'utf8'
    );
    const engineDir = path.join(PROJECT_ROOT, 'src', 'engine');
    const engineSrc = fs
      .readdirSync(engineDir)
      .filter((f) => f.endsWith('.ts'))
      .map((f) => fs.readFileSync(path.join(engineDir, f), 'utf8'))
      .join('\n');
    const roomSrc = fs.readFileSync(
      path.join(PROJECT_ROOT, 'src', 'art', 'roomRenderer.ts'),
      'utf8'
    );
    const lightSrc = fs.readFileSync(
      path.join(PROJECT_ROOT, 'src', 'engine', 'lightingSystem.ts'),
      'utf8'
    );
    const stationSrc = fs.readFileSync(
      path.join(PROJECT_ROOT, 'src', 'art', 'stationRenderer.ts'),
      'utf8'
    );
    const vecSrc = fs.readFileSync(
      path.join(PROJECT_ROOT, 'src', 'art', 'vectorSprites.ts'),
      'utf8'
    );

    // -----------------------------------------------------------------------
    // 8.1 Escala da Personagem Principal (1.12..1.15) & Invariantes Congelados
    // -----------------------------------------------------------------------
    check(
      gameMod.VISUAL_BIBLE?.outline === '#2B1B17' &&
        gameMod.VISUAL_BIBLE?.worldWidth === 960 &&
        gameMod.VISUAL_BIBLE?.worldHeight === 540,
      `Invariantes de VISUAL_BIBLE violadas: outline=${gameMod.VISUAL_BIBLE?.outline}, world=${gameMod.VISUAL_BIBLE?.worldWidth}x${gameMod.VISUAL_BIBLE?.worldHeight}`
    );
    check(
      engineSrc.includes('const stationPad = 24;') &&
        engineSrc.includes('60 + tableReachPad') &&
        engineSrc.includes('targetX: tx - 40') &&
        engineSrc.includes('targetY: ty + 4'),
      'Invariantes congelados de hitbox/assento em gameEngine.ts (stationPad=24, 60+tableReachPad, tx-40, ty+4) foram alterados'
    );

    const drawChefCallMatch = rendererSrc.match(
      /drawChef\s*\(\s*ctx\s*,\s*engine\.chefX\s*,\s*engine\.chefY\s*,\s*\{([\s\S]*?)\}\s*\)/
    );
    check(
      Boolean(drawChefCallMatch),
      '[Frente A · Slot 04] Chamada drawChef(ctx, engine.chefX, engine.chefY, {...}) não encontrada em renderer.ts'
    );
    const scalePropMatch = drawChefCallMatch[1].match(/\bscale\s*:\s*([A-Za-z0-9_$.]+)/);
    check(
      Boolean(scalePropMatch),
      '[Frente A · Slot 04] Parâmetro scale ausente na chamada drawChef em renderer.ts'
    );
    let chefWorldScale = Number(scalePropMatch[1]);
    if (Number.isNaN(chefWorldScale)) {
      const constRe = new RegExp(
        `\\b(?:const|let|var)\\s+${scalePropMatch[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?::\\s*number\\s*)?=\\s*(-?\\d+(?:\\.\\d+)?)`
      );
      const cm = rendererSrc.match(constRe);
      check(
        Boolean(cm),
        `[Frente A · Slot 04] Constante '${scalePropMatch[1]}' não resolvida numericamente em renderer.ts`
      );
      chefWorldScale = Number(cm[1]);
    }
    check(
      Number.isFinite(chefWorldScale) && chefWorldScale >= 1.12 && chefWorldScale <= 1.15,
      `[Frente A · Slot 04] Escala da Chef em gameplay deve estar em [1.12, 1.15] (esperado ~1.14), obteve ${chefWorldScale}`
    );

    // Verify chefRenderer.ts baseHeight & 9 canonical SPRITE_ANCHORS poses remain untouched (8x 75 + 1x 72)
    const baseHeightMatches = [...chefSrc.matchAll(/\bbaseHeight\s*:\s*(\d+(?:\.\d+)?)/g)].map(
      (m) => Number(m[1])
    );
    check(
      baseHeightMatches.length === 9 &&
        baseHeightMatches.filter((v) => v === 75).length === 8 &&
        baseHeightMatches.filter((v) => v === 72).length === 1,
      `Consistência violada em chefRenderer.ts: baseHeight alterados [${baseHeightMatches.join(', ')}]`
    );
    for (const reqSpriteKey of [
      'chef_poses/idle',
      'chef_poses/walking',
      'chef_poses/celebrating',
      'chef_skins/diner',
      'chef_skins/retro',
      'chef_skins/cafe',
      'chef_skins/pizza',
      'chef_skins/pastry',
      'chef_skins/beach'
    ]) {
      check(
        chefSrc.includes(`'${reqSpriteKey}':`),
        `Chave canônica '${reqSpriteKey}' ausente em SPRITE_ANCHORS de chefRenderer.ts`
      );
    }

    // Verify frozen catalog counts across the 8 maps (102 stations with assembly_lower, 35 tables, 119 ItemIds)
    const totalBlueprintStations = EXPECTED_RESTAURANTS.reduce(
      (acc, rId) => acc + gameMod.RESTAURANTS[rId].stations.length,
      0
    );
    const totalBlueprintTables = EXPECTED_RESTAURANTS.reduce(
      (acc, rId) => acc + gameMod.RESTAURANTS[rId].tables.length,
      0
    );
    check(
      totalBlueprintStations === 102 &&
        totalBlueprintTables === 35 &&
        Object.keys(gameMod.INGREDIENTS).length === 119,
      `Catálogo congelado alterado: stations=${totalBlueprintStations} (esp. 102), tables=${totalBlueprintTables} (esp. 35), items=${Object.keys(gameMod.INGREDIENTS).length} (esp. 119)`
    );

    // Headroom check: scaled Chef top stays safely below top awning (y = 44) at every station & table standY
    for (const restId of EXPECTED_RESTAURANTS) {
      const rest = gameMod.RESTAURANTS[restId];
      for (const st of rest.stations) {
        const chefTopY = st.standY - 75 * chefWorldScale;
        check(
          chefTopY > 44,
          `${restId}.${st.id}: topo da Chef escalada (${chefTopY.toFixed(1)}) corta no toldo superior (y=44)`
        );
      }
      for (const tb of rest.tables) {
        const chefTopTableY = tb.standY - 75 * chefWorldScale;
        check(
          chefTopTableY > 44,
          `${restId}.${tb.id}: topo da Chef escalada na mesa (${chefTopTableY.toFixed(1)}) corta no toldo superior (y=44)`
        );
      }
    }

    // Smoke-render all 9 poses × 4 expressions × all outfit sets at gameplay scale (~1.14)
    const qaCanvas = dom.createCanvas(960, 540);
    const qaCtx = qaCanvas.getContext('2d');
    qaCtx.resetTelemetry();
    MockCanvasRenderingContext2D.resetGlobalTelemetry();

    const allPoses = [
      'idle',
      'walking',
      'chopping',
      'stirring',
      'carrying',
      'celebrating',
      'worried',
      'washing',
      'serving'
    ];
    const allExpressions = ['neutral', 'focused', 'happy', 'scared'];
    for (const setDef of gameMod.OUTFIT_SETS) {
      for (let i = 0; i < allPoses.length; i++) {
        gameMod.drawChef(qaCtx, 602, 192, {
          appearance: {
            skin: '#FFE0C4',
            hairStyle: 'bob',
            hairColor: '#5C3317',
            eyeStyle: 'classic',
            celebration: 'gold_flambe',
            ...setDef.apply
          },
          pose: allPoses[i],
          expression: allExpressions[i % allExpressions.length],
          hasEmissiveGlow: true,
          time: 0.75 + i * 0.2,
          facing: i % 2 === 0 ? 1 : -1,
          holding: ['dish_latte', 'dish_pizza_pepperoni', 'dish_tasting_menu'],
          scale: chefWorldScale
        });
        check(
          qaCtx.stackDepth === 0,
          `drawChef stack leak na pose '${allPoses[i]}' com scale=${chefWorldScale}: depth=${qaCtx.stackDepth}`
        );
      }
    }
    check(
      qaCtx.nanArgCount === 0 && MockCanvasRenderingContext2D.globalNanArgCount === 0,
      `NaN em drawChef(scale=${chefWorldScale}): ${[...qaCtx.nanSamples, ...MockCanvasRenderingContext2D.globalNanSamples].join('; ')}`
    );

    // -----------------------------------------------------------------------
    // 8.2 Mesas 1.15x, Highlight Ampliado, Cliente Sentado & Vasos Inferiores
    // -----------------------------------------------------------------------
    const tableScaleMatch = roomSrc.match(
      /\bTABLE_VISUAL_SCALE\s*(?::\s*number\s*)?=\s*(\d+(?:\.\d+)?)/
    );
    check(
      Boolean(tableScaleMatch),
      '[Frente A · Slot 04] Constante TABLE_VISUAL_SCALE não encontrada em roomRenderer.ts'
    );
    const tableVisualScale = Number(tableScaleMatch[1]);
    check(
      tableVisualScale >= 1.13 && tableVisualScale <= 1.17,
      `[Frente A · Slot 04] TABLE_VISUAL_SCALE esperado ~1.15 ([1.13, 1.17]), obteve ${tableVisualScale}`
    );
    check(
      roomSrc.includes('drawCozyCornerPot') &&
        roomSrc.includes("includes('corner_plant')") &&
        roomSrc.includes("includes('corner_aquarium')"),
      '[Frente A · Slot 04] Vasos aconchegantes nos cantos inferiores (drawCozyCornerPot + guardas corner_plant/corner_aquarium) ausentes em roomRenderer.ts'
    );

    // 8.2A Runtime check: drawTableHighlight uses enlarged >= 118x72 rect wrapping 1.15x chairs
    {
      const hlCanvas = dom.createCanvas(960, 540);
      const hlCtx = hlCanvas.getContext('2d');
      const hlRenderer = new gameMod.GameRenderer(hlCanvas);
      hlRenderer.resize();
      const hlSave = createTestSave({ currentRestaurant: 'diner', controlMode: 'walk' });
      const hlEngine = new gameMod.GameEngine(hlSave, gameMod.buildForecast(hlSave), () => {}, () => {});
      const tbTarget = hlEngine.rest.tables[0];
      const tbQueued = hlEngine.rest.tables[1];
      hlEngine.customers = [];
      hlEngine.pendingTarget = { kind: 'table', id: tbTarget.id };
      hlEngine.queuedTarget = { kind: 'table', id: tbQueued.id };

      const recordedRoundRects = [];
      const origRoundRect = hlCtx.roundRect.bind(hlCtx);
      hlCtx.roundRect = (x, y, w, h, radii) => {
        recordedRoundRects.push({ x, y, w, h, radii });
        return origRoundRect(x, y, w, h, radii);
      };
      try {
        hlRenderer.render(hlEngine);
      } finally {
        hlCtx.roundRect = origRoundRect;
      }

      const targetRects = recordedRoundRects.filter(
        (r) => Math.abs(r.x + r.w * 0.5 - tbTarget.x) <= 2 && Math.abs(r.y + r.h * 0.5 - tbTarget.y) <= 8
      );
      const queuedRects = recordedRoundRects.filter(
        (r) => Math.abs(r.x + r.w * 0.5 - tbQueued.x) <= 2 && Math.abs(r.y + r.h * 0.5 - tbQueued.y) <= 8
      );
      check(
        targetRects.length >= 2 &&
          targetRects.some((r) => r.w >= 120 && r.h >= 72) &&
          targetRects.every((r) => r.w >= 118 && r.h >= 72),
        `[Frente A · Slot 04] drawTableHighlight (isTarget) deve envolver cadeiras 1.15x com >= 118x72 (~124x76 / 122x74), obteve [${targetRects.map((r) => `${r.w}x${r.h}`).join(', ')}]`
      );
      check(
        queuedRects.length >= 1 && queuedRects.every((r) => r.w >= 118 && r.h >= 72),
        `[Frente A · Slot 04] drawTableHighlight (isQueued) deve usar >= 118x72, obteve [${queuedRects.map((r) => `${r.w}x${r.h}`).join(', ')}]`
      );

      // Confirm logical table hitboxes in GameEngine remain untouched (60px base, 78px with magnetic_tray)
      hlEngine.dirtyTables.add(tbTarget.id);
      hlSave.controlMode = 'teleport';
      hlEngine.holding = [];
      hlEngine.handleWorldTap(tbTarget.x - 65, tbTarget.y);
      check(hlEngine.dirtyTables.has(tbTarget.id), 'Hitbox base de mesa não deve expandir além de 60px sem magnetic_tray');
      hlEngine.handleWorldTap(tbTarget.x - 58, tbTarget.y);
      check(!hlEngine.dirtyTables.has(tbTarget.id), 'Hitbox base de mesa deve continuar respondendo em 58px (< 60px)');
    }

    // 8.2B Runtime check: drawCustomer applies visual seatOffsetX (~-7px) when seated without mutating c.x / c.y
    {
      const csCanvas = dom.createCanvas(960, 540);
      const csCtx = csCanvas.getContext('2d');
      const csRenderer = new gameMod.GameRenderer(csCanvas);
      csRenderer.resize();
      const csSave = createTestSave({ currentRestaurant: 'cafe', controlMode: 'teleport' });
      const csEngine = new gameMod.GameEngine(csSave, gameMod.buildForecast(csSave), () => {}, () => {});
      const tb0 = csEngine.rest.tables[0];
      const tb1 = csEngine.rest.tables[1];

      const custWaiting = {
        id: 9101,
        animalId: 'cat_orange',
        name: 'Sentado Espera',
        tableId: tb0.id,
        x: tb0.x - 40,
        y: tb0.y + 4,
        targetX: tb0.x - 40,
        targetY: tb0.y + 4,
        state: 'waiting',
        order: csEngine.rest.recipes[0],
        patience: 36,
        maxPatience: 40,
        eatTimer: 0,
        animPhase: 0,
        isRegularSpecial: false,
        isVip: true,
        sitBounceTimer: 0,
        speechTimer: 0
      };
      const custEating = {
        id: 9102,
        animalId: 'bunny',
        name: 'Sentado Comendo',
        tableId: tb1.id,
        x: tb1.x - 40,
        y: tb1.y + 4,
        targetX: tb1.x - 40,
        targetY: tb1.y + 4,
        state: 'eating',
        order: csEngine.rest.recipes[0],
        patience: 36,
        maxPatience: 40,
        eatTimer: 1.5,
        animPhase: 0,
        isRegularSpecial: false,
        isVip: true,
        sitBounceTimer: 0,
        speechTimer: 0
      };
      const custWalking = {
        id: 9103,
        animalId: 'fox',
        name: 'Andando Salão',
        tableId: csEngine.rest.tables[2].id,
        x: 230,
        y: 290,
        targetX: csEngine.rest.tables[2].x - 40,
        targetY: csEngine.rest.tables[2].y + 4,
        state: 'entering',
        order: csEngine.rest.recipes[0],
        patience: 36,
        maxPatience: 40,
        eatTimer: 0,
        animPhase: 0,
        isRegularSpecial: false,
        isVip: true,
        sitBounceTimer: 0,
        speechTimer: 0
      };
      const custLeavingHappy = {
        id: 9104,
        animalId: 'bear',
        name: 'Saindo Feliz',
        tableId: csEngine.rest.tables[2].id,
        x: 195,
        y: 305,
        targetX: 28,
        targetY: 290,
        state: 'leaving_happy',
        order: csEngine.rest.recipes[0],
        patience: 36,
        maxPatience: 40,
        eatTimer: 0,
        animPhase: 0.4,
        isRegularSpecial: false,
        isVip: false,
        sitBounceTimer: 0,
        speechTimer: 0
      };
      const custLeavingAngry = {
        id: 9105,
        animalId: 'panda',
        name: 'Saindo Bravo',
        tableId: csEngine.rest.tables[3].id,
        x: 175,
        y: 315,
        targetX: 28,
        targetY: 290,
        state: 'leaving_angry',
        order: csEngine.rest.recipes[0],
        patience: 0,
        maxPatience: 40,
        eatTimer: 0,
        animPhase: 0.8,
        isRegularSpecial: false,
        isVip: false,
        sitBounceTimer: 0,
        speechTimer: 0
      };
      csEngine.customers = [custWaiting, custEating, custWalking, custLeavingHappy, custLeavingAngry];

      const custTraces = new Map();
      const origDrawCustomer = csRenderer.drawCustomer.bind(csRenderer);
      const origTranslate = csCtx.translate.bind(csCtx);
      const origEllipse = csCtx.ellipse.bind(csCtx);
      let activeCustomerTrace = null;

      csCtx.translate = (tx, ty) => {
        if (activeCustomerTrace) activeCustomerTrace.translates.push({ tx, ty });
        return origTranslate(tx, ty);
      };
      csCtx.ellipse = (ex, ey, rx, ry, rot, sa, ea, ccw) => {
        if (activeCustomerTrace) activeCustomerTrace.ellipses.push({ ex, ey, rx, ry });
        return origEllipse(ex, ey, rx, ry, rot, sa, ea, ccw);
      };
      csRenderer.drawCustomer = (cCtx, cEnt, tVal) => {
        const rec = { translates: [], ellipses: [] };
        custTraces.set(cEnt.id, rec);
        activeCustomerTrace = rec;
        try {
          return origDrawCustomer(cCtx, cEnt, tVal);
        } finally {
          activeCustomerTrace = null;
        }
      };

      try {
        csRenderer.render(csEngine);
      } finally {
        csRenderer.drawCustomer = origDrawCustomer;
        csCtx.translate = origTranslate;
        csCtx.ellipse = origEllipse;
      }

      // Logical coordinates MUST remain 100% unmutated
      check(
        custWaiting.x === tb0.x - 40 &&
          custWaiting.y === tb0.y + 4 &&
          custEating.x === tb1.x - 40 &&
          custEating.y === tb1.y + 4 &&
          custWalking.x === 230 &&
          custWalking.y === 290,
        '[Frente A · Slot 04] drawCustomer mutou coordenadas lógicas c.x/c.y de clientes!'
      );

      const waitTr = custTraces.get(9101)?.translates?.[0];
      const eatTr = custTraces.get(9102)?.translates?.[0];
      const walkTr = custTraces.get(9103)?.translates?.[0];
      const leaveHappyTr = custTraces.get(9104)?.translates?.[0];
      const leaveAngryTr = custTraces.get(9105)?.translates?.[0];
      const waitVipRing = custTraces.get(9101)?.ellipses?.find((e) => Math.abs(e.rx - 18) < 1);
      check(
        Boolean(waitTr && eatTr && walkTr && leaveHappyTr && leaveAngryTr),
        '[Frente A · Slot 04] Não capturou ctx.translate em drawCustomer'
      );
      const waitOffset = waitTr.tx - custWaiting.x;
      const eatOffset = eatTr.tx - custEating.x;
      const walkOffset = walkTr.tx - custWalking.x;
      const leaveHappyOffset = leaveHappyTr.tx - custLeavingHappy.x;
      const leaveAngryOffset = leaveAngryTr.tx - custLeavingAngry.x;
      check(
        waitOffset <= -5 && waitOffset >= -9 && eatOffset <= -5 && eatOffset >= -9,
        `[Frente A · Slot 04] Cliente sentado deve ter seatOffsetX visual em [-9, -5] (esperado -7), obteve waiting=${waitOffset}, eating=${eatOffset}`
      );
      check(
        Math.abs(walkOffset) < 0.01 &&
          Math.abs(leaveHappyOffset) < 0.01 &&
          Math.abs(leaveAngryOffset) < 0.01,
        `[Frente A · Slot 04] Cliente caminhando/saindo não deve ter seatOffsetX (entering=${walkOffset}, leaving_happy=${leaveHappyOffset}, leaving_angry=${leaveAngryOffset})`
      );
      check(
        Boolean(waitVipRing) && Math.abs(waitVipRing.ex - waitTr.tx) < 0.5,
        '[Frente A · Slot 04] Anel VIP/sombra de contato do cliente sentado deve acompanhar drawX (c.x + seatOffsetX)'
      );

      // Order bubble tap & served plate visual clearance remain aligned after visual seat offset
      const resolvedBubbles = csEngine.getResolvedOrderBubblePositions();
      const bWait = resolvedBubbles.get(9101);
      check(Boolean(bWait), 'Posição resolvida do balão de pedido de custWaiting ausente');
      csEngine.selectedGuideCustomerId = null;
      csEngine.holding = [];
      csEngine.handleWorldTap(bWait.x, bWait.y);
      check(
        csEngine.selectedGuideCustomerId === 9101,
        'Toque no balão de pedido desalinhado após seatOffsetX em drawCustomer'
      );
      const eatingPlateNode = csRenderer.drawQueue.find(
        (d) => d.kind === 'eating_plate' && d.customer?.id === 9102
      );
      check(
        Boolean(eatingPlateNode) && Math.hypot((tb1.x - 16) - eatTr.tx, (tb1.y - 6) - eatTr.ty) >= 28,
        'Prato servido na mesa deve permanecer bem separado (>=28px) do corpo deslocado do cliente sentado'
      );
    }

    // 8.2C Runtime verification of enlarged table stamp (>= 168x126), corner_aquarium guard & 8 foliageThemes
    const roomQa = new gameMod.RoomRenderer();
    const allCornerIds = gameMod.DECORATIONS.filter((d) => d.category === 'corner').map((d) => d.id);
    const criticalCornerCombos = [
      [],
      ['corner_plant'],
      ['corner_aquarium'],
      ['corner_aquarium', 'corner_choco_fountain'],
      ['corner_fireplace', 'corner_choco_fountain'],
      allCornerIds
    ];

    let capturedStampBlit = null;
    const origDrawImage = qaCtx.drawImage.bind(qaCtx);
    qaCtx.drawImage = (img, ...coords) => {
      if (!capturedStampBlit && coords.length === 4 && img && img.width >= 300) {
        capturedStampBlit = { img, dx: coords[0], dy: coords[1], dw: coords[2], dh: coords[3] };
      }
      return origDrawImage(img, ...coords);
    };
    try {
      const sampleRest = gameMod.RESTAURANTS.diner;
      const sampleTb = sampleRest.tables[0];
      roomQa.drawSingleTable(
        qaCtx,
        sampleRest,
        { floor: 'floor_default', wall: 'wall_default', table: 'table_default', cornerItems: [] },
        sampleTb,
        true
      );
      check(
        Boolean(capturedStampBlit),
        '[Frente A · Slot 04] drawSingleTable não realizou blit do stamp offscreen'
      );
      check(
        capturedStampBlit.dw >= 168 && capturedStampBlit.dh >= 126,
        `[Frente A · Slot 04] Stamp da mesa esperado >= 168x126 (~172x132), obteve ${capturedStampBlit.dw}x${capturedStampBlit.dh}`
      );
      check(
        Math.abs(capturedStampBlit.dx + capturedStampBlit.dw * 0.5 - sampleTb.x) <= 1,
        `Stamp da mesa descentralizado horizontalmente em relação a tb.x (${capturedStampBlit.dx} + ${capturedStampBlit.dw}/2 vs ${sampleTb.x})`
      );
    } finally {
      qaCtx.drawImage = origDrawImage;
    }

    // Verify corner_aquarium (x: 368..416) vs low-right pot non-collision guard at runtime
    {
      const potCalls = [];
      const origDrawPot = roomQa.drawCozyCornerPot.bind(roomQa);
      roomQa.drawCozyCornerPot = (pCtx, px, py, prof, variant) => {
        potCalls.push({ px, py, theme: prof?.foliageTheme, variant });
        return origDrawPot(pCtx, px, py, prof, variant);
      };
      try {
        potCalls.length = 0;
        roomQa.drawRoomBackground(
          qaCtx,
          gameMod.RESTAURANTS.cafe,
          { floor: 'floor_default', wall: 'wall_default', table: 'table_default', cornerItems: [] },
          false,
          0.5
        );
        check(
          potCalls.length === 4 &&
            potCalls.some((p) => p.px === 52 && p.variant === 'tall') &&
            potCalls.some((p) => p.px === 402 && p.variant === 'tall') &&
            potCalls.some((p) => p.px === 360 && p.py === 498 && p.variant === 'low'),
          `Vasos inferiores sem decorações ativas deveriam incluir (52,488), (92,498), (360,498) e (402,488); obteve ${JSON.stringify(potCalls)}`
        );

        potCalls.length = 0;
        roomQa.drawRoomBackground(
          qaCtx,
          gameMod.RESTAURANTS.cafe,
          {
            floor: 'floor_default',
            wall: 'wall_default',
            table: 'table_default',
            cornerItems: ['corner_aquarium', 'corner_choco_fountain']
          },
          false,
          0.5
        );
        const tallRightWithAq = potCalls.find((p) => p.px > 380 && p.variant === 'tall');
        const lowRightWithAq = potCalls.find((p) => p.px > 300 && p.variant === 'low');
        check(
          !tallRightWithAq && Boolean(lowRightWithAq) && lowRightWithAq.px <= 354 && lowRightWithAq.px >= 344,
          `[Frente A · Slot 04] Com corner_aquarium ativo (x: 368..416), vaso alto direito deve ocultar e vaso baixo direito deve recuar para x <= 354 (~350) mantendo >= 28px da fonte (298±24); obteve ${JSON.stringify(potCalls)}`
        );
        // Exact bounding-box non-overlap with aquarium [368..416] and chocolate fountain [278..318]
        const lowPotHalfRim = 17 * 0.58;
        check(
          lowRightWithAq.px + lowPotHalfRim < 368 && lowRightWithAq.px - lowPotHalfRim >= 326,
          `Vaso baixo direito (${lowRightWithAq.px}) colide com corner_aquarium (368..416) ou fonte de chocolate`
        );
      } finally {
        roomQa.drawCozyCornerPot = origDrawPot;
      }
    }

    let cornerSmokeCount = 0;
    const seenFoliageThemes = new Set();
    const lowerPotCoords = [
      [52, 488],
      [92, 498],
      [350, 498],
      [360, 498],
      [402, 488]
    ];
    for (const restId of EXPECTED_RESTAURANTS) {
      const rest = gameMod.RESTAURANTS[restId];
      const prof = gameMod.MAP_VISUALS[restId];
      seenFoliageThemes.add(prof.foliageTheme);

      // Direct smoke of both tall and low variants for this map's foliageTheme + anti-regression check for P1-3 (no multi-ellipse/arc in single beginPath()+stroke())
      for (const variant of ['tall', 'low']) {
        let pathCurves = 0;
        let pathHasMoveTo = false;
        let badMultiCurveStrokes = 0;
        const origBP = qaCtx.beginPath.bind(qaCtx);
        const origMT = qaCtx.moveTo.bind(qaCtx);
        const origEl = qaCtx.ellipse.bind(qaCtx);
        const origAr = qaCtx.arc.bind(qaCtx);
        const origSt = qaCtx.stroke.bind(qaCtx);
        qaCtx.beginPath = () => {
          pathCurves = 0;
          pathHasMoveTo = false;
          return origBP();
        };
        qaCtx.moveTo = (...a) => {
          pathHasMoveTo = true;
          return origMT(...a);
        };
        qaCtx.ellipse = (...a) => {
          pathCurves++;
          return origEl(...a);
        };
        qaCtx.arc = (...a) => {
          pathCurves++;
          return origAr(...a);
        };
        qaCtx.stroke = (...a) => {
          if (pathCurves >= 2 && !pathHasMoveTo) badMultiCurveStrokes++;
          return origSt(...a);
        };
        try {
          qaCtx.resetTelemetry();
          roomQa.drawCozyCornerPot(qaCtx, 200, 490, prof, variant);
          check(
            qaCtx.stackDepth === 0 &&
              qaCtx.nanArgCount === 0 &&
              qaCtx.drawCalls >= 7 &&
              badMultiCurveStrokes === 0,
            `drawCozyCornerPot(${restId}/${prof.foliageTheme}/${variant}) falhou ou gerou traço espúrio multi-ellipse: dc=${qaCtx.drawCalls}, stack=${qaCtx.stackDepth}, nan=${qaCtx.nanArgCount}, badMulti=${badMultiCurveStrokes}`
          );
        } finally {
          qaCtx.beginPath = origBP;
          qaCtx.moveTo = origMT;
          qaCtx.ellipse = origEl;
          qaCtx.arc = origAr;
          qaCtx.stroke = origSt;
        }
      }

      // Verify lower-corner pots keep entrance (28,290), doorway (455,290), 1.15x chairs & table standX/Y unobstructed, and decoSlots[3] aquarium clearance across all 8 maps
      const aqSlot = rest.decoSlots?.[3];
      if (aqSlot) {
        check(
          350 + 17 * 0.58 < aqSlot.x - 24,
          `${restId}: vaso baixo recuado (x=350) colide com corner_aquarium em decoSlots[3] (${aqSlot.x - 24}..${aqSlot.x + 24})`
        );
      }
      for (const [px, py] of lowerPotCoords) {
        check(
          Math.hypot(px - 28, py - 290) > 160 && Math.hypot(px - 455, py - 290) > 160,
          `${restId}: vaso inferior (${px},${py}) obstrui entrada ou porta divisória`
        );
        for (const tb of rest.tables) {
          const dStand = Math.hypot(px - tb.standX, py - tb.standY);
          check(
            dStand >= 35,
            `${restId}: vaso inferior (${px},${py}) colide com área de atendimento ${tb.id} (${tb.standX},${tb.standY}), dist=${dStand.toFixed(1)}px`
          );
          const overlapsEnlargedTable =
            Math.abs(px - tb.x) < 63 + 11 && Math.abs(py - tb.y) < 36 + 10;
          check(
            !overlapsEnlargedTable,
            `${restId}: vaso inferior (${px},${py}) sobrepõe mesa/cadeiras 1.15x ${tb.id} (${tb.x},${tb.y})`
          );
        }
      }

      for (let ci = 0; ci < criticalCornerCombos.length; ci++) {
        const deco = {
          floor: 'floor_default',
          wall: 'wall_default',
          table: 'table_default',
          cornerItems: criticalCornerCombos[ci]
        };
        qaCtx.resetTelemetry();
        MockCanvasRenderingContext2D.resetGlobalTelemetry();
        roomQa.drawRoomBackground(qaCtx, rest, deco, ci === 5, 0.6 + ci * 0.3);
        for (const tb of rest.tables) {
          roomQa.drawSingleTable(qaCtx, rest, deco, tb, tb.id === 't1');
        }
        check(
          qaCtx.stackDepth === 0 &&
            qaCtx.nanArgCount === 0 &&
            MockCanvasRenderingContext2D.globalNanArgCount === 0,
          `Smoke RoomRenderer+Mesas+Vasos falhou em ${restId}/combo#${ci}: stack=${qaCtx.stackDepth}, nan=${[...qaCtx.nanSamples, ...MockCanvasRenderingContext2D.globalNanSamples].join('; ')}`
        );
        cornerSmokeCount++;
      }
    }
    check(
      seenFoliageThemes.size === 8,
      `Esperava 8 foliageThemes distintos cobertos nos 8 mapas, obteve ${seenFoliageThemes.size}`
    );

    // -----------------------------------------------------------------------
    // 8.3 Bancada Contínua em "U" & Sombras Contínuas no LightingSystem
    // -----------------------------------------------------------------------
    check(
      roomSrc.includes('bakeKitchenUCounter') &&
        roomSrc.includes('this.bakeKitchenUCounter(') &&
        roomSrc.includes('pal.counterWood') &&
        roomSrc.includes('pal.counterTop') &&
        roomSrc.includes("let mask = 'v5'"),
      "[Frente A · Slot 04] Método bakeKitchenUCounter (counterWood + counterTop + mask 'v5' no cache estático) ausente em roomRenderer.ts"
    );

    // Runtime check of 2.5D U-counter details (#2B1B17 perimeter, panels/knobs, joinery collar & top-right prop collision guard)
    {
      const origRoundRect = qaCtx.roundRect.bind(qaCtx);
      const origEllipse = qaCtx.ellipse.bind(qaCtx);
      const origStroke = qaCtx.stroke.bind(qaCtx);
      const origStrokeRect = qaCtx.strokeRect.bind(qaCtx);
      const origFillRect = qaCtx.fillRect.bind(qaCtx);
      let topRightCornerDraws = 0;
      let outlinePerimeterStrokes = 0;
      let apronPanelRects = 0;
      let dividerCollarDraws = 0;
      const apronStrokeRects = [];
      qaCtx.roundRect = (x, y, w, h, radii) => {
        if (x >= 896 && x <= 920 && y >= 106 && y <= 140) topRightCornerDraws++;
        return origRoundRect(x, y, w, h, radii);
      };
      qaCtx.ellipse = (x, y, rx, ry, rot, sa, ea, ccw) => {
        if (x >= 896 && x <= 920 && y >= 106 && y <= 140) topRightCornerDraws++;
        return origEllipse(x, y, rx, ry, rot, sa, ea, ccw);
      };
      qaCtx.stroke = (...args) => {
        if (
          typeof qaCtx.strokeStyle === 'string' &&
          qaCtx.strokeStyle.toLowerCase() === '#2b1b17' &&
          Math.abs(qaCtx.lineWidth - 2.8) < 0.2
        ) {
          outlinePerimeterStrokes++;
        }
        return origStroke(...args);
      };
      qaCtx.strokeRect = (x, y, w, h) => {
        if ((y >= 491 && y <= 495 && w >= 36) || (y >= 152 && y <= 156 && w >= 40)) {
          apronPanelRects++;
          apronStrokeRects.push({ x, y, w, h });
        }
        return origStrokeRect(x, y, w, h);
      };
      qaCtx.fillRect = (x, y, w, h) => {
        if (x >= 496 && x <= 500 && y >= 458 && y <= 460 && h >= 40) {
          dividerCollarDraws++;
        }
        return origFillRect(x, y, w, h);
      };
      try {
        for (const restId of EXPECTED_RESTAURANTS) {
          const rest = gameMod.RESTAURANTS[restId];
          const prof = gameMod.MAP_VISUALS[restId];
          const stationOccupiesTopRight = rest.stations.some(
            (s) => s.x < 928 && s.x + s.w > 890 && s.y < 164 && s.y + s.h > 94
          );
          topRightCornerDraws = 0;
          outlinePerimeterStrokes = 0;
          apronPanelRects = 0;
          dividerCollarDraws = 0;
          apronStrokeRects.length = 0;
          qaCtx.resetTelemetry();
          roomQa.bakeKitchenUCounter(qaCtx, rest, prof);
          const innerLipX = restId === 'michelin' ? 882 : 864;
          const overflowingPanels = apronStrokeRects.filter((r) =>
            r.y < 200 ? r.x + r.w > innerLipX : r.x + r.w > 924
          );
          check(
            overflowingPanels.length === 0,
            `[P1-5 · Consolidação] Painel da saia frontal da Bancada em U extrapolou innerLipX=${innerLipX} em ${restId}: ${JSON.stringify(overflowingPanels)}`
          );
          check(
            qaCtx.stackDepth === 0 &&
              qaCtx.nanArgCount === 0 &&
              qaCtx.gradientCalls >= 1 &&
              outlinePerimeterStrokes >= 2 &&
              apronPanelRects >= 8 &&
              dividerCollarDraws >= 2,
            `[Frente A · Slot 04] bakeKitchenUCounter(${restId}) deve conter gradiente 2.5D, contorno #2B1B17 (lw=2.8), painéis frontais (>=8) e junção em x=496 (outline=${outlinePerimeterStrokes}, panels=${apronPanelRects}, collar=${dividerCollarDraws})`
          );
          if (stationOccupiesTopRight) {
            check(
              topRightCornerDraws === 0,
              `[Frente A · Slot 04] Prop de canto superior direito (908,126) colide com estação em ${restId} (${topRightCornerDraws} draws)`
            );
          } else {
            check(
              topRightCornerDraws >= 3,
              `[Frente A · Slot 04] Prop aconchegante de canto superior direito (908,126) não foi desenhado em mapa livre (${restId})`
            );
          }
        }
      } finally {
        qaCtx.roundRect = origRoundRect;
        qaCtx.ellipse = origEllipse;
        qaCtx.stroke = origStroke;
        qaCtx.strokeRect = origStrokeRect;
        qaCtx.fillRect = origFillRect;
      }
    }

    const isInsideUCounter = (x, y, restId, topX0) => {
      // Top wing: x in [Math.min(536, topX0)..928], y in [96..162]
      if (x >= Math.min(536, topX0) && x <= 928 && y >= 96 && y <= 162) {
        return 'top_wing';
      }
      // Bottom wing: x in [496..928], y in [458..504]
      if (x >= 496 && x <= 928 && y >= 458 && y <= 504) {
        return 'bottom_wing';
      }
      // Right wing: y in (162..458), x <= 928
      if (y > 162 && y < 458 && x <= 928) {
        if (restId === 'michelin') {
          const innerX = y <= 314 ? 882 : 826;
          if (x >= innerX) return 'right_wing_michelin';
        } else if (y < 204) {
          // Exact quadratic transition curve from (826, 204) via (864, 204) to (864, 162)
          const t = Math.sqrt(Math.max(0, Math.min(1, (204 - y) / 42)));
          const curveInnerX = 864 - 38 * (1 - t) * (1 - t);
          if (x >= curveInnerX) return 'right_wing_corner';
        } else if (x >= 826) {
          return 'right_wing';
        }
      }
      return null;
    };

    const rectOverlapArea = (ax0, ay0, ax1, ay1, bx0, by0, bx1, by1) => {
      const ow = Math.max(0, Math.min(ax1, bx1) - Math.max(ax0, bx0));
      const oh = Math.max(0, Math.min(ay1, by1) - Math.max(ay0, by0));
      return ow * oh;
    };

    let standPointsChecked = 0;
    for (const restId of EXPECTED_RESTAURANTS) {
      const rest = gameMod.RESTAURANTS[restId];
      const topStations = rest.stations.filter((s) => s.y < 140 && s.x >= 520);
      const minTopX = topStations.length > 0 ? Math.min(...topStations.map((s) => s.x)) - 4 : 542;
      const topX0 = Math.max(536, minTopX);

      for (const st of rest.stations) {
        const hitZone = isInsideUCounter(st.standX, st.standY, restId, topX0);
        check(
          hitZone === null,
          `${restId}.${st.id}: ponto de interação stand=(${st.standX},${st.standY}) invade a bancada em U (${hitZone})`
        );
        standPointsChecked++;

        // Every non-divider, non-central-island station must physically anchor onto the U-counter
        const isDividerCrate = st.type === 'ingredient' && st.x < 460;
        const isMichelinIsland = restId === 'michelin' && st.id === 'assembly_main';
        if (!isDividerCrate && !isMichelinIsland) {
          const sx0 = st.x;
          const sy0 = st.y;
          const sx1 = st.x + st.w;
          const sy1 = st.y + st.h;
          const rightInner = restId === 'michelin' && sy0 >= 196 && sy1 <= 316 ? 882 : 826;
          const overlapU =
            rectOverlapArea(sx0, sy0, sx1, sy1, topX0, 96, 928, 162) +
            rectOverlapArea(sx0, sy0, sx1, sy1, rightInner, 96, 928, 504) +
            rectOverlapArea(sx0, sy0, sx1, sy1, 496, 458, 928, 504);
          check(
            overlapU >= 200,
            `${restId}.${st.id} (${sx0},${sy0},${st.w}x${st.h}) ficou desconectada da bancada contínua em U (overlap=${overlapU}px²)`
          );
        }
      }

      // Also verify Chef & all 5 active Staff spawn points stay outside the U-counter
      const sSave = createTestSave({ currentRestaurant: restId });
      for (const role of ['waiter', 'helper', 'dishwasher', 'host', 'subchef']) {
        sSave.staff[role].hired = true;
      }
      const sEngine = new gameMod.GameEngine(sSave, gameMod.buildForecast(sSave), () => {}, () => {});
      check(
        isInsideUCounter(sEngine.chefX, sEngine.chefY, restId, topX0) === null,
        `${restId}: Chef inicial (${sEngine.chefX},${sEngine.chefY}) dentro da bancada em U`
      );
      for (const stf of sEngine.staffEntities) {
        check(
          isInsideUCounter(stf.x, stf.y, restId, topX0) === null,
          `${restId}: staff '${stf.role}' (${stf.x},${stf.y}) dentro da bancada em U`
        );
      }
    }

    // 8.3B Runtime verification of continuous U-counter shadow, scaled directional shadows & 0 grad/frame (High/Medium/Low)
    {
      const shLighting = new gameMod.LightingSystem();
      const shadowBlits = [];
      let fillCount = 0;
      const origFill = qaCtx.fill.bind(qaCtx);
      qaCtx.drawImage = (img, ...coords) => {
        if (img && img.width >= 32 && img.height >= 32 && coords.length === 4) {
          shadowBlits.push({
            dx: coords[0],
            dy: coords[1],
            dw: coords[2],
            dh: coords[3],
            cx: coords[0] + coords[2] * 0.5,
            cy: coords[1] + coords[3] * 0.5
          });
        }
        return origDrawImage(img, ...coords);
      };
      qaCtx.fill = (...args) => {
        fillCount++;
        return origFill(...args);
      };
      try {
        shLighting.setQuality('high');

        // 1) Cafe: 0 disconnected oval shadowStamps for embedded U-counter stations (cx > 520) + continuous fill shadow
        const cafeSave = createTestSave({ currentRestaurant: 'cafe', graphicsQuality: 'high' });
        const cafeEng = new gameMod.GameEngine(cafeSave, gameMod.buildForecast(cafeSave), () => {}, () => {});
        cafeEng.chefX = 250;
        cafeEng.chefY = 290;
        cafeEng.staffEntities = [];
        cafeEng.pet = null;
        cafeEng.customers = [
          {
            id: 9201,
            animalId: 'cat_orange',
            name: 'Sentado',
            tableId: 't1',
            x: 200,
            y: 219,
            targetX: 200,
            targetY: 219,
            state: 'waiting',
            order: cafeEng.rest.recipes[0],
            patience: 30,
            maxPatience: 40,
            eatTimer: 0,
            animPhase: 0,
            isRegularSpecial: false,
            speechTimer: 0
          },
          {
            id: 9202,
            animalId: 'fox',
            name: 'Andando',
            tableId: 't3',
            x: 200,
            y: 340,
            targetX: 200,
            targetY: 340,
            state: 'entering',
            order: cafeEng.rest.recipes[0],
            patience: 30,
            maxPatience: 40,
            eatTimer: 0,
            animPhase: 0,
            isRegularSpecial: false,
            speechTimer: 0
          }
        ];
        shadowBlits.length = 0;
        fillCount = 0;
        shLighting.renderDynamicShadows(qaCtx, cafeEng);

        const kitchenStationOvalsCafe = shadowBlits.filter((b) => b.cx > 520);
        check(
          kitchenStationOvalsCafe.length === 0 && fillCount >= 4,
          `[Frente A · Slot 04] renderDynamicShadows em cafe deve usar sombra contínua da bancada U (0 ovais soltos em x>520, fills>=4), obteve ovais=${kitchenStationOvalsCafe.length}, fills=${fillCount}`
        );

        // Verify 1.15x enlarged table & chair shadows + 1.14x Chef shadow + -7px seated customer shadow + lower-pot shadows
        const tb0 = cafeEng.rest.tables[0];
        const tableMainShadow = shadowBlits.find(
          (b) => Math.abs(b.cx - tb0.x) < 22 && Math.abs(b.cy - (tb0.y + 36)) < 12 && b.dw >= 110
        );
        const tableChairShadows = shadowBlits.filter(
          (b) => Math.abs(Math.abs(b.cx - tb0.x) - 48.5) < 16 && Math.abs(b.cy - (tb0.y + 28)) < 12 && b.dw >= 40
        );
        const chefShadow = shadowBlits.find(
          (b) => Math.abs(b.cx - 250) < 20 && Math.abs(b.cy - 299) < 12 && b.dw >= 56
        );
        const seatedShadow = shadowBlits.find(
          (b) => Math.abs(b.cy - (219 + 13)) < 8 && Math.abs(b.dw - 40) < 4
        );
        const walkingShadow = shadowBlits.find(
          (b) => Math.abs(b.cy - (340 + 13)) < 8 && Math.abs(b.dw - 40) < 4
        );
        const lowerPotShadowsDefault = shadowBlits.filter((b) => b.cy >= 498 && b.cx < 440);

        check(
          Boolean(tableMainShadow) && tableChairShadows.length >= 2,
          `[Frente A · Slot 04] Sombras direcionais de mesa/cadeiras 1.15x (>=112px + 2 cadeiras >=40px) ausentes em renderDynamicShadows`
        );
        check(
          Boolean(chefShadow) && chefShadow.dh >= 24,
          `[Frente A · Slot 04] Sombra direcional da Chef 1.14x (>=56x24, ~59x25) ausente em renderDynamicShadows`
        );
        check(
          Boolean(seatedShadow && walkingShadow) &&
            seatedShadow.cx - walkingShadow.cx <= -5 &&
            seatedShadow.cx - walkingShadow.cx >= -9,
          `[Frente A · Slot 04] Sombra direcional de cliente sentado deve aplicar seatOffsetX ~-7px (delta=${seatedShadow && walkingShadow ? (seatedShadow.cx - walkingShadow.cx).toFixed(1) : 'n/a'})`
        );
        check(
          lowerPotShadowsDefault.length === 4,
          `[Frente A · Slot 04] Esperava 4 sombras suaves nos vasos inferiores ativos, obteve ${lowerPotShadowsDefault.length}`
        );

        // Verify aquarium guard shifts low-right pot shadow & hides tall-right pot shadow
        cafeEng.save.decorations.cornerItems = ['corner_aquarium'];
        shadowBlits.length = 0;
        shLighting.renderDynamicShadows(qaCtx, cafeEng);
        const lowerPotShadowsAq = shadowBlits.filter((b) => b.cy >= 498 && b.cx < 440);
        check(
          lowerPotShadowsAq.length === 3 && !lowerPotShadowsAq.some((b) => b.cx > 385),
          `[Frente A · Slot 04] Com corner_aquarium ativo, sombra do vaso alto direito deve ocultar e restar 3 sombras inferiores (obteve ${lowerPotShadowsAq.length})`
        );

        // 2) Michelin: central island assembly_main + protruding cooking_main retain directional floor shadows
        const michSave = createTestSave({ currentRestaurant: 'michelin', graphicsQuality: 'high' });
        const michEng = new gameMod.GameEngine(michSave, gameMod.buildForecast(michSave), () => {}, () => {});
        michEng.chefX = 250;
        michEng.chefY = 290;
        michEng.staffEntities = [];
        michEng.pet = null;
        michEng.customers = [];
        shadowBlits.length = 0;
        shLighting.renderDynamicShadows(qaCtx, michEng);
        const kitchenIslandShadowsMich = shadowBlits.filter((b) => b.cx > 520);
        const hasMichIslandShadow = kitchenIslandShadowsMich.some((b) => b.cy > 290);
        const hasMichStoveShadow = kitchenIslandShadowsMich.some((b) => b.cy >= 180 && b.cy <= 220);
        check(
          kitchenIslandShadowsMich.length === 2 && hasMichIslandShadow && hasMichStoveShadow,
          `[Frente A · Slot 04 / P2-2] Michelin deve manter sombra individual na ilha assembly_main e no fogão saliente cooking_main (obteve ${kitchenIslandShadowsMich.length})`
        );

        // 2B) Steakhouse & Sushi Bar protruding top-row stoves also receive directional floor shadow
        for (const rStove of ['steakhouse', 'sushi_bar']) {
          const stSave = createTestSave({ currentRestaurant: rStove, graphicsQuality: 'high' });
          const stEng = new gameMod.GameEngine(stSave, gameMod.buildForecast(stSave), () => {}, () => {});
          stEng.chefX = 250;
          stEng.chefY = 290;
          stEng.staffEntities = [];
          stEng.pet = null;
          stEng.customers = [];
          shadowBlits.length = 0;
          shLighting.renderDynamicShadows(qaCtx, stEng);
          const stoveShadows = shadowBlits.filter((b) => b.cx > 520);
          check(
            stoveShadows.length === 1,
            `[P2-2 · Consolidação] Fogão saliente em ${rStove} deve emitir 1 sombra direcional em x>520 (obteve ${stoveShadows.length})`
          );
        }
      } finally {
        qaCtx.drawImage = origDrawImage;
        qaCtx.fill = origFill;
      }

      // 3) Steady-state 0 gradients/frame across High, Medium & Low in LightingSystem across all 8 maps
      for (const q of ['high', 'medium', 'low']) {
        shLighting.setQuality(q);
        for (const restId of EXPECTED_RESTAURANTS) {
          const lSave = createTestSave({ currentRestaurant: restId, graphicsQuality: q });
          const lEng = new gameMod.GameEngine(lSave, gameMod.buildForecast(lSave), () => {}, () => {});
          lEng.timeElapsed = 38;
          // Warmup frame
          shLighting.renderFloorReflections(qaCtx, lEng);
          shLighting.renderDynamicShadows(qaCtx, lEng);
          shLighting.renderLightingAndAtmosphere(qaCtx, lEng);
          // Steady-state frame
          lEng.simTime += 0.016;
          qaCtx.resetTelemetry();
          MockCanvasRenderingContext2D.resetGlobalTelemetry();
          shLighting.renderFloorReflections(qaCtx, lEng);
          shLighting.renderDynamicShadows(qaCtx, lEng);
          shLighting.renderLightingAndAtmosphere(qaCtx, lEng);
          check(
            qaCtx.gradientCalls === 0 &&
              MockCanvasRenderingContext2D.globalGradientCalls === 0 &&
              qaCtx.stackDepth === 0 &&
              qaCtx.nanArgCount === 0,
            `[Frente A · Slot 04] LightingSystem (${q}/${restId}) vazou gradiente/NaN/stack em steady-state: grad=${qaCtx.gradientCalls}/${MockCanvasRenderingContext2D.globalGradientCalls}`
          );
        }
      }
    }

    // -----------------------------------------------------------------------
    // 8.4 Correção da Iluminação Natural (Sem Feixe Espúrio na Cozinha)
    // -----------------------------------------------------------------------
    check(
      !lightSrc.includes('moveTo(498, 84)') &&
        !lightSrc.includes('moveTo(506, 84)') &&
        !lightSrc.includes('drawImage(sunStamp, 460,') &&
        !lightSrc.includes('drawImage(rayStamp, 110, 50, 790,'),
      '[Frente A · Slot 04] Faixa de luz diagonal sem origem sobre o piso da cozinha ainda presente em lightingSystem.ts'
    );
    check(
      lightSrc.includes('186 + p * 19') &&
        lightSrc.includes('moveTo(184, 52)') &&
        lightSrc.includes('ctx.rect(18, 84, 924, 434)'),
      '[Frente A · Slot 04] Gobo da janela do salão (186 + p * 19), God Ray (184, 52) ou clip unificado foram perdidos em lightingSystem.ts'
    );
    const lightSkewMatches =
      lightSrc.match(/const skew = lerp\((-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?),\s*timeRatio\)/g) ||
      [];
    check(
      lightSkewMatches.length >= 2,
      `[Frente A · Slot 04] LightingSystem deve preservar skew solar alinhado no gobo e god-rays (encontrados: ${lightSkewMatches.length})`
    );

    // Exhaustive runtime check: ALL 8 restaurants × 4 daylight ratios stay strictly inside dining room (x + w <= 460, motes < 450) + Chef 1.14x floor reflection
    const lsQa = new gameMod.LightingSystem();
    lsQa.setQuality('high');
    const sunBlits = [];
    const sillBlits = [];
    const moteArcs = [];
    const reflEllipses = [];
    const origArcQa = qaCtx.arc.bind(qaCtx);
    const origEllipseQa = qaCtx.ellipse.bind(qaCtx);
    qaCtx.drawImage = (img, ...coords) => {
      if (img && img.width === 1 && img.height === 128 && coords.length === 4) {
        sunBlits.push({ x: coords[0], y: coords[1], w: coords[2], h: coords[3] });
      } else if (
        img &&
        img.width === 96 &&
        img.height === 96 &&
        coords.length === 4 &&
        Math.abs(coords[0] - 180) <= 6 &&
        Math.abs(coords[1] - 84) <= 6 &&
        coords[2] <= 96 &&
        coords[3] <= 28
      ) {
        sillBlits.push({ x: coords[0], y: coords[1], w: coords[2], h: coords[3] });
      }
      return origDrawImage(img, ...coords);
    };
    qaCtx.arc = (x, y, r, sa, ea, ccw) => {
      if (r >= 1 && r <= 3) moteArcs.push({ x, y, r });
      return origArcQa(x, y, r, sa, ea, ccw);
    };
    qaCtx.ellipse = (x, y, rx, ry, rot, sa, ea, ccw) => {
      reflEllipses.push({ x, y, rx, ry });
      return origEllipseQa(x, y, rx, ry, rot, sa, ea, ccw);
    };
    try {
      for (const restId of EXPECTED_RESTAURANTS) {
        const lsSave = createTestSave({ currentRestaurant: restId, graphicsQuality: 'high' });
        lsSave.chef.outfit = 'cyber_holo';
        const lsEngine = new gameMod.GameEngine(lsSave, gameMod.buildForecast(lsSave), () => {}, () => {});
        for (const ratio of [0.08, 0.25, 0.5, 0.68]) {
          lsEngine.timeElapsed = ratio * (lsEngine.dayDuration || 135);
          lsQa.renderFloorReflections(qaCtx, lsEngine);
          lsQa.renderLightingAndAtmosphere(qaCtx, lsEngine);
        }
      }
      check(
        sunBlits.length >= 16,
        `Esperava múltiplos blits solares (gobo + god ray) nos 8 mapas, obteve ${sunBlits.length}`
      );
      check(
        sillBlits.length >= 8,
        `[Frente A · Slot 04] Brilho suave de peitoril sob a janela do salão (x~180..264, y~84..104) não detectado`
      );
      check(
        reflEllipses.some((e) => Math.abs(e.rx - 18) < 0.5 && Math.abs(e.ry - 26) < 0.5) &&
          reflEllipses.some((e) => Math.abs(e.rx - 22) < 0.5 && Math.abs(e.ry - 13) < 0.5),
        '[Frente A · Slot 04] Reflexo de piso escalado da Chef 1.14x (18x26 / 22x13) ausente em renderFloorReflections'
      );
      for (const sb of sunBlits) {
        check(
          sb.x >= 18 && sb.x + sb.w <= 460,
          `Feixe solar vazou para a cozinha: blit (${sb.x}, ${sb.y}, ${sb.w}x${sb.h}) ultrapassa x=460`
        );
      }
      check(moteArcs.length >= 48, `Esperava partículas de poeira solar nos God Rays, obteve ${moteArcs.length}`);
      for (const m of moteArcs) {
        check(
          m.x >= 140 && m.x <= 440,
          `Partícula de poeira solar (x=${m.x.toFixed(1)}) escapou da zona da janela do salão`
        );
      }
    } finally {
      qaCtx.drawImage = origDrawImage;
      qaCtx.arc = origArcQa;
      qaCtx.ellipse = origEllipseQa;
    }

    // -----------------------------------------------------------------------
    // 8.5 Estações Integradas (Preparo, Pia, Lixeira) & 119 Ícones (0 Grad/Frame)
    // -----------------------------------------------------------------------
    const prepSectionStart = stationSrc.indexOf('function drawPrepCounter');
    const asmSectionStart = stationSrc.indexOf('function drawAssemblyCounter');
    const cookSectionStart = stationSrc.indexOf('function drawCookingStation');
    const warmSectionStart = stationSrc.indexOf('function drawWarmingCounter');
    const plateSectionStart = stationSrc.indexOf('function drawPlateStackStation');
    const sinkSectionStart = stationSrc.indexOf('function drawSinkStation');
    const trashSectionStart = stationSrc.indexOf('function drawTrashStation');
    const progressSectionStart = stationSrc.indexOf('function drawProgressBar');
    check(
      prepSectionStart !== -1 &&
        asmSectionStart > prepSectionStart &&
        cookSectionStart > asmSectionStart &&
        warmSectionStart > cookSectionStart &&
        plateSectionStart > warmSectionStart &&
        sinkSectionStart > plateSectionStart &&
        trashSectionStart > sinkSectionStart,
      'Estrutura de funções esperada não encontrada em stationRenderer.ts'
    );

    const prepCode = stationSrc.slice(prepSectionStart, asmSectionStart);
    const asmCode = stationSrc.slice(asmSectionStart, cookSectionStart);
    const warmCode = stationSrc.slice(warmSectionStart, plateSectionStart);
    const plateCode = stationSrc.slice(plateSectionStart, sinkSectionStart);
    const sinkCode = stationSrc.slice(sinkSectionStart, trashSectionStart);
    const trashCode = stationSrc.slice(
      trashSectionStart,
      progressSectionStart > trashSectionStart ? progressSectionStart : undefined
    );
    const tailStoveHelpersCode = stationSrc.slice(progressSectionStart);

    // 8.5A Embedded U-counter stations MUST NOT call drawFeet(...); autonomous cooking & Michelin island DO
    check(
      !prepCode.includes('drawFeet(') &&
        !warmCode.includes('drawFeet(') &&
        !plateCode.includes('drawFeet(') &&
        !sinkCode.includes('drawFeet(') &&
        prepCode.includes('drawCounterPlinth(') &&
        warmCode.includes('drawCounterPlinth(') &&
        plateCode.includes('drawCounterPlinth(') &&
        sinkCode.includes('drawCounterPlinth('),
      '[Frente B · Slot 01] Estações integradas à bancada em U (prep, warming, plate_stack, sink) não devem chamar drawFeet(...), devendo usar drawCounterPlinth(...)'
    );
    check(
      asmCode.includes('drawCounterPlinth(') &&
        asmCode.includes('drawFeet(') &&
        asmCode.includes("restaurantId === 'michelin'") &&
        (stationSrc.slice(cookSectionStart, warmSectionStart).includes('drawFeet(') ||
          tailStoveHelpersCode.includes('drawFeet(')),
      '[Frente B · Slot 01] Assembly deve usar drawCounterPlinth na bancada U e manter drawFeet apenas na ilha central Michelin + fogões cooking'
    );

    check(
      prepCode.includes("drawOutlinedLabel(ctx, 'Preparo'") &&
        prepCode.includes('anyPrepping') &&
        prepCode.includes('#9A5622'),
      "[Frente B · Slot 01] drawPrepCounter* deve conter tábuas 3D (#9A5622), rótulo 'Preparo' via drawOutlinedLabel e guarda anyPrepping"
    );
    check(
      sinkCode.includes('bezierCurveTo') &&
        sinkCode.includes('washProgress') &&
        sinkCode.includes('bubbles'),
      '[Frente B · Slot 01] drawSinkStation deve conter torneira curva (bezierCurveTo), cuba profunda e bolhas dinâmicas'
    );
    check(
      trashCode.includes('drawCachedStationBase') &&
        trashCode.includes("drawOutlinedLabel(bCtx, 'Lixo'") &&
        trashCode.includes('botHalf'),
      "[Frente B · Slot 01] drawTrashStation deve conter corpo 2.5D cônico, tampa volumosa, pedal, ícone e rótulo 'Lixo' em drawCachedStationBase"
    );

    // 8.5B Runtime verification of 'Preparo' (all 4 tiers, Lv1 clean fascia, 0 idle icons), Sink foam/stream & Trash spacing
    const probeSave = createTestSave({ currentRestaurant: 'cafe' });
    const probeEngine = new gameMod.GameEngine(
      probeSave,
      gameMod.buildForecast(probeSave),
      () => {},
      () => {}
    );
    const probeEq = probeSave.equipment.cafe;
    const basePrep = probeEngine.stations.find((s) => s.bp.type === 'prep');
    const baseSink = probeEngine.stations.find((s) => s.bp.type === 'sink');
    const baseTrash = probeEngine.stations.find((s) => s.bp.type === 'trash');

    const origProtoFillText = MockCanvasRenderingContext2D.prototype.fillText;
    const origProtoFillRect = MockCanvasRenderingContext2D.prototype.fillRect;
    const origProtoRoundRect = MockCanvasRenderingContext2D.prototype.roundRect;
    const origProtoArc = MockCanvasRenderingContext2D.prototype.arc;
    const drawnTextOps = [];
    const bakeRectOps = [];
    const bakeArcOps = [];

    MockCanvasRenderingContext2D.prototype.fillText = function (text, x, y, maxWidth) {
      drawnTextOps.push({ text: String(text), x, y, ctx: this });
      return origProtoFillText.call(this, text, x, y, maxWidth);
    };
    MockCanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      bakeRectOps.push({ op: 'fillRect', x, y, w, h, ctx: this });
      return origProtoFillRect.call(this, x, y, w, h);
    };
    MockCanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, radii) {
      bakeRectOps.push({ op: 'roundRect', x, y, w, h, ctx: this });
      return origProtoRoundRect.call(this, x, y, w, h, radii);
    };
    MockCanvasRenderingContext2D.prototype.arc = function (x, y, r, sa, ea, ccw) {
      bakeArcOps.push({ x, y, r, ctx: this });
      return origProtoArc.call(this, x, y, r, sa, ea, ccw);
    };

    try {
      // Check all 4 Prep visual variants render 'Preparo' cleanly when idle, and Lv1 fascia has no bar/towel behind label
      const prepVariants = [
        { tag: 'lv1', prepLevel: 1, prepSpec: 'none', slots: 1 },
        { tag: 'lv2', prepLevel: 2, prepSpec: 'none', slots: 2 },
        { tag: 'lv3_mint', prepLevel: 3, prepSpec: 'fast_cut', slots: 2 },
        { tag: 'lv3_blue', prepLevel: 3, prepSpec: 'prep_assist', slots: 3 }
      ];
      for (const pv of prepVariants) {
        drawnTextOps.length = 0;
        bakeRectOps.length = 0;
        const idlePrepProbe = {
          ...basePrep,
          bp: { ...basePrep.bp, id: `prep_qa_probe_idle_${pv.tag}` },
          prepSlots: Array.from({ length: pv.slots }, (_, idx) => ({
            index: idx,
            state: 'idle',
            inputItem: null,
            outputItem: null,
            progress: 0,
            duration: 1.3
          }))
        };
        gameMod.drawStation(
          qaCtx,
          idlePrepProbe,
          'cafe',
          { ...probeEq, prepLevel: pv.prepLevel, prepSpec: pv.prepSpec },
          0.5,
          false,
          {}
        );
        const prepLabelOp = drawnTextOps.find((op) => op.text === 'Preparo');
        check(
          Boolean(prepLabelOp),
          `[Frente B · Slot 01] Rótulo 'Preparo' não foi renderizado na variante ${pv.tag}`
        );

        if (pv.tag === 'lv1') {
          const bCtxUsed = prepLabelOp.ctx;
          const lcx = prepLabelOp.x;
          const labelY = prepLabelOp.y;
          // No wide thin silver shelf bar crossing behind 'Preparo' text band [labelY - 8.5, labelY + 1]
          const collidingBars = bakeRectOps.filter(
            (r) =>
              r.ctx === bCtxUsed &&
              r.op === 'fillRect' &&
              r.w > basePrep.bp.w * 0.5 &&
              r.h >= 2.6 &&
              r.h <= 5 &&
              r.y < labelY + 1 &&
              r.y + r.h > labelY - 8.5
          );
          check(
            collidingBars.length === 0,
            `[Frente B · Slot 01] Barra horizontal cruzando atrás do rótulo 'Preparo' no Lv1: ${JSON.stringify(collidingBars)}`
          );
          // Tea towel on right flank must stay compact (w <= 12) and clear of center label [lcx - 24, lcx + 24]
          const lFrontY = 8 + basePrep.bp.h * 0.62;
          const collidingTowels = bakeRectOps.filter(
            (r) =>
              r.ctx === bCtxUsed &&
              r.op === 'roundRect' &&
              r.y >= lFrontY &&
              r.w >= 8 &&
              r.w <= 20 &&
              r.h >= 12 &&
              r.x < lcx + 34
          );
          check(
            collidingTowels.length === 0,
            `[Frente B · Slot 01] Pano de prato no Lv1 invade a zona central do rótulo 'Preparo': ${JSON.stringify(collidingTowels)}`
          );
          // P1-2 anti-regression: Lv1 drawer pull must sit strictly below tabletop slab and clear above 'Preparo'
          const lv1Tabletop = bakeRectOps.find(
            (r) =>
              r.ctx === bCtxUsed &&
              r.op === 'roundRect' &&
              Math.abs(r.x - 8) < 0.5 &&
              Math.abs(r.y - 10) < 0.5 &&
              Math.abs(r.w - basePrep.bp.w) < 0.5
          );
          const lv1Pull = bakeRectOps.find(
            (r) =>
              r.ctx === bCtxUsed &&
              r.op === 'roundRect' &&
              r.y >= lFrontY &&
              r.w >= 16 &&
              r.w <= 32 &&
              r.h <= 5 &&
              Math.abs(r.x + r.w * 0.5 - lcx) < 2
          );
          const fmtRect = (r) => (r ? `(${r.x.toFixed(1)},${r.y.toFixed(1)},${r.w.toFixed(1)}x${r.h.toFixed(1)})` : 'null');
          check(
            Boolean(lv1Tabletop) &&
              Boolean(lv1Pull) &&
              lv1Pull.y >= lv1Tabletop.y + lv1Tabletop.h + 1 &&
              lv1Pull.y + lv1Pull.h <= labelY - 9,
            `[P1-2 · Consolidação] Puxador do Preparo Lv1 sobrepõe o tampo ou 'Preparo': tabletop=${fmtRect(lv1Tabletop)}, pull=${fmtRect(lv1Pull)}, labelY=${labelY}`
          );
        }
        if (pv.tag === 'lv3_mint') {
          const bCtxUsed = prepLabelOp.ctx;
          const labelY = prepLabelOp.y;
          const lFrontY = 8 + basePrep.bp.h * 0.62;
          const mintControlBar = bakeRectOps.find(
            (r) =>
              r.ctx === bCtxUsed &&
              r.op === 'roundRect' &&
              r.y >= lFrontY &&
              r.y <= lFrontY + 6 &&
              Math.abs(r.w - (basePrep.bp.w - 22)) < 2
          );
          check(
            Boolean(mintControlBar) && mintControlBar.y + mintControlBar.h <= labelY - 9,
            `[P1-2 · Consolidação] Barra de LEDs do Preparo Lv3 Mint invade o rótulo 'Preparo': bar=${mintControlBar ? `${mintControlBar.y.toFixed(1)}..${(mintControlBar.y + mintControlBar.h).toFixed(1)}` : 'null'}, labelY=${labelY}`
          );
        }
      }

      // Hidden while prepping
      drawnTextOps.length = 0;
      const activePrepProbe = {
        ...basePrep,
        bp: { ...basePrep.bp, id: 'prep_qa_probe_busy' },
        prepSlots: [
          {
            index: 0,
            state: 'prepping',
            inputItem: 'raw_dough',
            outputItem: 'prep_dough',
            progress: 0.5,
            duration: 1.3
          }
        ]
      };
      gameMod.drawStation(qaCtx, activePrepProbe, 'cafe', probeEq, 0.5, false, {});
      check(
        !drawnTextOps.some((op) => op.text === 'Preparo'),
        "[Frente B · Slot 01] Rótulo 'Preparo' deve ocultar durante corte ativo (prepping) para não sobrepor a barra de progresso"
      );

      // Trash station: 'Lixo' rendered with clean vertical breathing room below emblem medallion
      drawnTextOps.length = 0;
      bakeArcOps.length = 0;
      const trashProbe = { ...baseTrash, bp: { ...baseTrash.bp, id: 'trash_qa_probe' } };
      gameMod.drawStation(qaCtx, trashProbe, 'cafe', probeEq, 0.5, false, {});
      const lixoOp = drawnTextOps.find((op) => op.text === 'Lixo');
      check(Boolean(lixoOp), "[Frente B · Slot 01] Rótulo 'Lixo' não foi renderizado na Lixeira");
      const emblemArc = bakeArcOps.find(
        (a) => a.ctx === lixoOp.ctx && Math.abs(a.x - lixoOp.x) < 1 && a.r >= 6.5 && a.r <= 9.5
      );
      check(
        Boolean(emblemArc) && lixoOp.y - (emblemArc.y + emblemArc.r) >= 14,
        `[Frente B · Slot 01] Aperto vertical entre medalhão (y=${emblemArc?.y}, r=${emblemArc?.r}) e rótulo 'Lixo' (y=${lixoOp.y})`
      );

      // P1-1 anti-regression: Sink Lv1 & Lv2 cabinet doors must use full lFrontH (doorH >= 16, not flattened to ~10.88)
      for (const sinkLv of [1, 2]) {
        bakeRectOps.length = 0;
        const sinkDoorProbe = { ...baseSink, bp: { ...baseSink.bp, id: `sink_door_probe_lv${sinkLv}` } };
        gameMod.drawStation(qaCtx, sinkDoorProbe, 'cafe', { ...probeEq, sinkLevel: sinkLv }, 0.5, false, {});
        const expectedFrontY = 8 + baseSink.bp.h * 0.66;
        const sinkDoors = bakeRectOps.filter(
          (r) =>
            r.ctx !== qaCtx &&
            r.op === 'roundRect' &&
            Math.abs(r.y - (expectedFrontY + 3)) < 0.5 &&
            r.w >= 30 &&
            r.w <= 45
        );
        check(
          sinkDoors.length === 2 &&
            sinkDoors.every((d) => d.h >= 16 && d.y + d.h <= 8 + baseSink.bp.h - 2),
          `[P1-1 · Consolidação] Portas do gabinete da Pia Lv${sinkLv} achatadas ou fora dos limites: ${sinkDoors.map((d) => `${d.y.toFixed(1)}:${d.h.toFixed(1)}`).join(',')}`
        );
      }

      // P1-3 anti-regression on vectorSprites: no multi-ellipse/arc in single beginPath()+stroke() for dish_double_burger, dish_focaccia & raw_cream
      for (const vecId of ['dish_double_burger', 'dish_focaccia', 'raw_cream']) {
        let pCurves = 0;
        let pHasMove = false;
        let badMulti = 0;
        const origBP = qaCtx.beginPath.bind(qaCtx);
        const origMT = qaCtx.moveTo.bind(qaCtx);
        const origEl = qaCtx.ellipse.bind(qaCtx);
        const origAr = qaCtx.arc.bind(qaCtx);
        const origSt = qaCtx.stroke.bind(qaCtx);
        qaCtx.beginPath = () => {
          pCurves = 0;
          pHasMove = false;
          return origBP();
        };
        qaCtx.moveTo = (...a) => {
          pHasMove = true;
          return origMT(...a);
        };
        qaCtx.ellipse = (...a) => {
          pCurves++;
          return origEl(...a);
        };
        qaCtx.arc = (...a) => {
          pCurves++;
          return origAr(...a);
        };
        qaCtx.stroke = (...a) => {
          if (pCurves >= 2 && !pHasMove) badMulti++;
          return origSt(...a);
        };
        try {
          gameMod.drawItemIcon(qaCtx, vecId, 0, 0, 32);
          check(
            badMulti === 0,
            `[P1-3 · Consolidação] ${vecId} ainda possui múltiplos ellipse/arc no mesmo beginPath()+stroke() (${badMulti})`
          );
        } finally {
          qaCtx.beginPath = origBP;
          qaCtx.moveTo = origMT;
          qaCtx.ellipse = origEl;
          qaCtx.arc = origAr;
          qaCtx.stroke = origSt;
        }
      }

      // Runtime check: embedded U-counter stations emit 0 drawFeet puddles (ry===2.4), while Michelin island & cooking DO emit 2 puddles, and all stay inside STATION_PAD=8 offscreen bounds
      const bakeEllipseOps = [];
      const bakeBezierOps = [];
      const origProtoEllipse = MockCanvasRenderingContext2D.prototype.ellipse;
      const origProtoBezier = MockCanvasRenderingContext2D.prototype.bezierCurveTo;
      MockCanvasRenderingContext2D.prototype.ellipse = function (x, y, rx, ry, rot, sa, ea, ccw) {
        bakeEllipseOps.push({ x, y, rx, ry, ctx: this });
        return origProtoEllipse.call(this, x, y, rx, ry, rot, sa, ea, ccw);
      };
      MockCanvasRenderingContext2D.prototype.bezierCurveTo = function (cp1x, cp1y, cp2x, cp2y, x, y) {
        bakeBezierOps.push({ cp1x, cp1y, cp2x, cp2y, x, y, ctx: this });
        return origProtoBezier.call(this, cp1x, cp1y, cp2x, cp2y, x, y);
      };
      try {
        const checkStationFootprintAndPad = (stObj, rId, eqObj, expectFeet) => {
          bakeRectOps.length = 0;
          bakeEllipseOps.length = 0;
          bakeBezierOps.length = 0;
          const keepExactId = rId === 'michelin' && stObj.bp.id === 'assembly_main';
          const probeScale = keepExactId ? 1.5 : 1;
          const uniqueSt = {
            ...stObj,
            bp: {
              ...stObj.bp,
              id: keepExactId
                ? stObj.bp.id
                : `${stObj.bp.id}_padprobe_${rId}_${expectFeet ? 'ft' : 'pl'}`
            }
          };
          qaCtx.save();
          if (probeScale !== 1) qaCtx.scale(probeScale, probeScale);
          gameMod.drawStation(qaCtx, uniqueSt, rId, eqObj, 0.5, false, {});
          qaCtx.restore();
          const footPuddles = bakeEllipseOps.filter(
            (e) => e.ctx !== qaCtx && Math.abs(e.ry - 2.4) < 0.05 && e.rx >= 5 && e.rx <= 9.5
          );
          if (expectFeet) {
            check(
              footPuddles.length === 2,
              `[Frente B · Slot 01] Estação autônoma ${stObj.bp.type} (${rId}) deveria desenhar 2 pés (drawFeet), obteve ${footPuddles.length}`
            );
          } else {
            check(
              footPuddles.length === 0,
              `[Frente B · Slot 01] Estação integrada ${stObj.bp.type} (${rId}) não deve desenhar pés soltos (drawFeet) em runtime, obteve ${footPuddles.length}`
            );
          }
          const maxLogicalW = stObj.bp.w + 16;
          const maxLogicalH = stObj.bp.h + 16;
          const expectedCanvasW = Math.ceil(maxLogicalW * probeScale);
          for (const rOp of bakeRectOps) {
            if (rOp.ctx === qaCtx || rOp.ctx.canvas.width !== expectedCanvasW) continue;
            check(
              rOp.x >= 0 && rOp.y >= 0 && rOp.x + rOp.w <= maxLogicalW && rOp.y + rOp.h <= maxLogicalH,
              `[Frente B · Slot 01] Clipping fora de STATION_PAD=8 em ${stObj.bp.type} (${rId}): rect=(${rOp.x},${rOp.y},${rOp.w}x${rOp.h}) vs ${maxLogicalW}x${maxLogicalH}`
            );
          }
          for (const bz of bakeBezierOps) {
            if (bz.ctx === qaCtx || bz.ctx.canvas.width !== expectedCanvasW) continue;
            check(
              bz.cp1y >= 1 && bz.cp2y >= 1 && bz.y <= maxLogicalH - 1,
              `[Frente B · Slot 01] Curva bezier da torneira extrapolou STATION_PAD=8 em ${stObj.bp.type}: cp1y=${bz.cp1y}, cp2y=${bz.cp2y}`
            );
          }
        };

        // Exhaustive check across ALL 8 maps for embedded U-counter stations vs Michelin island & cooking
        for (const rId of EXPECTED_RESTAURANTS) {
          const rSave = createTestSave({ currentRestaurant: rId });
          const rEng = new gameMod.GameEngine(rSave, gameMod.buildForecast(rSave), () => {}, () => {});
          const rEq = rSave.equipment[rId];
          for (const stCandidate of rEng.stations) {
            const stType = stCandidate.bp.type;
            if (stType === 'prep' || stType === 'warming' || stType === 'plate_stack' || stType === 'sink') {
              checkStationFootprintAndPad(stCandidate, rId, rEq, false);
            } else if (stType === 'assembly') {
              const expectIslandFeet = rId === 'michelin' && stCandidate.bp.id === 'assembly_main';
              checkStationFootprintAndPad(stCandidate, rId, rEq, expectIslandFeet);
            } else if (stType === 'cooking') {
              checkStationFootprintAndPad(stCandidate, rId, rEq, true);
            }
          }
        }
      } finally {
        MockCanvasRenderingContext2D.prototype.ellipse = origProtoEllipse;
        MockCanvasRenderingContext2D.prototype.bezierCurveTo = origProtoBezier;
      }
    } finally {
      MockCanvasRenderingContext2D.prototype.fillText = origProtoFillText;
      MockCanvasRenderingContext2D.prototype.fillRect = origProtoFillRect;
      MockCanvasRenderingContext2D.prototype.roundRect = origProtoRoundRect;
      MockCanvasRenderingContext2D.prototype.arc = origProtoArc;
    }

    // Verify Sink (Lv1 & Lv2, idle vs dirty+washing) emits 0 main-canvas gradients after warmup & adds active water/foam draws
    for (const sinkLv of [1, 2]) {
      const eqSink = { ...probeEq, sinkLevel: sinkLv };
      const sinkIdle = { ...baseSink, dirtyCount: 0, washProgress: 0 };
      const sinkActive = { ...baseSink, dirtyCount: 3, washProgress: 0.55 };

      // Warmup
      gameMod.drawStation(qaCtx, sinkIdle, 'cafe', eqSink, 1.0, false, {});
      gameMod.drawStation(qaCtx, sinkActive, 'cafe', eqSink, 1.0, false, {});

      qaCtx.resetTelemetry();
      gameMod.drawStation(qaCtx, sinkIdle, 'cafe', eqSink, 1.016, false, {});
      const idleDc = qaCtx.drawCalls;
      check(
        qaCtx.gradientCalls === 0 && qaCtx.nanArgCount === 0 && qaCtx.stackDepth === 0,
        `Pia Lv${sinkLv} idle vazou gradiente/NaN/stack em steady-state`
      );

      qaCtx.resetTelemetry();
      gameMod.drawStation(qaCtx, sinkActive, 'cafe', eqSink, 1.016, false, {});
      check(
        qaCtx.gradientCalls === 0 &&
          qaCtx.nanArgCount === 0 &&
          qaCtx.stackDepth === 0 &&
          qaCtx.drawCalls >= idleDc + 6,
        `Pia Lv${sinkLv} ativa deve renderizar jato d'água + espuma + prato sujo em 0 grad/frame (idleDc=${idleDc}, activeDc=${qaCtx.drawCalls}, grad=${qaCtx.gradientCalls})`
      );
    }

    // 8.5C Static + runtime audit of drawItemIcon across ALL 119 ItemIds (0 gradients, 2-tone cel-shading, #2B1B17)
    const drawItemIconIdx = vecSrc.indexOf('export function drawItemIcon');
    check(drawItemIconIdx !== -1, 'export function drawItemIcon não encontrado em vectorSprites.ts');
    const drawItemIconBody = vecSrc.slice(drawItemIconIdx);
    check(
      !/create(?:Linear|Radial|Conic)Gradient/.test(drawItemIconBody),
      '[Frente B · Slot 01] Proibido chamar create*Gradient dentro de drawItemIcon em vectorSprites.ts'
    );

    const priorityVectorItems = [
      'raw_coffee',
      'raw_dough',
      'prep_dough',
      'raw_milk',
      'raw_chocolate',
      'raw_cheese',
      'raw_pepperoni',
      'raw_strawberry',
      'prep_strawberry',
      'raw_fruit',
      'raw_fish',
      'prep_fish',
      'raw_shrimp',
      'baked_donut',
      'baked_cake',
      'raw_pizza_margherita',
      'raw_pizza_pepperoni',
      'raw_pizza_veggie',
      'raw_calzone',
      'raw_focaccia',
      'raw_pizza_supreme',
      'raw_salmon',
      'prep_salmon',
      'raw_rice',
      'cooked_rice',
      'raw_nori',
      'raw_noodle',
      'prep_noodle',
      'raw_matcha',
      'raw_tempura_mix',
      'raw_ribeye',
      'prep_ribeye',
      'raw_garlic',
      'prep_garlic',
      'raw_butter',
      'herb_sauce',
      'raw_corn',
      'prep_corn',
      'raw_rustic_potato',
      'raw_truffle',
      'prep_truffle',
      'raw_lobster',
      'prep_lobster',
      'cooked_lobster',
      'raw_duck',
      'prep_duck',
      'cooked_duck',
      'raw_cream',
      'raw_berry',
      'prep_berry',
      'raw_risotto_base',
      'raw_creme_base'
    ];

    const heroCelShadedIngredients = [
      'raw_coffee',
      'raw_dough',
      'prep_dough',
      'raw_milk',
      'raw_chocolate',
      'raw_cheese',
      'raw_fish',
      'prep_fish',
      'raw_butter',
      'raw_nori',
      'raw_cream',
      'raw_truffle'
    ];
    const heroCelShadedDishes = [
      'dish_double_burger',
      'dish_pizza_supreme',
      'dish_choco_cake',
      'dish_shrimp_salad',
      'dish_ceviche',
      'dish_ramen'
    ];

    const allItemIds = Object.keys(gameMod.INGREDIENTS);
    check(
      allItemIds.length >= 119,
      `Esperava >= 119 ItemIds em INGREDIENTS, obteve ${allItemIds.length}`
    );

    // Pass 1: Cold check on target ctx across sizes 16, 24, 28, 34, 36, 48 + multi-pass cel-shading verification
    for (const itemId of allItemIds) {
      const def = gameMod.INGREDIENTS[itemId];
      for (const sz of [16, 24, 28, 34, 36, 48]) {
        qaCtx.resetTelemetry();
        gameMod.drawItemIcon(qaCtx, itemId, 180, 180, sz);
        check(
          qaCtx.gradientCalls === 0,
          `[Frente B · Slot 01] drawItemIcon('${itemId}', size=${sz}) invocou ${qaCtx.gradientCalls} gradiente(s) no canvas principal`
        );
        check(
          qaCtx.nanArgCount === 0 && qaCtx.stackDepth === 0,
          `drawItemIcon('${itemId}', size=${sz}) falhou: nan=${qaCtx.nanArgCount}, stack=${qaCtx.stackDepth}`
        );
        if (sz === 36 && !def.spriteKey && itemId !== 'dirty_plate') {
          const minDraws = def.isDish ? 3 : 4;
          check(
            qaCtx.drawCalls >= minDraws,
            `[Frente B · Slot 01] Ícone vetorial '${itemId}' simples demais (${qaCtx.drawCalls} drawCalls < ${minDraws}; esperado cel-shading 2 tons + contorno #2B1B17 + brilho)`
          );
        }
      }
    }
    for (const pItem of priorityVectorItems) {
      check(Boolean(gameMod.INGREDIENTS[pItem]), `Ingrediente prioritário ausente: ${pItem}`);
    }

    // Deep cel-shading 2-tone + #2B1B17 outline audit on hero ingredients & enriched vector dishes
    {
      const seenFills = new Set();
      const seenStrokes = new Set();
      const origFill = qaCtx.fill.bind(qaCtx);
      const origFillRect = qaCtx.fillRect.bind(qaCtx);
      const origStroke = qaCtx.stroke.bind(qaCtx);
      const origStrokeRect = qaCtx.strokeRect.bind(qaCtx);
      qaCtx.fill = (...args) => {
        if (typeof qaCtx.fillStyle === 'string') seenFills.add(qaCtx.fillStyle.toLowerCase());
        return origFill(...args);
      };
      qaCtx.fillRect = (x, y, w, h) => {
        if (typeof qaCtx.fillStyle === 'string') seenFills.add(qaCtx.fillStyle.toLowerCase());
        return origFillRect(x, y, w, h);
      };
      qaCtx.stroke = (...args) => {
        if (typeof qaCtx.strokeStyle === 'string') seenStrokes.add(qaCtx.strokeStyle.toLowerCase());
        return origStroke(...args);
      };
      qaCtx.strokeRect = (x, y, w, h) => {
        if (typeof qaCtx.strokeStyle === 'string') seenStrokes.add(qaCtx.strokeStyle.toLowerCase());
        return origStrokeRect(x, y, w, h);
      };
      try {
        for (const pIngId of priorityVectorItems) {
          seenFills.clear();
          seenStrokes.clear();
          qaCtx.resetTelemetry();
          gameMod.drawItemIcon(qaCtx, pIngId, 180, 180, 36);
          check(
            seenStrokes.has('#2b1b17') && seenFills.size >= 2 && qaCtx.drawCalls >= 4,
            `[Frente B · Slot 01] Ingrediente vetorial '${pIngId}' deve ter cel-shading >=2 tons + contorno #2B1B17 (fills=${seenFills.size}, dc=${qaCtx.drawCalls}, outline=${seenStrokes.has('#2b1b17')})`
          );
        }
        for (const ingId of heroCelShadedIngredients) {
          seenFills.clear();
          seenStrokes.clear();
          qaCtx.resetTelemetry();
          gameMod.drawItemIcon(qaCtx, ingId, 180, 180, 36);
          check(
            seenStrokes.has('#2b1b17') && seenFills.size >= 3 && qaCtx.drawCalls >= 6,
            `[Frente B · Slot 01] Ingrediente prioritário '${ingId}' requer cel-shading 2 tons + reflexo (>=3 fills, >=6 drawCalls) e contorno #2B1B17 (fills=${seenFills.size}, dc=${qaCtx.drawCalls}, outline=${seenStrokes.has('#2b1b17')})`
          );
        }
        for (const dishId of heroCelShadedDishes) {
          seenFills.clear();
          seenStrokes.clear();
          qaCtx.resetTelemetry();
          gameMod.drawItemIcon(qaCtx, dishId, 180, 180, 36);
          check(
            seenStrokes.has('#2b1b17') && seenFills.size >= 4 && qaCtx.drawCalls >= 9,
            `[Frente B · Slot 01] Prato vetorial '${dishId}' requer cel-shading em 2 tons + reflexos (>=4 fills, >=9 drawCalls) e contorno #2B1B17 (fills=${seenFills.size}, dc=${qaCtx.drawCalls}, outline=${seenStrokes.has('#2b1b17')})`
          );
        }
      } finally {
        qaCtx.fill = origFill;
        qaCtx.fillRect = origFillRect;
        qaCtx.stroke = origStroke;
        qaCtx.strokeRect = origStrokeRect;
      }
    }

    // Pass 2: Warm steady-state check across all 119 ItemIds -> 0 global gradients too (plateStampCache hit)
    qaCtx.resetTelemetry();
    MockCanvasRenderingContext2D.resetGlobalTelemetry();
    for (const itemId of allItemIds) {
      gameMod.drawItemIcon(qaCtx, itemId, 180, 180, 36);
    }
    check(
      qaCtx.gradientCalls === 0 &&
        MockCanvasRenderingContext2D.globalGradientCalls === 0 &&
        MockCanvasRenderingContext2D.globalNanArgCount === 0,
      `drawItemIcon steady-state alocou gradientes/NaN: grad=${qaCtx.gradientCalls}/${MockCanvasRenderingContext2D.globalGradientCalls}`
    );

    // -----------------------------------------------------------------------
    // 8.6 Alinhamento de Áreas de Toque (Desktop + Mobile Portrait/Landscape) & HUD
    // -----------------------------------------------------------------------
    const viewports = [
      { label: 'desktop_1280x720', vw: 1280, vh: 720, dpr: 1, left: 0, top: 0 },
      { label: 'mobile_small_667x375', vw: 667, vh: 375, dpr: 2, left: 0, top: 0 },
      { label: 'mobile_portrait_390x844', vw: 390, vh: 844, dpr: 3, left: 0, top: 0 },
      { label: 'mobile_landscape_844x390', vw: 844, vh: 390, dpr: 2, left: 12, top: 6 },
      { label: 'mobile_ultrawide_932x430', vw: 932, vh: 430, dpr: 3, left: 0, top: 0 }
    ];

    const prevInnerW = dom.window.innerWidth;
    const prevInnerH = dom.window.innerHeight;
    const prevDpr = dom.window.devicePixelRatio;
    let totalTouchHitsVerified = 0;

    try {
      for (const vp of viewports) {
        dom.window.innerWidth = vp.vw;
        dom.window.innerHeight = vp.vh;
        dom.window.devicePixelRatio = vp.dpr;

        const cssRect = {
          left: vp.left,
          top: vp.top,
          width: vp.vw,
          height: vp.vh,
          right: vp.left + vp.vw,
          bottom: vp.top + vp.vh,
          x: vp.left,
          y: vp.top
        };

        const vpCanvas = dom.createCanvas(960, 540);
        vpCanvas.parentElement.getBoundingClientRect = () => cssRect;
        vpCanvas.getBoundingClientRect = () => cssRect;
        const vpCtx = vpCanvas.getContext('2d');
        const vpRenderer = new gameMod.GameRenderer(vpCanvas);
        vpRenderer.resize();

        const effDpr = Math.min(vp.dpr, 2);
        const expectedCw = Math.floor(vp.vw * effDpr);
        const expectedCh = Math.floor(vp.vh * effDpr);
        check(
          vpCanvas.width === expectedCw && vpCanvas.height === expectedCh,
          `${vp.label}: resize() backing store esperado ${expectedCw}x${expectedCh}, obteve ${vpCanvas.width}x${vpCanvas.height}`
        );

        const worldScale = Math.min(expectedCw / 960, expectedCh / 540);
        const offsetX = (expectedCw - 960 * worldScale) / 2;
        const offsetY = (expectedCh - 540 * worldScale) / 2;
        const canvasCssDpr = expectedCw / vp.vw;

        const worldToClient = (wx, wy) => ({
          clientX: cssRect.left + (offsetX + wx * worldScale) / canvasCssDpr,
          clientY: cssRect.top + (offsetY + wy * worldScale) / canvasCssDpr
        });

        for (const restId of EXPECTED_RESTAURANTS) {
          const save = createTestSave({
            currentRestaurant: restId,
            controlMode: 'walk',
            graphicsQuality: 'high'
          });
          const validSpec =
            gameMod.COOKING_SPECS.find((sp) => sp.forRestaurants.includes(restId))?.id || 'none';
          save.equipment[restId] = {
            ...save.equipment[restId],
            cookingLevel: 3,
            cookingSpec: validSpec
          };

          let latestSnap = null;
          const engine = new gameMod.GameEngine(
            save,
            gameMod.buildForecast(save),
            (snap) => {
              latestSnap = snap;
            },
            () => {}
          );
          engine.customers = [];

          // Render frame at this viewport resolution & validate HUD DOM without overlap
          vpCtx.resetTelemetry();
          vpRenderer.render(engine);
          check(
            vpCtx.stackDepth === 0 && vpCtx.nanArgCount === 0,
            `${vp.label}/${restId}: render falhou (stack=${vpCtx.stackDepth}, nan=${vpCtx.nanArgCount})`
          );

          const hudRoot = dom.document.createElement('div');
          const hud = new gameMod.HudView(hudRoot, () => 'walk', () => {}, () => {}, () => {});
          hud.show();
          if (latestSnap) hud.render(latestSnap, save.coins, save.reputation);
          check(
            Boolean(hudRoot.querySelector('#hud-timer-pill')) &&
              Boolean(hudRoot.querySelector('#hud-pause-btn')) &&
              Boolean(hudRoot.querySelector('#hud-hands-text')),
            `${vp.label}/${restId}: elementos críticos do HUD ausentes`
          );
          hud.hide();

          const resetChefAtDoorway = () => {
            engine.pendingTarget = null;
            engine.queuedTarget = null;
            engine.chefWaypoints = [];
            engine.chefActionTimer = 0;
            engine.chefX = 460;
            engine.chefY = 290;
          };

          // Letterbox / pillarbox guard: tapping deep in top/bottom letterbox (portrait) or left/right pillarbox (ultrawide landscape) must not falsely hit stations/tables
          if (vp.label === 'mobile_portrait_390x844') {
            resetChefAtDoorway();
            const letterboxTop = vpRenderer.clientToWorld(vp.left + vp.vw * 0.5, vp.top + 8);
            const letterboxBot = vpRenderer.clientToWorld(vp.left + vp.vw * 0.5, vp.top + vp.vh - 8);
            check(
              letterboxTop.y < 0 && letterboxBot.y > 540,
              `${vp.label}: faixas superior/inferior de letterbox devem mapear para y < 0 e y > 540`
            );
            engine.handleWorldTap(letterboxTop.x, letterboxTop.y);
            engine.handleWorldTap(letterboxBot.x, letterboxBot.y);
            check(
              engine.pendingTarget === null,
              `${vp.label}/${restId}: toque fora do mundo (letterbox) acionou alvo indevido`
            );
          } else if (vp.label === 'mobile_ultrawide_932x430') {
            resetChefAtDoorway();
            const pillarLeft = vpRenderer.clientToWorld(vp.left + 4, vp.top + vp.vh * 0.5);
            const pillarRight = vpRenderer.clientToWorld(vp.left + vp.vw - 4, vp.top + vp.vh * 0.5);
            check(
              pillarLeft.x < 0 && pillarRight.x > 960,
              `${vp.label}: faixas laterais de pillarbox devem mapear para x < 0 (${pillarLeft.x.toFixed(1)}) e x > 960 (${pillarRight.x.toFixed(1)})`
            );
            engine.handleWorldTap(pillarLeft.x, pillarLeft.y);
            engine.handleWorldTap(pillarRight.x, pillarRight.y);
            check(
              engine.pendingTarget === null,
              `${vp.label}/${restId}: toque fora do mundo (pillarbox lateral) acionou alvo indevido`
            );
          }

          // Tap center + 4 near-edges of EVERY station across all 8 restaurants
          for (const st of engine.stations) {
            const { bp } = st;
            // HUD top bar sits in y < 48; verify station interactive rect stays clear below HUD
            check(
              bp.y >= 60 && bp.y + bp.h <= 520,
              `${restId}.${bp.id}: estação (${bp.y}..${bp.y + bp.h}) invade faixa segura do HUD`
            );

            const insetX = Math.min(6, bp.w * 0.2);
            const insetY = Math.min(6, bp.h * 0.2);
            const stationTapPoints = [
              [bp.x + bp.w * 0.5, bp.y + bp.h * 0.5, 'center'],
              [bp.x + insetX, bp.y + bp.h * 0.5, 'left_edge'],
              [bp.x + bp.w - insetX, bp.y + bp.h * 0.5, 'right_edge'],
              [bp.x + bp.w * 0.5, bp.y + insetY, 'top_edge'],
              [bp.x + bp.w * 0.5, bp.y + bp.h - insetY, 'bottom_edge']
            ];

            for (const [wx, wy, tag] of stationTapPoints) {
              resetChefAtDoorway();
              const { clientX, clientY } = worldToClient(wx, wy);
              const projected = vpRenderer.clientToWorld(clientX, clientY);
              check(
                Math.abs(projected.x - wx) < 0.05 && Math.abs(projected.y - wy) < 0.05,
                `${vp.label}/${restId}.${bp.id}(${tag}): desvio em clientToWorld (${projected.x.toFixed(3)},${projected.y.toFixed(3)} vs ${wx},${wy})`
              );

              engine.handleWorldTap(projected.x, projected.y);
              check(
                engine.pendingTarget?.kind === 'station' && engine.pendingTarget.id === bp.id,
                `${vp.label}/${restId}: toque em ${bp.id} (${tag}: ${wx.toFixed(1)},${wy.toFixed(1)}) selecionou '${engine.pendingTarget?.kind}:${engine.pendingTarget?.id}'`
              );
              totalTouchHitsVerified++;
            }

            // Multi-burner 1:1 touch precision on 4-burner cooking station
            if (bp.type === 'cooking' && st.burners && st.burners.length > 1) {
              const eq = save.equipment[restId];
              for (let bi = 0; bi < st.burners.length; bi++) {
                resetChefAtDoorway();
                const bPos = gameMod.getBurnerPosition(bp, st.burners.length, bi, restId, eq);
                const { clientX, clientY } = worldToClient(bPos.x, bPos.y);
                const projected = vpRenderer.clientToWorld(clientX, clientY);
                engine.handleWorldTap(projected.x, projected.y);
                check(
                  engine.pendingTarget?.kind === 'station' &&
                    engine.pendingTarget.id === bp.id &&
                    engine.pendingTarget.burnerIndex === bi,
                  `${vp.label}/${restId}: toque na boca #${bi} de ${bp.id} selecionou burnerIndex=${engine.pendingTarget?.burnerIndex}`
                );
                totalTouchHitsVerified++;
              }
            }
          }

          // Tap center + enlarged (+15%) chairs/edges of EVERY dining table across all 8 restaurants
          for (const tb of engine.rest.tables) {
            const tableTapPoints = [
              [tb.x, tb.y, 'center'],
              [tb.x - 48, tb.y + 3, 'left_chair_115pct'],
              [tb.x + 48, tb.y + 3, 'right_chair_115pct'],
              [tb.x, tb.y - 22, 'top_rim_115pct'],
              [tb.x, tb.y + 26, 'pedestal_115pct']
            ];

            for (const [wx, wy, tag] of tableTapPoints) {
              resetChefAtDoorway();
              const { clientX, clientY } = worldToClient(wx, wy);
              const projected = vpRenderer.clientToWorld(clientX, clientY);
              check(
                Math.abs(projected.x - wx) < 0.05 && Math.abs(projected.y - wy) < 0.05,
                `${vp.label}/${restId}.${tb.id}(${tag}): desvio em clientToWorld`
              );

              engine.handleWorldTap(projected.x, projected.y);
              check(
                engine.pendingTarget?.kind === 'table' && engine.pendingTarget.id === tb.id,
                `${vp.label}/${restId}: toque na mesa ${tb.id} (${tag}: ${wx},${wy}) selecionou '${engine.pendingTarget?.kind}:${engine.pendingTarget?.id}'`
              );
              totalTouchHitsVerified++;
            }
          }
        }
      }
    } finally {
      dom.window.innerWidth = prevInnerW;
      dom.window.innerHeight = prevInnerH;
      dom.window.devicePixelRatio = prevDpr;
    }

    return `Chef scale=${chefWorldScale} | Mesas ${tableVisualScale}x (HL>=122x74, seatOffset=-7, aqGuard<=350, 8 foliage) | Bancada U (${standPointsChecked} standPts + sombra contínua + prop guard) | Luz solar <=460 | Estações s/ pés flutuantes + Preparo Lv1..3 + ${allItemIds.length} ícones 0 grad/frame | ${totalTouchHitsVerified} toques 1:1 (desktop+mobile)`;
  }
);

/* =========================================================================
 * BLOCO 9 · NOVAS FUNCIONALIDADES, UX P0/P1, ECONOMIA -60%, PETS/CLARA & ÁUDIO
 * ========================================================================= */

await runSection(
  '9A',
  'Teste A · Regra de 0 Estrelas (0..3★), Progressão Justa & DaySummaryModal Worried',
  () => {
    check(typeof gameMod.calculateDayStars === 'function', 'calculateDayStars não exportado de economy.ts');
    check(gameMod.calculateDayStars(0, 8, 0, 0, 'normal') === 0, '0 pratos deve retornar 0★');
    check(gameMod.calculateDayStars(1, 8, 0, 0, 'normal') === 0, '1 prato (< minForOneStar=2) deve retornar 0★');
    check(gameMod.calculateDayStars(2, 8, 0, 0, 'normal') === 1, 'minForOneStar (2) deve retornar 1★');
    check(gameMod.calculateDayStars(4, 8, 0, 0, 'normal') === 2, 'ratio >= 0.5 (4/7) deve retornar 2★');
    check(gameMod.calculateDayStars(6, 8, 0, 0, 'normal') === 3, 'ratio >= 0.85 limpo (6/7) deve retornar 3★');
    check(
      gameMod.calculateDayStars(6, 8, 1, 0, 'extreme') === 2,
      'Extreme com 1 cliente perdido não deve conceder 3★ (esperado 2★)'
    );

    // Spy audio.sad vs audio.victory on 0-dish finish (early abort AND full timeout!)
    let sadCalls = 0;
    let victoryCalls = 0;
    const origSad = gameMod.audio.sad.bind(gameMod.audio);
    const origVictory = gameMod.audio.victory.bind(gameMod.audio);
    gameMod.audio.sad = () => {
      sadCalls++;
      return origSad();
    };
    gameMod.audio.victory = () => {
      victoryCalls++;
      return origVictory();
    };

    let zeroEarlyRes = null;
    let zeroTimeoutRes = null;
    try {
      const sEarly = createTestSave({ currentRestaurant: 'diner', difficultyMode: 'normal' });
      const eEarly = new gameMod.GameEngine(sEarly, gameMod.buildForecast(sEarly), () => {}, (r) => {
        zeroEarlyRes = r;
      });
      eEarly.dishesServed = 0;
      eEarly.timeElapsed = 30;
      eEarly.finishDay();
      check(zeroEarlyRes?.stars === 0, `Abort 0 pratos deve retornar 0★ (obteve ${zeroEarlyRes?.stars})`);
      check(sEarly.daysCompleted === 0, `Abort 0 pratos não deve incrementar daysCompleted (${sEarly.daysCompleted})`);

      const sTimeout = createTestSave({
        currentRestaurant: 'diner',
        difficultyMode: 'extreme',
        unlockedRestaurants: ['diner', 'cafe']
      });
      sTimeout.staff.manager = { hired: true, level: 2, uniformColor: '#FFFFFF' };
      const eTimeout = new gameMod.GameEngine(sTimeout, gameMod.buildForecast(sTimeout), () => {}, (r) => {
        zeroTimeoutRes = r;
      });
      eTimeout.dishesServed = 0;
      eTimeout.timeElapsed = 135;
      eTimeout.finishDay();
      check(zeroTimeoutRes?.stars === 0, `Timeout 0 pratos deve retornar 0★ (obteve ${zeroTimeoutRes?.stars})`);
      check(
        sTimeout.daysCompleted === 0 &&
          (sTimeout.extremeDaysCompleted || 0) === 0 &&
          sTimeout.restaurantDays.diner === 1 &&
          zeroTimeoutRes?.managerIncome === 0,
        `Timeout com 0 pratos não deve incrementar vitórias/daysCompleted/restaurantDays/managerIncome (days=${sTimeout.daysCompleted}, extreme=${sTimeout.extremeDaysCompleted}, restDay=${sTimeout.restaurantDays.diner}, mgr=${zeroTimeoutRes?.managerIncome})`
      );
      check(sadCalls >= 2 && victoryCalls === 0, `0★ deve tocar audio.sad() e nunca audio.victory() (sad=${sadCalls}, victory=${victoryCalls})`);
    } finally {
      gameMod.audio.sad = origSad;
      gameMod.audio.victory = origVictory;
    }

    // DaySummaryModal with 0★: aria-label="0 de 3 estrelas", "Expediente Difícil", pose 'worried'
    const sumRoot = dom.document.createElement('div');
    const sumModal = new gameMod.DaySummaryModal(sumRoot);
    const sSum = createTestSave({ restaurantName: 'Bistrô da Clara', equippedPet: 'clara' });
    sumModal.open(sSum, zeroTimeoutRes, () => {});
    check(
      sumRoot.innerHTML.includes('aria-label="0 de 3 estrelas"'),
      'DaySummaryModal 0★ deve conter aria-label="0 de 3 estrelas"'
    );
    check(
      sumRoot.innerHTML.includes('Expediente Difícil'),
      'DaySummaryModal 0★ deve exibir mensagem encorajadora "Expediente Difícil"'
    );
    check(
      sumRoot.innerHTML.includes('Bistrô da Clara'),
      'DaySummaryModal deve exibir nome customizado do restaurante'
    );
    const sumSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'ui', 'daySummary.ts'), 'utf8');
    check(
      sumSrc.includes("'worried'") && sumSrc.includes('isZeroStars'),
      "DaySummaryModal deve usar pose 'worried' quando stars === 0"
    );
    sumModal.close();

    return '0★ (early+timeout) sem vitórias + progressão 1..3★ + DaySummaryModal worried OK';
  }
);

await runSection(
  '9B',
  'Teste B · Livro de Receitas Independente no HUD & Pausa (Não Fecha se Cliente Sair)',
  () => {
    const hudRoot = dom.document.createElement('div');
    let bookToggleClicks = 0;
    const hud = new gameMod.HudView(
      hudRoot,
      () => 'walk',
      () => {},
      () => {},
      () => {},
      () => {
        bookToggleClicks++;
        engine?.closeRecipeGuide();
        hud.toggleRecipeBook(
          'diner',
          1,
          engine ? engine.getAvailableKitchenItems() : [],
          'Bistrô da Clara'
        );
      }
    );
    hud.show();

    const save = createTestSave({ currentRestaurant: 'diner', controlMode: 'teleport' });
    let latestSnap = null;
    const engine = new gameMod.GameEngine(save, gameMod.buildForecast(save), (snap) => {
      latestSnap = snap;
      hud.render(snap, save.coins, save.reputation);
    }, () => {});
    engine.flushHud();

    // #hud-recipes-btn exists alongside all 14 legacy IDs
    check(hudRoot.innerHTML.includes('id="hud-recipes-btn"'), 'HUD perdeu botão #hud-recipes-btn');
    const recBtn = hudRoot.querySelector('#hud-recipes-btn');
    check(Boolean(recBtn), 'querySelector(#hud-recipes-btn) nulo');

    // Open recipe book independently with 0 customers seated
    engine.customers = [];
    recBtn.click();
    check(bookToggleClicks === 1 && hud.isRecipeBookOpen(), 'Clique em #hud-recipes-btn deve abrir o Livro de Receitas independente');

    const anchor = hudRoot.querySelector('.recipe-guide-anchor');
    check(Boolean(anchor) && !anchor.classList.contains('hidden'), 'Âncora .recipe-guide-anchor deve ficar visível no modo livro');
    check(
      anchor.innerHTML.includes('Salada Fresca') || anchor.innerHTML.includes('Batata Frita'),
      'Livro de Receitas deve exibir receitas desbloqueadas do restaurante atual'
    );
    check(
      anchor.innerHTML.includes('Bistrô da Clara'),
      'REV-03: Livro de Receitas deve exibir o nome customizado do restaurante'
    );

    // REV-03: kitchenItems propagated to open Recipe Book (mark prep_lettuce ready on Salada Fresca)
    engine.holding = ['prep_lettuce'];
    engine.flushHud();
    check(
      latestSnap?.kitchenItems.includes('prep_lettuce') && anchor.innerHTML.includes('is-ready'),
      'REV-03: Livro de Receitas aberto deve receber kitchenItems reais e marcar ingredientes prontos'
    );
    engine.holding = [];

    // Seat a customer, make them lose all patience and leave angry -> independent book MUST stay open!
    const tb = engine.rest.tables[0];
    engine.customers = [
      {
        id: 8801,
        animalId: 'cat_orange',
        name: 'Mingau Impaciente',
        tableId: tb.id,
        x: tb.x - 40,
        y: tb.y + 4,
        targetX: tb.x - 40,
        targetY: tb.y + 4,
        state: 'waiting',
        order: 'dish_fries',
        patience: 0.05,
        maxPatience: 40,
        eatTimer: 0,
        animPhase: 0,
        isRegularSpecial: false,
        speechTimer: 0
      }
    ];
    // REV-03: tapping customer "?" while Book is open syncs active dish to customer's order
    const bPosMap = engine.getResolvedOrderBubblePositions();
    const bPos = bPosMap.get(8801);
    engine.handleWorldTap(bPos.x, bPos.y);
    check(
      hud.isRecipeBookOpen() && anchor.innerHTML.includes('Batata Frita'),
      'REV-03: clique no balão ? com Livro aberto deve sincronizar prato ativo para Batata Frita'
    );
    engine.update(0.2);
    check(engine.customers[0].state === 'leaving_sad', `Cliente deveria ter perdido a paciência e saído (state=${engine.customers[0].state})`);
    check(
      hud.isRecipeBookOpen() && !anchor.classList.contains('hidden'),
      'Livro de Receitas independente NÃO deve fechar automaticamente quando um cliente perde paciência!'
    );

    // Close via #rg-close-btn
    const closeBtn = anchor.querySelector('#rg-close-btn');
    check(Boolean(closeBtn), 'Botão #rg-close-btn ausente no Livro de Receitas');
    closeBtn.click();
    check(!hud.isRecipeBookOpen() && anchor.classList.contains('hidden'), '#rg-close-btn deve fechar o Livro de Receitas');

    // Verify Pause Modal in main.ts wires #p-recipes
    const mainSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'main.ts'), 'utf8');
    check(mainSrc.includes('id="p-recipes"') && mainSrc.includes('#p-recipes'), 'Modal de Pausa em src/main.ts deve incluir botão #p-recipes');
    void latestSnap;
    hud.hide();

    return '#hud-recipes-btn + modo livro independente (resiste saída de cliente) + Pausa #p-recipes OK';
  }
);

await runSection(
  '9C',
  'Teste C · Responsividade dos Botões do HUD (click() imediato, pointer-events:none e >=44px)',
  () => {
    let mode = 'walk';
    let ctrlClicks = 0;
    let pauseClicks = 0;
    let recClicks = 0;
    const hudRoot = dom.document.createElement('div');
    const hud = new gameMod.HudView(
      hudRoot,
      () => mode,
      () => {
        ctrlClicks++;
        mode = mode === 'walk' ? 'teleport' : 'walk';
      },
      () => {
        pauseClicks++;
      },
      () => {},
      () => {
        recClicks++;
      }
    );
    hud.show();
    hud.render(
      {
        timeLeft: 120,
        totalTime: 135,
        dayCoins: 0,
        dayTips: 0,
        dishesServed: 0,
        expectedCustomers: 7,
        combo: 0,
        holding: [],
        tutorialHint: '',
        actionFeedback: '',
        isRush: false,
        selectedGuide: null,
        kitchenItems: [],
        difficultyMode: 'normal',
        shiftEvent: 'none',
        isOvertime: false,
        overtimeDishes: 0,
        maxCarry: 1
      },
      100,
      10
    );

    hudRoot.querySelector('#hud-ctrl-btn').click();
    hudRoot.querySelector('#hud-pause-btn').click();
    hudRoot.querySelector('#hud-recipes-btn').click();

    check(ctrlClicks === 1 && mode === 'teleport', `#hud-ctrl-btn .click() falhou (clicks=${ctrlClicks}, mode=${mode})`);
    check(pauseClicks === 1, `#hud-pause-btn .click() falhou (clicks=${pauseClicks})`);
    check(recClicks === 1, `#hud-recipes-btn .click() falhou (clicks=${recClicks})`);
    hud.hide();

    const mainCss = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'styles', 'main.css'), 'utf8');
    check(
      /\.hud-btn\s*>\s*\*\s*\{[^}]*pointer-events\s*:\s*none/s.test(mainCss),
      'src/styles/main.css deve declarar .hud-btn > * { pointer-events: none; }'
    );
    check(
      /\.hud-btn\s*\{[^}]*min-width\s*:\s*44px[^}]*min-height\s*:\s*44px/s.test(mainCss) ||
        /\.hud-btn\s*\{[^}]*min-height\s*:\s*44px[^}]*min-width\s*:\s*44px/s.test(mainCss),
      'src/styles/main.css deve garantir min-width: 44px e min-height: 44px em .hud-btn'
    );

    return '3 botões HUD disparam via .click() + pointer-events:none + área >=44x44px OK';
  }
);

await runSection(
  '9D',
  'Teste D · Hub 9 Abas Modular, Nome Customizado, Contraste WCAG AA+, Alinhamento & Code-Split',
  () => {
    const tabsDir = path.join(PROJECT_ROOT, 'src', 'ui', 'tabs');
    const requiredTabFiles = [
      'shared.ts',
      'openDayTab.ts',
      'upgradesTab.ts',
      'staffTab.ts',
      'wardrobeTab.ts',
      'decorTab.ts',
      'mapTab.ts',
      'bookTab.ts',
      'achievementsTab.ts',
      'settingsTab.ts'
    ];
    for (const tf of requiredTabFiles) {
      check(fs.existsSync(path.join(tabsDir, tf)), `Módulo de aba ausente: src/ui/tabs/${tf}`);
    }

    const mainCss = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'styles', 'main.css'), 'utf8');
    const hubSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'ui', 'hubModal.ts'), 'utf8');
    const openTabSrc = fs.readFileSync(path.join(tabsDir, 'openDayTab.ts'), 'utf8');
    const mainTsSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'main.ts'), 'utf8');
    const viteCfgSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'vite.config.ts'), 'utf8');

    check(
      /@media\s*\(\s*min-width\s*:\s*760px\s*\)[\s\S]*?\.hub-tabs\s*\{[\s\S]*?flex-wrap\s*:\s*wrap/.test(mainCss),
      'main.css deve configurar flex-wrap: wrap em .hub-tabs no desktop (>= 760px)'
    );
    check(
      hubSrc.includes('hub-tabs-prev') && hubSrc.includes('hub-tabs-next') && hubSrc.includes('scrollIntoView'),
      'hubModal.ts deve prover setas #hub-tabs-prev/#hub-tabs-next e scrollIntoView para telas estreitas'
    );
    check(
      /\.btn-danger\s*\{[^}]*(#dc2626|#991b1b)/i.test(mainCss) &&
        /\.btn-danger\s*\{[^}]*color\s*:\s*#fff/i.test(mainCss),
      'main.css .btn-danger deve usar gradiente vermelho escuro WCAG AA+ (#dc2626/#991b1b) com texto branco'
    );
    check(
      /difficulty-grid[\s\S]{0,220}open-walk[\s\S]{0,220}open-tele/.test(openTabSrc),
      'openDayTab.ts deve alinhar #open-walk e #open-tele dentro de .difficulty-grid'
    );
    check(
      mainTsSrc.includes("import('./ui/titleScreen')") &&
        mainTsSrc.includes("import('./ui/hubModal')") &&
        mainTsSrc.includes("import('./ui/daySummary')"),
      'src/main.ts deve usar import() dinâmico para TitleScreen, HubModal e DaySummaryModal'
    );
    check(viteCfgSrc.includes('manualChunks'), 'vite.config.ts deve configurar build.rollupOptions.output.manualChunks');

    // Verify custom restaurant name propagation
    const customSave = createTestSave({
      restaurantName: 'Bistrô da Clara',
      currentRestaurant: 'diner',
      unlockedRestaurants: ['diner', 'cafe']
    });
    check(typeof gameMod.getRestaurantDisplayName === 'function', 'getRestaurantDisplayName não exportado');
    check(
      gameMod.getRestaurantDisplayName('diner', customSave) === 'Bistrô da Clara',
      `getRestaurantDisplayName('diner') esperado 'Bistrô da Clara', obteve '${gameMod.getRestaurantDisplayName('diner', customSave)}'`
    );
    check(
      gameMod.getRestaurantDisplayName('cafe', customSave) === gameMod.RESTAURANTS.cafe.name,
      'getRestaurantDisplayName para filiais deve preservar o nome da filial'
    );

    const uiRoot = dom.document.createElement('div');
    const hub = new gameMod.HubModal(uiRoot);
    hub.open(customSave, 'open', () => {}, () => {}, () => {});
    const openCombined = uiRoot.innerHTML + (uiRoot.querySelector('#hub-body')?.innerHTML || '');
    check(openCombined.includes('Bistrô da Clara'), 'HubModal (aba open) não exibiu nome customizado');
    hub.open(customSave, 'map', () => {}, () => {}, () => {});
    const mapCombined = uiRoot.innerHTML + (uiRoot.querySelector('#hub-body')?.innerHTML || '');
    check(mapCombined.includes('Bistrô da Clara'), 'HubModal (aba map) não exibiu nome customizado');
    hub.close();

    return '10 módulos ui/tabs/* + flex-wrap/setas + nome customizado + .btn-danger WCAG AA+ + code-split OK';
  }
);

await runSection(
  '9E',
  'Teste E · Economia -60% (COIN_GAIN_MULTIPLIER = 0.4 em Pratos, Gorjetas, VIP, Desafio e Gerente)',
  () => {
    check(
      gameMod.COIN_GAIN_MULTIPLIER === 0.4,
      `COIN_GAIN_MULTIPLIER esperado 0.4, obteve ${String(gameMod.COIN_GAIN_MULTIPLIER)}`
    );

    // 1) Normal dish served: dish_salad (price 18) * 0.4 = 7
    const sNorm = createTestSave({ currentRestaurant: 'diner', controlMode: 'teleport' });
    const eNorm = new gameMod.GameEngine(sNorm, gameMod.buildForecast(sNorm), () => {}, () => {});
    const tb = eNorm.rest.tables[0];
    eNorm.customers = [
      {
        id: 3001,
        animalId: 'cat_orange',
        name: 'Mingau',
        tableId: tb.id,
        x: tb.x - 40,
        y: tb.y + 4,
        targetX: tb.x - 40,
        targetY: tb.y + 4,
        state: 'waiting',
        order: 'dish_salad',
        patience: 40,
        maxPatience: 40,
        eatTimer: 0,
        animPhase: 0,
        isRegularSpecial: false,
        speechTimer: 0
      }
    ];
    eNorm.holding = ['dish_salad'];
    eNorm.handleWorldTap(tb.x, tb.y);
    const expDish = Math.max(1, Math.round(18 * 0.4)); // 7
    check(eNorm.dayCoins === expDish, `Prato normal com -60% esperado ${expDish}, obteve ${eNorm.dayCoins}`);

    // 2) Tip with -60% (patienceRatio=1, combo=1 -> rawTip = round(4 + 10 + 1.5) = 16 -> round(16*0.4) = 6)
    const expTip = Math.max(1, Math.round(Math.round(4 + 10 + 1.5) * 0.4));
    check(eNorm.dayTips === expTip, `Gorjeta com -60% esperada ${expTip}, obteve ${eNorm.dayTips}`);

    // 3) Challenge bonus on Day 1 (no_burn: raw 45 + 8 = 53 -> round(53*0.4) = 21)
    const fc1 = gameMod.buildForecast(createTestSave({ currentRestaurant: 'diner' }));
    const expChallenge = Math.max(1, Math.round((45 + 8) * 0.4));
    check(
      fc1.challenge.bonusCoins === expChallenge,
      `Bônus de desafio Dia 1 com -60% esperado ${expChallenge}, obteve ${fc1.challenge.bonusCoins}`
    );

    // 4) Manager passive income (Lv1 perRest=40, 2 other restaurants -> round(40*2*0.4) = 32)
    const sMgr = createTestSave({
      currentRestaurant: 'diner',
      unlockedRestaurants: ['diner', 'cafe', 'pizzeria']
    });
    sMgr.staff.manager = { hired: true, level: 1, uniformColor: '#FFFFFF' };
    let mgrRes = null;
    const eMgr = new gameMod.GameEngine(sMgr, gameMod.buildForecast(sMgr), () => {}, (r) => {
      mgrRes = r;
    });
    eMgr.dishesServed = 3;
    eMgr.timeElapsed = 135;
    eMgr.finishDay();
    const expMgr = Math.round(40 * 2 * 0.4);
    check(
      mgrRes.managerIncome === expMgr,
      `Renda da Gerente com -60% esperada ${expMgr}, obteve ${mgrRes.managerIncome}`
    );

    // 5) REV-02: tips_target (Day 3) rescaled by 0.4 + bookTab shows post -60% effective price
    const sDay3 = createTestSave({ currentRestaurant: 'diner' });
    sDay3.restaurantDays.diner = 3;
    const fc3 = gameMod.buildForecast(sDay3);
    const expTipsTarget = Math.max(8, Math.round((25 + 3 * 6) * 0.4));
    check(
      fc3.challenge.type === 'tips_target' && fc3.challenge.target === expTipsTarget,
      `REV-02: tips_target Dia 3 esperado ${expTipsTarget}, obteve ${fc3.challenge.target}`
    );
    const bookRoot = dom.document.createElement('div');
    const bookHub = new gameMod.HubModal(bookRoot);
    bookHub.open(sDay3, 'book', () => {}, () => {}, () => {});
    const bookHtml = bookRoot.querySelector('#hub-body')?.innerHTML || '';
    check(
      bookHtml.includes(`>${expDish} <img`),
      `REV-02: bookTab deve exibir preço efetivo pós -60% (${expDish}) em vez do preço bruto antigo (18)`
    );
    bookHub.close();

    return `COIN_GAIN_MULTIPLIER=0.4 verificado (prato=${eNorm.dayCoins}, gorjeta=${eNorm.dayTips}, desafio=${fc1.challenge.bonusCoins}, tipsTargetD3=${fc3.challenge.target}, gerente=${mgrRes.managerIncome})`;
  }
);

await runSection(
  '9F',
  'Teste F · Segunda Bancada de Montagem (assembly_lower nos 8 Mapas + Montagem Simultânea)',
  () => {
    for (const restId of EXPECTED_RESTAURANTS) {
      const rest = gameMod.RESTAURANTS[restId];
      const assemblies = rest.stations.filter((s) => s.type === 'assembly');
      check(assemblies.length === 2, `${restId}: esperava 2 bancadas de montagem, obteve ${assemblies.length}`);

      const lower = rest.stations.find((s) => s.id === 'assembly_lower');
      const warm = rest.stations.find((s) => s.id === 'warming_main');
      check(Boolean(lower) && Boolean(warm), `${restId}: assembly_lower ou warming_main ausente`);
      check(
        lower.y >= 440 && lower.x + lower.w <= warm.x,
        `${restId}: assembly_lower (${lower.x}..${lower.x + lower.w}, y=${lower.y}) deve ficar embaixo à esquerda do warming_main (x=${warm.x})`
      );
      check(lower.standY < 458, `${restId}: assembly_lower.standY (${lower.standY}) deve ficar fora da Bancada em U (<458)`);
    }

    // Simultaneous independent assembly on assembly_main AND assembly_lower
    const save = createTestSave({ currentRestaurant: 'diner', controlMode: 'teleport' });
    const engine = new gameMod.GameEngine(save, gameMod.buildForecast(save), () => {}, () => {});
    engine.customers = [];
    const asmMain = engine.stations.find((s) => s.bp.id === 'assembly_main');
    const asmLower = engine.stations.find((s) => s.bp.id === 'assembly_lower');
    check(Boolean(asmMain) && Boolean(asmLower), 'Estações assembly_main e assembly_lower ausentes em runtime');

    // Place prep_carrot on assembly_main
    engine.holding = ['prep_carrot'];
    engine.handleWorldTap(asmMain.bp.x + asmMain.bp.w / 2, asmMain.bp.y + asmMain.bp.h / 2);
    check(
      asmMain.assemblyItems.length === 1 && asmMain.assemblyItems[0] === 'prep_carrot',
      'assembly_main deveria guardar prep_carrot'
    );

    // Independently craft dish_salad on assembly_lower (prep_tomato + prep_lettuce)
    engine.holding = ['prep_tomato'];
    engine.handleWorldTap(asmLower.bp.x + asmLower.bp.w / 2, asmLower.bp.y + asmLower.bp.h / 2);
    check(asmLower.assemblyItems.includes('prep_tomato'), 'assembly_lower deveria aceitar prep_tomato');

    engine.holding = ['prep_lettuce'];
    engine.handleWorldTap(asmLower.bp.x + asmLower.bp.w / 2, asmLower.bp.y + asmLower.bp.h / 2);
    if (!engine.holding.includes('dish_salad')) {
      engine.holding = [];
      engine.handleWorldTap(asmLower.bp.x + asmLower.bp.w / 2, asmLower.bp.y + asmLower.bp.h / 2);
    }
    check(engine.holding.includes('dish_salad'), `assembly_lower não montou dish_salad (holding=${engine.holding.join(',')})`);
    check(
      asmMain.assemblyItems.length === 1 && asmMain.assemblyItems[0] === 'prep_carrot',
      'Montagem em assembly_lower não deve interferir nos itens de assembly_main!'
    );

    return '8/8 mapas com assembly_lower (embaixo à esquerda, ancorada no U, sem pés) + montagem simultânea OK';
  }
);

await runSection(
  '9G',
  'Teste G · Clientes Interativos, Bancos de Falas (8×10 categorias) & Reação à Clara',
  () => {
    const reqCats = [
      'entering',
      'waiting',
      'impatient',
      'served',
      'favoriteServed',
      'eating',
      'petGreet',
      'wrongDish',
      'leavingHappy',
      'leavingSad'
    ];
    check(gameMod.CUSTOMERS.length === 8, `Esperava 8 clientes em CUSTOMERS, obteve ${gameMod.CUSTOMERS.length}`);
    let totalLines = 0;
    for (const c of gameMod.CUSTOMERS) {
      check(Boolean(c.dialogues), `Cliente ${c.id} sem objeto dialogues`);
      for (const cat of reqCats) {
        const arr = c.dialogues[cat];
        check(
          Array.isArray(arr) && arr.length >= 2,
          `Cliente ${c.id} precisa de >=2 falas em dialogues.${cat} (obteve ${arr?.length ?? 0})`
        );
        totalLines += arr.length;
      }
    }

    // Interactive tap on waiting customer body (outside ? bubble) gives +3s patience & happy speech (once!)
    const save = createTestSave({ currentRestaurant: 'diner', controlMode: 'teleport', equippedPet: 'clara' });
    const engine = new gameMod.GameEngine(save, gameMod.buildForecast(save), () => {}, () => {});
    const tb0 = engine.rest.tables[0];
    const tb1 = engine.rest.tables[1];
    engine.customers = [
      {
        id: 4001,
        animalId: 'cat_orange',
        name: 'Mingau',
        tableId: tb0.id,
        x: tb0.x - 40,
        y: tb0.y + 4,
        targetX: tb0.x - 40,
        targetY: tb0.y + 4,
        state: 'waiting',
        order: 'dish_salad',
        patience: 20,
        maxPatience: 40,
        eatTimer: 0,
        animPhase: 0,
        isRegularSpecial: false,
        speechTimer: 0
      },
      {
        id: 4002,
        animalId: 'bunny',
        name: 'Pipoca',
        tableId: tb1.id,
        x: tb1.x - 40,
        y: tb1.y + 4,
        targetX: tb1.x - 40,
        targetY: tb1.y + 4,
        state: 'eating',
        order: 'dish_fries',
        patience: 35,
        maxPatience: 40,
        eatTimer: 3.0,
        animPhase: 0,
        isRegularSpecial: false,
        speechTimer: 0
      }
    ];
    // REV-06: holding a wrong finished dish triggers dialogues.wrongDish without granting +3s cheer
    const wrongCustDef = gameMod.CUSTOMERS.find((c) => c.id === 'cat_orange');
    engine.cheeredCustomerIds.clear();
    engine.customers[0].patience = 20;
    engine.customers[0].speechText = '';
    engine.customers[0].reactionKind = undefined;
    engine.holding = ['dish_fries'];
    engine.handleWorldTap(tb0.x, tb0.y);
    check(
      wrongCustDef.dialogues.wrongDish.includes(engine.customers[0].speechText) &&
        engine.customers[0].patience <= 20.01 &&
        engine.customers[0].reactionKind === 'impatient',
      `REV-06: prato errado deveria disparar dialogues.wrongDish sem dar +3s (fala="${engine.customers[0].speechText}", pat=${engine.customers[0].patience})`
    );
    engine.holding = [];
    // Tap body of waiting customer (c.x - 7, c.y - 14) -> cheer!
    engine.handleWorldTap(tb0.x - 47, tb0.y - 10);
    check(
      engine.customers[0].patience >= 22.9 &&
        engine.customers[0].reactionKind === 'happy' &&
        Boolean(engine.customers[0].speechText),
      `Toque no cliente esperando deveria alegrar e somar +3s de paciência (paciência=${engine.customers[0].patience})`
    );
    const patAfterFirst = engine.customers[0].patience;
    engine.handleWorldTap(tb0.x - 47, tb0.y - 10);
    check(
      Math.abs(engine.customers[0].patience - patAfterFirst) < 0.01,
      'Interação de carinho no cliente não deve empilhar +3s infinitamente (limite 1x/cliente)'
    );

    // Tap eating customer -> cheerful reaction
    engine.handleWorldTap(tb1.x - 47, tb1.y - 10);
    check(
      engine.customers[1].reactionKind === 'happy' && Boolean(engine.customers[1].speechText),
      'Toque no cliente comendo deveria disparar reação feliz com fala'
    );

    // Pet proximity reaction (Clara near seated customer)
    check(Boolean(engine.pet) && engine.pet.id === 'clara', 'Clara deveria estar ativa no engine');
    engine.customers[0].speechTimer = 0;
    engine.customers[0].speechText = '';
    engine.pet.x = engine.customers[0].x + 25;
    engine.pet.y = engine.customers[0].y;
    engine.update(0.1);
    check(
      engine.pet.greetedCustomerIds.includes(4001) && Boolean(engine.customers[0].speechText),
      'Aproximação da Clara (<90px) deveria disparar reação petGreet no cliente'
    );

    return `8 clientes × 10 categorias (${totalLines} falas) + toque interativo (+3s, 1x) + reação à Clara OK`;
  }
);

await runSection(
  '9H',
  'Teste H · >=60 Personalizações PNG (wardrobe_gen) & Smoke do ChefRenderer (0 grad/frame)',
  () => {
    const genItems = [
      ...gameMod.HAT_OPTIONS.map((i) => ({ ...i, cat: 'hat' })),
      ...gameMod.OUTFIT_OPTIONS.map((i) => ({ ...i, cat: 'outfit' })),
      ...gameMod.ACCESSORY_COSMETICS.map((i) => ({ ...i, cat: 'acc' }))
    ].filter((i) => typeof i.spritePath === 'string' && i.spritePath.startsWith('wardrobe_gen/'));

    check(
      genItems.length >= 60,
      `Esperava >= 60 novas personalizações em wardrobe_gen/, obteve ${genItems.length}`
    );

    for (const item of genItems) {
      check(item.cost > 0, `Nova personalização ${item.id} deve ter cost > 0 para preservar STARTER_COSMETIC_COUNT=12`);
      const pngPath = path.join(PUBLIC_SPRITES_DIR, `${item.spritePath}.png`);
      check(fs.existsSync(pngPath), `PNG de personalização ausente no disco: ${item.spritePath}.png`);
      const buf = fs.readFileSync(pngPath);
      check(
        buf.length > 500 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47,
        `PNG inválido ou vazio: ${item.spritePath}.png (${buf.length} bytes)`
      );
    }

    // Smoke-render drawChef with samples from new hats, outfits, accessories, hairStyles, eyeStyles & patterns
    const cv = dom.createCanvas(300, 300);
    const ctx = cv.getContext('2d');
    const sampleHats = gameMod.HAT_OPTIONS.filter((h) => h.spritePath?.startsWith('wardrobe_gen/')).slice(0, 8);
    const sampleOutfits = gameMod.OUTFIT_OPTIONS.filter((o) => o.spritePath?.startsWith('wardrobe_gen/')).slice(0, 8);
    const sampleAccs = gameMod.ACCESSORY_COSMETICS.filter((a) => a.spritePath?.startsWith('wardrobe_gen/')).slice(0, 8);

    ctx.resetTelemetry();
    MockCanvasRenderingContext2D.resetGlobalTelemetry();
    for (let i = 0; i < 8; i++) {
      gameMod.drawChef(ctx, 150, 220, {
        appearance: {
          skin: '#FFE0C4',
          hairStyle: gameMod.HAIR_STYLES[gameMod.HAIR_STYLES.length - 1 - (i % 4)].id,
          hairColor: '#5C3317',
          eyeStyle: gameMod.EYE_STYLES[gameMod.EYE_STYLES.length - 1 - (i % 4)].id,
          hat: sampleHats[i].id,
          outfit: sampleOutfits[i].id,
          outfitColor: '#3B9E5A',
          pattern: gameMod.PATTERN_OPTIONS[gameMod.PATTERN_OPTIONS.length - 1 - (i % 4)].id,
          accessory: sampleAccs[i].id,
          celebration: gameMod.CELEBRATION_OPTIONS[gameMod.CELEBRATION_OPTIONS.length - 1 - (i % 4)].id
        },
        pose: i % 2 === 0 ? 'idle' : 'celebrating',
        expression: 'happy',
        time: 0.5 + i * 0.15,
        scale: 1.14
      });
      check(ctx.stackDepth === 0, `drawChef stackDepth vazou no cosmético #${i}: ${ctx.stackDepth}`);
    }
    check(ctx.nanArgCount === 0, `drawChef gerou NaN com novas personalizações: ${ctx.nanSamples.join('; ')}`);
    check(ctx.gradientCalls === 0, `drawChef alocou ${ctx.gradientCalls} gradientes com novas personalizações (esperado 0)`);

    // REV-04: verify 4 new celebrations spawn distinct non-default particles in GameEngine
    const newCels = [
      { id: 'sakura_petals_fx', expectKind: 'confetti' },
      { id: 'paw_stamps', expectKind: 'sparkle' },
      { id: 'bubble_pop', expectKind: 'aroma' },
      { id: 'star_halo', expectKind: 'spark' }
    ];
    for (const nc of newCels) {
      const cSave = createTestSave({ currentRestaurant: 'diner', controlMode: 'teleport' });
      cSave.chef.celebration = nc.id;
      const cEng = new gameMod.GameEngine(cSave, gameMod.buildForecast(cSave), () => {}, () => {});
      const cTb = cEng.rest.tables[0];
      cEng.customers = [
        {
          id: 7701,
          animalId: 'cat_orange',
          name: 'Mingau',
          tableId: cTb.id,
          x: cTb.x - 40,
          y: cTb.y + 4,
          targetX: cTb.x - 40,
          targetY: cTb.y + 4,
          state: 'waiting',
          order: 'dish_salad',
          patience: 40,
          maxPatience: 40,
          eatTimer: 0,
          animPhase: 0,
          isRegularSpecial: false,
          speechTimer: 0
        }
      ];
      cEng.holding = ['dish_salad'];
      cEng.handleWorldTap(cTb.x, cTb.y);
      check(
        cEng.particles.some((p) => p.active && p.kind === nc.expectKind),
        `REV-04: celebração '${nc.id}' deveria emitir partículas '${nc.expectKind}'`
      );
    }

    return `${genItems.length} personalizações PNG válidas (>500B) em wardrobe_gen/ + 4 novas celebrações + drawChef 0 NaN / 0 grad/frame OK`;
  }
);

await runSection(
  '9I',
  'Teste I · Pets Seguidores & Clara (Catálogo, PNG, Navegação pela Porta & drawPet >=44px)',
  () => {
    check(Array.isArray(gameMod.PET_CATALOG) && gameMod.PET_CATALOG.length >= 8, `PET_CATALOG deve ter >=8 entradas (obteve ${gameMod.PET_CATALOG?.length})`);
    const clara = gameMod.PET_CATALOG.find((p) => p.id === 'clara');
    check(Boolean(clara) && clara.cost === 0, "PET_CATALOG deve conter 'clara' grátis (cost === 0)");

    for (const petDef of gameMod.PET_CATALOG) {
      if (petDef.id === 'none') continue;
      check(Boolean(petDef.spritePath), `Pet '${petDef.id}' sem spritePath`);
      const pngPath = path.join(PUBLIC_SPRITES_DIR, `${petDef.spritePath}.png`);
      check(fs.existsSync(pngPath), `Sprite do pet ausente: ${petDef.spritePath}.png`);
      const buf = fs.readFileSync(pngPath);
      check(
        buf.length > 500 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47,
        `Sprite do pet inválido: ${petDef.spritePath}.png (${buf.length} bytes)`
      );
    }

    // Walk simulation: Chef walks from kitchen to dining room -> Clara crosses doorway near y=290 without wall clipping
    const sWalk = createTestSave({ currentRestaurant: 'diner', controlMode: 'walk', equippedPet: 'clara' });
    const eWalk = new gameMod.GameEngine(sWalk, gameMod.buildForecast(sWalk), () => {}, () => {});
    eWalk.customers = [];
    check(Boolean(eWalk.pet) && eWalk.pet.id === 'clara', 'Engine deve instanciar Clara por padrão');

    const tb1 = eWalk.rest.tables[0];
    eWalk.handleWorldTap(tb1.x, tb1.y);
    let crossedDoorway = false;
    for (let step = 0; step < 220; step++) {
      eWalk.update(0.05);
      checkFinite(eWalk.pet.x, 'pet.x');
      checkFinite(eWalk.pet.y, 'pet.y');
      if (eWalk.pet.x >= 435 && eWalk.pet.x <= 485) {
        crossedDoorway = true;
        check(
          Math.abs(eWalk.pet.y - 290) <= 36,
          `Clara atravessou parede divisória em vez da porta (460,290): (${eWalk.pet.x.toFixed(1)}, ${eWalk.pet.y.toFixed(1)})`
        );
      }
    }
    check(crossedDoorway && eWalk.pet.x < 440, `Clara deveria ter seguido a Chef pela porta até o salão (pet.x=${eWalk.pet.x.toFixed(1)})`);
    check(
      Math.hypot(eWalk.pet.x - eWalk.chefX, eWalk.pet.y - eWalk.chefY) <= 85,
      'Clara deveria acompanhar perto da Chef ao chegar no salão'
    );

    // REV-05: edge cases — (1) pet near y=290 with [desired] does NOT wall-clip; (2) chef returning to same side cancels stale door waypoints
    eWalk.chefWaypoints = [];
    eWalk.pendingTarget = null;
    eWalk.pet.x = 260;
    eWalk.pet.y = 160;
    eWalk.pet.waypoints = [{ x: 414, y: 290 }];
    eWalk.chefX = 720;
    eWalk.chefY = 140;
    eWalk.chefFacing = 1;
    eWalk.update(0.05);
    check(
      eWalk.pet.waypoints.length === 3 &&
        Math.abs(eWalk.pet.waypoints[0].x - 414) < 2 &&
        Math.abs(eWalk.pet.waypoints[1].x - 516) < 2,
      `REV-05: pet com waypoint prévio em y=290 deve enfileirar travessia completa da porta (wps=${JSON.stringify(eWalk.pet.waypoints)})`
    );
    // Now chef steps back into dining room before pet crosses -> stale doorway waypoints must cancel immediately
    eWalk.chefX = 320;
    eWalk.chefY = 180;
    eWalk.update(0.05);
    check(
      eWalk.pet.waypoints.length === 1 && eWalk.pet.waypoints[0].x < 460,
      `REV-05: retorno da Chef ao mesmo cômodo deve cancelar waypoints da porta (wps=${JSON.stringify(eWalk.pet.waypoints)})`
    );

    // Teleport follow check
    sWalk.controlMode = 'teleport';
    const tb3 = eWalk.rest.tables[2];
    eWalk.handleWorldTap(tb3.x, tb3.y);
    check(
      Math.hypot(eWalk.pet.x - eWalk.chefX, eWalk.pet.y - eWalk.chefY) <= 65 && eWalk.pet.state === 'happy',
      'No modo Teleporte, Clara deve acompanhar a Chef com dash alegre'
    );

    // drawPet world size (>=44px), 0 grad/frame, stackDepth=0, plus GameRenderer Y-sort integration
    check(
      typeof gameMod.PET_WORLD_SIZE === 'number' && gameMod.PET_WORLD_SIZE >= 44,
      `PET_WORLD_SIZE deve ser >= 44px para Clara ficar bem visível (obteve ${gameMod.PET_WORLD_SIZE})`
    );
    const pCanvas = dom.createCanvas(960, 540);
    const pCtx = pCanvas.getContext('2d');
    pCtx.resetTelemetry();
    MockCanvasRenderingContext2D.resetGlobalTelemetry();
    for (const petDef of gameMod.PET_CATALOG) {
      if (petDef.id === 'none') continue;
      gameMod.drawPet(pCtx, 300, 300, {
        petId: petDef.id,
        time: 1.2,
        facing: 1,
        moving: true,
        happy: true,
        scale: 1.0
      });
      check(pCtx.stackDepth === 0, `drawPet('${petDef.id}') vazou stackDepth=${pCtx.stackDepth}`);
    }
    check(pCtx.gradientCalls === 0, `drawPet alocou ${pCtx.gradientCalls} gradientes (esperado 0)`);
    check(pCtx.nanArgCount === 0, `drawPet gerou NaN: ${pCtx.nanSamples.join('; ')}`);

    const pRenderer = new gameMod.GameRenderer(pCanvas);
    pRenderer.resize();
    pRenderer.render(eWalk);
    check(
      pRenderer.drawQueue.some((d) => d.kind === 'pet'),
      'GameRenderer.drawQueue deve incluir o pet (kind: "pet") no Y-sort'
    );

    return `${gameMod.PET_CATALOG.length - 1} pets PNG válidos | Clara (${gameMod.PET_WORLD_SIZE}px) segue pela porta + Teleporte + Y-sort + 0 grad/frame OK`;
  }
);

await runSection(
  '9J',
  'Teste J · Trilha Sonora Procedural Dinâmica (8 Restaurantes, Intensidades & Ciclo de Vida iOS)',
  () => {
    const audio = gameMod.audio;
    check(typeof audio.setMusicTheme === 'function', 'audio.setMusicTheme não encontrado');
    check(typeof audio.setMusicIntensity === 'function', 'audio.setMusicIntensity não encontrado');

    const audioSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'core', 'audio.ts'), 'utf8');
    check(audioSrc.includes('createBiquadFilter'), 'src/core/audio.ts deve filtrar a trilha com BiquadFilterNode');
    check(audioSrc.includes('unlockedSilent'), 'src/core/audio.ts deve preservar desbloqueio silencioso iOS Safari');

    try {
      audio.configure(true, true, true);
      audio.unlock();
      audio.startMusic();
      for (const restId of EXPECTED_RESTAURANTS) {
        audio.setMusicTheme(restId);
      }
      for (const intensity of ['normal', 'rush', 'overtime']) {
        audio.setMusicIntensity(intensity);
      }
      audio.setPaused(true);
      audio.setPaused(false);
      audio.suspendForBackground();
      audio.resumeFromForeground();
      audio.stopMusic();
    } finally {
      audio.stopMusic();
      audio.configure(false, false, false);
    }

    return 'setMusicTheme (8 restaurantes) + setMusicIntensity (normal/rush/overtime) + BiquadFilterNode + lifecycle iOS OK';
  }
);

await runSection(
  '9K',
  'Teste K · combo_master (Spawn Contínuo c/ 4 Mesas Sujas), Backup Save & Bônus Zero no Dia 1',
  () =>
    withDeterministicRandom(20261127, () => {
      // 1) Leaving customers release tables immediately (even while walking to exit)
      const relSave = createTestSave({
        currentRestaurant: 'diner',
        controlMode: 'teleport',
        difficultyMode: 'normal',
        activeDailyCard: 'combo_master'
      });
      relSave.restaurantDays.diner = 2;
      const relEngine = new gameMod.GameEngine(
        relSave,
        gameMod.buildForecast(relSave),
        () => {},
        () => {}
      );
      const tbs = relEngine.rest.tables;
      // Block 3 tables as dirty, leave t1 occupied ONLY by a leaving_happy customer still walking out
      relEngine.dirtyTables.clear();
      relEngine.dirtyTables.add(tbs[1].id);
      relEngine.dirtyTables.add(tbs[2].id);
      relEngine.dirtyTables.add(tbs[3].id);
      relEngine.customers = [
        {
          id: 9001,
          animalId: 'cat_orange',
          name: 'Mingau',
          tableId: tbs[0].id,
          x: tbs[0].x - 40,
          y: tbs[0].y + 4,
          targetX: 20,
          targetY: 290,
          state: 'leaving_happy',
          order: 'dish_salad',
          patience: 30,
          maxPatience: 40,
          eatTimer: 0,
          animPhase: 0,
          isRegularSpecial: false,
          speechTimer: 0
        }
      ];
      relEngine.spawnedCount = 1;
      relEngine.spawnTimer = 0.1;
      relEngine.update(0.15);
      const newcomerOnT1 = relEngine.customers.find(
        (c) => c.id !== 9001 && c.tableId === tbs[0].id && c.state === 'entering'
      );
      check(
        Boolean(newcomerOnT1),
        'Cliente saindo (leaving_happy) deve liberar a mesa imediatamente para novo cliente sentar'
      );

      // 2) Day 2+ on diner with activeDailyCard = 'combo_master': serve 4+ dishes rapidly & leave ALL 4 tables dirty
      const cmSave = createTestSave({
        currentRestaurant: 'diner',
        controlMode: 'teleport',
        difficultyMode: 'normal',
        activeDailyCard: 'combo_master'
      });
      cmSave.restaurantDays.diner = 2;
      const cmForecast = gameMod.buildForecast(cmSave);
      const cmEngine = new gameMod.GameEngine(cmSave, cmForecast, () => {}, () => {});
      const cmSink = cmEngine.stations.find((s) => s.bp.type === 'sink');
      check(Boolean(cmSink), 'Estação sink ausente no diner');

      let hitAllFourDirty = false;
      for (let step = 0; step < 900 && !cmEngine.shiftEnded; step++) {
        cmEngine.update(0.1);

        if (cmEngine.dirtyTables.size === 4) {
          hitAllFourDirty = true;
        }

        // Serve waiting customers rapidly WITHOUT ever collecting dirty plates!
        for (const c of [...cmEngine.customers]) {
          if (c.state === 'waiting') {
            const tb = cmEngine.rest.tables.find((t) => t.id === c.tableId);
            if (tb) {
              cmEngine.holding = [c.order];
              cmEngine.handleWorldTap(tb.x, tb.y);
            }
          }
        }
      }

      assertEngineStateHealthy(cmEngine, 'diner_d2_combo_master_dirty_stall');
      check(
        hitAllFourDirty,
        'Simulação combo_master deveria atingir o estado de todas as 4 mesas sujas sem coleta manual'
      );
      check(
        cmSink.dirtyCount >= 2,
        `Auto-alívio de mesas sujas deveria enviar pratos para a pia (sink.dirtyCount=${cmSink.dirtyCount})`
      );
      check(
        cmEngine.spawnedCount >= 6 && cmEngine.dishesServed >= 6,
        `combo_master com 4 mesas sujas não deve travar o salão: esperado spawned>=6 e served>=6, obteve spawned=${cmEngine.spawnedCount}, served=${cmEngine.dishesServed}`
      );

      // 3) Save Backup Export / Import round-trip & invalid-code rejection
      check(typeof gameMod.exportSaveToCode === 'function', 'exportSaveToCode não exportado');
      check(typeof gameMod.importSaveFromCode === 'function', 'importSaveFromCode não exportado');

      const richSave = createTestSave({
        playerName: 'Chef Jessy ★',
        restaurantName: 'Bistrô Aconchego Café',
        coins: 4321,
        reputation: 120,
        reducedMotion: true,
        selectedShiftMode: 'endless'
      });
      richSave.records = {
        bestCombo: 9,
        bestDayCoins: 240,
        bestDishesInDay: 18,
        bestEndlessDishes: 22,
        bestEndlessScore: 310,
        bestByRestaurant: {
          diner: { bestCoins: 240, bestDishes: 18, bestEndlessDishes: 22 }
        }
      };

      const exportedCode = gameMod.exportSaveToCode(richSave);
      check(
        typeof exportedCode === 'string' && exportedCode.startsWith('BDB1:') && exportedCode.length > 20,
        `Código exportado inválido: ${String(exportedCode).slice(0, 32)}`
      );
      const imported = gameMod.importSaveFromCode(exportedCode);
      check(imported && imported.ok === true, `importSaveFromCode falhou para código válido: ${JSON.stringify(imported)}`);
      check(
        imported.save.playerName === 'Chef Jessy ★' &&
          imported.save.restaurantName === 'Bistrô Aconchego Café' &&
          imported.save.coins === 4321 &&
          imported.save.reducedMotion === true &&
          imported.save.records.bestCombo === 9 &&
          imported.save.records.bestEndlessDishes === 22,
        'Round-trip exportSaveToCode/importSaveFromCode não preservou campos UTF-8/records/reducedMotion'
      );

      const snapshotBeforeBad = JSON.stringify(richSave);
      const invalidCodes = [
        '',
        'not-a-code',
        'BDB1:!!!invalid_base64!!!',
        `BDB1:${Buffer.from('{}', 'utf8').toString('base64')}`,
        `BDB1:${Buffer.from('[]', 'utf8').toString('base64')}`,
        `BDB1:${Buffer.from('{"hello":"world"}', 'utf8').toString('base64')}`
      ];
      for (const bad of invalidCodes) {
        const res = gameMod.importSaveFromCode(bad);
        check(
          res && res.ok === false && typeof res.error === 'string' && res.error.length > 0,
          `Código inválido deveria ser rejeitado com erro: '${bad}' -> ${JSON.stringify(res)}`
        );
      }
      check(
        JSON.stringify(richSave) === snapshotBeforeBad,
        'importSaveFromCode inválido não deve mutar save existente'
      );

      // 4) Network Prestige & Decoration Coziness return 0 on fresh default save
      check(typeof gameMod.computeNetworkPrestigeBonus === 'function', 'computeNetworkPrestigeBonus não exportado');
      check(typeof gameMod.computeDecorationCozyBonus === 'function', 'computeDecorationCozyBonus não exportado');

      const freshSave = gameMod.createDefaultSave();
      const freshPrestige = gameMod.computeNetworkPrestigeBonus(freshSave);
      const freshCozy = gameMod.computeDecorationCozyBonus(freshSave);
      check(
        freshPrestige.eligibleCount === 0 && freshPrestige.bonusPct === 0 && freshPrestige.multiplier === 1,
        `computeNetworkPrestigeBonus deve ser 0 em save novo (obteve ${JSON.stringify(freshPrestige)})`
      );
      check(
        freshCozy.points === 0 && freshCozy.patiencePct === 0 && freshCozy.tipPct === 0,
        `computeDecorationCozyBonus deve ser 0 em save novo (obteve ${JSON.stringify(freshCozy)})`
      );

      // Also verify capped scaling on upgraded save
      const upgradedSave = createTestSave({
        currentRestaurant: 'diner',
        unlockedRestaurants: [...EXPECTED_RESTAURANTS]
      });
      for (const rId of EXPECTED_RESTAURANTS) upgradedSave.restaurantDays[rId] = 4;
      upgradedSave.decorations = {
        floor: 'floor_wood',
        wall: 'wall_pastel',
        table: 'table_linen',
        cornerItems: ['deco_plant', 'deco_lamp', 'deco_cat', 'deco_vase']
      };
      const maxPrestige = gameMod.computeNetworkPrestigeBonus(upgradedSave);
      const maxCozy = gameMod.computeDecorationCozyBonus(upgradedSave);
      check(
        maxPrestige.bonusPct === 36 && Math.abs(maxPrestige.multiplier - 1.36) < 0.001,
        `computeNetworkPrestigeBonus deve limitar em +36% (obteve ${JSON.stringify(maxPrestige)})`
      );
      check(
        maxCozy.patiencePct === 10 && maxCozy.tipPct === 8,
        `computeDecorationCozyBonus deve limitar em +10% paciência / +8% gorjeta (obteve ${JSON.stringify(maxCozy)})`
      );

      return `combo_master (4 mesas sujas -> spawned=${cmEngine.spawnedCount}, served=${cmEngine.dishesServed}, pia=${cmSink.dirtyCount}) + Backup UTF-8/rejeição + Prestígio/Aconchego=0 no Dia 1 OK`;
    })
);

await runSection(
  '9L',
  'Teste L · Rebalanceamento de Dificuldade (normal=antigo cozy, cozy mais fácil) & Música ON Audível',
  () =>
    withDeterministicRandom(20261128, () => {
      // 1) Difficulty patience, drain, burn, cook & prep progression (cozy < normal < hard < extreme)
      check(
        typeof gameMod.getDifficultyPatienceDrainMult === 'function',
        'getDifficultyPatienceDrainMult não exportado em customerAI.ts'
      );
      const drainCozy = gameMod.getDifficultyPatienceDrainMult('cozy');
      const drainNorm = gameMod.getDifficultyPatienceDrainMult('normal');
      const drainHard = gameMod.getDifficultyPatienceDrainMult('hard');
      const drainExt = gameMod.getDifficultyPatienceDrainMult('extreme');
      check(
        Math.abs(drainNorm - 0.58) < 0.001,
        `normal drain esperado 0.58 (antigo cozy), obteve ${drainNorm}`
      );
      check(
        Math.abs(drainCozy - 0.36) < 0.001 && drainCozy < drainNorm,
        `cozy drain esperado 0.36 (< normal ${drainNorm}), obteve ${drainCozy}`
      );
      check(
        drainHard > drainNorm && drainExt > drainHard,
        `hard (${drainHard}) e extreme (${drainExt}) devem drenar mais rápido que normal (${drainNorm})`
      );

      const measureDiff = (diff) => {
        const s = createTestSave({
          currentRestaurant: 'diner',
          controlMode: 'teleport',
          difficultyMode: diff
        });
        const eng = new gameMod.GameEngine(s, gameMod.buildForecast(s), () => {}, () => {});
        eng.customers = [];
        const tb = eng.rest.tables[0];
        gameMod.spawnCustomerAt(eng, tb.id, tb.x, tb.y, false);
        const cust = eng.customers[0];

        const cookSt = eng.stations.find((st) => st.bp.type === 'cooking');
        const prepSt = eng.stations.find((st) => st.bp.type === 'prep');
        eng.holding = ['prep_potato'];
        eng.handleWorldTap(cookSt.bp.x + 20, cookSt.bp.y + 20);
        const burner = cookSt.burners[0];

        eng.holding = ['raw_tomato'];
        eng.handleWorldTap(prepSt.bp.x + 20, prepSt.bp.y + 20);

        return {
          patience: cust.maxPatience,
          cookDuration: burner.cookDuration,
          burnDuration: burner.burnDuration,
          prepDuration: prepSt.prepSlots[0].duration
        };
      };

      const mCozy = measureDiff('cozy');
      const mNorm = measureDiff('normal');
      const mHard = measureDiff('hard');

      check(
        Math.abs(mNorm.patience - 42 * 1.45) < 0.2,
        `normal patience esperado ~60.9s (antigo cozy), obteve ${mNorm.patience.toFixed(2)}s`
      );
      check(
        Math.abs(mCozy.patience - 42 * 1.95) < 0.2 && mCozy.patience > mNorm.patience,
        `cozy patience esperado ~81.9s (> normal ${mNorm.patience.toFixed(1)}s), obteve ${mCozy.patience.toFixed(2)}s`
      );
      check(
        mCozy.burnDuration > mNorm.burnDuration * 1.8 && mNorm.burnDuration > mHard.burnDuration * 2.0,
        `burnDuration deve obedecer cozy (${mCozy.burnDuration.toFixed(1)}s) > normal (${mNorm.burnDuration.toFixed(1)}s) > hard (${mHard.burnDuration.toFixed(1)}s)`
      );
      check(
        mCozy.cookDuration < mNorm.cookDuration && mCozy.prepDuration < mNorm.prepDuration,
        `cozy deve cozinhar/preparar mais rápido que normal (cook ${mCozy.cookDuration.toFixed(2)} vs ${mNorm.cookDuration.toFixed(2)}, prep ${mCozy.prepDuration.toFixed(2)} vs ${mNorm.prepDuration.toFixed(2)})`
      );

      // 2) Music ON by default, audible gain chain & autoplay wiring
      const fresh = gameMod.createDefaultSave();
      check(
        fresh.version === 3 &&
          fresh.musicEnabled === true &&
          fresh.musicSource === 'game' &&
          fresh.musicVolume >= 0.35,
        `createDefaultSave() deve ligar música com volume >= 0.35 (obteve v=${fresh.version}, on=${fresh.musicEnabled}, src=${fresh.musicSource}, vol=${fresh.musicVolume})`
      );
      check(
        typeof gameMod.DEFAULT_MUSIC_VOLUME === 'number' && gameMod.DEFAULT_MUSIC_VOLUME >= 0.35,
        `DEFAULT_MUSIC_VOLUME esperado >= 0.35, obteve ${String(gameMod.DEFAULT_MUSIC_VOLUME)}`
      );

      const audioSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'core', 'audio.ts'), 'utf8');
      const busMatch = audioSrc.match(/MUSIC_BUS_MAX_GAIN\s*=\s*([0-9.]+)/);
      const voiceMatch = audioSrc.match(/MUSIC_VOICE_SCALE\s*=\s*([0-9.]+)/);
      const busGain = busMatch ? Number(busMatch[1]) : 0;
      const voiceScale = voiceMatch ? Number(voiceMatch[1]) : 0;
      check(
        busGain >= 0.8 && voiceScale >= 4.0,
        `Cadeia de ganho audível ausente em audio.ts (MUSIC_BUS_MAX_GAIN=${busGain}, MUSIC_VOICE_SCALE=${voiceScale})`
      );

      const mainSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'main.ts'), 'utf8');
      check(
        mainSrc.includes('syncMusicPlayback(save.musicEnabled)') &&
          /pointerdown[\s\S]{0,200}keydown|keydown[\s\S]{0,200}pointerdown/.test(mainSrc),
        'src/main.ts deve registrar desbloqueio de áudio por gesto global e iniciar BGM no Title/Hub'
      );

      return `cozy (pat=${mCozy.patience.toFixed(1)}s, drain=${drainCozy}, burn=${mCozy.burnDuration.toFixed(1)}s) < normal (pat=${mNorm.patience.toFixed(1)}s, drain=${drainNorm}, burn=${mNorm.burnDuration.toFixed(1)}s) + música ON vol=${fresh.musicVolume} (bus=${busGain}, voice=${voiceScale}x) OK`;
    })
);

await runSection('10', 'Primeiro prato, recuperação, mecânicas Café/Pizzaria e economia dos 3 primeiros dias', async () => {
  const { captureShift, restoreShift } = await importSrc('src/engine/checkpoint.ts');
  const save = createTestSave({ controlMode: 'teleport' });
  const make = () => new gameMod.GameEngine(save, gameMod.buildForecast(save), () => {}, () => {});
  let engine = make();
  const advance = (seconds) => {
    for (let i = 0; i < Math.ceil(seconds * 30); i++) engine.update(1 / 30);
  };
  engine.beginLesson();
  advance(50);
  check(engine.customers.length === 1 && engine.timeElapsed === 0, 'Cliente único com relógio parado');
  engine.handleWorldTap(15, 15);
  check(!engine.holding.length, 'Erro não consome ingrediente');
  const touch = () => {
    const target = engine.lessonTarget;
    check(!!target && !target.waiting, 'Alvo pronto');
    engine.handleWorldTap(target.x, target.y);
  };
  touch();
  touch();
  advance(2);
  touch();
  touch();
  advance(35);
  check(engine.burntCount === 0 && engine.lessonTarget.label.includes('Retire'), 'Batata aguarda a coleta');
  const checkpoint = captureShift(engine);
  for (let i = 0; i < 2; i++) {
    engine = make();
    check(
      restoreShift(engine, checkpoint) && engine.timeElapsed === 0 && engine.lessonTarget.label.includes('Retire'),
      'Retomar o mesmo preparo'
    );
  }
  touch();
  touch();
  advance(0.15);
  check(!engine.lessonActive && engine.dishesServed === 1 && engine.timeElapsed > 0, 'Primeira entrega inicia o turno');
  advance(136);
  const balance = save.coins;
  engine.finishDay();
  check(save.coins === balance && save.restaurantDays.diner === 2, 'O turno concede o prêmio uma vez');
  check(!restoreShift(make(), checkpoint), 'Turno liquidado não pode ser recuperado no dia seguinte');

  // Endless mode checkpoint preservation
  const endlessSave = createTestSave({
    controlMode: 'teleport',
    unlockedRestaurants: ['diner', 'cafe'],
    selectedShiftMode: 'endless'
  });
  endlessSave.restaurantDays.diner = 3;
  const e1 = new gameMod.GameEngine(endlessSave, gameMod.buildForecast(endlessSave, 'endless'), () => {}, () => {});
  e1.endlessLives = 2;
  e1.endlessWave = 3;
  e1.dirtyStallTimer = 2.5;
  const endlessSnap = captureShift(e1);
  const e2 = new gameMod.GameEngine(endlessSave, gameMod.buildForecast(endlessSave, 'endless'), () => {}, () => {});
  check(
    restoreShift(e2, endlessSnap) &&
      e2.forecast.shiftMode === 'endless' &&
      e2.endlessLives === 2 &&
      e2.endlessWave === 3 &&
      Math.abs(e2.dirtyStallTimer - 2.5) < 0.001,
    'Checkpoint preserva shiftMode endless, vidas, onda e dirtyStallTimer'
  );

  // Progression polish: Diner 2nd stove burner = 68 coins + pinnedGoal migration 120 -> 68 + backup strips activeShift
  const dinerStoveUp = gameMod.getCookingUpgradeInfo('diner', createTestSave().equipment.diner);
  const cafeStoveUp = gameMod.getCookingUpgradeInfo('cafe', createTestSave().equipment.cafe);
  check(dinerStoveUp?.cost === 68 && cafeStoveUp?.cost === 120, `Custo 2ª boca diner=68 (${dinerStoveUp?.cost}), cafe=120 (${cafeStoveUp?.cost})`);
  const migratedGoal = gameMod.sanitizeSaveObject({
    version: 3,
    initialized: true,
    currentRestaurant: 'diner',
    pinnedGoal: { kind: 'equipment', id: 'cooking_lv2', label: 'Fogão 2 Bocas Vermelho', targetCoins: 120 },
    controlMode: 'walk'
  });
  check(migratedGoal.pinnedGoal?.targetCoins === 68, 'pinnedGoal cooking_lv2 diner migra 120 -> 68');
  check(migratedGoal.lessonPending === false && migratedGoal.controlMode === 'walk', 'Jogador existente preserva walk e pula lição pendente');
  const codeWithShift = gameMod.exportSaveToCode({ ...migratedGoal, activeShift: checkpoint, activeShiftId: 'shift-1' });
  const reimported = gameMod.importSaveFromCode(codeWithShift);
  check(reimported.ok && !reimported.save.activeShift && !reimported.save.activeShiftId, 'Backup remove activeShift/activeShiftId');

  // Café streak >= 3 (+2 extra tip) & Pizzaria perfect cook (+35% instead of +20%)
  const cafeSave = createTestSave({ currentRestaurant: 'cafe', unlockedRestaurants: ['diner', 'cafe'], controlMode: 'teleport' });
  const cafeEng = new gameMod.GameEngine(cafeSave, gameMod.buildForecast(cafeSave), () => {}, () => {});
  const cafeTb = cafeEng.rest.tables[0];
  const makeGuest = (order, id) => ({
    id, animalId: 'cat_orange', name: 'Mingau', tableId: cafeTb.id,
    x: cafeTb.x - 40, y: cafeTb.y + 4, targetX: cafeTb.x - 40, targetY: cafeTb.y + 4,
    state: 'waiting', order, patience: 40, maxPatience: 40, eatTimer: 0, animPhase: 0, isRegularSpecial: false, speechTimer: 0
  });
  cafeEng.combo = 1;
  cafeEng.comboTimer = 10;
  const g2 = makeGuest('dish_espresso', 9001);
  cafeEng.customers = [g2];
  cafeEng.serveCustomer(g2, false);
  const tipAtCombo2 = cafeEng.dayTips;
  const g3 = makeGuest('dish_espresso', 9002);
  cafeEng.customers = [g3];
  cafeEng.serveCustomer(g3, false);
  const tipDeltaCombo3 = cafeEng.dayTips - tipAtCombo2;
  check(tipDeltaCombo3 >= tipAtCombo2 + 2, `Café combo>=3 deve somar +2 gorjeta (combo2=${tipAtCombo2}, combo3=${tipDeltaCombo3})`);

  const pizSaveA = createTestSave({ currentRestaurant: 'pizzeria', unlockedRestaurants: ['diner', 'cafe', 'pizzeria'], controlMode: 'teleport' });
  const pizEngA = new gameMod.GameEngine(pizSaveA, gameMod.buildForecast(pizSaveA), () => {}, () => {});
  const pizSaveB = createTestSave({ currentRestaurant: 'pizzeria', unlockedRestaurants: ['diner', 'cafe', 'pizzeria'], controlMode: 'teleport' });
  const pizEngB = new gameMod.GameEngine(pizSaveB, gameMod.buildForecast(pizSaveB), () => {}, () => {});
  const gpA = makeGuest('dish_pizza_margherita', 9003);
  const gpB = makeGuest('dish_pizza_margherita', 9004);
  pizEngA.customers = [gpA];
  pizEngB.customers = [gpB];
  pizEngB.pendingPerfectBonuses = 1;
  pizEngA.serveCustomer(gpA, false);
  pizEngB.serveCustomer(gpB, false);
  check(
    pizEngB.dayCoins === Math.round(pizEngA.dayCoins * 1.35) || Math.abs(pizEngB.dayCoins / pizEngA.dayCoins - 1.35) < 0.08,
    `Pizzaria ponto perfeito deve dar +35% (base=${pizEngA.dayCoins}, perfeito=${pizEngB.dayCoins})`
  );

  // Password gate stays enabled by default in main.ts
  const mainTs = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'main.ts'), 'utf8');
  check(
    /await\s+openPasswordGate\(overlayRoot\)/.test(mainTs) && !mainTs.includes("MODE === 'private') await openPasswordGate"),
    'src/main.ts deve manter openPasswordGate habilitado por padrão'
  );

  const outcomes = [];
  for (const goal of [2, 7, 12]) {
    const profile = createTestSave();
    const totals = [];
    for (let day = 1; day <= 3; day++) {
      const e = new gameMod.GameEngine(profile, gameMod.buildForecast(profile), () => {}, () => {});
      for (let tick = 0; tick < 136 * 30 && !e.shiftEnded; tick++) {
        e.update(1 / 30);
        const guest = e.customers.find((c) => c.state === 'waiting');
        if (guest && e.dishesServed < goal) e.serveCustomer(guest, false);
        e.dirtyTables.clear();
      }
      check(profile.restaurantDays.diner === day + 1, 'Avanço do dia');
      totals.push(profile.coins);
    }
    outcomes.push(totals);
  }
  return 'Campanhas simuladas (saldo após cada dia): ' + JSON.stringify(outcomes);
});

console.log('----------------------------------------------------------------------');
const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;
console.log(
  `RESUMO FINAL: ${passed}/${results.length} seções PASS | ${failed} FAIL | ${totalChecks} asserções executadas`
);
console.log('======================================================================');

if (failed > 0) {
  process.exitCode = 1;
}
