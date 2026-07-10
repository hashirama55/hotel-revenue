'use client';

import { useEffect, useState } from 'react';
import { fetchFromAPI } from '@/lib/api';
import { Sparkles, Users, Gift, Search, Tag } from 'lucide-react';

export default function MarketingPage() {
  const [guests, setGuests] = useState<any[]>([]);
  const [segments, setSegments] = useState<Record<string, number>>({});
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadMarketingData() {
      try {
        const guestData = await fetchFromAPI('/marketing/guests');
        setGuests(guestData);

        const segmentStats = await fetchFromAPI('/marketing/segments');
        setSegments(segmentStats);
      } catch (err) {
        console.error('Failed to load marketing analytics:', err);
      } finally {
        setLoading(false);
      }
    }
    loadMarketingData();
  }, []);

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loader}></div>
        <p>Loading Marketing Personalization Feed...</p>
      </div>
    );
  }

  // Filter guests based on search and segment filter
  const filteredGuests = guests.filter(g => {
    const matchesSearch = g.name.toLowerCase().includes(search.toLowerCase()) || g.email.toLowerCase().includes(search.toLowerCase());
    const matchesSegment = segmentFilter === 'All' || g.segment === segmentFilter;
    return matchesSearch && matchesSegment;
  });

  const getLoyaltyBadge = (tier: string) => {
    switch (tier) {
      case 'Platinum': return <span className="badge badge-danger">Platinum</span>;
      case 'Gold': return <span className="badge badge-warning">Gold</span>;
      case 'Silver': return <span className="badge badge-info">Silver</span>;
      default: return <span className="badge badge-secondary">Standard</span>;
    }
  };

  const getSegmentBadge = (seg: string) => {
    switch (seg) {
      case 'Champions / VIP': return <span className="badge badge-danger" style={styles.vipBadge}>VIP Champion</span>;
      case 'Loyal Customers': return <span className="badge badge-success">Loyal</span>;
      case 'New / Promising': return <span className="badge badge-info">New Guest</span>;
      case 'At Risk / Slipping': return <span className="badge badge-warning">At Risk</span>;
      default: return <span className="badge badge-secondary">Dormant</span>;
    }
  };

  return (
    <div className="animate-fade-in" style={styles.container}>
      {/* Top Segmentation Analytics */}
      <div className="glass-panel" style={styles.segmentsCard}>
        <h3 style={styles.sectionTitle}>
          <Users size={20} style={{ color: 'var(--primary)', marginRight: '8px' }} />
          RFM Segment Distribution
        </h3>
        <p style={styles.sectionSubtitle}>Active customer database grouped by Recency, Frequency, and Monetary metrics</p>
        
        <div style={styles.segmentStatsContainer}>
          {Object.entries(segments).map(([name, count]) => (
            <div key={name} className="glass-panel" style={styles.segmentStatBox}>
              <p style={styles.segmentStatName}>{name}</p>
              <p style={styles.segmentStatCount}>{count}</p>
              <span style={styles.segmentStatLabel}>Guests</span>
            </div>
          ))}
        </div>
      </div>

      {/* Guest Personalization Table */}
      <div className="glass-panel" style={styles.tableCard}>
        <div style={styles.tableHeader}>
          <h3 style={styles.sectionTitle}>
            <Sparkles size={20} style={{ color: 'var(--secondary)', marginRight: '8px' }} />
            Personalized Offers & Recommendations
          </h3>

          <div style={styles.filterRow}>
            {/* Search Input */}
            <div style={styles.searchContainer}>
              <Search size={16} style={styles.searchIcon} />
              <input 
                type="text" 
                placeholder="Search guest name or email..." 
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={styles.searchInput}
              />
            </div>

            {/* Segment Selector */}
            <select 
              className="form-select"
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              style={styles.filterSelect}
            >
              <option value="All">All Segments</option>
              <option value="Champions / VIP">Champions / VIP</option>
              <option value="Loyal Customers">Loyal Customers</option>
              <option value="New / Promising">New / Promising</option>
              <option value="At Risk / Slipping">At Risk / Slipping</option>
              <option value="Lost / Dormant">Lost / Dormant</option>
            </select>
          </div>
        </div>

        <div style={styles.tableContainer}>
          <table className="custom-table">
            <thead>
              <tr>
                <th>Guest Profile</th>
                <th>Loyalty Tier</th>
                <th>RFM Segment</th>
                <th>Recommended Package Offers</th>
                <th>Campaign Channel</th>
              </tr>
            </thead>
            <tbody>
              {filteredGuests.length > 0 ? (
                filteredGuests.map((guest) => (
                  <tr key={guest.id}>
                    <td>
                      <div>
                        <p style={styles.guestName}>{guest.name}</p>
                        <p style={styles.guestEmail}>{guest.email}</p>
                      </div>
                    </td>
                    <td>{getLoyaltyBadge(guest.loyalty_tier)}</td>
                    <td>{getSegmentBadge(guest.segment)}</td>
                    <td>
                      <div style={styles.pkgList}>
                        {guest.recommended_packages.map((pkg: string, idx: number) => (
                          <span key={idx} style={styles.pkgBadge}>
                            <Gift size={12} style={{ marginRight: '4px' }} />
                            {pkg}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td>
                      <span style={styles.channelSpan}>
                        <Tag size={12} style={{ marginRight: '6px' }} />
                        {guest.segment === 'Champions / VIP' ? 'Direct Call / VIP Concierge' : 
                         guest.segment === 'At Risk / Slipping' ? 'Dynamic Retargeting' : 'Email Blast'}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    No guests matched the filter parameters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '30px',
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '60vh',
    gap: '16px',
    color: 'var(--text-muted)',
  },
  loader: {
    width: '48px',
    height: '48px',
    border: '5px solid rgba(127, 90, 240, 0.2)',
    borderTopColor: 'var(--primary)',
    borderRadius: '50%',
    animation: 'spin 1s linear infinite',
  },
  segmentsCard: {
    padding: '30px',
  },
  sectionTitle: {
    fontSize: '20px',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
  },
  sectionSubtitle: {
    fontSize: '14px',
    color: 'var(--text-muted)',
    marginTop: '4px',
    marginBottom: '20px',
  },
  segmentStatsContainer: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '20px',
  },
  segmentStatBox: {
    padding: '20px',
    textAlign: 'center',
  },
  segmentStatName: {
    fontSize: '13px',
    fontWeight: 600,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
  },
  segmentStatCount: {
    fontSize: '32px',
    fontWeight: 800,
    color: 'var(--primary)',
    marginTop: '8px',
    textShadow: '0 0 12px var(--primary-glow)',
  },
  segmentStatLabel: {
    fontSize: '12px',
    color: 'var(--text-muted)',
  },
  tableCard: {
    padding: '30px',
  },
  tableHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px',
    flexWrap: 'wrap',
    gap: '16px',
  },
  filterRow: {
    display: 'flex',
    gap: '12px',
    alignItems: 'center',
  },
  searchContainer: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  searchIcon: {
    position: 'absolute',
    left: '12px',
    color: 'var(--text-muted)',
  },
  searchInput: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(255, 255, 255, 0.1)',
    borderRadius: '8px',
    padding: '10px 16px 10px 36px',
    color: 'var(--text-main)',
    outline: 'none',
    fontSize: '14px',
    width: '240px',
  },
  filterSelect: {
    padding: '10px 16px',
    fontSize: '14px',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  tableContainer: {
    overflowX: 'auto',
  },
  guestName: {
    fontWeight: 600,
    color: '#ffffff',
  },
  guestEmail: {
    fontSize: '13px',
    color: 'var(--text-muted)',
    marginTop: '2px',
  },
  vipBadge: {
    background: 'rgba(255, 84, 112, 0.2)',
    borderColor: 'var(--danger)',
    boxShadow: '0 0 10px rgba(255, 84, 112, 0.25)',
  },
  pkgList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
  },
  pkgBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    fontSize: '13px',
    color: 'var(--secondary)',
    fontWeight: 500,
  },
  channelSpan: {
    display: 'flex',
    alignItems: 'center',
    fontSize: '13px',
    color: 'var(--text-muted)',
  }
};
