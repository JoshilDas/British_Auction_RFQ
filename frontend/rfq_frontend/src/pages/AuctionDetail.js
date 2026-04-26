import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api, createAuctionWS } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  Layout, StatusBadge, Btn, Spinner, ErrorBanner,
  CountdownTimer, Card, DataRow, Input
} from '../components/shared';

function fmtIST(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short',
    year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

/* ── Rankings Table ───────────────────────────────────────────── */
function RankingsTable({ bids }) {
  if (!bids || !bids.length) {
    return (
      <div style={styles.emptyBids}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' }}>
          NO BIDS PLACED YET
        </span>
      </div>
    );
  }

  const sorted = [...bids].sort((a, b) => a.rank - b.rank);

  return (
    <div style={{ overflowX: 'auto' }}>
      <table style={styles.table}>
        <thead>
          <tr>
            {['RANK','SUPPLIER','CARRIER','FREIGHT','ORIGIN','DEST','TOTAL','TRANSIT','VALIDITY'].map(h => (
              <th key={h} style={styles.th}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map(bid => {
            const rankColors = { 1: 'var(--amber)', 2: 'var(--blue)', 3: 'var(--green)' };
            const rc = rankColors[bid.rank] || 'var(--text-muted)';
            return (
              <tr key={bid.id} style={bid.rank === 1 ? styles.l1Row : {}}>
                <td style={{ ...styles.td, color: rc, fontWeight: 700, textAlign: 'center' }}>
                  L{bid.rank}
                </td>
                <td style={styles.td}>{bid.supplier}</td>
                <td style={styles.td}>{bid.carrier_name}</td>
                <td style={{ ...styles.td, textAlign: 'right' }}>₹{Number(bid.freight_charges).toLocaleString('en-IN')}</td>
                <td style={{ ...styles.td, textAlign: 'right' }}>₹{Number(bid.origin_charges).toLocaleString('en-IN')}</td>
                <td style={{ ...styles.td, textAlign: 'right' }}>₹{Number(bid.destination_charges).toLocaleString('en-IN')}</td>
                <td style={{ ...styles.td, textAlign: 'right', color: bid.rank === 1 ? 'var(--amber)' : 'var(--text-primary)', fontWeight: bid.rank === 1 ? 700 : 400 }}>
                  ₹{Number(bid.total_amount).toLocaleString('en-IN')}
                </td>
                <td style={styles.td}>{bid.transit_time}</td>
                <td style={{ ...styles.td, color: 'var(--text-secondary)' }}>{bid.quote_validity}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ── Bid Form ─────────────────────────────────────────────────── */
function BidForm({ auctionId, currentLowest, onBidPlaced }) {
  const [form, setForm] = useState({
    carrier_name: '', freight_charges: '', origin_charges: '',
    destination_charges: '', transit_time: '', quote_validity: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [success, setSuccess] = useState('');

  function set(k, v) { setForm(f => ({ ...f, [k]: v })); }

  const total = (
    (parseFloat(form.freight_charges) || 0) +
    (parseFloat(form.origin_charges)  || 0) +
    (parseFloat(form.destination_charges) || 0)
  );
  const isBelowCurrent = currentLowest ? total < parseFloat(currentLowest) : total > 0;

  async function handleSubmit(e) {
    e.preventDefault();
    setError(''); setSuccess('');
    setLoading(true);
    try {
      await api.placeBid(auctionId, {
        ...form,
        freight_charges:     parseFloat(form.freight_charges),
        origin_charges:      parseFloat(form.origin_charges),
        destination_charges: parseFloat(form.destination_charges),
      });
      setSuccess('Bid placed successfully!');
      setForm({ carrier_name: '', freight_charges: '', origin_charges: '', destination_charges: '', transit_time: '', quote_validity: '' });
      onBidPlaced && onBidPlaced();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.bidFormWrap}>
      <div style={styles.sectionHead}>PLACE BID</div>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {error   && <div style={styles.alertErr}>{error}</div>}
        {success && <div style={styles.alertOk}>{success}</div>}

        <div style={styles.bidGrid}>
          <Input label="Carrier Name" value={form.carrier_name} onChange={e => set('carrier_name', e.target.value)} required />
          <Input label="Transit Time" value={form.transit_time} onChange={e => set('transit_time', e.target.value)} required placeholder="e.g. 3-5 days" />
        </div>
        <div style={styles.bidGrid3}>
          <Input label="Freight Charges (₹)" type="number" min="0" step="0.01" value={form.freight_charges} onChange={e => set('freight_charges', e.target.value)} required />
          <Input label="Origin Charges (₹)"  type="number" min="0" step="0.01" value={form.origin_charges}  onChange={e => set('origin_charges',  e.target.value)} required />
          <Input label="Destination Charges (₹)" type="number" min="0" step="0.01" value={form.destination_charges} onChange={e => set('destination_charges', e.target.value)} required />
        </div>
        <Input label="Quote Validity" type="date" value={form.quote_validity} onChange={e => set('quote_validity', e.target.value)} required />

        {/* Live total preview */}
        <div style={{
          ...styles.totalPreview,
          borderColor: total > 0 ? (isBelowCurrent ? 'var(--green)' : 'var(--red)') : 'var(--border)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', letterSpacing: '0.1em' }}>
              YOUR TOTAL
            </span>
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, color: total > 0 ? (isBelowCurrent ? 'var(--green)' : 'var(--red)') : 'var(--text-muted)' }}>
              ₹ {total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          {currentLowest && total > 0 && (
            <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: isBelowCurrent ? 'var(--green)' : 'var(--red)', marginTop: 4 }}>
              {isBelowCurrent
                ? `✓ ₹${(parseFloat(currentLowest) - total).toLocaleString('en-IN')} below current L1`
                : `✗ Must be below ₹${Number(currentLowest).toLocaleString('en-IN')}`}
            </div>
          )}
        </div>

        <Btn type="submit" loading={loading} style={{ alignSelf: 'flex-end', padding: '10px 28px' }}>
          SUBMIT BID
        </Btn>
      </form>
    </div>
  );
}

/* Invite supplier functionality removed from the app. */

/* ── Activity Log ─────────────────────────────────────────────── */
function ActivityLog({ logs }) {
  const EVENT_ICONS = {
    BID_SUBMITTED:    '📥',
    TIME_EXTENDED:    '⏰',
    EXTENSION_SKIPPED:'⛔',
    ACTIVATED:        '▶',
    FORCE_CLOSED:     '🔒',
    CLOSED:           '✓',
    // SUPPLIER_INVITED removed
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      {(!logs || !logs.length) && (
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)', padding: '12px 0' }}>No activity yet.</div>
      )}
      {logs && logs.map(log => (
        <div key={log.id} style={styles.logRow}>
          <span style={styles.logIcon}>{EVENT_ICONS[log.event_type] || '·'}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <span style={styles.logType}>{log.event_type.replace(/_/g, ' ')}</span>
            <span style={styles.logDesc}>{log.description}</span>
          </div>
          <span style={styles.logTime}>{fmtIST(log.created_at)}</span>
        </div>
      ))}
    </div>
  );
}

/* ── Main Page ────────────────────────────────────────────────── */
export default function AuctionDetail() {
  const { id }    = useParams();
  const { user }  = useAuth();
  const navigate  = useNavigate();

  const [auction, setAuction]       = useState(null);
  const [serverTime, setServerTime] = useState(null);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState('');
  const [extended, setExtended]     = useState(false);
  const [activating, setActivating] = useState(false);
  const extendedTimer = useRef(null);

  const isBuyer = user?.role === 'BUYER';

  const loadAuction = useCallback(() => {
    return api.getAuction(id)
      .then(setAuction)
      .catch(e => setError(e.message));
  }, [id]);

  useEffect(() => {
    loadAuction().finally(() => setLoading(false));
  }, [loadAuction]);

  // WebSocket
  useEffect(() => {
    const teardown = createAuctionWS(id, (msg) => {
      if (msg.event === 'INIT') {
        setServerTime(msg.server_time);
        setAuction(prev => prev ? {
          ...prev,
          bid_close_time:   msg.bid_close_time,
          forced_close_time: msg.forced_close_time,
          current_lowest_bid: msg.current_lowest_bid,
          status: msg.status,
        } : prev);
      }
      if (msg.event === 'BID_UPDATE') {
        // Reload full detail for updated bids + rankings
        loadAuction();
        // Flash "Extended!" if bid_close_time changed
        if (auction && msg.bid_close_time !== auction.bid_close_time) {
          setExtended(true);
          clearTimeout(extendedTimer.current);
          extendedTimer.current = setTimeout(() => setExtended(false), 4000);
        }
        setAuction(prev => prev ? {
          ...prev,
          bid_close_time: msg.bid_close_time,
          current_lowest_bid: msg.current_lowest_bid,
          status: msg.status,
        } : prev);
      }
    });
    return teardown;
  }, [id, loadAuction]);

  async function handleActivate() {
    setActivating(true);
    try {
      await api.activateAuction(id);
      await loadAuction();
    } catch (e) {
      setError(e.message);
    } finally {
      setActivating(false);
    }
  }

  if (loading) return (
    <Layout><div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}><Spinner /></div></Layout>
  );
  if (!auction) return (
    <Layout><ErrorBanner message={error || 'Auction not found'} /></Layout>
  );

  const canBid     = !isBuyer && auction.status === 'ACTIVE';
  const canActivate = isBuyer && auction.created_by === user.username && auction.status === 'PENDING';
  const isClosed   = ['CLOSED', 'FORCE_CLOSED'].includes(auction.status);

  return (
    <Layout title={auction.rfq_name}>
      <div style={styles.page}>
        {/* Top bar */}
        <div style={styles.topBar} className="fade-in">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <button onClick={() => navigate(-1)} style={styles.backBtn}>← BACK</button>
            <div>
              <h1 style={styles.title}>{auction.rfq_name}</h1>
              <div style={styles.refId}>{auction.reference_id}</div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <StatusBadge status={auction.status} />
            {canActivate && (
              <Btn onClick={handleActivate} loading={activating}>ACTIVATE</Btn>
            )}
          </div>
        </div>

        <ErrorBanner message={error} />

        <div style={styles.grid}>
          {/* Left column: timers + meta */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Timer cards */}
            <Card style={{ display: 'flex', flexDirection: 'column', gap: 20 }} className="fade-in stagger-1">
              {/* Bid close countdown */}
              <div style={{
                ...styles.timerBox,
                borderColor: extended ? 'var(--amber)' : 'var(--border)',
                background: extended ? 'var(--amber-glow)' : 'var(--bg-raised)',
                transition: 'all 0.5s ease',
              }}>
                {extended && (
                  <div style={styles.extendedFlash}>⏰ EXTENDED!</div>
                )}
                <CountdownTimer
                  targetISO={auction.bid_close_time}
                  serverTimeISO={serverTime}
                  label="BID CLOSES IN"
                />
              </div>

              {/* Forced close — always visible */}
              <div style={styles.forcedBox}>
                <div style={styles.forcedLabel}>HARD STOP (FORCED CLOSE)</div>
                <div style={styles.forcedTime}>{fmtIST(auction.forced_close_time)}</div>
              </div>
            </Card>

            {/* Auction meta */}
            <Card className="fade-in stagger-2">
              <div style={styles.sectionHead}>AUCTION DETAILS</div>
              <DataRow label="Created By"       value={auction.created_by} />
              <DataRow label="Pickup Date"      value={auction.pickup_service_date} />
              <DataRow label="Bid Start"        value={fmtIST(auction.bid_start_time)} />
              <DataRow label="Bid Close"        value={fmtIST(auction.bid_close_time)} />
              <DataRow label="Current L1 Bid"
                value={auction.current_lowest_bid
                  ? `₹ ${Number(auction.current_lowest_bid).toLocaleString('en-IN')}`
                  : 'No bids'}
                valueStyle={{ color: auction.current_lowest_bid ? 'var(--green)' : 'var(--text-muted)', fontWeight: 600 }}
              />
              <DataRow label="L1 Supplier"  value={auction.current_l1_supplier || 'None'} />
              <DataRow label="Trigger Type" value={auction.extension_trigger_type?.replace(/_/g, ' ')} />
              <DataRow label="Trigger Window" value={`${auction.trigger_window_minutes} min`} />
              <DataRow label="Extension"    value={`+${auction.extension_duration_minutes} min`} />
            </Card>

            {/* Invite supplier (buyer only) */}
            {/* Invite supplier removed */}
          </div>

          {/* Right column: rankings + bid form + log */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Rankings */}
            <Card className="fade-in stagger-1">
              <div style={styles.sectionHead}>LIVE RANKINGS</div>
              <RankingsTable bids={auction.bids} />
            </Card>

            {/* Bid form — supplier only, not when closed */}
            {canBid && (
              <Card className="fade-in stagger-2">
                <BidForm
                  auctionId={id}
                  currentLowest={auction.current_lowest_bid}
                  onBidPlaced={loadAuction}
                />
              </Card>
            )}

            {/* Activity log */}
            <Card className="fade-in stagger-3">
              <div style={styles.sectionHead}>ACTIVITY LOG</div>
              <ActivityLog logs={auction.activity_logs} />
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}

/* ── Styles ───────────────────────────────────────────────────── */
const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: 20 },
  topBar: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 },
  backBtn: {
    background: 'transparent', border: 'none', color: 'var(--text-muted)',
    fontFamily: 'var(--font-mono)', fontSize: 12, cursor: 'pointer', letterSpacing: '0.08em',
  },
  title: { fontFamily: 'var(--font-display)', fontSize: 26, letterSpacing: '0.05em', lineHeight: 1.1 },
  refId: { fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 2 },

  grid: {
    display: 'grid',
    gridTemplateColumns: '320px 1fr',
    gap: 16,
    alignItems: 'start',
  },

  timerBox: {
    border: '1px solid var(--border)', borderRadius: 'var(--radius)',
    padding: '20px', position: 'relative', textAlign: 'center',
  },
  extendedFlash: {
    fontFamily: 'var(--font-display)', fontSize: 14, letterSpacing: '0.15em',
    color: 'var(--amber)', marginBottom: 6,
    animation: 'pulse 0.8s ease infinite',
  },
  forcedBox: {
    background: '#1a0000', border: '1px solid #662222',
    borderRadius: 'var(--radius)', padding: '12px 16px', textAlign: 'center',
  },
  forcedLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 10, letterSpacing: '0.15em',
    color: 'var(--red)', marginBottom: 4,
  },
  forcedTime: {
    fontFamily: 'var(--font-mono)', fontSize: 14, fontWeight: 600, color: 'var(--red)',
  },

  sectionHead: {
    fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.15em',
    color: 'var(--amber)', paddingBottom: 10, marginBottom: 10,
    borderBottom: '1px solid var(--border)',
  },

  // Table
  table: { width: '100%', borderCollapse: 'collapse', fontFamily: 'var(--font-mono)', fontSize: 12 },
  th: {
    padding: '8px 10px', textAlign: 'left', fontSize: 10, letterSpacing: '0.1em',
    color: 'var(--text-muted)', borderBottom: '1px solid var(--border)',
    background: 'var(--bg-raised)', whiteSpace: 'nowrap',
  },
  td: { padding: '9px 10px', borderBottom: '1px solid var(--border)', color: 'var(--text-primary)' },
  l1Row: { background: 'rgba(245,166,35,0.04)' },
  emptyBids: {
    padding: '24px', textAlign: 'center',
    border: '1px dashed var(--border)', borderRadius: 'var(--radius)',
  },

  // Bid form
  bidFormWrap: { display: 'flex', flexDirection: 'column', gap: 14 },
  bidGrid:  { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 },
  bidGrid3: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12 },
  totalPreview: {
    background: 'var(--bg-raised)', border: '1px solid var(--border)',
    borderRadius: 'var(--radius)', padding: '12px 16px',
    transition: 'border-color 0.2s ease',
  },

  // Log
  logRow: {
    display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 0',
    borderBottom: '1px solid var(--border)',
  },
  logIcon: { fontSize: 14, flexShrink: 0, marginTop: 1 },
  logType: {
    fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.08em',
    color: 'var(--amber)', textTransform: 'uppercase', marginRight: 8,
  },
  logDesc: { fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--text-secondary)' },
  logTime: { fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', flexShrink: 0, marginLeft: 'auto' },

  // Alerts
  alertErr: {
    background: '#1a0000', border: '1px solid #662222', borderRadius: 'var(--radius)',
    color: 'var(--red)', fontFamily: 'var(--font-mono)', fontSize: 12, padding: '10px 14px',
  },
  alertOk: {
    background: '#001a0a', border: '1px solid #1a5c34', borderRadius: 'var(--radius)',
    color: 'var(--green)', fontFamily: 'var(--font-mono)', fontSize: 12, padding: '10px 14px',
  },
};
