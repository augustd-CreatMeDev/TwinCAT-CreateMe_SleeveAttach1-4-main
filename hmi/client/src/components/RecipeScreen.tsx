import { useState, useEffect } from 'react';
import type { RecipeState, RecipeEdit, UserRole } from '../types';
import { Header }                         from './Header';
import {
  recipeSelect, recipeSave, recipeWrite, recipeField,
} from '../api';

interface RecipeScreenProps {
  recipe:       RecipeState;
  online:       boolean;
  onBack:       () => void;
  username?:    string | null;
  onLogout?:    () => void;
  role?:        UserRole | null;
}

// Fields that are strings in the PLC (prefix 's').
function isString(field: string) { return field.startsWith('s'); }

const RECIPE_FORM_FIELDS: [keyof RecipeEdit, string][] = [
  ['sName',            'Recipe Name'],
  ['sSize',            'Size'],
  ['sMaterial',        'Material'],
  ['sColor',           'Color'],
  ['rMandrilLoadHeat', 'Mandril Loading Heat (°C)'],
  ['rMandrilBondHeat', 'Mandril Bonding Heat (°C)'],
  ['rLeftClampHeat',   'Left Clamp Heat (°C)'],
  ['rRightClampHeat',  'Right Clamp Heat (°C)'],
  ['rPressTime',           'Press Time (s)'],
  ['rMandrilSpindleSpeed', 'Mandril Spindle Speed (RPM)'],
  ['rMandrilIndexDegrees', 'Mandril Index Degrees (°)'],
  ['rShirtDiscSpeed',        'Shirt Disc Speed (RPM)'],
  ['rShirtDiscIndexDegrees', 'Shirt Disc Index Degrees (°)'],
  ['rPressureSetpoint',      'Pressure Setpoint'],
  ['rVacuumLoadingPct',      'Vacuum Loading (%)'],
  ['rVacuumAutoPct',         'Vacuum Auto (%)'],
];

type Busy = '' | 'save' | 'write' | 'field';

export function RecipeScreen({
  recipe, online, onBack, username, onLogout, role,
}: RecipeScreenProps) {
  const isEngineer = role === 'engineer';
  const { nSelectedRecipe, nRecipeCount, bRecipeDirty, nActiveRecipe,
          sActiveRecipeName, edit, names } = recipe;

  const [form,     setForm]    = useState<Partial<RecipeEdit>>(edit ?? {});
  const [feedback, setFeedback]= useState('');
  const [busy,     setBusy]    = useState<Busy>('');

  // Re-sync form when selected slot changes
  useEffect(() => {
    if (edit) setForm({ ...edit });
  }, [nSelectedRecipe]); // eslint-disable-line react-hooks/exhaustive-deps

  async function cmd(label: Busy, fn: () => Promise<void>) {
    setBusy(label);
    setFeedback('');
    try {
      await fn();
      setFeedback('\u2713 OK');
    } catch {
      setFeedback('\u2717 Error');
    } finally {
      setBusy('');
      setTimeout(() => setFeedback(''), 2500);
    }
  }

  async function commitField(field: string, raw: string) {
    const value: string | number = isString(field) ? raw : Number(raw);
    await cmd('field', () => recipeField(field, value));
  }

  const slotOptions = Array.from({ length: 10 }, (_, i) => i);

  return (
    <div className="app">
      <Header title="RECIPE MANAGER" onBack={onBack} online={online}
              username={username} onLogout={onLogout} />

      <main className="recipe-main">
        {/* ── Slot selector ──────────────────────────────────────────── */}
        <section className="recipe-section">
          <div className="section-heading">RECIPE SLOT</div>
          <div className="recipe-slot-row">
            <select className="recipe-select"
                    value={nSelectedRecipe}
                    onChange={e => recipeSelect(Number(e.target.value))}>
              {slotOptions.map(i => {
                const name = names?.[i]?.replace(/\0/g, '').trim() || '(empty)';
                return (
                  <option key={i} value={i}>{`[${i}] ${name}`}</option>
                );
              })}
            </select>
            <span className="recipe-slot-name">
              {names?.[nSelectedRecipe]?.replace(/\0/g, '').trim() || '(empty)'}
            </span>
            <button className="btn btn--green" disabled={busy !== '' || !isEngineer}
                    title={!isEngineer ? 'Engineer access required' : undefined}
                    onClick={() => cmd('write', () => recipeWrite())}>
              ▶ WRITE TO MACHINE
            </button>
          </div>
          {bRecipeDirty && (
            <div className="recipe-dirty-banner">
              ⚠ Unsaved changes in slot {nSelectedRecipe}
            </div>
          )}
          <div className="recipe-active-info">
            Active slot: <strong>{nActiveRecipe}</strong>
            &nbsp;— <em>{sActiveRecipeName}</em>
          </div>
        </section>

        {/* ── Edit recipe fields ─────────────────────────────────────── */}
        <section className="recipe-section">
          <div className="section-heading">EDIT RECIPE — SLOT {nSelectedRecipe}</div>
          <div className="recipe-form">
            {RECIPE_FORM_FIELDS.map(([field, label]) => (
              <div key={field} className="recipe-field">
                <label className="recipe-field-label">{label}</label>
                <input className="recipe-field-input"
                       type={isString(field) ? 'text' : 'number'}
                       step={isString(field) ? undefined : 'any'}
                       value={String(form[field] ?? '')}
                       readOnly={!isEngineer}
                       style={!isEngineer ? { opacity: 0.6, cursor: 'not-allowed' } : undefined}
                       onChange={e => isEngineer && setForm(f => ({ ...f, [field]: e.target.value }))}
                       onBlur={e  => isEngineer && commitField(field, e.target.value)} />
              </div>
            ))}
          </div>
        </section>

        {/* ── Actions ───────────────────────────────────────────────── */}
        <section className="recipe-section">
          <div className="section-heading">ACTIONS</div>
          <div className="recipe-actions">
            <button className="btn btn--orange" disabled={busy !== '' || !isEngineer}
                    title={!isEngineer ? 'Engineer access required' : undefined}
                    onClick={() => cmd('save', () => recipeSave())}>
              💾 SAVE SLOT
            </button>
          </div>
          {!isEngineer && (
            <div className="recipe-feedback" style={{ color: '#aaa' }}>
              Engineer login required to modify recipes
            </div>
          )}
          {feedback && <div className="recipe-feedback">{feedback}</div>}
        </section>
      </main>
    </div>
  );
}
