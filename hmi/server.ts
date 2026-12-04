import express, { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { WebSocketServer } from 'ws';
import { Client } from 'ads-client';
import {
  ADS_TARGET,
  SERVER_PORT,
  SERVER_HOST,
  SUBSCRIPTION_CYCLE_MS,
  AREA_HEATERS,
  HEATER_SYMBOLS,
  AREA_MOTORS,
  MOTOR_SYMBOLS,
  AREAS,
  AREA_STATUS_SYMBOLS,
  AREA_IO_ALIVE,
  SYSTEM_GVL,
  SYSTEM_STATUS_SYMBOLS,
  ALARMS_GVL,
  ALARM_SYMBOLS,
  RECIPE_GVL,
  RECIPE_SCALARS,
  RECIPE_EDIT_FIELDS,
  RECIPE_SLOT_COUNT,
  CLAMP_GVL,
  CLAMP_TABLE_SLOTS,
  CLAMP_TABLE_FIELDS,
  CLAMP_SETTINGS,
  CLAMP_SERVOS,
  CLAMP_SERVO_SYMBOLS,
} from './ads-map';

// ── Types ─────────────────────────────────────────────────────────────────────
interface RecipeAreaState {
  nSelectedRecipe:   number;
  nRecipeCount:      number;
  bRecipeDirty:      boolean;
  nActiveRecipe:     number;
  sActiveRecipeName: string;
  edit:              Record<string, unknown>;
  names:             string[];
}

// ── Operator session ──────────────────────────────────────────────────────────
// users.json — { operatorPassword, operators[] }
// The HMI runs on the PLC machine, so there is exactly one station and one session.
const AREA_NUM = 1;
const AREA_GVL = 'GVL_Area1';
const users: { operatorPassword: string; operators: string[] } = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'users.json'), 'utf8')
);
// Engineer credentials (fixed — not in users.json)
const ENG_NAME = 'eng';
const ENG_PIN  = 'hmi4321';
let session: { operator: string; role: 'operator' | 'engineer' } | null = null;

// ── App / server setup ────────────────────────────────────────────────────────
const app    = express();
const server = http.createServer(app);

// Only handle WebSocket upgrades on /plc-ws (keeps Vite HMR WS separate in dev)
const wss = new WebSocketServer({ noServer: true });
server.on('upgrade', (req, socket, head) => {
  if (req.url === '/plc-ws') {
    wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));
  } else {
    socket.destroy();
  }
});

app.use(express.json());
// Serve the Vite build output (client/dist)
app.use(express.static(path.join(__dirname, 'client', 'dist')));

// ── PLC state ─────────────────────────────────────────────────────────────────
const ALL_HEATERS = Object.values(AREA_HEATERS).flat();
const ALL_MOTORS  = Object.values(AREA_MOTORS).flat();

let heaterState: Record<string, Record<string, unknown>> =
  Object.fromEntries(ALL_HEATERS.map(h => [h.id, {}]));
let motorState: Record<string, Record<string, unknown>> =
  Object.fromEntries(ALL_MOTORS.map(m => [m.id, {}]));
let areaState: Record<string, Record<string, unknown>> =
  Object.fromEntries(AREAS.map(a => [a.id, {}]));
let systemState: Record<string, unknown> = {};
let alarmState: Record<string, boolean> = {};
let plcOnline = false;

// Clamp geometry table, clamp settings and the two clamp sequencers
let clampState: {
  settings: Record<string, unknown>;
  table:    Record<string, unknown>[];
  right:    Record<string, unknown>;
  left:     Record<string, unknown>;
} = {
  settings: {},
  table:    Array.from({ length: CLAMP_TABLE_SLOTS }, () => ({})),
  right:    {},
  left:     {},
};

let recipeA1: RecipeAreaState = {
  nSelectedRecipe:   0,
  nRecipeCount:      0,
  bRecipeDirty:      false,
  nActiveRecipe:     0,
  sActiveRecipeName: 'None',
  edit:  {
    sName: '', rMandrilLoadHeat: 0, rMandrilBondHeat: 0, rLeftClampHeat: 0, rRightClampHeat: 0, rPressTime: 0,
    rMandrilSpindleSpeed: 0, rMandrilIndexDegrees: 0, rShirtDiscSpeed: 0, rShirtDiscIndexDegrees: 0, rPressureSetpoint: 0,
    rVacuumLoadingPct: 0, rVacuumAutoPct: 0,
  },
  names: Array<string>(RECIPE_SLOT_COUNT).fill(''),
};

let subs: unknown[]                                    = [];
let reconnTimer: ReturnType<typeof setTimeout> | null  = null;
let isConnecting                                       = false;

// ── ADS client ────────────────────────────────────────────────────────────────
const ads = new Client({
  targetAmsNetId: ADS_TARGET.amsNetId,
  targetAdsPort:  ADS_TARGET.port,
  ...(ADS_TARGET.routerAddress ? { routerAddress: ADS_TARGET.routerAddress } : {}),
  ...(ADS_TARGET.localAmsNetId ? { localAmsNetId: ADS_TARGET.localAmsNetId } : {}),
  ...(ADS_TARGET.localAdsPort  ? { localAdsPort:  ADS_TARGET.localAdsPort }  : {}),
});

// ── Broadcast ─────────────────────────────────────────────────────────────────
// BACKPRESSURE_BYTES: if a client's socket send buffer exceeds this, skip it
// this turn so we don't pile up data and cause a death spiral where lag compounds.
const BACKPRESSURE_BYTES = 64 * 1024; // 64 KB

// Per-key JSON fingerprints — compared each broadcast to detect what changed.
// Only changed top-level keys are included in the outgoing delta message.
// If nothing changed the broadcast is skipped entirely.
const _lastSent: Record<string, string> = {};

/** Build and send a full-state message to a single newly-connected client. */
function sendFullState(ws: import('ws').WebSocket): void {
  ws.send(JSON.stringify({
    type:    'full',
    heaters: heaterState,
    motors:  motorState,
    areas:   areaState,
    system:  systemState,
    alarms:  alarmState,
    recipeA1,
    clamp:   clampState,
    online:  plcOnline,
  }));
}

/** Broadcast only the keys that changed since the last broadcast. */
function broadcast(): void {
  const snapshot: [string, unknown][] = [
    ['heaters', heaterState],
    ['motors',  motorState],
    ['areas',   areaState],
    ['system',  systemState],
    ['alarms',  alarmState],
    ['recipeA1', recipeA1],
    ['clamp',    clampState],
    ['online',  plcOnline],
  ];

  const delta: Record<string, unknown> = { type: 'delta' };
  let anyChanged = false;

  for (const [k, v] of snapshot) {
    const s = JSON.stringify(v);
    if (_lastSent[k] !== s) {
      _lastSent[k] = s;
      delta[k]     = v;
      anyChanged   = true;
    }
  }

  if (!anyChanged) return; // nothing changed — skip broadcast

  const msg = JSON.stringify(delta);
  for (const ws of wss.clients) {
    if (ws.readyState !== 1 /* OPEN */) continue;
    const sock = (ws as any)._socket;
    if (sock && sock.writableLength > BACKPRESSURE_BYTES) continue;
    ws.send(msg);
  }
}

// Throttled variant used inside subscription callbacks — coalesces all symbol
// changes that arrive within BROADCAST_INTERVAL_MS into one WebSocket message.
const BROADCAST_INTERVAL_MS                            = 100;
let _broadcastTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleBroadcast(): void {
  if (_broadcastTimer) return;
  _broadcastTimer = setTimeout(() => { _broadcastTimer = null; broadcast(); }, BROADCAST_INTERVAL_MS);
}

wss.on('connection', ws => {
  sendFullState(ws); // new client always gets the complete current state first
  (ws as any).isAlive = true;
  ws.on('pong', () => { (ws as any).isAlive = true; });
});

// Ping all clients every 15s; terminate any that didn't respond to the previous ping
setInterval(() => {
  for (const ws of wss.clients) {
    if ((ws as any).isAlive === false) { ws.terminate(); continue; }
    (ws as any).isAlive = false;
    ws.ping();
  }
}, 15000);

// ── Subscriptions ─────────────────────────────────────────────────────────────
// ads-client may deliver a struct-wrapped value ({ value }) for some types.
function unwrap(v: any): any {
  return v !== null && typeof v === 'object' && 'value' in v ? v.value : v;
}

async function startSubs(): Promise<void> {
  subs = [];

  // Heater symbols
  for (const htr of ALL_HEATERS) {
    for (const sym of HEATER_SYMBOLS) {
      try {
        const s = await ads.subscribe(`${htr.symBase}.${sym}`, (d: any) => {
          heaterState[htr.id][sym] = unwrap(d.value);
          scheduleBroadcast();
        }, SUBSCRIPTION_CYCLE_MS);
        subs.push(s);
      } catch (e: any) {
        console.warn(`[ADS] Subscribe failed: ${htr.id}.${sym} —`, e.message);
      }
    }
  }

  // Motor symbols
  for (const mtr of ALL_MOTORS) {
    for (const sym of MOTOR_SYMBOLS) {
      try {
        const s = await ads.subscribe(`${mtr.symBase}.${sym}`, (d: any) => {
          motorState[mtr.id][sym] = unwrap(d.value);
          scheduleBroadcast();
        }, SUBSCRIPTION_CYCLE_MS);
        subs.push(s);
      } catch (e: any) {
        console.warn(`[ADS] Subscribe failed: ${mtr.id}.${sym} —`, e.message);
      }
    }
  }

  // Area status symbols
  for (const area of AREAS) {
    for (const sym of AREA_STATUS_SYMBOLS) {
      try {
        const s = await ads.subscribe(`${area.gvl}.${sym}`, (d: any) => {
          areaState[area.id][sym] = unwrap(d.value);
          scheduleBroadcast();
        }, SUBSCRIPTION_CYCLE_MS);
        subs.push(s);
      } catch (e: any) {
        console.warn(`[ADS] Subscribe failed: ${area.id}.${sym} —`, e.message);
      }
    }
  }

  // EtherCAT slave state word (GVL_IO.nA1_IO_State → derived bIO_Alive in area state)
  // Lower nibble 0x8 = slave in OP = IO alive
  for (const [areaId, sym] of Object.entries(AREA_IO_ALIVE)) {
    try {
      const s = await ads.subscribe(sym, (d: any) => {
        const val = unwrap(d.value);
        areaState[areaId]['bIO_Alive'] = (typeof val === 'number') ? (val & 0xF) === 0x8 : false;
        scheduleBroadcast();
      }, SUBSCRIPTION_CYCLE_MS);
      subs.push(s);
    } catch (e: any) {
      console.warn(`[ADS] Subscribe failed: ${areaId}.IO_State —`, e.message);
    }
  }

  // System GVL status
  for (const sym of SYSTEM_STATUS_SYMBOLS) {
    try {
      const s = await ads.subscribe(`${SYSTEM_GVL}.${sym}`, (d: any) => {
        systemState[sym] = unwrap(d.value);
        scheduleBroadcast();
      }, SUBSCRIPTION_CYCLE_MS);
      subs.push(s);
    } catch (e: any) {
      console.warn(`[ADS] Subscribe failed: system.${sym} —`, e.message);
    }
  }

  // Alarm bits
  for (const sym of ALARM_SYMBOLS) {
    try {
      const s = await ads.subscribe(`${ALARMS_GVL}.${sym}`, (d: any) => {
        alarmState[sym] = !!d.value;
        scheduleBroadcast();
      }, SUBSCRIPTION_CYCLE_MS);
      subs.push(s);
    } catch (e: any) {
      console.warn(`[ADS] Subscribe failed: alarm.${sym} —`, e.message);
    }
  }

  // Recipe GVL scalars
  for (const sym of RECIPE_SCALARS) {
    const key = sym.replace('_A1', '') as keyof RecipeAreaState;
    try {
      const s = await ads.subscribe(`${RECIPE_GVL}.${sym}`, (d: any) => {
        (recipeA1 as any)[key] = d.value;
        scheduleBroadcast();
      }, SUBSCRIPTION_CYCLE_MS);
      subs.push(s);
    } catch (e: any) {
      console.warn(`[ADS] Recipe scalar subscribe failed: ${sym} —`, e.message);
    }
  }

  // stEditRecipe fields
  for (const f of RECIPE_EDIT_FIELDS) {
    try {
      const s = await ads.subscribe(`${RECIPE_GVL}.stEditRecipe_A1.${f}`, (d: any) => {
        recipeA1.edit[f] = d.value;
        scheduleBroadcast();
      }, SUBSCRIPTION_CYCLE_MS);
      subs.push(s);
    } catch (e: any) {
      console.warn(`[ADS] Recipe edit subscribe failed: ${f} —`, e.message);
    }
  }

  // Clamp settings
  for (const sym of CLAMP_SETTINGS) {
    try {
      const s = await ads.subscribe(`${CLAMP_GVL}.${sym}`, (d: any) => {
        clampState.settings[sym] = d.value;
        scheduleBroadcast();
      }, SUBSCRIPTION_CYCLE_MS);
      subs.push(s);
    } catch (e: any) {
      console.warn(`[ADS] Clamp setting subscribe failed: ${sym} —`, e.message);
    }
  }

  // Clamp geometry table
  for (let i = 0; i < CLAMP_TABLE_SLOTS; i++) {
    for (const f of CLAMP_TABLE_FIELDS) {
      try {
        const s = await ads.subscribe(`${CLAMP_GVL}.arClampTable[${i}].${f}`, (d: any) => {
          clampState.table[i][f] = d.value;
          scheduleBroadcast();
        }, SUBSCRIPTION_CYCLE_MS);
        subs.push(s);
      } catch (e: any) {
        console.warn(`[ADS] Clamp table subscribe failed: [${i}].${f} —`, e.message);
      }
    }
  }

  // Clamp sequencer status (right / left)
  for (const servo of CLAMP_SERVOS) {
    for (const sym of CLAMP_SERVO_SYMBOLS) {
      try {
        const s = await ads.subscribe(`${servo.symBase}.${sym}`, (d: any) => {
          clampState[servo.id][sym] = d.value;
          scheduleBroadcast();
        }, SUBSCRIPTION_CYCLE_MS);
        subs.push(s);
      } catch (e: any) {
        console.warn(`[ADS] Clamp sequencer subscribe failed: ${servo.id}.${sym} —`, e.message);
      }
    }
  }

  // arRecipes[0..N-1].sName
  for (let i = 0; i < RECIPE_SLOT_COUNT; i++) {
    const idx = i;
    try {
      const s = await ads.subscribe(`${RECIPE_GVL}.arRecipes_A1[${i}].sName`, (d: any) => {
        recipeA1.names[idx] = d.value;
        scheduleBroadcast();
      }, SUBSCRIPTION_CYCLE_MS);
      subs.push(s);
    } catch (e: any) {
      console.warn(`[ADS] Recipe name[${i}] subscribe failed —`, e.message);
    }
  }
}

async function connectAds(): Promise<void> {
  // Prevent concurrent connect attempts (e.g. timer fires while already connecting)
  if (isConnecting) return;
  isConnecting = true;
  try {
    await ads.connect();
    plcOnline = true;
    console.log(`[ADS] Connected → ${ADS_TARGET.amsNetId}:${ADS_TARGET.port}`);
    broadcast();
    await startSubs();
  } catch (e: any) {
    // "already connected" is only a success if the socket is really up; after a failed
    // connect() the client can report it while disconnected.
    if (/already connected|connection is already open/i.test(e.message) && ads.connection.connected) {
      console.log('[ADS] Already connected — restarting subscriptions...');
      plcOnline = true;
      broadcast();
      await startSubs();
    } else {
      plcOnline = false;
      console.error('[ADS] Connect failed:', e.message, '— retry in 5 s');
      try { await ads.disconnect(); } catch { /* reset client state before the retry */ }
      broadcast();
      scheduleReconnect();
    }
  } finally {
    isConnecting = false;
  }
}

function scheduleReconnect(): void {
  if (reconnTimer) return;
  reconnTimer = setTimeout(() => { reconnTimer = null; connectAds(); }, 5000);
}

ads.on('disconnect', () => {
  plcOnline = false;
  subs = [];
  console.log('[ADS] Disconnected — reconnecting...');
  broadcast();
  scheduleReconnect();
});

// ── REST API ──────────────────────────────────────────────────────────────────

// ── Recipe API ────────────────────────────────────────────────────────────────

async function pulseRecipeCmd(name: string): Promise<void> {
  await ads.writeSymbol(`${RECIPE_GVL}.${name}`, true);
  await new Promise(r => setTimeout(r, 100));
  await ads.writeSymbol(`${RECIPE_GVL}.${name}`, false);
}

app.post('/api/recipe/select', async (req: Request, res: Response) => {
  const { slot } = req.body as { slot: number };
  try {
    await ads.writeSymbol(`${RECIPE_GVL}.nSelectedRecipe_A1`, Number(slot));
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post('/api/recipe/save', async (_req: Request, res: Response) => {
  try {
    await pulseRecipeCmd('bCmdSaveRecipe_A1');
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post('/api/recipe/write', async (_req: Request, res: Response) => {
  try {
    await pulseRecipeCmd('bCmdWriteToPLC_A1');
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post('/api/recipe/new', async (_req: Request, res: Response) => {
  try {
    await pulseRecipeCmd('bCmdNewRecipe_A1');
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post('/api/recipe/field', async (req: Request, res: Response) => {
  const { field, value } = req.body as { field: string; value: unknown };
  if (!field || !(RECIPE_EDIT_FIELDS as readonly string[]).includes(field)) {
    res.status(400).json({ ok: false, error: 'invalid field' }); return;
  }
  try {
    await ads.writeSymbol(`${RECIPE_GVL}.stEditRecipe_A1.${field}`, value);
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

// Generic write to any PLC symbol (used for area mode / home / motor commands)
app.post('/api/plc/write', async (req: Request, res: Response) => {
  const { path, value } = req.body as { path: string; value: unknown };
  if (!path) { res.status(400).json({ ok: false, error: 'path required' }); return; }
  try {
    await ads.writeSymbol(path, value);
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

// Generic pulse (TRUE → delay → FALSE) for any PLC symbol
app.post('/api/plc/pulse', async (req: Request, res: Response) => {
  const { path, ms } = req.body as { path: string; ms?: number };
  if (!path) { res.status(400).json({ ok: false, error: 'path required' }); return; }
  try {
    await ads.writeSymbol(path, true);
    await new Promise(r => setTimeout(r, ms ?? 100));
    await ads.writeSymbol(path, false);
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

// ── Production data ───────────────────────────────────────────────────────────
app.get('/api/production/:areaId', async (req: Request, res: Response) => {
  if (req.params.areaId !== 'Area1') { res.status(404).json({ error: 'unknown area' }); return; }
  const gvl = AREA_GVL;
  try {
    const [rc, tc, records, recipeCount, recipeRecs, opCount, opRecs] = await Promise.all([
      ads.readSymbol(`${gvl}.nRecordCount`),
      ads.readSymbol(`${gvl}.nTotalCycles`),
      ads.readSymbol(`${gvl}.arCycleRecords`),
      ads.readSymbol(`${gvl}.nRecipeCount`),
      ads.readSymbol(`${gvl}.arRecipeRecords`),
      ads.readSymbol(`${gvl}.nOperatorCount`),
      ads.readSymbol(`${gvl}.arOperatorRecords`),
    ]);
    res.json({
      nRecordCount:   rc.value,
      nTotalCycles:   tc.value,
      arCycleRecords: records.value,
      nRecipeCount:   recipeCount.value,
      arRecipeRecords: recipeRecs.value,
      nOperatorCount: opCount.value,
      arOperatorRecords: opRecs.value,
    });
  } catch (e: any) { res.status(500).json({ error: e.message }); }
});

async function pulseAreaCmd(name: string): Promise<void> {
  await ads.writeSymbol(`${AREA_GVL}.${name}`, true);
  await new Promise(r => setTimeout(r, 100));
  await ads.writeSymbol(`${AREA_GVL}.${name}`, false);
}

app.post('/api/production/:areaId/reset', async (req: Request, res: Response) => {
  if (req.params.areaId !== 'Area1') { res.status(404).json({ ok: false, error: 'unknown area' }); return; }
  try {
    await pulseAreaCmd('bCmdResetCycles');
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

app.post('/api/production/:areaId/reset-details', async (req: Request, res: Response) => {
  if (req.params.areaId !== 'Area1') { res.status(404).json({ ok: false, error: 'unknown area' }); return; }
  try {
    await pulseAreaCmd('bCmdResetDetails');
    res.json({ ok: true });
  } catch (e: any) { res.status(500).json({ ok: false, error: e.message }); }
});

// ── Station / Login API ─────────────────────────────────────────────────────
// The HMI runs on the PLC machine: there is one station (area 1) and one session.
app.get('/api/station', (_req: Request, res: Response) => {
  res.json({ area: AREA_NUM, operator: session?.operator ?? null, role: session?.role ?? null });
});

// Validate credentials and open the session.
app.post('/api/login', async (req: Request, res: Response) => {
  const { name, pin } = req.body as { name: string; pin: string };
  const trimName = (name ?? '').trim().toLowerCase();
  let role: 'operator' | 'engineer';
  let displayName: string;
  if (trimName === ENG_NAME && pin === ENG_PIN) {
    role = 'engineer';
    displayName = 'ENG';
  } else {
    const rawName = (name ?? '').trim();
    if (!rawName || pin !== users.operatorPassword) {
      res.status(401).json({ ok: false, error: 'Invalid name or PIN' });
      return;
    }
    role = 'operator';
    displayName = rawName;
  }
  session = { operator: displayName, role };
  try { await ads.writeSymbol(`${AREA_GVL}.sCurrentOperator`, displayName); } catch { /* offline */ }
  res.json({ ok: true, area: AREA_NUM, operator: displayName, role });
});

// Validate credentials without opening a session.
app.post('/api/auth', (req: Request, res: Response) => {
  const { name, pin } = req.body as { name: string; pin: string };
  const trimName = (name ?? '').trim().toLowerCase();
  if (trimName === ENG_NAME && pin === ENG_PIN) {
    res.json({ ok: true, role: 'engineer', name: 'ENG' });
    return;
  }
  const rawName = (name ?? '').trim();
  if (!rawName || pin !== users.operatorPassword) {
    res.status(401).json({ ok: false, error: 'Invalid name or PIN' });
    return;
  }
  res.json({ ok: true, role: 'operator', name: rawName });
});

// Clear the session and blank the PLC operator variable.
app.post('/api/logout', async (_req: Request, res: Response) => {
  session = null;
  try { await ads.writeSymbol(`${AREA_GVL}.sCurrentOperator`, ''); } catch { /* offline */ }
  res.json({ ok: true });
});

// ── Start ─────────────────────────────────────────────────────────────────────
server.listen(SERVER_PORT, SERVER_HOST, () => {
  console.log(`\n  TwinCAT HMI started — http://${SERVER_HOST === '0.0.0.0' ? 'localhost' : SERVER_HOST}:${SERVER_PORT}`);
  if (SERVER_HOST === '0.0.0.0') {
    for (const iface of Object.values(os.networkInterfaces())) {
      for (const net of iface ?? []) {
        if (net.family === 'IPv4' && !net.internal) console.log(`  Network: http://${net.address}:${SERVER_PORT}`);
      }
    }
  }
  console.log('');

  connectAds();
});
