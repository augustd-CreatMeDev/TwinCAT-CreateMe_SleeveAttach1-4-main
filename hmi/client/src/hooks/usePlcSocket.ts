import { useState, useEffect, useRef } from 'react';
import type { PlcUpdate } from '../types';

const EMPTY_UPDATE: PlcUpdate = {
  heaters:  {},
  motors:   {},
  areas:    {},
  system:   {},
  alarms:   {},
  recipeA1: {} as any,
  clamp:    { settings: {}, table: [], right: {}, left: {} },
  online:   false,
};

const PING_INTERVAL_MS = 15000;
const PONG_TIMEOUT_MS  = 5000;
const RENDER_RATE_MS   = 100;   // Throttle React re-renders to 10fps

// A pending update is either a full replacement (_full=true) or an accumulated
// delta of only the keys that changed since the last broadcast.
type Pending = Partial<PlcUpdate> & { _full?: boolean };

export function usePlcSocket(): PlcUpdate {
  const [plc, setPlc]       = useState<PlcUpdate>(EMPTY_UPDATE);
  const wsRef               = useRef<WebSocket | null>(null);
  const reconnRef           = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pongTimerRef        = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef          = useRef<Pending | null>(null);
  const renderTimerRef      = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    function flushPending() {
      renderTimerRef.current = null;
      if (!pendingRef.current) return;
      const pending = pendingRef.current;
      pendingRef.current = null;

      if (pending._full) {
        // Full replacement — swap entire state
        const { _full, ...rest } = pending;
        setPlc(rest as PlcUpdate);
      } else {
        // Delta — merge only changed keys into previous state.
        // By preserving unchanged key references, React.memo on child
        // components can bail out of rendering when their data didn't change.
        setPlc(prev => {
          const next = { ...prev } as PlcUpdate;
          let changed = false;
          for (const k of Object.keys(pending) as (keyof PlcUpdate)[]) {
            if ((pending as any)[k] !== undefined && (pending as any)[k] !== prev[k]) {
              (next as any)[k] = (pending as any)[k];
              changed = true;
            }
          }
          return changed ? next : prev; // return prev → React bails out of re-render
        });
      }
    }

    function connect() {
      const ws = new WebSocket(`ws://${location.host}/plc-ws`);
      wsRef.current = ws;

      ws.onopen = () => { startPongWatchdog(); };

      let lastMsg = Date.now();

      ws.onmessage = (evt: MessageEvent) => {
        lastMsg = Date.now();
        try {
          const msg = JSON.parse(evt.data as string);

          if (msg.type === 'full' || msg.type === 'update') {
            // Full state from server — replace everything
            pendingRef.current = {
              _full:   true,
              heaters:  msg.heaters  ?? {},
              motors:   msg.motors   ?? {},
              areas:    msg.areas    ?? {},
              system:   msg.system   ?? {},
              alarms:   msg.alarms   ?? {},
              recipeA1: msg.recipeA1 ?? {},
              clamp:    msg.clamp    ?? { settings: {}, table: [], right: {}, left: {} },
              online:   msg.online   ?? false,
            };
          } else if (msg.type === 'delta') {
            // Partial update — accumulate into pending delta.
            // If a full update is already pending, merge into it so we don't
            // lose the full snapshot; otherwise just layer deltas.
            const { type: _t, ...changes } = msg;
            if (pendingRef.current === null) {
              pendingRef.current = changes;
            } else {
              Object.assign(pendingRef.current, changes);
            }
          }

          if (!renderTimerRef.current) {
            renderTimerRef.current = setTimeout(flushPending, RENDER_RATE_MS);
          }
        } catch { /* ignore malformed messages */ }
      };

      const stalenessTimer = setInterval(() => {
        if (Date.now() - lastMsg > PING_INTERVAL_MS + PONG_TIMEOUT_MS) {
          clearInterval(stalenessTimer);
          ws.close();
        }
      }, 5000);

      ws.onerror = () => { ws.close(); };

      ws.onclose = () => {
        clearInterval(stalenessTimer);
        if (pongTimerRef.current)  clearTimeout(pongTimerRef.current);
        if (renderTimerRef.current) { clearTimeout(renderTimerRef.current); renderTimerRef.current = null; }
        reconnRef.current = setTimeout(connect, 3000);
      };
    }

    function startPongWatchdog() {
      if (pongTimerRef.current) clearTimeout(pongTimerRef.current);
    }

    connect();

    return () => {
      wsRef.current?.close();
      if (reconnRef.current)      clearTimeout(reconnRef.current);
      if (pongTimerRef.current)   clearTimeout(pongTimerRef.current);
      if (renderTimerRef.current) clearTimeout(renderTimerRef.current);
    };
  }, []);

  return plc;
}
