import { useRef, useEffect, useState } from 'react';
import { Header } from './Header';

// ── Alarm catalogue: ID → human-readable description ─────────────────────────
// Keep in sync with ALARM_SYMBOLS in ads-map.ts — every symbol that is
// subscribed by the server must have an entry here so it appears in the table.
export const ALARM_DESCRIPTIONS: Record<string, string> = {
  // ── System ────────────────────────────────────────────────────────────────
  Alarm_0001: 'System — PLC heartbeat lost / HMI watchdog',
  Alarm_0002: 'System — Emergency stop active',
  Alarm_0003: 'System — PLC task cycle time overrun',
  Alarm_0005: 'System — No operator logged in',

  // ── Sleeve Attach 1.4 ────────────────────────────────────────────────────
  Alarm_1000: 'SA1.4 — E-Stop active',
  Alarm_1010: 'SA1.4 — Safety Door open',
  // Mandril Heater
  Alarm_1100: 'SA1.4 · Mandril Heater — Not heating (output on, temp not rising)',
  Alarm_1101: 'SA1.4 · Mandril Heater — Over temperature',
  Alarm_1102: 'SA1.4 · Mandril Heater — Under temperature / sensor loss',
  // Left Clamp Heater
  Alarm_1103: 'SA1.4 · Left Clamp Heater — Not heating',
  Alarm_1104: 'SA1.4 · Left Clamp Heater — Over temperature',
  Alarm_1105: 'SA1.4 · Left Clamp Heater — Under temperature / sensor loss',
  // Right Clamp Heater
  Alarm_1106: 'SA1.4 · Right Clamp Heater — Not heating',
  Alarm_1107: 'SA1.4 · Right Clamp Heater — Over temperature',
  Alarm_1108: 'SA1.4 · Right Clamp Heater — Under temperature / sensor loss',
  Alarm_1109: 'SA1.4 · Mandril — Temperature deviation after rotation (cold spot), cycle aborted',
  // Motors
  Alarm_1150: 'SA1.4 · Mandril Spindle — Drive / motor fault',
  Alarm_1151: 'SA1.4 · Vacuum — Drive / motor fault',
  Alarm_1152: 'SA1.4 · Shirt Disc — Drive / motor fault',
  Alarm_1153: 'SA1.4 · Right Clamp Servo — Drive / motor fault',
  Alarm_1154: 'SA1.4 · Left Clamp Servo — Drive / motor fault',
  Alarm_1155: 'SA1.4 · Right Clamp Servo — Over-travel before reaching the pressure setpoint',
  Alarm_1156: 'SA1.4 · Left Clamp Servo — Over-travel before reaching the pressure setpoint',
  // Inactivity
  Alarm_1200: 'SA1.4 · Heaters and vacuum off due to inactivity (20 min)',
};

// Sort keys by ID number so list is always consistent
const ALL_ALARM_KEYS = Object.keys(ALARM_DESCRIPTIONS).sort((a, b) => {
  const numA = parseInt(a.replace('Alarm_', ''), 10);
  const numB = parseInt(b.replace('Alarm_', ''), 10);
  return numA - numB;
});

function fmtTime(d: Date) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

interface DiagnosticsScreenProps {
  alarms:    Record<string, boolean>;
  online:    boolean;
  onBack:    () => void;
  username?: string | null;
  onLogout?: () => void;
}

type FilterMode = 'all' | 'active' | 'cleared';

export function DiagnosticsScreen({ alarms, online, onBack, username, onLogout }: DiagnosticsScreenProps) {
  // Track when each alarm first went active (rising edge) — stored in a ref so it
  // doesn't cause re-renders and persists across the component's lifetime.
  const firstSeenRef = useRef<Record<string, Date>>({});
  const prevRef      = useRef<Record<string, boolean>>({});

  // Use a counter to force re-render whenever first-seen timestamps are updated
  const [, setTick] = useState(0);

  useEffect(() => {
    let changed = false;
    for (const key of ALL_ALARM_KEYS) {
      const curr = !!alarms[key];
      const prev = !!prevRef.current[key];
      if (curr && !prev) {
        // Rising edge — record timestamp
        firstSeenRef.current[key] = new Date();
        changed = true;
      }
      prevRef.current[key] = curr;
    }
    if (changed) setTick(t => t + 1);
  }, [alarms]);

  const [filter, setFilter] = useState<FilterMode>('all');

  const activeCount = ALL_ALARM_KEYS.filter(k => !!alarms[k]).length;

  const visible = ALL_ALARM_KEYS.filter(k => {
    const active = !!alarms[k];
    if (filter === 'active')  return active;
    if (filter === 'cleared') return !active && !!firstSeenRef.current[k];
    // 'all': show every alarm in the catalogue
    return true;
  });

  return (
    <div className="app">
      <Header title="DIAGNOSTICS" onBack={onBack} online={online}
              username={username} onLogout={onLogout} />

      <main className="diag-main">
        {/* Toolbar */}
        <div className="diag-toolbar">
          <div className="diag-summary">
            <span className={`dot ${activeCount > 0 ? 'dot--red dot--pulse' : 'dot--green'}`} />
            <span style={{ fontWeight: 700, letterSpacing: '0.06em' }}>
              {activeCount > 0 ? `${activeCount} ACTIVE ALARM${activeCount > 1 ? 'S' : ''}` : 'NO ACTIVE ALARMS'}
            </span>
          </div>
          <div className="toggle-group" style={{ width: 'auto' }}>
            {(['all', 'active', 'cleared'] as FilterMode[]).map(f => (
              <button key={f} className={`toggle-btn${filter === f ? ' active' : ''}`}
                      style={{ padding: '0.3rem 0.75rem' }}
                      onClick={() => setFilter(f)}>
                {f.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Alarm table */}
        <div className="alarm-table">
          <div className="alarm-table-head">
            <span className="alarm-col-id">ID</span>
            <span className="alarm-col-desc">DESCRIPTION</span>
            <span className="alarm-col-time">FIRST SEEN</span>
            <span className="alarm-col-status">STATUS</span>
          </div>

          <div className="alarm-table-body">
            {visible.length === 0 ? (
              <div className="alarm-empty">
                {filter === 'active' ? 'No active alarms' : 'No alarm history in this session'}
              </div>
            ) : (
              visible.map(key => {
                const active   = !!alarms[key];
                const firstTs  = firstSeenRef.current[key];
                const idNum    = key.replace('Alarm_', '');

                return (
                  <div key={key} className={`alarm-row ${active ? 'alarm-row--active' : 'alarm-row--cleared'}`}>
                    <span className="alarm-col-id">{idNum}</span>
                    <span className="alarm-col-desc">{ALARM_DESCRIPTIONS[key]}</span>
                    <span className="alarm-col-time">
                      {firstTs ? fmtTime(firstTs) : '—'}
                    </span>
                    <span className="alarm-col-status">
                      <span className={`dot ${active ? 'dot--red dot--pulse' : ''}`} />
                      <span style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.08em',
                                     color: active ? 'var(--red)' : 'var(--muted)' }}>
                        {active ? 'ACTIVE' : 'CLEAR'}
                      </span>
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
