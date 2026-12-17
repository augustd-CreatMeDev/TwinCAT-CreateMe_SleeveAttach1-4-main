import React, { useEffect, useState } from 'react';
import { plcWrite, plcPulse } from '../api';
import type { MotorData } from '../types';

const MOTOR_STATE_NAMES: Record<number, string> = {
  0: 'DISABLED',
  1: 'STANDBY',
  2: 'RUNNING',
  3: 'STEPPING',
  4: 'STOPPING',
  5: 'FAULT',
  6: 'POSITIONING',
  7: 'HOMING',
};

const MOTOR_STATE_COLORS: Record<number, string> = {
  0: '#4a5068',
  1: '#7a8499',
  2: '#22d472',
  3: '#3a9ef5',
  4: '#f5a623',
  5: '#f03a3a',
  6: '#3a9ef5',
  7: '#f5a623',
};

// States where the axis / output is actively moving
const MOVING_STATES = new Set([2, 3, 6, 7]);

interface MotorCardProps {
  id:           string;
  label:        string;
  data:         MotorData;
  symBase:      string;
  areaAutoMode: boolean;
  isEngineer?:  boolean;
  /** Show a manual FEEDRATE field (servos whose speed is not taken from the recipe). */
  hasFeedrate?: boolean;
}

export const MotorCard = React.memo(function MotorCard({ label, data, symBase, areaAutoMode, isEngineer, hasFeedrate }: MotorCardProps) {
  const state     = data.eState      ?? 0;
  const opMode    = data.eOpMode     ?? 0;
  const motorType = data.eMotorType  ?? 0;
  const enabled   = !!data.bEnable;
  const running   = state === 2;   // E_MotorState.RUNNING
  const moving    = MOVING_STATES.has(state);
  const fault     = !!data.bFault;

  const stateColor = MOTOR_STATE_COLORS[state] ?? '#4a5068';
  const stateName  = MOTOR_STATE_NAMES[state]  ?? 'UNKNOWN';
  const isServo    = motorType === 1;
  const isManual   = opMode === 1;
  const isRotary   = (data.rUnitsPerRev ?? 0) > 0;
  const unit       = isRotary ? '°' : 'mm';

  // HMI write-var naming standard: fbMtr_X in GVL_AreaN → eMtr_X_OpMode, bMtr_X_Enable, ...
  const gvl        = symBase.split('.')[0];
  const name       = symBase.split('.')[1].slice(2);
  const v          = (prefix: string, suffix: string) => `${gvl}.${prefix}${name}_${suffix}`;
  const setMode    = (auto: boolean) => plcWrite(v('e', 'OpMode'), auto ? 0 : 1);
  const setEnable  = () => plcWrite(v('b', 'Enable'), !enabled);
  const resetFault = () => plcPulse(`${gvl}.bCmdAreaReset`);
  const hold       = (suffix: string) => ({
    onPointerDown:  () => plcWrite(v('b', suffix), true),
    onPointerUp:    () => plcWrite(v('b', suffix), false),
    onPointerLeave: () => plcWrite(v('b', suffix), false),
  });

  const [stepStr,   setStepStr]   = useState('');
  const [feedStr,   setFeedStr]   = useState('');
  const [targetStr, setTargetStr] = useState('');
  const [speedStr,  setSpeedStr]  = useState('');

  const commitNumber = (raw: string, varName: string, clear: () => void) => {
    const n = parseFloat(raw);
    if (!isNaN(n) && n > 0) plcWrite(varName, n);
    clear();
  };

  // Manual speed (%) applies while running: write shortly after the last keystroke / arrow click,
  // and immediately on Enter or when the field loses focus.
  const writeSpeed = (raw: string) => {
    const n = parseFloat(raw);
    if (!isNaN(n) && n >= 0 && n <= 100) plcWrite(v('r', 'HMI_Speed'), n);
  };
  useEffect(() => {
    if (speedStr === '') return;
    const t = setTimeout(() => writeSpeed(speedStr), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speedStr]);

  const moveAbs = async () => {
    const n = parseFloat(targetStr);
    if (isNaN(n)) return;
    await plcWrite(v('r', 'HMI_TargetPos'), n);
    plcPulse(v('b', 'HMI_MoveAbs'));
  };

  return (
    <div className="motor-card">
      <div className="motor-card-header">
        <span className="motor-card-title">{label}</span>
        <span className="motor-type-badge">{isServo ? 'SERVO' : 'ON/OFF'}</span>
      </div>

      {/* State badge */}
      <div className="heater-state-badge" style={{ color: stateColor, borderColor: stateColor }}>
        {stateName}
      </div>

      {/* Running indicator + position (servo only) */}
      <div className="motor-status-row">
        <div className="led-row">
          <span className={`dot ${moving ? 'dot--green dot--pulse' : ''}`} />
          <span>{moving ? (running ? 'RUNNING' : 'MOVING') : 'STOPPED'}</span>
        </div>
        {isServo && (
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
            {(data.rActualPosition ?? 0).toFixed(1)}{unit}
          </div>
        )}
      </div>
      {isServo && !isRotary && (
        <div className="motor-status-row">
          <div className="led-row"><span>TORQUE</span></div>
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{(data.rActualTorque ?? 0).toFixed(1)}</div>
        </div>
      )}
      {!isServo && (
        <div className="motor-status-row">
          <div className="led-row">
            <span>SPEED CMD {(data.rOut_Speed ?? 0).toFixed(0)}% ({(data.rOut_FreqHz ?? 0).toFixed(1)} Hz)</span>
          </div>
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
            FB {(data.rActualSpeed ?? 0).toFixed(0)}% ({(data.rActualFreqHz ?? 0).toFixed(1)} Hz)
          </div>
        </div>
      )}

      {/* Mode toggle */}
      <div className="motor-controls">
        <div className="toggle-group">
          <button className={`toggle-btn${opMode === 0 ? ' active' : ''}`}
                  onClick={() => setMode(true)}>AUTO</button>
          <button className={`toggle-btn${opMode === 1 ? ' active' : ''}`}
                  disabled={areaAutoMode || !isEngineer}
                  title={!isEngineer ? 'Engineer access required' : areaAutoMode ? 'Set area to MANUAL to use manual mode' : undefined}
                  onClick={() => setMode(false)}>MANUAL</button>
        </div>

        <div className="heater-btn-row">
          <button className={`btn${enabled ? ' btn--enable-on' : ''}`}
                  style={{ flex: 1 }} onClick={setEnable}>
            {enabled ? 'DISABLE' : 'ENABLE'}
          </button>
          <button className="btn btn--orange" style={{ flex: 1 }}
                  onClick={resetFault}>
            ↺ RESET
          </button>
        </div>

        {/* Manual commands — visible any time manual mode is active */}
        {isManual && (
          <>
            {!isServo && (
              <>
                <div className="motor-controls-label">SPEED</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.3rem' }}>
                  <input
                    type="number"
                    className="hmi-input"
                    style={{ flex: 1, padding: '0.3rem 0.5rem', fontSize: '13px' }}
                    value={speedStr !== '' ? speedStr : (data.rHMI_Speed ?? 0).toFixed(0)}
                    onChange={e => setSpeedStr(e.target.value)}
                    onBlur={() => {
                      writeSpeed(speedStr);
                      setSpeedStr('');
                    }}
                    onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                    min="0"
                    max="100"
                    step="1"
                  />
                  <span style={{ color: 'var(--muted)', fontSize: '13px' }}>%</span>
                </div>
                <button
                  className={`btn btn--wide${running ? ' btn--enable-on' : ''}`}
                  style={{ marginTop: '0.3rem' }}
                  onClick={() => plcWrite(v('b', 'HMI_Run'), !running)}>
                  {running ? '\u25a0 STOP' : '\u25b6 RUN'}
                </button>
              </>
            )}

            {/* Servo jog / step / absolute move — servo motors only */}
            {isServo && (
              <>
                {hasFeedrate && (
                  <>
                    <div className="motor-controls-label">FEEDRATE</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
                      <input
                        type="number"
                        className="hmi-input"
                        style={{ flex: 1, padding: '0.3rem 0.5rem', fontSize: '13px' }}
                        value={feedStr !== '' ? feedStr : (data.rFeedrateSetting !== undefined ? data.rFeedrateSetting.toFixed(1) : '')}
                        placeholder="not in PLC build"
                        onChange={e => setFeedStr(e.target.value)}
                        onBlur={() => commitNumber(feedStr, v('r', 'Feedrate'), () => setFeedStr(''))}
                        min="0.1"
                        step="1"
                      />
                      <span style={{ color: 'var(--muted)', fontSize: '13px' }}>{unit}/s</span>
                    </div>
                  </>
                )}
                <div className="motor-controls-label">STEP SIZE</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem' }}>
                  <input
                    type="number"
                    className="hmi-input"
                    style={{ flex: 1, padding: '0.3rem 0.5rem', fontSize: '13px' }}
                    value={stepStr !== '' ? stepStr : (data.rStepIncrement ?? 90).toFixed(1)}
                    onChange={e => setStepStr(e.target.value)}
                    onBlur={() => commitNumber(stepStr, v('r', 'StepDeg'), () => setStepStr(''))}
                    min="0.1"
                    step="1"
                  />
                  <span style={{ color: 'var(--muted)', fontSize: '13px' }}>{unit}</span>
                </div>
                <div className="motor-controls-label">SERVO MOTION</div>
                <div className="motor-jog-grid">
                  <button className="btn btn--blue" {...hold('HMI_JogNeg')}>◀ JOG −</button>
                  <button className="btn btn--blue" {...hold('HMI_JogPos')}>JOG + ▶</button>
                  <button className="btn" onClick={() => plcPulse(v('b', 'HMI_StepNeg'))}>STEP −</button>
                  <button className="btn" onClick={() => plcPulse(v('b', 'HMI_StepPos'))}>STEP +</button>
                </div>
                <div className="motor-controls-label">MOVE TO POSITION</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <input
                    type="number"
                    className="hmi-input"
                    style={{ flex: 1, padding: '0.3rem 0.5rem', fontSize: '13px' }}
                    placeholder={`target (${unit})`}
                    value={targetStr}
                    onChange={e => setTargetStr(e.target.value)}
                    step="1"
                  />
                  <button className="btn" onClick={moveAbs} disabled={targetStr === ''}>GO</button>
                </div>
              </>
            )}
          </>
        )}

        {fault && (
          <div className="fault-chip" style={{ marginTop: '0.4rem' }}>
            {data.bFault_FailRun    ? 'FAIL TO RUN'  :
             data.bFault_DriveError ? `DRIVE ERROR${data.nDriveErrorId ? ` (0x${data.nDriveErrorId.toString(16).toUpperCase()})` : ''}` : 'DRIVE FAULT'}
          </div>
        )}
      </div>
    </div>
  );
});
