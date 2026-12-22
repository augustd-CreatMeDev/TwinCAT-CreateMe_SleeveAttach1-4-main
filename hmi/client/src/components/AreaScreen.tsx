import React, { useState, useEffect } from 'react';
import type { HeaterData, MotorData, AreaData, SystemData, UserRole, ClampData } from '../types';
import { Header }       from './Header';
import { HeaterCard }   from './HeaterCard';
import { MotorCard }    from './MotorCard';
import { ALARM_DESCRIPTIONS } from './DiagnosticsScreen';
import { plcWrite, plcPulse } from '../api';

// ── Process step name lookup ──────────────────────────────────────────────────
// Keep in sync with the ST_ constants in FB_ProcessArea1.
export const STEP_NAMES: Record<number, string> = {
  0:   'IDLE',
  5:   'PRE HOME',
  10:  'HOMING',
  20:  'READY',
  22:  'INDEXING',
  23:  'INDEXING',
  30:  'STARTING',
  31:  'RESET FAULTS',
  32:  'SPINDLE → 0°',
  33:  'SPINDLE → 0°',
  50:  'WAIT TEMP',
  60:  'CLAMPING',
  70:  'WAIT PRESSURE',
  80:  'PRESS TIME',
  90:  'UNCLAMPING',
  100: 'WAIT UNCLAMP',
  110: 'ROTATING',
  120: 'WAIT ROTATE',
  130: 'CYCLE DONE',
  140: 'EJECT',
  162: 'RE-HOMING',
  165: 'WAITING FOR MANDRIL TO COOL',
  170: 'DONE',
  200: 'ABORTED',
  210: 'PAUSED',
};

const CLAMP_STATE_NAMES: Record<number, string> = {
  0:  'AT HOME',
  10: 'RAPID',
  20: 'SLOW',
  30: 'AT PRESSURE',
  40: 'STOPPING',
  50: 'RETURNING',
  60: 'SEEK STOP',
  70: 'SEEK STOP',
  80: 'BACKOFF',
  90: 'FAULT',
};

function stepLabel(step: number) {
  return STEP_NAMES[step] ?? `STEP ${step}`;
}

const HTR_LABELS: Record<string, string> = {
  A1_HtrMandril: 'Mandril', A1_HtrLeftClamp: 'Left Clamp', A1_HtrRightClamp: 'Right Clamp',
};

const MTR_LABELS: Record<string, string> = {
  A1_MtrMandrilSpindle: 'Mandril Spindle',
  A1_MtrShirtDisc:      'Shirt Disc',
  A1_MtrRightClamp:     'Right Clamp Servo',
  A1_MtrLeftClamp:      'Left Clamp Servo',
  A1_MtrVacuum:         'Vacuum',
};

// Servos whose manual speed is a GVL value (rMtr_X_Feedrate) instead of coming from the recipe.
const MTR_HAS_FEEDRATE = new Set(['A1_MtrMandrilSpindle', 'A1_MtrShirtDisc', 'A1_MtrRightClamp', 'A1_MtrLeftClamp']);

// ── heater symBase for writes ─────────────────────────────────────────────────
const HTR_SYMBASE: Record<string, string> = {
  A1_HtrMandril:    'GVL_Area1.fbHtr_Mandril',
  A1_HtrLeftClamp:  'GVL_Area1.fbHtr_LeftClamp',
  A1_HtrRightClamp: 'GVL_Area1.fbHtr_RightClamp',
};

// ── motor symBase for writes ──────────────────────────────────────────────────
const MTR_SYMBASE: Record<string, string> = {
  A1_MtrMandrilSpindle: 'GVL_Area1.fbMtr_MandrilSpindle',
  A1_MtrShirtDisc:      'GVL_Area1.fbMtr_ShirtDisc',
  A1_MtrRightClamp:     'GVL_Area1.fbMtr_RightClamp',
  A1_MtrLeftClamp:      'GVL_Area1.fbMtr_LeftClamp',
  A1_MtrVacuum:         'GVL_Area1.fbMtr_Vacuum',
};

// ── alarm keys per area ───────────────────────────────────────────────────────
const AREA_ALARM_KEYS: Record<string, string[]> = {
  Area1: [
    'Alarm_1000',                             // E-Stop
    'Alarm_1010',                             // Safety Door
    'Alarm_1100','Alarm_1101','Alarm_1102',   // Mandril Heater
    'Alarm_1103','Alarm_1104','Alarm_1105',   // Left Clamp Heater
    'Alarm_1106','Alarm_1107','Alarm_1108',   // Right Clamp Heater
    'Alarm_1109',                             // Mandril cold spot
    'Alarm_1150','Alarm_1151','Alarm_1152',   // Mandril Spindle, Vacuum, Shirt Disc
    'Alarm_1153','Alarm_1154',                // Right Clamp, Left Clamp
    'Alarm_1155','Alarm_1156',                // Clamp over-travel
    'Alarm_1200',                             // Inactivity
  ],
};

interface AreaScreenProps {
  areaId:     string;
  title:      string;
  gvl:        string;           // e.g. 'GVL_Area1'
  heaterIds:  string[];
  motorIds?:  string[];
  heaterData: Record<string, HeaterData>;
  motorData:  Record<string, MotorData>;
  clamp:      ClampData;
  pressureSetpoint?: number;    // active recipe pressure setpoint
  areaData:   AreaData;
  system:     SystemData;
  alarms:     Record<string, boolean>;
  online:     boolean;
  onBack:     () => void;
  username?:  string | null;
  onLogout?:  () => void;
  activeRecipe?: string;
  role?:      UserRole | null;
}

export const AreaScreen = React.memo(function AreaScreen({
  areaId, title, gvl, heaterIds, motorIds = [],
  heaterData, motorData, clamp, pressureSetpoint = 0, areaData, system, alarms,
  online, onBack, username, onLogout, activeRecipe, role,
}: AreaScreenProps) {
  const isEngineer = role === 'engineer';
  const ready      = !!areaData.bAreaReady;
  const fault      = !!areaData.bAreaFault;
  const homed      = !!areaData.bAreaHomed;
  const homing     = !!areaData.bIsHoming;
  const sysAuto    = !!system.bAutoMode;
  const running    = !!areaData.bCycleRunning;
  const complete   = !!areaData.bCycleComplete;
  const aborted    = !!areaData.bCycleAborted;
  const step       = areaData.nCurrentStep ?? 0;
  const ioAlive    = areaData.bIO_Alive;

  // Optimistic state — reflects click immediately; clears once PLC confirms
  const [optIsAuto,      setOptIsAuto]      = useState<boolean | null>(null);
  const [optAbortActive, setOptAbortActive] = useState<boolean | null>(null);

  const plcIsAuto      = !!areaData.bAreaAutoMode;
  const plcAbortActive = !!areaData.bCmdAbortProcess;

  useEffect(() => { if (optIsAuto      !== null && plcIsAuto      === optIsAuto)      setOptIsAuto(null);      }, [plcIsAuto,      optIsAuto]);
  useEffect(() => { if (optAbortActive !== null && plcAbortActive === optAbortActive) setOptAbortActive(null); }, [plcAbortActive, optAbortActive]);

  const isAuto      = optIsAuto      ?? plcIsAuto;
  const abortActive = optAbortActive ?? plcAbortActive;
  const doorOpen    = !!areaData.bSafetyDoorOpen;

  const setAreaMode = (auto: boolean) => {
    setOptIsAuto(auto);
    if (auto) {
      plcPulse(`${gvl}.bCmdSetAreaAuto`);
    } else {
      plcPulse(`${gvl}.bCmdSetAreaManual`);
    }
  };

  const areaHome  = () => plcPulse(`${gvl}.bCmdAreaHome`);
  const areaReset = () => plcPulse(`${gvl}.bCmdAreaReset`);
  const doorLocked = !!areaData.bDoorLocked;
  const doorUnlockHold = !!areaData.bDoorUnlockHold;
  const doorUnlock = () => plcPulse(`${gvl}.bCmdDoorUnlock`);   // PLC holds the door unlocked until the door opens (MANUAL only)

  // Manual clamp / unclamp (PLC ignores these bits unless the area is in manual)
  const clampBoth   = () => { plcWrite(`${gvl}.bClamp_HMI_Return`, false); plcWrite(`${gvl}.bClamp_HMI_Clamp`, true); };
  const unclampBoth = () => { plcWrite(`${gvl}.bClamp_HMI_Clamp`, false); plcWrite(`${gvl}.bClamp_HMI_Return`, true); };
  const clampLocked = !!areaData.bAreaAutoMode || !isEngineer;
  const clampWanted = !!areaData.bClamp_HMI_Clamp;

  return (
    <div className="app">
      <Header title={title} onBack={onBack} online={online}
              username={username} onLogout={onLogout} />

      <div className="area-layout">
        {/* ── Sidebar ─────────────────────────────────────────── */}
        <aside className="area-sidebar">

        {/* IO terminal status */}
          <div className="sidebar-section">
            <div className="sidebar-section-title">IO CONNECTION</div>
            <div className="led-list">
              <div className="led-row">
                <span className={`dot ${
                  ioAlive === undefined ? 'dot--grey'
                  : ioAlive             ? 'dot--green'
                  :                      'dot--red dot--pulse'
                }`} />
                <span style={{
                  color: ioAlive === undefined ? 'var(--text-dim)'
                        : ioAlive              ? 'var(--green)'
                        :                       'var(--red)',
                  fontWeight: ioAlive === false ? 700 : undefined,
                }}>
                  {ioAlive === undefined ? 'UNKNOWN' : ioAlive ? 'CONNECTED' : 'OFFLINE'}
                </span>
              </div>
            </div>
          </div>

          {/* Area status */}
          <div className="sidebar-section">
            <div className="sidebar-section-title">AREA STATUS</div>
            <div className="led-list">
              <div className="led-row">
                <span className={`dot ${ready && !fault ? 'dot--green' : fault ? 'dot--red' : 'dot--orange'}`} />
                <span>{fault ? 'FAULT' : ready ? 'READY' : 'NOT READY'}</span>
              </div>
              <div className="led-row">
                <span className={`dot ${homing ? 'dot--orange dot--pulse' : homed ? 'dot--green' : ''}`} />
                <span>{homing ? 'HOMING' : homed ? 'HOMED' : 'NOT HOMED'}</span>
              </div>
              <div className="led-row">
                <span className={`dot ${doorOpen ? 'dot--orange dot--pulse' : 'dot--green'}`} />
                <span style={{ color: doorOpen ? 'var(--orange)' : undefined, fontWeight: doorOpen ? 700 : undefined }}>
                  {doorOpen ? 'SAFETY DOOR OPEN' : doorLocked ? 'SAFETY DOOR LOCKED' : 'SAFETY DOOR CLOSED'}
                </span>
              </div>
              {running && (
                <div className="led-row">
                  <span className="dot dot--green dot--pulse" />
                  <span style={{ color: 'var(--green)', fontWeight: 700 }}>RUNNING</span>
                </div>
              )}
              {aborted && (
                <div className="led-row">
                  <span className="dot dot--orange dot--pulse" />
                  <span style={{ color: 'var(--orange)', fontWeight: 700 }}>ABORTED — HOME TO RESET</span>
                </div>
              )}
              {complete && !running && (
                <div className="led-row">
                  <span className="dot dot--blue" />
                  <span style={{ color: 'var(--blue)' }}>CYCLE COMPLETE</span>
                </div>
              )}
            </div>
            {/* Step indicator */}
            <div style={{ marginTop: '0.5rem', fontSize: '0.72rem', color: 'var(--text-dim)' }}>
              Step {step} &mdash; {stepLabel(step)}
            </div>
          </div>

          {/* Area mode */}
          <div className="sidebar-section">
            <div className="sidebar-section-title">OPERATING MODE</div>
            {sysAuto && (
              <div className="sidebar-note">System in AUTO — area locked</div>
            )}
            <div className="toggle-group" style={{ opacity: sysAuto ? 0.5 : 1 }}>
              <button className={`toggle-btn${isAuto ? ' active' : ''}`}
                      onClick={() => !sysAuto && setAreaMode(true)}>AUTO</button>
              <button className={`toggle-btn${!isAuto ? ' active' : ''}`}
                      onClick={() => !sysAuto && setAreaMode(false)}>MANUAL</button>
            </div>
          </div>

          {/* Area commands */}
          <div className="sidebar-section">
            <div className="sidebar-section-title">COMMANDS</div>
            <button className="btn btn--blue btn--wide" onClick={areaHome}>
              ◀ AREA HOME
            </button>
            <button className="btn btn--orange btn--wide" style={{ marginTop: '0.5rem' }}
                    onClick={areaReset}>
              ↺ RESET FAULT
            </button>
            {abortActive ? (
              <button className="btn btn--grey btn--wide" style={{ marginTop: '0.5rem' }}
                      onClick={() => { setOptAbortActive(false); plcWrite(`${gvl}.bCmdAbortProcess`, false); }}>
                ✕ CANCEL ABORT
              </button>
            ) : (
              <button className="btn btn--red btn--wide" style={{ marginTop: '0.5rem' }}
                      onClick={() => { setOptAbortActive(true); plcWrite(`${gvl}.bCmdAbortProcess`, true); }}>
                ⚠ ABORT CYCLE
              </button>
            )}
            <button className={`btn ${doorUnlockHold ? 'btn--green' : 'btn--blue'} btn--wide`} style={{ marginTop: '0.5rem', opacity: isAuto ? 0.4 : 1 }}
                    disabled={isAuto} onClick={doorUnlock}>
              {doorUnlockHold ? '🔓 DOOR UNLOCKED' : '🔓 UNLOCK DOOR'}
            </button>
          </div>

          {/* Active recipe */}
          <div className="sidebar-section">
            <div className="sidebar-section-title">ACTIVE RECIPE</div>
            <div className="sidebar-recipe">
              {activeRecipe && activeRecipe !== 'None'
                ? <span className="sidebar-recipe-name">📋 {activeRecipe}</span>
                : <span className="sidebar-recipe-none">No recipe loaded</span>}
            </div>
          </div>

          {/* Area alarms */}
          {(() => {
            const keys = AREA_ALARM_KEYS[areaId] ?? [];
            const active = keys.filter(k => alarms[k]);
            return (
              <div className="sidebar-section">
                <div className="sidebar-section-title">
                  ALARMS
                  {active.length > 0 && (
                    <span className="sidebar-alarm-count">{active.length}</span>
                  )}
                </div>
                {active.length === 0 ? (
                  <div className="sidebar-no-alarm">No active alarms</div>
                ) : (
                  <div className="sidebar-alarm-list">
                    {active.map(k => (
                      <div key={k} className="sidebar-alarm-row">
                        <span className="dot dot--red dot--pulse" />
                        <span className="sidebar-alarm-id">{ALARM_DESCRIPTIONS[k] ?? k}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })()}

        </aside>

        {/* ── Main content ────────────────────────────────────── */}
        <main className="area-content">

          {/* Heaters */}
          <div className="area-content-section">
            <div className="area-content-title">HEATERS</div>
            <div className="area-heater-grid">
              {heaterIds.map(id => (
                <HeaterCard
                  key={id}
                  id={id}
                  label={HTR_LABELS[id] ?? id}
                  data={heaterData[id] ?? {}}
                  symBase={HTR_SYMBASE[id] ?? ''}
                  areaAutoMode={!!areaData.bAreaAutoMode}
                  isEngineer={isEngineer}
                />
              ))}
            </div>
          </div>

          {/* Clamp */}
          <div className="area-content-section">
            <div className="area-content-title">CLAMP</div>
            <div className="motor-card" style={{ maxWidth: '34rem' }}>
              {([['A1_MtrLeftClamp', 'LEFT', clamp.left], ['A1_MtrRightClamp', 'RIGHT', clamp.right]] as const).map(([mid, name, seq]) => {
                const m = motorData[mid] ?? {};
                const st = seq.nState ?? 0;
                const homeSt = name === 'LEFT' ? areaData.nLeftClampHomeState : areaData.nRightClampHomeState;
                const homeFault = name === 'LEFT' ? areaData.bLeftClampHomeFault : areaData.bRightClampHomeFault;
                const color = seq.bFault_OverTravel ? 'var(--red)' : seq.bClamped ? 'var(--green)' : (seq.bAtPressure || seq.bBusy) ? 'var(--orange)' : undefined;
                return (
                  <div key={name} className="motor-status-row" style={{ marginBottom: '0.3rem' }}>
                    <div className="led-row">
                      <span className={`dot ${seq.bClamped ? 'dot--green' : (seq.bAtPressure || seq.bBusy) ? 'dot--orange dot--pulse' : ''}`} />
                      <span style={{ color, fontWeight: 700 }}>{name}: {seq.bFault_OverTravel ? 'OVER-TRAVEL' : (CLAMP_STATE_NAMES[st] ?? `STATE ${st}`)}</span>
                      {seq.bClamped && (
                        <span style={{ background: 'var(--green)', color: '#04210f', fontWeight: 800, fontSize: '11px',
                                       padding: '1px 8px', borderRadius: '3px', marginLeft: '0.6rem', letterSpacing: '0.05em' }}>
                          CLAMPED
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
                      {(m.rActualPosition ?? 0).toFixed(1)} mm &nbsp;|&nbsp; torque {(m.rActualTorque ?? 0).toFixed(1)}
                      {homeFault ? <span style={{ color: 'var(--red)' }}> | HOME FAULT</span>
                        : areaData.bIsHoming ? ` | home st ${homeSt ?? 0}` : ''}
                    </div>
                  </div>
                );
              })}
              <div style={{ fontSize: '12px', color: 'var(--muted)', margin: '0.3rem 0', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <span>Clamp force setpoint {pressureSetpoint} N</span>
                <span className={`dot ${clamp.left.bClamped && clamp.right.bClamped ? 'dot--green' : ''}`} />
                <span style={{ fontWeight: 700, color: clamp.left.bClamped && clamp.right.bClamped ? 'var(--green)' : 'var(--muted)' }}>
                  {clamp.left.bClamped && clamp.right.bClamped ? 'BOTH CLAMPED' : 'NOT CLAMPED'}
                </span>
              </div>
              <div className="heater-btn-row">
                <button className={`btn${clampWanted ? ' btn--enable-on' : ''}`} style={{ flex: 1 }}
                        disabled={clampLocked}
                        title={!isEngineer ? 'Engineer access required' : areaData.bAreaAutoMode ? 'Set area to MANUAL to clamp' : undefined}
                        onClick={clampBoth}>CLAMP</button>
                <button className="btn btn--blue" style={{ flex: 1 }}
                        disabled={clampLocked}
                        title={!isEngineer ? 'Engineer access required' : areaData.bAreaAutoMode ? 'Set area to MANUAL to unclamp' : undefined}
                        onClick={unclampBoth}>UNCLAMP</button>
              </div>
            </div>
          </div>

          {/* Motors */}
          {motorIds.length > 0 && (
            <div className="area-content-section">
              <div className="area-content-title">MOTORS</div>
              <div className="area-heater-grid">
                {motorIds.map(id => (
                  <MotorCard
                    key={id}
                    id={id}
                    label={MTR_LABELS[id] ?? id}
                    data={motorData[id] ?? {}}
                    symBase={MTR_SYMBASE[id] ?? ''}
                    areaAutoMode={!!areaData.bAreaAutoMode}
                    isEngineer={isEngineer}
                    hasFeedrate={MTR_HAS_FEEDRATE.has(id)}
                  />
                ))}
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
});
