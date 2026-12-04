// ─── Shared page header ───────────────────────────────────────────────────────
import { useState, useEffect } from 'react';

function useClock() {
  const fmt = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const [t, setT] = useState(fmt);
  useEffect(() => {
    const id = setInterval(() => setT(fmt()), 1000);
    return () => clearInterval(id);
  }, []);
  return t;
}

interface HeaderProps {
  title:     string;
  online:    boolean;
  onBack?:   () => void;
  username?: string | null;
  onLogout?: () => void;
}

export function Header({ title, online, onBack, username, onLogout }: HeaderProps) {
  const clock = useClock();

  return (
    <header className="hmi-header">

      {/* LEFT: back button (or spacer) */}
      <div className="hmi-header__left">
        {onBack && (
          <button className="btn btn--ghost btn--sm hmi-back-btn" onClick={onBack}>
            ← HOME
          </button>
        )}
      </div>

      {/* CENTER: page title */}
      <div className="hmi-header__center">
        <div className="title">{title}</div>
      </div>

      {/* RIGHT: clock · user · connection */}
      <div className="hmi-header__right">
        <div className="clock">{clock}</div>

        <div className="header-divider" />

        {username ? (
          <div className="user-badge">
            <span className="user-badge__name">👤 {username}</span>
            {onLogout && (
              <button className="btn btn--ghost btn--sm" onClick={onLogout}>LOGOUT</button>
            )}
          </div>
        ) : (
          <div className="user-badge user-badge--none">
            <span className="user-badge__name">NOT LOGGED IN</span>
          </div>
        )}

        <div className="header-divider" />

        <div className="connection-badge">
          <span className={`dot ${online ? 'dot--green' : 'dot--red'}`} />
          <span>{online ? 'CONNECTED' : 'DISCONNECTED'}</span>
        </div>
      </div>

    </header>
  );
}
