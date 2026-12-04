import { useState } from 'react';
import type { AreaData, SystemData } from '../types';
import { plcWrite, plcPulse } from '../api';
import { Header } from './Header';
import { STEP_NAMES } from './AreaScreen';

interface HomeScreenProps {
  onNavigate: (page: string) => void;
  online:     boolean;
  username:   string | null;
  onLogin:    (name: string, pin: string) => Promise<string | null>;
  onLogout:   () => void;
  areas:      Record<string, AreaData>;
  system:     SystemData;
}

const AREA_PAGES = [
  { key: 'area1', label: 'SLEEVE ATTACH 1.4', id: 'Area1' },
];

const EXTRA_NAV = [
  { key: 'recipes',     label: 'Recipes'     },
  { key: 'clamp',       label: 'Clamp Table' },
  { key: 'diagnostics', label: 'Diagnostics' },
  { key: 'production',  label: 'Production'  },
];

function AreaSummaryCard({
  label, areaData, pageKey, onNavigate,
}: { label: string; areaData: AreaData; pageKey: string; onNavigate: (p: string) => void }) {
  const ready   = !!areaData.bAreaReady;
  const fault   = !!areaData.bAreaFault;
  const homed   = !!areaData.bAreaHomed;
  const isAuto  = !!areaData.bAreaAutoMode;
  const running = !!areaData.bCycleRunning;
  const aborted = !!areaData.bCycleAborted;
  const step    = areaData.nCurrentStep ?? 0;
  const ioAlive = areaData.bIO_Alive;

  const statusDot   = fault ? 'dot--red' : ready ? 'dot--green' : 'dot--orange';
  const statusLabel = fault ? 'FAULT' : ready ? 'READY' : 'NOT READY';
  const statusColor = fault ? 'var(--red)' : ready ? 'var(--green)' : 'var(--orange)';

  return (
    <div className="area-summary-card" onClick={() => onNavigate(pageKey)}>
      <div className="area-summary-title">{label}</div>

      {/* IO terminal connection */}
      <div className="area-summary-led-row">
        <span className={`dot ${
          ioAlive === undefined ? 'dot--grey'
          : ioAlive             ? 'dot--green'
          :                      'dot--red dot--pulse'
        }`} />
        <span className="area-summary-led-label" style={{
          color: ioAlive === undefined ? 'var(--text-dim)' : ioAlive ? 'var(--green)' : 'var(--red)',
          fontWeight: ioAlive === false ? 700 : undefined,
        }}>
          IO {ioAlive === undefined ? '—' : ioAlive ? 'CONNECTED' : 'OFFLINE'}
        </span>
      </div>

      <div className="area-summary-led-row">
        <span className={`dot ${statusDot}`} />
        <span className="area-summary-led-label" style={{ color: statusColor, fontWeight: 700 }}>
          {statusLabel}
        </span>
      </div>
      <div className="area-summary-led-row">
        <span className={`dot ${isAuto ? 'dot--blue' : 'dot--yellow'}`} />
        <span className="area-summary-led-label">{isAuto ? 'AUTO' : 'MANUAL'}</span>
      </div>
      <div className="area-summary-led-row">
        <span className={`dot ${homed ? 'dot--green' : 'dot--grey'}`} />
        <span className="area-summary-led-label">{homed ? 'HOMED' : 'NOT HOMED'}</span>
      </div>

      {/* Cycle status */}
      {running && (
        <div className="area-summary-led-row">
          <span className="dot dot--green dot--pulse" />
          <span className="area-summary-led-label" style={{ color: 'var(--green)', fontWeight: 700 }}>
            RUNNING
          </span>
        </div>
      )}
      {aborted && (
        <div className="area-summary-led-row">
          <span className="dot dot--orange dot--pulse" />
          <span className="area-summary-led-label" style={{ color: 'var(--orange)', fontWeight: 700 }}>
            ABORTED
          </span>
        </div>
      )}

      {/* Step indicator */}
      <div style={{ marginTop: '0.35rem', fontSize: '0.7rem', color: 'var(--text-dim)' }}>
        Step {step} &mdash; {STEP_NAMES[step] ?? `Step ${step}`}
      </div>

      <button className="area-summary-goto" onClick={e => { e.stopPropagation(); onNavigate(pageKey); }}>
        OPEN AREA →
      </button>
    </div>
  );
}

export function HomeScreen({ onNavigate, online, username, onLogin, onLogout, areas, system }: HomeScreenProps) {
  const [user,      setUser]      = useState('');
  const [pin,       setPin]       = useState('');
  const [error,     setError]     = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoggingIn(true);
    setError('');
    const err = await onLogin(user.trim(), pin);
    setLoggingIn(false);
    if (err) {
      setError(err);
    } else {
      setUser('');
      setPin('');
    }
  }

  const sysAuto = !!system.bAutoMode;

  return (
    <div className="app">
      <Header title="T-SHIRT HMI" online={online}
              username={username} onLogout={onLogout} />

      <main className="home-main">
        {!username ? (
          <form className="login-form" onSubmit={handleLogin}>
            <div className="login-title">LOGIN</div>
            <input className="login-input" placeholder="Username"
              value={user} onChange={e => setUser(e.target.value)} />
            <input className="login-input" placeholder="PIN"
              type="password" value={pin} onChange={e => setPin(e.target.value)} />
            {error && <div className="login-error">{error}</div>}
            <button className="btn btn--primary" type="submit" disabled={loggingIn}>
              {loggingIn ? 'LOGGING IN…' : 'LOGIN'}
            </button>
          </form>
        ) : (
          <div className="dashboard">
            {/* System status strip — mode toggle only (PLC/welcome shown in header) */}
            <div className="dashboard-status-strip">
              <div className="dash-status-item">
                <span className={`dot ${sysAuto ? 'dot--blue' : 'dot--yellow'}`} />
                <span>SYSTEM: {sysAuto ? 'AUTO' : 'MANUAL'}</span>
              </div>
              {/* System mode toggle */}
              <div className="toggle-group dash-mode-toggle">
                <button
                  className={`toggle-btn${sysAuto ? ' active' : ''}`}
                  onClick={() => plcPulse('GVL_System.bCmdSetAutoMode')}>
                  AUTO
                </button>
                <button
                  className={`toggle-btn${!sysAuto ? ' active' : ''}`}
                  onClick={() => plcPulse('GVL_System.bCmdSetManualMode')}>
                  MANUAL
                </button>
              </div>
            </div>

            {/* Area summary cards */}
            <div className="dashboard-areas">
              {AREA_PAGES.map(({ key, label, id }) => (
                <AreaSummaryCard
                  key={key}
                  label={label}
                  areaData={areas[id] ?? {}}
                  pageKey={key}
                  onNavigate={onNavigate}
                />
              ))}
            </div>

            {/* Secondary navigation */}
            <div className="dashboard-nav">
              {EXTRA_NAV.map(({ key, label }) => (
                <button key={key} className="home-nav-btn" onClick={() => onNavigate(key)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
