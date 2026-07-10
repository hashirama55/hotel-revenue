'use client';

import { useEffect, useState } from 'react';
import { fetchFromAPI } from '@/lib/api';
import { ShieldCheck, ShieldAlert, Play, DollarSign, Activity, AlertTriangle, Cpu } from 'lucide-react';

export default function FraudPage() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalTransactions: 0,
    fraudTransactions: 0,
    totalRevenue: 0.0,
    blockedRevenue: 0.0
  });
  const [loading, setLoading] = useState(true);

  // Manual Scan States
  const [scanAmount, setScanAmount] = useState(1200);
  const [scanLeadTime, setScanLeadTime] = useState(1);
  const [scanGuestsCount, setScanGuestsCount] = useState(2);
  const [scanSegment, setScanSegment] = useState('Leisure');
  const [scanCard, setScanCard] = useState('card_fraud_999');
  const [scanDevice, setScanDevice] = useState('device_fraud_999');
  const [scanIp, setScanIp] = useState('192.168.1.100'); // Fake IP prefix triggering anomaly
  const [scanResult, setScanResult] = useState<any>(null);
  const [scanLoading, setScanLoading] = useState(false);

  const loadFraudData = async () => {
    try {
      const data = await fetchFromAPI('/fraud/transactions');
      setTransactions(data.recent_transactions);
      setStats({
        totalTransactions: data.stats.total_transactions,
        fraudTransactions: data.stats.fraud_transactions,
        totalRevenue: data.stats.total_revenue,
        blockedRevenue: data.stats.blocked_fraud_revenue
      });
    } catch (err) {
      console.error('Failed to load fraud feed:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFraudData();
  }, []);

  const handleScan = async () => {
    setScanLoading(true);
    try {
      const response = await fetchFromAPI('/fraud/assess', {
        method: 'POST',
        body: JSON.stringify({
          amount: scanAmount,
          lead_time: scanLeadTime,
          guests_count: scanGuestsCount,
          guest_segment: scanSegment,
          card_hash: scanCard,
          device_id: scanDevice,
          ip_address: scanIp
        })
      });
      setScanResult(response);
      // Reload main feed to show new scanned item
      await loadFraudData();
    } catch (err) {
      console.error('Failed to scan manual transaction:', err);
    } finally {
      setScanLoading(false);
    }
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div style={styles.loader}></div>
        <p>Initializing Real-time Fraud Feed...</p>
      </div>
    );
  }

  return (
    <div className="animate-fade-in" style={styles.container}>
      {/* Stats Cards */}
      <div style={styles.kpiRow}>
        <div className="glass-panel" style={styles.kpiCard}>
          <div style={styles.kpiIconBox}>
            <Activity size={24} style={{ color: 'var(--primary)' }} />
          </div>
          <div>
            <p style={styles.kpiLabel}>Total Scanned Transactions</p>
            <p style={styles.kpiValue}>{stats.totalTransactions}</p>
          </div>
        </div>

        <div className="glass-panel" style={{ ...styles.kpiCard, borderColor: stats.fraudTransactions > 0 ? 'var(--danger)' : 'var(--card-border)' }}>
          <div style={{ ...styles.kpiIconBox, backgroundColor: 'rgba(255, 84, 112, 0.15)' }}>
            <ShieldAlert size={24} style={{ color: 'var(--danger)' }} />
          </div>
          <div>
            <p style={styles.kpiLabel}>Flagged Anomaly Warnings</p>
            <p style={styles.kpiValue}>{stats.fraudTransactions}</p>
          </div>
        </div>

        <div className="glass-panel" style={{ ...styles.kpiCard, borderColor: 'var(--success)' }}>
          <div style={{ ...styles.kpiIconBox, backgroundColor: 'rgba(44, 182, 125, 0.15)' }}>
            <DollarSign size={24} style={{ color: 'var(--success)' }} />
          </div>
          <div>
            <p style={styles.kpiLabel}>Blocked Revenue Saved</p>
            <p style={{ ...styles.kpiValue, color: 'var(--success)' }}>
              ${stats.blockedRevenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
            </p>
          </div>
        </div>
      </div>

      <div style={styles.splitGrid}>
        {/* Real-time Anomaly Feed */}
        <div className="glass-panel" style={{ ...styles.feedCard, gridColumn: 'span 2' }}>
          <div style={styles.feedHeader}>
            <h3 style={styles.cardTitle}>
              <Cpu size={20} style={{ color: 'var(--primary)', marginRight: '8px' }} />
              Real-time Transaction Audit Feed
            </h3>
            <span style={styles.pulseDot}></span>
            <span style={styles.pulseLabel}>Live Scanner Active</span>
          </div>

          <div style={styles.tableContainer}>
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>IP / Device</th>
                  <th>Card Identifier</th>
                  <th>Amount</th>
                  <th>Risk Score</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => {
                  const isHighRisk = tx.fraud_score >= 0.7;
                  return (
                    <tr key={tx.id} style={isHighRisk ? styles.highRiskRow : {}}>
                      <td>{new Date(tx.timestamp).toLocaleString()}</td>
                      <td>
                        <div>
                          <p style={{ fontWeight: 600 }}>{tx.ip_address}</p>
                          <p style={{ fontSize: '12px', color: 'var(--text-muted)' }}>{tx.device_id}</p>
                        </div>
                      </td>
                      <td>{tx.card_hash}</td>
                      <td style={{ fontWeight: 700 }}>${tx.amount.toFixed(2)}</td>
                      <td>
                        <span style={{
                          fontWeight: 700,
                          color: isHighRisk ? 'var(--danger)' : tx.fraud_score >= 0.4 ? 'var(--warning)' : 'var(--success)'
                        }}>
                          {(tx.fraud_score * 100).toFixed(0)}%
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${tx.is_fraud ? 'badge-danger' : 'badge-success'}`}>
                          {tx.is_fraud ? 'Blocked' : 'Approved'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Transaction Security Simulator */}
        <div className="glass-panel" style={styles.feedCard}>
          <h3 style={styles.cardTitle}>
            <AlertTriangle size={20} style={{ color: 'var(--warning)', marginRight: '8px' }} />
            Security Assessment Sandbox
          </h3>
          <p style={styles.cardSubtitle}>Submit simulated transactions to audit risk scores and email alerts triggering logic</p>
          
          <div style={styles.form}>
            <div className="form-group">
              <label className="form-label">Transaction Amount ($)</label>
              <input 
                type="number" 
                className="form-input"
                value={scanAmount}
                onChange={(e) => setScanAmount(parseFloat(e.target.value))}
              />
            </div>

            <div style={styles.formRow}>
              <div className="form-group" style={{ flexGrow: 1 }}>
                <label className="form-label">Lead Time (days)</label>
                <input 
                  type="number" 
                  className="form-input"
                  value={scanLeadTime}
                  onChange={(e) => setScanLeadTime(parseInt(e.target.value))}
                />
              </div>

              <div className="form-group" style={{ flexGrow: 1 }}>
                <label className="form-label">Guests Count</label>
                <input 
                  type="number" 
                  className="form-input"
                  value={scanGuestsCount}
                  onChange={(e) => setScanGuestsCount(parseInt(e.target.value))}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Guest Segment</label>
              <select 
                className="form-select"
                value={scanSegment}
                onChange={(e) => setScanSegment(e.target.value)}
              >
                <option value="Leisure">Leisure</option>
                <option value="Corporate">Corporate</option>
                <option value="Group">Group</option>
                <option value="VIP">VIP</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Card Hash</label>
              <input 
                type="text" 
                className="form-input"
                value={scanCard}
                onChange={(e) => setScanCard(e.target.value)}
              />
            </div>

            <div style={styles.formRow}>
              <div className="form-group" style={{ flexGrow: 1 }}>
                <label className="form-label">Device ID</label>
                <input 
                  type="text" 
                  className="form-input"
                  value={scanDevice}
                  onChange={(e) => setScanDevice(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ flexGrow: 1 }}>
                <label className="form-label">IP Address</label>
                <input 
                  type="text" 
                  className="form-input"
                  value={scanIp}
                  onChange={(e) => setScanIp(e.target.value)}
                />
              </div>
            </div>

            <button 
              className="btn btn-primary" 
              onClick={handleScan}
              disabled={scanLoading}
              style={{ marginTop: '10px' }}
            >
              <Cpu size={18} />
              {scanLoading ? 'Scanning...' : 'Run Security Evaluation'}
            </button>
          </div>

          {/* Result Block */}
          {scanResult && (
            <div className="glass-panel" style={{
              ...styles.scanResultBox,
              borderColor: scanResult.risk_score >= 0.7 ? 'var(--danger)' : 'var(--success)',
              backgroundColor: scanResult.risk_score >= 0.7 ? 'rgba(255, 84, 112, 0.05)' : 'rgba(44, 182, 125, 0.05)',
            }}>
              <div style={styles.scanResultHeader}>
                <h4 style={{ fontWeight: 700 }}>Security Scan Report</h4>
                {scanResult.risk_score >= 0.7 ? 
                  <ShieldAlert size={20} style={{ color: 'var(--danger)' }} /> : 
                  <ShieldCheck size={20} style={{ color: 'var(--success)' }} />
                }
              </div>

              <div style={styles.scanDetailRow}>
                <span>Risk Assessment:</span>
                <span style={{
                  fontWeight: 700,
                  color: scanResult.risk_score >= 0.7 ? 'var(--danger)' : 'var(--success)'
                }}>
                  {scanResult.risk_score >= 0.7 ? 'HIGH RISK (BLOCKED)' : 'SECURE (APPROVED)'}
                </span>
              </div>

              <div style={styles.scanDetailRow}>
                <span>Computed Score:</span>
                <span style={{ fontWeight: 600 }}>{(scanResult.risk_score * 100).toFixed(0)}%</span>
              </div>

              <div style={styles.reasonsList}>
                <p style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '4px' }}>Flags Triggered:</p>
                {scanResult.reasons.map((r: string, idx: number) => (
                  <p key={idx} style={styles.reasonItem}>• {r}</p>
                ))}
              </div>
            </div>
          )}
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
  kpiRow: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '24px',
  },
  kpiCard: {
    padding: '24px',
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
  },
  kpiIconBox: {
    width: '50px',
    height: '50px',
    borderRadius: '12px',
    backgroundColor: 'rgba(127, 90, 240, 0.15)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiLabel: {
    fontSize: '13px',
    color: 'var(--text-muted)',
    fontWeight: 500,
  },
  kpiValue: {
    fontSize: '22px',
    fontWeight: 700,
    color: '#ffffff',
    marginTop: '4px',
  },
  splitGrid: {
    display: 'grid',
    gridTemplateColumns: '2fr 1fr',
    gap: '24px',
  },
  feedCard: {
    padding: '30px',
  },
  feedHeader: {
    display: 'flex',
    alignItems: 'center',
    marginBottom: '20px',
  },
  cardTitle: {
    fontSize: '18px',
    fontWeight: 700,
    display: 'flex',
    alignItems: 'center',
  },
  cardSubtitle: {
    fontSize: '13px',
    color: 'var(--text-muted)',
    marginTop: '4px',
    marginBottom: '20px',
  },
  pulseDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: 'var(--danger)',
    boxShadow: '0 0 8px var(--danger)',
    marginLeft: 'auto',
    animation: 'pulse-soft 1.5s infinite ease-in-out',
  },
  pulseLabel: {
    fontSize: '12px',
    color: 'var(--danger)',
    fontWeight: 600,
    marginLeft: '8px',
  },
  tableContainer: {
    overflowY: 'auto',
    maxHeight: '520px',
  },
  highRiskRow: {
    backgroundColor: 'rgba(255, 84, 112, 0.05)',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  formRow: {
    display: 'flex',
    gap: '16px',
  },
  scanResultBox: {
    marginTop: '20px',
    padding: '16px',
    borderRadius: '12px',
    border: '1px solid',
  },
  scanResultHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '12px',
    borderBottom: '1px solid rgba(255,255,255,0.05)',
    paddingBottom: '8px',
  },
  scanDetailRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '14px',
    marginBottom: '8px',
  },
  reasonsList: {
    marginTop: '12px',
    paddingTop: '12px',
    borderTop: '1px dashed rgba(255,255,255,0.08)',
  },
  reasonItem: {
    fontSize: '13px',
    color: 'rgba(255,255,255,0.8)',
    marginTop: '4px',
  }
};
