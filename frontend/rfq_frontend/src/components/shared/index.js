import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function Layout({ children, title }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div style={styles.shell}>
      <header style={styles.header}>
        <div style={styles.headerLeft}>
          <span style={styles.logo}>RFQ<span style={{ color: 'var(--amber)' }}>·</span>AUCTION</span>
          {title && <span style={styles.headerTitle}>{title}</span>}
        </div>
        <div style={styles.headerRight}>
          {user?.role === 'BUYER' && (
            <Btn variant="ghost" onClick={() => navigate('/buyer/create')}>+ CREATE RFQ</Btn>
          )}
          <span style={styles.userInfo}>
            <span style={styles.roleBadge}>{user?.role}</span>
            <span style={{ color: 'var(--text-secondary)' }}>{user?.username}</span>
          </span>
          <button style={styles.logoutBtn} onClick={handleLogout}>LOGOUT</button>
        </div>
      </header>
      <main style={styles.main}>{children}</main>
    </div>
  );
}

/* ── Status Badge ─────────────────────────────────────────────── */
const STATUS_COLORS = {
  PENDING:     { bg: '#1a1a00', color: '#ccaa00', border: '#665500' },
  ACTIVE:      { bg: '#001a0a', color: 'var(--green)', border: '#1a5c34' },
  CLOSED:      { bg: '#1a1a1a', color: '#555', border: '#333' },
  FORCE_CLOSED:{ bg: '#1a0000', color: 'var(--red)', border: '#662222' },
};

export function StatusBadge({ status }) {
  const s = STATUS_COLORS[status] || STATUS_COLORS.CLOSED;
  return (
    <span style={{
      fontFamily: 'var(--font-mono)', fontSize: '11px', fontWeight: 600,
      letterSpacing: '0.08em', padding: '3px 8px', borderRadius: '3px',
      background: s.bg, color: s.color, border: `1px solid ${s.border}`,
    }}>
      {status?.replace('_', ' ')}
    </span>
  );
}

/* ── Spinner ──────────────────────────────────────────────────── */
export function Spinner() {
  return (
    <div style={{
      width: 20, height: 20, borderRadius: '50%',
      border: '2px solid var(--border)', borderTopColor: 'var(--amber)',
      animation: 'spin 0.7s linear infinite', display: 'inline-block',
    }} />
  );
}

/* ── Countdown Timer ──────────────────────────────────────────── */
export function CountdownTimer({ targetISO, serverTimeISO, label = '', onExpire }) {
  const [remaining, setRemaining] = useState(null);
  const driftRef = useRef(0);

  useEffect(() => {
    if (serverTimeISO) {
      // Drift = difference between server time and local time
      driftRef.current = new Date(serverTimeISO).getTime() - Date.now();
    }
  }, [serverTimeISO]);

  useEffect(() => {
    function tick() {
      const now = Date.now() + driftRef.current;
      const diff = new Date(targetISO).getTime() - now;
      if (diff <= 0) {
        setRemaining(0);
        onExpire && onExpire();
      } else {
        setRemaining(diff);
      }
    }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [targetISO]);

  if (remaining === null) return null;

  const totalSecs = Math.floor(remaining / 1000);
  const h = Math.floor(totalSecs / 3600);
  const m = Math.floor((totalSecs % 3600) / 60);
  const s = totalSecs % 60;
  const isUrgent = remaining < 5 * 60 * 1000; // < 5 mins

  const fmt = (n) => String(n).padStart(2, '0');

  return (
    <div style={{ textAlign: 'center' }}>
      {label && <div style={{ fontSize: 10, letterSpacing: '0.12em', color: 'var(--text-muted)', marginBottom: 4, textTransform: 'uppercase' }}>{label}</div>}
      <div style={{
        fontFamily: 'var(--font-mono)', fontSize: 28, fontWeight: 600,
        color: remaining === 0 ? 'var(--text-muted)' : isUrgent ? 'var(--red)' : 'var(--amber)',
        animation: isUrgent && remaining > 0 ? 'pulse 1s ease infinite' : 'none',
        letterSpacing: '0.04em',
      }}>
        {remaining === 0 ? '00:00:00' : `${fmt(h)}:${fmt(m)}:${fmt(s)}`}
      </div>
    </div>
  );
}

/* ── Generic Card ─────────────────────────────────────────────── */
export function Card({ children, style, onClick }) {
  return (
    <div
      onClick={onClick}
      style={{
        background: 'var(--bg-surface)',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius)',
        padding: '20px',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color var(--transition), background var(--transition)',
        ...style,
      }}
      onMouseEnter={onClick ? (e) => { e.currentTarget.style.borderColor = 'var(--amber-dim)'; e.currentTarget.style.background = 'var(--bg-raised)'; } : undefined}
      onMouseLeave={onClick ? (e) => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'var(--bg-surface)'; } : undefined}
    >
      {children}
    </div>
  );
}

/* ── Data Row ─────────────────────────────────────────────────── */
export function DataRow({ label, value, valueStyle }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '6px 0', borderBottom: '1px solid var(--border)' }}>
      <span style={{ color: 'var(--text-muted)', fontSize: 12, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{label}</span>
      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 13, color: 'var(--text-primary)', ...valueStyle }}>{value ?? '—'}</span>
    </div>
  );
}

/* ── Button ───────────────────────────────────────────────────── */
export function Btn({ children, onClick, variant = 'primary', disabled, loading, style, type = 'button' }) {
  const variants = {
    primary: { background: 'var(--amber)', color: '#000', border: 'none' },
    ghost:   { background: 'transparent', color: 'var(--amber)', border: '1px solid var(--amber-dim)' },
    danger:  { background: 'transparent', color: 'var(--red)', border: '1px solid #662222' },
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      style={{
        ...variants[variant],
        fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600,
        letterSpacing: '0.1em', padding: '8px 18px', borderRadius: 'var(--radius)',
        cursor: disabled || loading ? 'not-allowed' : 'pointer',
        opacity: disabled || loading ? 0.5 : 1,
        display: 'inline-flex', alignItems: 'center', gap: 8,
        transition: 'opacity var(--transition)',
        ...style,
      }}
    >
      {loading && <Spinner />}
      {children}
    </button>
  );
}

/* ── Input ────────────────────────────────────────────────────── */
export function Input({ label, error, ...props }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      {label && <label style={{ fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>{label}</label>}
      <input
        {...props}
        style={{
          background: 'var(--bg-raised)', border: `1px solid ${error ? 'var(--red)' : 'var(--border)'}`,
          borderRadius: 'var(--radius)', color: 'var(--text-primary)',
          fontFamily: 'var(--font-mono)', fontSize: 13, padding: '9px 12px',
          outline: 'none', width: '100%',
          transition: 'border-color var(--transition)',
        }}
        onFocus={(e) => { e.target.style.borderColor = 'var(--amber-dim)'; }}
        onBlur={(e) => { e.target.style.borderColor = error ? 'var(--red)' : 'var(--border)'; }}
      />
      {error && <span style={{ color: 'var(--red)', fontSize: 12 }}>{error}</span>}
    </div>
  );
}

/* ── Select ───────────────────────────────────────────────────── */
export function Select({ label, children, ...props }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      {label && <label style={{ fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--text-secondary)' }}>{label}</label>}
      <select
        {...props}
        style={{
          background: 'var(--bg-raised)', border: '1px solid var(--border)',
          borderRadius: 'var(--radius)', color: 'var(--text-primary)',
          fontFamily: 'var(--font-mono)', fontSize: 13, padding: '9px 12px',
          outline: 'none', width: '100%',
        }}
      >
        {children}
      </select>
    </div>
  );
}

/* ── Error Banner ─────────────────────────────────────────────── */
export function ErrorBanner({ message }) {
  if (!message) return null;
  return (
    <div style={{
      background: '#1a0000', border: '1px solid #662222', borderRadius: 'var(--radius)',
      color: 'var(--red)', fontFamily: 'var(--font-mono)', fontSize: 13, padding: '10px 14px',
    }}>
      {message}
    </div>
  );
}

/* ── Shared Styles ────────────────────────────────────────────── */
const styles = {
  shell: { display: 'flex', flexDirection: 'column', minHeight: '100vh' },
  header: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '0 28px', height: 52,
    background: 'var(--bg-surface)', borderBottom: '1px solid var(--border)',
    position: 'sticky', top: 0, zIndex: 100,
  },
  headerLeft: { display: 'flex', alignItems: 'center', gap: 20 },
  logo: {
    fontFamily: 'var(--font-display)', fontSize: 22, letterSpacing: '0.08em',
    color: 'var(--text-primary)',
  },
  headerTitle: { color: 'var(--text-muted)', fontSize: 13, fontFamily: 'var(--font-mono)' },
  headerRight: { display: 'flex', alignItems: 'center', gap: 16 },
  userInfo: { display: 'flex', alignItems: 'center', gap: 10 },
  roleBadge: {
    fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.1em',
    background: 'var(--amber-glow)', color: 'var(--amber)',
    border: '1px solid var(--amber-dim)', borderRadius: 3, padding: '2px 7px',
  },
  logoutBtn: {
    background: 'transparent', border: '1px solid var(--border)',
    color: 'var(--text-muted)', fontFamily: 'var(--font-mono)',
    fontSize: 11, letterSpacing: '0.1em', padding: '5px 12px',
    borderRadius: 'var(--radius)', cursor: 'pointer',
  },
  main: { flex: 1, padding: '28px', maxWidth: 1400, margin: '0 auto', width: '100%' },
};
