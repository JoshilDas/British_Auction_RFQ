import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { Layout, Card, StatusBadge, Btn, Spinner, ErrorBanner, DataRow } from '../components/shared';

function fmtIST(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true });
}

function AuctionCard({ auction, onClick }) {
  return (
    <Card onClick={onClick} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
        <div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, letterSpacing: '0.05em', lineHeight: 1.1 }}>
            {auction.rfq_name}
          </div>
          <div style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
            REF: {auction.reference_id}
          </div>
        </div>
        <StatusBadge status={auction.status} />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
        <DataRow label="Current L1 Bid"
          value={auction.current_lowest_bid ? `₹ ${Number(auction.current_lowest_bid).toLocaleString('en-IN')}` : 'No bids yet'}
          valueStyle={{ color: auction.current_lowest_bid ? 'var(--green)' : 'var(--text-muted)' }}
        />
        <DataRow label="L1 Supplier"   value={auction.current_l1_supplier || 'None'} />
        <DataRow label="Bid Close"     value={fmtIST(auction.bid_close_time)} />
        <DataRow label="Forced Close"  value={fmtIST(auction.forced_close_time)} valueStyle={{ color: 'var(--red)' }} />
      </div>

      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--amber)', letterSpacing: '0.08em' }}>
          VIEW DETAIL →
        </span>
      </div>
    </Card>
  );
}

export default function BuyerDashboard() {
  const navigate = useNavigate();
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  useEffect(() => {
    api.getAuctions()
      .then(setAuctions)
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <Layout title="BUYER DASHBOARD">
      <div style={styles.page}>
        {/* Header row */}
        <div style={styles.topBar} className="fade-in">
          <div>
            <h1 style={styles.pageTitle}>MY AUCTIONS</h1>
            <p style={styles.pageSubtitle}>{auctions.length} RFQ{auctions.length !== 1 ? 's' : ''} total</p>
          </div>
          <Btn onClick={() => navigate('/buyer/create')}>+ CREATE RFQ</Btn>
        </div>

        <ErrorBanner message={error} />

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}><Spinner /></div>
        ) : auctions.length === 0 ? (
          <div style={styles.empty} className="fade-in">
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 28, color: 'var(--text-muted)' }}>NO AUCTIONS YET</div>
            <p style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 12 }}>Create your first RFQ to get started.</p>
          </div>
        ) : (
          <div style={styles.grid}>
            {auctions.map((a, i) => (
              <div key={a.id} className={`fade-in stagger-${Math.min(i + 1, 5)}`}>
                <AuctionCard auction={a} onClick={() => navigate(`/auction/${a.id}`)} />
              </div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}

const styles = {
  page: { display: 'flex', flexDirection: 'column', gap: 24 },
  topBar: { display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' },
  pageTitle: { fontFamily: 'var(--font-display)', fontSize: 32, letterSpacing: '0.08em' },
  pageSubtitle: { color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontSize: 12, marginTop: 2 },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
    gap: 16,
  },
  empty: {
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
    gap: 12, padding: 80, border: '1px dashed var(--border)', borderRadius: 'var(--radius)',
  },
};
