import React, { useEffect, useState, useCallback } from 'react';

interface CycleRecord {
  sOperator: string;
  sRecipe: string;
  nCount: number;
}

interface CountRecord {
  sName: string;
  nCount: number;
}

interface AreaData {
  nRecordCount: number;
  nTotalCycles: number;
  arCycleRecords: CycleRecord[];
  nRecipeCount: number;
  arRecipeRecords: CountRecord[];
  nOperatorCount: number;
  arOperatorRecords: CountRecord[];
}

interface Props {
  online: boolean;
  onBack: () => void;
  role?: string | null;
}

const AREA_ID = 'Area1';

export default function ProductionScreen({ online, onBack, role }: Props) {
  const isEngineer = role === 'engineer';

  const [data, setData] = useState<AreaData>(empty());
  const [resetting, setResetting] = useState(false);
  const [resettingDetails, setResettingDetails] = useState(false);

  function empty(): AreaData {
    return {
      nRecordCount: 0, nTotalCycles: 0, arCycleRecords: [],
      nRecipeCount: 0, arRecipeRecords: [],
      nOperatorCount: 0, arOperatorRecords: [],
    };
  }

  const fetchData = useCallback(async () => {
    try {
      const r = await fetch(`/api/production/${AREA_ID}`);
      if (!r.ok) return;
      setData(await r.json() as AreaData);
    } catch { /* offline */ }
  }, []);

  useEffect(() => {
    fetchData();
    const timer = setInterval(fetchData, 5000);
    return () => clearInterval(timer);
  }, [fetchData]);

  const handleReset = async () => {
    if (!online) return;
    if (!window.confirm('Reset ALL counts (including total)?')) return;
    setResetting(true);
    try {
      await fetch(`/api/production/${AREA_ID}/reset`, { method: 'POST' });
      await fetchData();
    } finally {
      setResetting(false);
    }
  };

  const handleResetDetails = async () => {
    if (!online) return;
    if (!window.confirm('Reset breakdown records? (Total cycle count is kept.)')) return;
    setResettingDetails(true);
    try {
      await fetch(`/api/production/${AREA_ID}/reset-details`, { method: 'POST' });
      await fetchData();
    } finally {
      setResettingDetails(false);
    }
  };

  const area = data;
  const records       = area.arCycleRecords.slice(0, area.nRecordCount);
  const recipeRecs    = area.arRecipeRecords.slice(0, area.nRecipeCount);
  const operatorRecs  = area.arOperatorRecords.slice(0, area.nOperatorCount);

  return (
    <div className="prod-screen">
      <div className="prod-header-bar">
        <button className="back-btn" onClick={onBack}>← Back</button>
        <h2 className="prod-title">Production Data</h2>
        <span className={`online-dot ${online ? 'online' : 'offline'}`}>{online ? 'ONLINE' : 'OFFLINE'}</span>
      </div>

      <div className="prod-panel">
        {/* ── Total cycles summary ── */}
        <div className="prod-summary">
          <span className="prod-total-label">Total Cycles:</span>
          <span className="prod-total-value">{area.nTotalCycles}</span>
          <button
            className="prod-reset-btn"
            onClick={handleResetDetails}
            disabled={!online || resettingDetails || !isEngineer}
            title={!isEngineer ? 'Engineer access required' : undefined}
          >
            {resettingDetails ? 'Resetting…' : 'Reset Details'}
          </button>
          <button
            className="prod-reset-btn prod-reset-btn--all"
            onClick={handleReset}
            disabled={!online || resetting || !isEngineer}
            title={!isEngineer ? 'Engineer access required' : undefined}
          >
            {resetting ? 'Resetting…' : 'Reset All'}
          </button>
        </div>

        {/* ── Per-recipe totals ── */}
        <h3 className="prod-section-title">Cycles by Recipe</h3>
        {recipeRecs.length === 0 ? (
          <p className="prod-empty">No recipe records yet.</p>
        ) : (
          <table className="prod-table">
            <thead>
              <tr><th>Recipe</th><th>Cycles</th></tr>
            </thead>
            <tbody>
              {recipeRecs.map((rec, i) => (
                <tr key={i} className={i % 2 === 0 ? 'prod-row-even' : 'prod-row-odd'}>
                  <td>{rec.sName || '—'}</td>
                  <td className="prod-count">{rec.nCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* ── Per-operator totals ── */}
        <h3 className="prod-section-title">Cycles by Operator</h3>
        {operatorRecs.length === 0 ? (
          <p className="prod-empty">No operator records yet.</p>
        ) : (
          <table className="prod-table">
            <thead>
              <tr><th>Operator</th><th>Cycles</th></tr>
            </thead>
            <tbody>
              {operatorRecs.map((rec, i) => (
                <tr key={i} className={i % 2 === 0 ? 'prod-row-even' : 'prod-row-odd'}>
                  <td>{rec.sName || '—'}</td>
                  <td className="prod-count">{rec.nCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* ── Operator+Recipe detail breakdown ── */}
        <h3 className="prod-section-title">Detail — Operator × Recipe</h3>
        {records.length === 0 ? (
          <p className="prod-empty">No cycle records yet.</p>
        ) : (
          <table className="prod-table">
            <thead>
              <tr><th>Operator</th><th>Recipe</th><th>Cycles</th></tr>
            </thead>
            <tbody>
              {records.map((rec, i) => (
                <tr key={i} className={i % 2 === 0 ? 'prod-row-even' : 'prod-row-odd'}>
                  <td>{rec.sOperator || '—'}</td>
                  <td>{rec.sRecipe || '—'}</td>
                  <td className="prod-count">{rec.nCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

