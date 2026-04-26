import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { Layout, StatusBadge, Btn, Spinner, ErrorBanner, CountdownTimer } from '../components/shared';
import { useAuth } from '../context/AuthContext';

const RANK_COLORS = {
  1: { bg: 'rgba(245,166,35,0.12)', color: 'var(--amber)', border: 'var(--amber-dim)', label: 'L1' },
  2: { bg: 'rgba(74,158,255,0.08)', color: 'var(--blue)', border: '#2a5c99', label: 'L2' },
  3: { bg: 'rgba(76,175,125,0.08)', color: 'var(--green)', border: '#1a5c34', label: 'L3' },
};

function getRankForSupplier(auction, username) {
  if (!auction.bids || !auction.bids.length) return null;
  const myBid = auction.bids.find(b => b.supplier === username);
  return myBid ? myBid.rank : null;
}

function SupplierCard({ auction, username, onClick }) {
  const rank = getRankForSupplier(auction, username);
  const rankStyle = rank && RANK_COLORS[rank] ? RANK_COLORS[rank] : null;

  return (
    <div
      onClick={onClick}
      style={{
        background: 'var(--bg-surface)',
        border: `1px solid ${rankStyle ? rankStyle.border : 'var(--border)'}`,
        borderTop: `3px solid ${rankStyle ? rankStyle.color : 'var(--border-bright)'}`,
        borderRadius: 'var(--radius)',
        padding: '20px',
        cursor: 'pointer',
        transition: 'transform 0.15s ease, box-shadow 0.15s ease',
        position: 'relative',
        overflow: 'hidden',
      }}
      onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = `0 8px 24px rgba(0,0,0,0.4)`; }}
      onMouseLeave={e => { e.currentTarget.style.transform = 'none'; e.currentTarget.style.boxShadow = 'none'; }}
    >
      {/* Rank badge */}
      {rankStyle && (
        <div style={{
          position: 'absolute', top: 14, right: 14,
          fontFamily: 'var(--font-display)', fontSize: 22, letterSpacing: '0.05em',
          color: rankStyle.color, background: rankStyle.bg,
          border: `1px solid ${rankStyle.border}`,
          padding: '2px 10px', borderRadius: 3,
        }}>
          {rankStyle.label}
        </div>
      )}

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, letterSpacing: '0.05em', lineHeight: 1.2, paddingRight: 50 }}>
          {auction.rfq_name}
        </div>
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)', marginTop: 3 }}>
          {auction.reference_id}
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <StatusBadge status={auction.status} />
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', letterSpacing: '0.08em' }}>CURRENT L1</div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 600, color: 'var(--green)' }}>
            {auction.current_lowest_bid
              ? `₹ ${Number(auction.current_lowest_bid).toLocaleString('en-IN')}`
              : 'No bids'}
          </div>
        </div>
      </div>

      {/* Countdown */}
  {auction.status === 'ACTIVE' && (
        <div style={{
          background: 'var(--bg-raised)', borderRadius: 'var(--radius)',
          padding: '10px', border: '1px solid var(--border)',
        }}>
          <CountdownTimer
            targetISO={auction.bid_close_time}
            label="BID CLOSES IN"
          />
        </div>
      )}

      <div style={{ marginTop: 12, display: 'flex', justifyContent: 'flex-end' }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--amber)', letterSpacing: '0.08em' }}>
          {auction.status === 'ACTIVE' ? 'PLACE BID →' : 'VIEW DETAIL →'}
        </span>
      </div>
    </div>
  );
}

export default function SupplierDashboard() {
  const { user }  = useAuth();
  const navigate   = useNavigate();
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  useEffect(() => {
    api.getAuctions()
      .then(setAuctions)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const active  = auctions.filter(a => a.status === 'ACTIVE');
  const others  = auctions.filter(a => a.status !== 'ACTIVE');

  return (
    <Layout title="SUPPLIER DASHBOARD">
      <div style={styles.page}>
        <div className="fade-in">
          <h1 style={styles.pageTitle}>MY AUCTIONS</h1>
          <p style={styles.pageSubtitle}>{active.length} active · {auctions.length} total</p>
        </div>

        <ErrorBanner message={error} />

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spinner /></div>
        ) : auctions.length === 0 ? (
          <div style={styles.empty} className="fade-in">
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, color: 'var(--text-muted)' }}>NO INVITATIONS</div>
            <p style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>You haven't been invited to any auctions yet.</p>
          </div>
        ) : (
          <>
            {active.length > 0 && (
              <section>
                <div style={styles.sectionLabel}>LIVE NOW</div>
                <div style={styles.grid}>
                  {active.map((a, i) => (
                    <div key={a.id} className={`fade-in stagger-${Math.min(i + 1, 5)}`}>
                      <SupplierCard auction={a} username={user.username} onClick={() => navigate(`/auction/${a.id}`)} />
                    </div>
                  ))}
                </div>
              </section>
            )}
            {others.length > 0 && (
              <section>
                <div style={styles.sectionLabel}>OTHER AUCTIONS</div>
                <div style={styles.grid}>
                  {others.map((a, i) => (
                    <div key={a.id} className={`fade-in stagger-${Math.min(i + 1, 5)}`}>
                      <SupplierCard auction={a} username={user.username} onClick={() => navigate(`/auction/${a.id}`)} />
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: 28 },
  pageTitle: { fontFamily: 'var(--font-display)', fontSize: 32, letterSpacing: '0.08em' },
  pageSubtitle: { color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 12, marginTop: 2 },
  sectionLabel: {
    fontFamily: 'var(--font-mono)', fontSize: 11, letterSpacing: '0.15em',
    color: 'var(--text-muted)', marginBottom: 12,
    paddingBottom: 8, borderBottom: '1px solid var(--border)',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
    gap: 16,
  },
  empty: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    gap: 12, padding: 80, border: '1px dashed var(--border)', borderRadius: 'var(--radius)',
  },
};
