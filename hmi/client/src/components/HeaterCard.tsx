import React, { useState, useEffect } from 'react';
import type { HeaterData } from '../types';
import { plcWrite, plcPulse } from '../api';

const HEATER_STATE_NAMES: Record<number, string> = {
  0: 'DISABLED',
  1: 'STANDBY',
  2: 'HEATING',
  3: 'AT SETPOINT',
  4: 'FAULT',
};

const HEATER_STATE_COLORS: Record<number, string> = {
  0: '#4a5068',  // grey
  1: '#7a8499',  // silver
  2: '#f5a623',  // orange — actively heating
  3: '#22d472',  // green  — at setpoint
  4: '#f03a3a',  // red    — fault
};

interface HeaterCardProps {
  id:           string;
  label:        string;
  data:         HeaterData;
  symBase:      string;   // full ADS path to the FB instance, e.g. 'GVL_Area1.fbHtr_1'
  areaAutoMode: boolean;
  isEngineer?:  boolean;
}

export const HeaterCard = React.memo(function HeaterCard({ id, label, data, symBase, areaAutoMode, isEngineer }: HeaterCardProps) {
  // Optimistic state — reflects click immediately; cleared once PLC confirms
  const [optOpMode,  setOptOpMode]  = useState<number | null>(null);
  const [optEnabled, setOptEnabled] = useState<boolean | null>(null);

  const plcOpMode  = data.eOpMode ?? 0;
  const plcEnabled = !!data.bEnable;

  useEffect(() => { if (optOpMode  !== null && plcOpMode  === optOpMode)  setOptOpMode(null);  }, [plcOpMode,  optOpMode]);
  useEffect(() => { if (optEnabled !== null && plcEnabled === optEnabled) setOptEnabled(null); }, [plcEnabled, optEnabled]);

  const state    = data.eState   ?? 0;
  const opMode   = optOpMode  ?? plcOpMode;
  const enabled  = optEnabled ?? plcEnabled;
  const energized = !!data.bOut_Heater;
  const setpoint  = data.rSetpoint   ?? 0;
  const actual    = data.rActualTemp ?? 0;
  const fault     = !!data.bFault;

  const stateColor = HEATER_STATE_COLORS[state] ?? '#4a5068';
  const stateName  = HEATER_STATE_NAMES[state]  ?? 'UNKNOWN';
  const dutyCycle  = data.rDutyCycle ?? 0;

  const gvl        = symBase.split('.')[0];
  const fbName     = symBase.split('.')[1];
  const opModeVar  = `${gvl}.e${fbName.slice(2)}_OpMode`;
  const setMode    = (auto: boolean) => { setOptOpMode(auto ? 0 : 1); plcWrite(opModeVar, auto ? 0 : 1); };
  const enableVar  = `${gvl}.b${fbName.slice(2)}_Enable`;
  const setEnable  = () => { setOptEnabled(!enabled); plcWrite(enableVar, !enabled); };
  const resetFault = () => plcPulse(`${gvl}.bCmdAreaReset`);

  return (
    <div className="heater-card">
      <div className="heater-card-header">
        <span className="heater-card-title">{label}</span>
        {/* Energized indicator — orange pulse when bOut_Heater is TRUE */}
        <div className="heater-energized-row">
          <span className={`dot ${energized ? 'dot--orange dot--pulse' : ''}`} />
          <span className="heater-energized-label">
            {energized ? 'ENERGIZED' : 'OFF'}
          </span>
        </div>
      </div>

      {/* State badge */}
      <div className="heater-state-badge" style={{ color: stateColor, borderColor: stateColor }}>
        {stateName}
      </div>

      {/* Temperature readout + duty cycle */}
      <div className="heater-temps">
        <div className="heater-temp-block">
          <div className="heater-temp-label">ACTUAL</div>
          <div className="heater-temp-value">{actual.toFixed(1)} °C</div>
        </div>
        <div className="heater-temp-sep">→</div>
        <div className="heater-temp-block">
          <div className="heater-temp-label">SETPOINT</div>
          <div className="heater-temp-value">{setpoint.toFixed(1)} °C</div>
        </div>
      </div>

      {/* Duty cycle bar */}
      <div className="heater-duty-row">
        <span className="heater-duty-label">DUTY CYCLE</span>
        <div className="heater-duty-bar">
          <div className="heater-duty-fill" style={{ width: `${Math.min(100, dutyCycle).toFixed(1)}%` }} />
        </div>
        <span className="heater-duty-pct">{dutyCycle.toFixed(1)}%</span>
      </div>

      {/* Fault indicators */}
      {fault && (
        <div className="heater-fault-row">
          {data.bFault_NotHeating && <span className="fault-chip">NOT HEATING</span>}
          {data.bFault_OverTemp   && <span className="fault-chip">OVER TEMP</span>}
          {data.bFault_UnderTemp  && <span className="fault-chip">UNDER TEMP</span>}
        </div>
      )}

      {/* Mode toggle */}
      <div className="heater-controls">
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

        {/* Manual heater on (in manual mode only) */}
        {opMode === 1 && enabled && (
          <button
            className={`btn btn--wide${data.bHMI_HeaterOn ? ' btn--enable-on' : ''}`}
            onClick={() => plcWrite(`${gvl}.b${fbName.slice(2)}_HMI_HeaterOn`, !data.bHMI_HeaterOn)}>
            {data.bHMI_HeaterOn ? '● HEATER ON' : '○ HEATER OFF'}
          </button>
        )}
      </div>
    </div>
  );
});
