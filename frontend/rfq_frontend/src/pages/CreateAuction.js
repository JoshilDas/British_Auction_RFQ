import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { Layout, Input, Select, Btn, ErrorBanner } from '../components/shared';

const INITIAL = {
  rfq_name: '',
  reference_id: '',
  bid_start_time: '',
  bid_close_time: '',
  forced_close_time: '',
  pickup_service_date: '',
  trigger_window_minutes: 5,
  extension_duration_minutes: 5,
  extension_trigger_type: 'BID_RECEIVED',
};

// Convert local datetime-local value to ISO with IST offset
function toISTIso(val) {
  if (!val) return '';
  // val is like "2025-04-26T10:30" — treat as IST (UTC+5:30)
  return val + ':00+05:30';
}

export default function CreateAuction() {
  const navigate = useNavigate();
  const [form, setForm]   = useState(INITIAL);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  function set(k, v) { setForm(f => ({ ...f, [k]: v })); }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const payload = {
        ...form,
        bid_start_time:    toISTIso(form.bid_start_time),
        bid_close_time:    toISTIso(form.bid_close_time),
        forced_close_time: toISTIso(form.forced_close_time),
        trigger_window_minutes:    Number(form.trigger_window_minutes),
        extension_duration_minutes: Number(form.extension_duration_minutes),
      };
      const auction = await api.createAuction(payload);
      navigate(`/auction/${auction.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Layout title="CREATE RFQ">
      <div style={styles.page}>
        <div className="fade-in" style={styles.header}>
          <h1 style={styles.title}>NEW RFQ</h1>
          <Btn variant="ghost" onClick={() => navigate('/buyer/dashboard')}>← BACK</Btn>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          <ErrorBanner message={error} />

          {/* Section: Basic Info */}
          <section style={styles.section}>
            <div style={styles.sectionTitle}>BASIC INFORMATION</div>
            <div style={styles.grid2}>
              <Input label="RFQ Name" value={form.rfq_name} onChange={e => set('rfq_name', e.target.value)} required />
              <Input label="Reference ID" value={form.reference_id} onChange={e => set('reference_id', e.target.value)} required />
            </div>
            <Input label="Pickup / Service Date" type="date" value={form.pickup_service_date} onChange={e => set('pickup_service_date', e.target.value)} required />
          </section>

          {/* Section: Schedule */}
          <section style={styles.section}>
            <div style={styles.sectionTitle}>SCHEDULE (IST)</div>
            <div style={styles.grid3}>
              <Input label="Bid Start Time" type="datetime-local" value={form.bid_start_time} onChange={e => set('bid_start_time', e.target.value)} required />
              <Input label="Bid Close Time" type="datetime-local" value={form.bid_close_time} onChange={e => set('bid_close_time', e.target.value)} required />
              <Input label="Forced Close Time ⚠" type="datetime-local" value={form.forced_close_time} onChange={e => set('forced_close_time', e.target.value)} required />
            </div>
            <p style={styles.hint}>Forced close time is permanent and can never be changed after creation.</p>
          </section>

          {/* Section: Extension Config */}
          <section style={styles.section}>
            <div style={styles.sectionTitle}>EXTENSION CONFIGURATION</div>
            <div style={styles.grid3}>
              <Input
                label="Trigger Window (minutes)"
                type="number" min="1"
                value={form.trigger_window_minutes}
                onChange={e => set('trigger_window_minutes', e.target.value)}
                required
              />
              <Input
                label="Extension Duration (minutes)"
                type="number" min="1"
                value={form.extension_duration_minutes}
                onChange={e => set('extension_duration_minutes', e.target.value)}
                required
              />
              <Select
                label="Trigger Type"
                value={form.extension_trigger_type}
                onChange={e => set('extension_trigger_type', e.target.value)}
              >
                <option value="BID_RECEIVED">Any Bid Received</option>
                <option value="ANY_RANK_CHANGE">Any Rank Change</option>
                <option value="L1_RANK_CHANGE">L1 Rank Change Only</option>
              </Select>
            </div>
            <div style={styles.configPreview}>
              <span style={{ color: 'var(--text-muted)' }}>If a bid is placed in the last</span>
              <span style={styles.configNum}>{form.trigger_window_minutes} min</span>
              <span style={{ color: 'var(--text-muted)' }}>, extend by</span>
              <span style={styles.configNum}>{form.extension_duration_minutes} min</span>
              <span style={{ color: 'var(--text-muted)' }}>on</span>
              <span style={{ color: 'var(--amber)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>
                {form.extension_trigger_type.replace(/_/g, ' ')}
              </span>
            </div>
          </section>

          <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end' }}>
            <Btn variant="ghost" onClick={() => navigate('/buyer/dashboard')}>CANCEL</Btn>
            <Btn type="submit" loading={loading}>CREATE RFQ</Btn>
          </div>
        </form>
      </div>
    </Layout>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 900 },
  header: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' },
  title: { fontFamily: 'var(--font-display)', fontSize: 32, letterSpacing: '0.08em' },
  form: { display: 'flex', flexDirection: 'column', gap: 20 },
  section: {
    background: 'var(--bg-surface)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius)', padding: '20px',
    display: 'flex', flexDirection: 'column', gap: 14,
  },
  sectionTitle: {
    fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.15em',
    color: 'var(--amber)', paddingBottom: 10, borderBottom: '1px solid var(--border)',
  },
  grid2: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 },
  grid3: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 14 },
  hint: { fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--red)', opacity: 0.8 },
  configPreview: {
    display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap',
    fontFamily: 'var(--font-mono)', fontSize: 12,
    background: 'var(--bg-raised)', padding: '10px 14px', borderRadius: 'var(--radius)',
  },
  configNum: {
    color: 'var(--text-primary)', fontWeight: 600, background: 'var(--bg-hover)',
    padding: '2px 8px', borderRadius: 3, border: '1px solid var(--border-bright)',
  },
};
