import { useState } from 'react';
import type { ClampData, ClampSettings } from '../types';
import type { UserRole } from '../types';
import { Header }   from './Header';
import { plcWrite } from '../api';

interface ClampTableScreenProps {
  clamp:       ClampData;
  recipeSize:  string;          // active recipe size — its row is highlighted
  online:      boolean;
  onBack:      () => void;
  username?:   string | null;
  onLogout?:   () => void;
  role?:       UserRole | null;
}

const SLOTS = 10;

const SETTING_FIELDS: [keyof ClampSettings, string, string][] = [
  ['rRapidSpeed',        'Rapid speed',                       'mm/s'],
  ['rSlowSpeed',         'Slow (approach to pressure) speed', 'mm/s'],
  ['rMaxTravel',         'Max travel (over-travel limit)',    'mm'],
  ['rManualApproachMm',  'HMI CLAMP slow-down point',         'mm'],
  ['rPosTolerance',      'Position tolerance',                'mm'],
  ['rTorquePerPressure', 'Torque per pressure unit',          'torque / psi'],
  ['rHomeSpeed',         'Homing approach speed (sign = direction)', 'mm/s'],
  ['rHomeTorque',        'Homing hard-stop torque',           'torque'],
  ['rHomeOffset_Left',   'Homing jog-back after zero — LEFT', 'mm'],
  ['rHomeOffset_Right',  'Homing jog-back after zero — RIGHT', 'mm'],
];

export function ClampTableScreen({ clamp, recipeSize, online, onBack, username, onLogout, role }: ClampTableScreenProps) {
  const isEngineer = role === 'engineer';
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const key = (a: string, b: string | number) => `${a}.${b}`;
  const draft = (k: string, plc: string) => (drafts[k] !== undefined ? drafts[k] : plc);
  const setDraft = (k: string, v: string) => setDrafts(d => ({ ...d, [k]: v }));
  const clear = (k: string) => setDrafts(d => { const n = { ...d }; delete n[k]; return n; });

  const commit = (k: string, path: string, isText: boolean, allowNegative = false) => {
    const raw = drafts[k];
    if (raw === undefined) return;
    if (isText) {
      plcWrite(path, raw.trim());
    } else {
      const n = parseFloat(raw);
      if (!isNaN(n) && (allowNegative || n >= 0)) plcWrite(path, n);
    }
    clear(k);
  };

  const rows = Array.from({ length: SLOTS }, (_, i) => clamp.table[i] ?? {});
  const wantSize = recipeSize.trim();

  return (
    <div className="app">
      <Header title="CLAMP TABLE" onBack={onBack} online={online} username={username} onLogout={onLogout} />

      <main className="recipe-main">
        <section className="recipe-section">
          <div className="section-heading">APPROACH POINTS BY RECIPE SIZE</div>
          <div style={{ color: 'var(--text-dim)', fontSize: '0.8rem', marginBottom: '0.6rem' }}>
            Home is 0 mm for both clamps. In AUTO the clamps move rapidly to the approach point for the
            active recipe size, then slowly to the pressure setpoint. Sizes must match the recipe size exactly.
            {wantSize !== '' && <> Active recipe size: <strong>{wantSize}</strong>.</>}
          </div>
          <table className="prod-table">
            <thead>
              <tr><th>#</th><th>Size</th><th>Right clamp (mm)</th><th>Left clamp (mm)</th></tr>
            </thead>
            <tbody>
              {rows.map((row, i) => {
                const active = wantSize !== '' && (row.sSize ?? '').trim() === wantSize;
                const kS = key('s', i), kR = key('r', i), kL = key('l', i);
                return (
                  <tr key={i} className={i % 2 === 0 ? 'prod-row-even' : 'prod-row-odd'}
                      style={active ? { outline: '2px solid var(--green)' } : undefined}>
                    <td>{i + 1}</td>
                    <td>
                      <input className="recipe-field-input" type="text" maxLength={40}
                             value={draft(kS, row.sSize ?? '')} readOnly={!isEngineer}
                             onChange={e => setDraft(kS, e.target.value)}
                             onBlur={() => commit(kS, `GVL_Clamp.arClampTable[${i}].sSize`, true)} />
                    </td>
                    <td>
                      <input className="recipe-field-input" type="number" step="any" min="0"
                             value={draft(kR, String(row.rRightApproach ?? 0))} readOnly={!isEngineer}
                             onChange={e => setDraft(kR, e.target.value)}
                             onBlur={() => commit(kR, `GVL_Clamp.arClampTable[${i}].rRightApproach`, false)} />
                    </td>
                    <td>
                      <input className="recipe-field-input" type="number" step="any" min="0"
                             value={draft(kL, String(row.rLeftApproach ?? 0))} readOnly={!isEngineer}
                             onChange={e => setDraft(kL, e.target.value)}
                             onBlur={() => commit(kL, `GVL_Clamp.arClampTable[${i}].rLeftApproach`, false)} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="recipe-section">
          <div className="section-heading">CLAMP MOTION SETTINGS</div>
          <div className="recipe-form">
            {SETTING_FIELDS.map(([field, label, unit]) => {
              const k = key('set', field);
              const signed = field === 'rHomeSpeed';   // sign sets the homing approach direction
              return (
                <div key={field} className="recipe-field">
                  <label className="recipe-field-label">{label} ({unit})</label>
                  <input className="recipe-field-input" type="number" step="any" min={signed ? undefined : '0'}
                         value={draft(k, String(clamp.settings[field] ?? 0))} readOnly={!isEngineer}
                         onChange={e => setDraft(k, e.target.value)}
                         onBlur={() => commit(k, `GVL_Clamp.${field}`, false, signed)} />
                </div>
              );
            })}
          </div>
          {!isEngineer && (
            <div className="recipe-feedback" style={{ color: '#aaa' }}>
              Engineer login required to edit the clamp table
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
