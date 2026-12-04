// ─── REST API helpers ─────────────────────────────────────────────────────────
// All calls go to the Node.js server. In development, Vite proxies them.

async function post(url: string, body: unknown): Promise<unknown> {
  const r = await fetch(url, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify(body),
  });
  return r.json();
}

// ── Generic PLC symbol write / pulse (for area GVL, system GVL, motors, etc.) ──
export const plcWrite = (path: string, value: unknown) =>
  post('/api/plc/write', { path, value });

export const plcPulse = (path: string, ms?: number) =>
  post('/api/plc/pulse', { path, ms });

// ── Recipe controls ───────────────────────────────────────────────────────────
export const recipeSelect = (slot: number) =>
  post('/api/recipe/select', { slot });

export const recipeSave  = () => post('/api/recipe/save',  {});
export const recipeWrite = () => post('/api/recipe/write', {});
export const recipeNew   = () => post('/api/recipe/new',   {});

export const recipeField = (field: string, value: unknown) =>
  post('/api/recipe/field', { field, value });

// ── Station / login ───────────────────────────────────────────────────────────

export const stationInfo = (): Promise<{ area: number | null; operator: string | null; role?: string | null }> =>
  fetch('/api/station').then(r => r.json());

export const loginStation = (name: string, pin: string) =>
  post('/api/login', { name, pin }) as Promise<{ ok: boolean; area?: number; operator?: string; role?: string; error?: string }>;

export const logoutStation = () =>
  post('/api/logout', {}) as Promise<{ ok: boolean }>;

export const authUser = (name: string, pin: string) =>
  post('/api/auth', { name, pin }) as Promise<{ ok: boolean; role?: string; name?: string; error?: string }>;
