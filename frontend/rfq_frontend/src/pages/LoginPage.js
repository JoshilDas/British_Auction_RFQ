import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Input, Btn, ErrorBanner } from '../components/shared';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate   = useNavigate();
  const [form, setForm]   = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const role = await login(form.username, form.password);
      navigate(role === 'BUYER' ? '/buyer/dashboard' : '/supplier/dashboard', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.panel} className="fade-in">
        {/* Logo */}
        <div style={styles.logoBlock}>
          <div style={styles.logo}>RFQ<span style={{ color: 'var(--amber)' }}>·</span>AUCTION</div>
          <div style={styles.tagline}>FREIGHT BIDDING PLATFORM</div>
        </div>

        <div style={styles.divider} />

        <form onSubmit={handleSubmit} style={styles.form}>
          <ErrorBanner message={error} />
          <Input
            label="Username"
            value={form.username}
            onChange={e => setForm(f => ({ ...f, username: e.target.value }))}
            autoFocus
            required
          />
          <Input
            label="Password"
            type="password"
            value={form.password}
            onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
            required
          />
          <Btn type="submit" loading={loading} style={{ width: '100%', justifyContent: 'center', padding: '11px' }}>
            SIGN IN
          </Btn>
        </form>

        <p style={styles.note}>Accounts are provisioned by your administrator.</p>
      </div>

      {/* Background grid effect */}
      <div style={styles.bgGrid} />
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
    background: 'var(--bg-base)', position: 'relative', overflow: 'hidden',
  },
  bgGrid: {
    position: 'absolute', inset: 0, zIndex: 0,
    backgroundImage: `
      linear-gradient(rgba(245,166,35,0.03) 1px, transparent 1px),
      linear-gradient(90deg, rgba(245,166,35,0.03) 1px, transparent 1px)
    `,
    backgroundSize: '48px 48px',
    pointerEvents: 'none',
  },
  panel: {
    position: 'relative', zIndex: 1,
    width: 380, background: 'var(--bg-surface)',
    border: '1px solid var(--border)',
    borderTop: '3px solid var(--amber)',
    borderRadius: 'var(--radius)',
    padding: '36px 32px',
    display: 'flex', flexDirection: 'column', gap: 20,
  },
  logoBlock: { textAlign: 'center' },
  logo: {
    fontFamily: 'var(--font-display)', fontSize: 36, letterSpacing: '0.1em',
    color: 'var(--text-primary)',
  },
  tagline: {
    fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.25em',
    color: 'var(--text-muted)', marginTop: 4,
  },
  divider: { height: 1, background: 'var(--border)' },
  form: { display: 'flex', flexDirection: 'column', gap: 14 },
  note: { fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', textAlign: 'center' },
};
