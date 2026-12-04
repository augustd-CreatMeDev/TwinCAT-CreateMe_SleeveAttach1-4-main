import { useState, useCallback, useEffect } from 'react';
import { usePlcSocket }           from './hooks/usePlcSocket';
import { plcWrite, stationInfo, loginStation, logoutStation, authUser } from './api';
import { HomeScreen }             from './components/HomeScreen';
import { RecipeScreen }           from './components/RecipeScreen';
import { AreaScreen }             from './components/AreaScreen';
import { DiagnosticsScreen }      from './components/DiagnosticsScreen';
import ProductionScreen            from './components/ProductionScreen';
import { ClampTableScreen }       from './components/ClampTableScreen';
import type { RecipeState }       from './types';
import type { UserRole }          from './types';

type Page = 'home' | 'recipes' | 'area1' | 'diagnostics' | 'production' | 'clamp';

const EMPTY_RECIPE: RecipeState = {
  nSelectedRecipe:  0,
  nRecipeCount:     0,
  bRecipeDirty:     false,
  nActiveRecipe:    0,
  sActiveRecipeName:'None',
  edit:             {},
  names:            [],
};

export default function App() {
  const { heaters, motors, areas, system, alarms, recipeA1, clamp, online } = usePlcSocket();
  const [page, setPage]           = useState<Page>('home');
  const [username, setUsername]   = useState<string | null>(null);
  const [role, setRole]           = useState<UserRole | null>(null);
  const [stationArea, setStationArea] = useState<number | null>(null);

  // On mount: ask the server for the station area (always 1 — the HMI runs on the PLC machine).
  // If someone was already logged in (e.g. page refresh), restore their name.
  useEffect(() => {
    stationInfo().then(info => {
      setStationArea(info.area);
      if (info.operator) {
        setUsername(info.operator);
        if (info.role) setRole(info.role as UserRole);
      }
    }).catch(() => { /* server unreachable — keep stationArea null (full view) */ });
  }, []);

  const logout = useCallback(async () => {
    if (stationArea !== null) {
      await logoutStation().catch(() => {});
    } else {
      plcWrite('GVL_System.bUserLoggedIn', false).catch(() => {});
      plcWrite('GVL_System.sLoggedInUser', '').catch(() => {});
    }
    setUsername(null);
    setRole(null);
    setPage('home');
  }, [stationArea]);

  const login = useCallback(async (name: string, pin: string): Promise<string | null> => {
    if (stationArea !== null) {
      // Validate via server, which writes the operator to GVL_Area1.
      const result = await loginStation(name, pin);
      if (!result.ok) return result.error ?? 'Login failed';
      setUsername(result.operator ?? name);
      setRole((result.role as UserRole) ?? 'operator');
      return null;
    }
    // Server did not report a station — validate via /api/auth, then write to GVL_System.
    const result = await authUser(name, pin);
    if (!result.ok) return result.error ?? 'Invalid credentials';
    const displayName = result.name ?? name;
    plcWrite('GVL_System.sLoggedInUser', displayName).catch(() => {});
    plcWrite('GVL_System.bUserLoggedIn', true).catch(() => {});
    setUsername(displayName);
    setRole((result.role as UserRole) ?? 'operator');
    return null;
  }, [stationArea]);

  const recipeA1State: RecipeState = recipeA1 && typeof recipeA1 === 'object'
    ? { ...EMPTY_RECIPE, ...recipeA1 }
    : EMPTY_RECIPE;

  const goHome  = () => setPage('home');
  const authProps = { username, onLogout: logout };

  switch (page) {
    case 'recipes':
      return <RecipeScreen
               recipe={recipeA1State}
               role={role}
               online={online} onBack={goHome} {...authProps} />;

    case 'area1':
      return <AreaScreen title="SLEEVE ATTACH 1.4" gvl="GVL_Area1" areaId="Area1"
               heaterIds={['A1_HtrMandril','A1_HtrLeftClamp','A1_HtrRightClamp']}
               motorIds={['A1_MtrMandrilSpindle','A1_MtrShirtDisc','A1_MtrRightClamp','A1_MtrLeftClamp','A1_MtrVacuum']}
               heaterData={heaters} motorData={motors}
               clamp={clamp} pressureSetpoint={recipeA1State.edit.rPressureSetpoint ?? 0}
               areaData={areas['Area1'] ?? {}} alarms={alarms}
               activeRecipe={recipeA1State.sActiveRecipeName}
               role={role}
               system={system} online={online} onBack={goHome} {...authProps} />;

    case 'clamp':
      return <ClampTableScreen clamp={clamp} recipeSize={recipeA1State.edit.sSize ?? ''}
               role={role} online={online} onBack={goHome} {...authProps} />;

    case 'diagnostics':
      return <DiagnosticsScreen alarms={alarms} online={online} onBack={goHome} {...authProps} />;

    case 'production':
      return <ProductionScreen online={online} onBack={goHome} role={role} />;

    default:
      return <HomeScreen onNavigate={p => setPage(p as Page)} online={online}
               username={username} onLogin={login} onLogout={logout}
               areas={areas} system={system} />;
  }
}
