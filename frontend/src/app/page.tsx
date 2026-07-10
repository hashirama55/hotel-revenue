'use client';

import { useEffect, useState } from 'react';
import { 
  DollarSign, 
  Percent, 
  TrendingUp, 
  ShieldAlert, 
  Users, 
  ArrowRight,
  TrendingDown
} from 'lucide-react';
import Link from 'next/link';
import KpiCard from '@/components/KpiCard';
import { fetchFromAPI } from '@/lib/api';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts';

export default function OverviewPage() {
  const [stats, setStats] = useState<any>(null);
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const [segmentStats, setSegmentStats] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [dashboardData, txData, segments] = await Promise.all([
          fetchFromAPI('/dashboard/stats'),
          fetchFromAPI('/fraud/transactions'),
          fetchFromAPI('/marketing/segments')
        ]);
        setStats(dashboardData);
        setRecentTransactions(txData.recent_transactions.slice(0, 5));
        setSegmentStats(segments);
      } catch (err) {
        console.error('Failed to load dashboard data:', err);
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  if (loading || !stats) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loader}></div>
        <p>Loading RevNet.AI Engine...</p>
      </div>
    );
  }

  const revenueChartData = stats.revenue_chart_data;

  return (
    <div className="animate-fade-in" style={styles.container}>
      <div style={styles.kpiGrid}>
        <KpiCard 
          title="Total Revenue" 
          value={`$${stats.total_revenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          change={stats.revenue_change >= 0 ? `+${stats.revenue_change.toFixed(1)}%` : `${stats.revenue_change.toFixed(1)}%`}
          isPositive={stats.revenue_change >= 0}
          icon={DollarSign}
          color="success"
        />
        <KpiCard 
          title="Occupancy Rate" 
          value={`${stats.occupancy_rate.toFixed(1)}%`}
          change={stats.occupancy_change >= 0 ? `+${stats.occupancy_change.toFixed(1)}%` : `${stats.occupancy_change.toFixed(1)}%`}
          isPositive={stats.occupancy_change >= 0}
          icon={Percent}
          color="primary"
        />
        <KpiCard 
          title="Active Fraud Alerts" 
          value={stats.active_alerts}
          change={`$${stats.blocked_revenue.toLocaleString()} Saved`}
          isPositive={true}
          icon={ShieldAlert}
          color={stats.active_alerts > 0 ? "danger" : "success"}
        />
        <KpiCard 
          title="Total Guests Tracked" 
          value={stats.total_guests}
          change={stats.guests_change >= 0 ? `+${stats.guests_change.toFixed(1)}%` : `${stats.guests_change.toFixed(1)}%`}
          isPositive={stats.guests_change >= 0}
          icon={Users}
          color="secondary"
        />
      </div>

      <div style={styles.chartsGrid}>
        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <h3 style={styles.chartTitle}>Revenue Performance</h3>
            <span style={styles.badge}>Live Analytics</span>
          </div>
          <div style={styles.chartContainer}>
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f1426', borderColor: 'var(--card-border)', borderRadius: '12px' }}
                  labelStyle={{ color: '#ffffff', fontWeight: 600 }}
                />
                <Area type="monotone" dataKey="revenue" stroke="var(--primary)" strokeWidth={2} fillOpacity={1} fill="url(#colorRev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel" style={styles.chartCard}>
          <div style={styles.chartHeader}>
            <h3 style={styles.chartTitle}>Guest Segmentation</h3>
            <span style={styles.badge}>RFM Clusters</span>
          </div>
          <div style={styles.chartContainer}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={Object.entries(segmentStats).map(([key, val]) => ({ name: key.split(' ')[0], count: val }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.05)" />
                <XAxis dataKey="name" stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                <YAxis stroke="var(--text-muted)" fontSize={12} tickLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f1426', borderColor: 'var(--card-border)', borderRadius: '12px' }}
                />
                <Bar dataKey="count" fill="var(--secondary)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div style={styles.bottomGrid}>
        {/* Fraud Monitoring Feed */}
        <div className="glass-panel" style={styles.feedCard}>
          <div style={styles.feedHeader}>
            <h3 style={styles.feedTitle}>Real-time Security Anomalies</h3>
            <Link href="/fraud" style={styles.feedLink}>
              View Feed <ArrowRight size={16} />
            </Link>
          </div>
          <div style={styles.feedList}>
            {recentTransactions.map((tx) => (
              <div key={tx.id} style={styles.feedItem}>
                <div style={{
                  ...styles.statusDot,
                  backgroundColor: tx.is_fraud ? 'var(--danger)' : 'var(--success)',
                  boxShadow: tx.is_fraud ? '0 0 8px var(--danger)' : '0 0 8px var(--success)',
                }} />
                <div style={styles.feedDetails}>
                  <p style={styles.feedItemTitle}>Transaction #{tx.id}</p>
                  <p style={styles.feedItemSub}>{tx.ip_address} • {new Date(tx.timestamp).toLocaleTimeString()}</p>
                </div>
                <div style={styles.feedAmount}>
                  <p style={styles.amountText}>${tx.amount.toFixed(2)}</p>
                  <span className={`badge ${tx.is_fraud ? 'badge-danger' : 'badge-success'}`}>
                    {tx.is_fraud ? 'Fraud' : 'Clear'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Dynamic Marketing recommendations summary */}
        <div className="glass-panel" style={styles.feedCard}>
          <div style={styles.feedHeader}>
            <h3 style={styles.feedTitle}>Personalization Campaigns</h3>
            <Link href="/marketing" style={styles.feedLink}>
              View Campaigns <ArrowRight size={16} />
            </Link>
          </div>
          <div style={styles.campaignContent}>
            <div style={styles.mktWidget}>
              <div style={styles.mktValueContainer}>
                <p style={styles.mktBigNumber}>{stats.offer_acceptance_rate.toFixed(1)}%</p>
                <p style={styles.mktSub}>Offer Acceptance Rate</p>
              </div>
              <div style={styles.mktFeatures}>
                <div style={styles.mktFeatureRow}>
                  <span style={styles.mktBullet}>✦</span>
                  <p>Collaborative filtering packages customized</p>
                </div>
                <div style={styles.mktFeatureRow}>
                  <span style={styles.mktBullet}>✦</span>
                  <p>Loyal & VIP segments contribution maximized</p>
                </div>
                <div style={styles.mktFeatureRow}>
                  <span style={styles.mktBullet}>✦</span>
                  <p>Automated RFM triggers active</p>
                </div>
              </div>
            </div>
          </div>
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
  kpiGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: '24px',
  },
  chartsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))',
    gap: '24px',
  },
  chartCard: {
    padding: '24px',
    height: '350px',
    display: 'flex',
    flexDirection: 'column',
  },
  chartHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  chartTitle: {
    fontSize: '18px',
    fontWeight: 600,
  },
  badge: {
    fontSize: '12px',
    fontWeight: 600,
    color: 'var(--secondary)',
    backgroundColor: 'var(--secondary-glow)',
    padding: '4px 8px',
    borderRadius: '8px',
  },
  chartContainer: {
    flexGrow: 1,
    height: '80%',
  },
  bottomGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
    gap: '24px',
  },
  feedCard: {
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
  },
  feedHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '20px',
  },
  feedTitle: {
    fontSize: '18px',
    fontWeight: 600,
  },
  feedLink: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    color: 'var(--primary)',
    fontWeight: 600,
    fontSize: '14px',
  },
  feedList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  feedItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    border: '1px solid rgba(255, 255, 255, 0.04)',
    borderRadius: '12px',
  },
  statusDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
  },
  feedDetails: {
    flexGrow: 1,
  },
  feedItemTitle: {
    fontSize: '14px',
    fontWeight: 600,
  },
  feedItemSub: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    marginTop: '2px',
  },
  feedAmount: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '4px',
  },
  amountText: {
    fontSize: '14px',
    fontWeight: 700,
    color: '#ffffff',
  },
  campaignContent: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    flexGrow: 1,
  },
  mktWidget: {
    display: 'flex',
    gap: '30px',
    width: '100%',
    padding: '16px',
    backgroundColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: '12px',
    alignItems: 'center',
  },
  mktValueContainer: {
    textAlign: 'center',
  },
  mktBigNumber: {
    fontSize: '48px',
    fontWeight: 800,
    color: 'var(--secondary)',
    textShadow: '0 0 16px var(--secondary-glow)',
  },
  mktSub: {
    fontSize: '12px',
    color: 'var(--text-muted)',
  },
  mktFeatures: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  mktFeatureRow: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    fontSize: '14px',
  },
  mktBullet: {
    color: 'var(--primary)',
    fontWeight: 'bold',
  }
};
