'use client';

import { useEffect, useState } from 'react';
import { fetchFromAPI } from '@/lib/api';
import { Check, Info, Shield, Users, DollarSign, Activity } from 'lucide-react';

export default function ResourcesPage() {
  const [occupancyRate, setOccupancyRate] = useState<number>(0.75);
  const [optimizationResult, setOptimizationResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const runOptimization = async (rate: number) => {
    setLoading(true);
    try {
      const data = await fetchFromAPI('/resources/optimize', {
        method: 'POST',
        body: JSON.stringify({ occupancy_rate: rate }),
      });
      setOptimizationResult(data);
    } catch (err) {
      console.error('Failed to run scheduling optimization:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    runOptimization(occupancyRate);
  }, []);

  const handleSliderChange = (val: number) => {
    setOccupancyRate(val);
    runOptimization(val);
  };

  return (
    <div className="animate-fade-in" style={styles.container}>
      {/* Simulation Configuration */}
      <div className="glass-panel" style={styles.configCard}>
        <div style={styles.sliderSection}>
          <div style={styles.sliderHeader}>
            <h3 style={styles.configTitle}>Simulate Hotel Demand</h3>
            <span style={styles.occupancyVal}>{(occupancyRate * 100).toFixed(0)}% Occupancy</span>
          </div>
          <p style={styles.sliderSubtitle}>Drag the occupancy rate to see how the PuLP Linear Programming solver adjusts staffing hours and costs dynamically</p>
          <input 
            type="range"
            min="0.1"
            max="0.95"
            step="0.05"
            value={occupancyRate}
            onChange={(e) => handleSliderChange(parseFloat(e.target.value))}
            style={styles.slider}
          />
        </div>
      </div>

      {/* Savings and Cost KPIs */}
      {optimizationResult && (
        <div style={styles.kpiRow}>
          <div className="glass-panel" style={{ ...styles.kpiCard, borderColor: 'var(--success)' }}>
            <div style={styles.kpiIconBox}>
              <DollarSign size={24} style={{ color: 'var(--success)' }} />
            </div>
            <div>
              <p style={styles.kpiLabel}>Total Optimized Labor Cost</p>
              <p style={styles.kpiValue}>${optimizationResult.optimized_cost.toFixed(2)}</p>
            </div>
          </div>

          <div className="glass-panel" style={styles.kpiCard}>
            <div style={styles.kpiIconBox}>
              <Activity size={24} style={{ color: 'var(--text-muted)' }} />
            </div>
            <div>
              <p style={styles.kpiLabel}>Baseline Labor Cost</p>
              <p style={styles.kpiValue}>${optimizationResult.baseline_cost.toFixed(2)}</p>
            </div>
          </div>

          <div className="glass-panel" style={{ ...styles.kpiCard, borderColor: 'var(--primary)' }}>
            <div style={{ ...styles.kpiIconBox, backgroundColor: 'rgba(127, 90, 240, 0.15)' }}>
              <Check size={24} style={{ color: 'var(--primary)' }} />
            </div>
            <div>
              <p style={styles.kpiLabel}>Net Efficiency Savings</p>
              <p style={{ ...styles.kpiValue, color: 'var(--success)' }}>
                ${optimizationResult.savings.toFixed(2)} ({optimizationResult.savings_percentage}%)
              </p>
            </div>
          </div>
        </div>
      )}

      {/* headcounts and shift breakdowns */}
      {optimizationResult && (
        <div style={styles.detailsGrid}>
          {/* Headcount Breakdown */}
          <div className="glass-panel" style={styles.detailCard}>
            <h3 style={styles.cardTitle}>Staffing Headcount Requirements</h3>
            <p style={styles.cardSubtitle}>Optimized staff count scheduled (8-hour shift equivalent units)</p>
            
            <div style={styles.headcountList}>
              {Object.entries(optimizationResult.headcount).map(([role, count]: any) => (
                <div key={role} style={styles.headcountItem}>
                  <div style={styles.headcountHeader}>
                    <span style={styles.roleName}>{role}</span>
                    <span style={styles.roleCount}>{count} Headcount</span>
                  </div>
                  <div style={styles.barContainer}>
                    <div style={{
                      ...styles.barFill,
                      width: `${Math.min(100, (count / 5.0) * 100)}%`,
                      backgroundColor: role === 'Housekeeping' ? 'var(--secondary)' : 'var(--primary)'
                    }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Shift Details */}
          <div className="glass-panel" style={styles.detailCard}>
            <h3 style={styles.cardTitle}>Shift Allocation & Hours Scheduled</h3>
            <p style={styles.cardSubtitle}>Exact hours allocated to departments based on linear optimization constraints</p>
            
            <table className="custom-table" style={{ marginTop: '15px' }}>
              <thead>
                <tr>
                  <th>Department / Role</th>
                  <th>Hours Worked</th>
                  <th>Hourly Rate</th>
                  <th>Shift Total Cost</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(optimizationResult.optimized_hours).map(([role, hours]: any) => {
                  const rate = optimizationResult.hourly_rates?.[role] || 15.0;
                  return (
                    <tr key={role}>
                      <td style={{ fontWeight: 600 }}>{role}</td>
                      <td>{hours.toFixed(1)} hrs</td>
                      <td>${rate.toFixed(2)}/hr</td>
                      <td style={{ color: '#ffffff', fontWeight: 600 }}>
                        ${(hours * rate).toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: '30px',
  },
  configCard: {
    padding: '30px',
  },
  sliderSection: {
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  sliderHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  configTitle: {
    fontSize: '20px',
    fontWeight: 700,
  },
  occupancyVal: {
    fontSize: '18px',
    fontWeight: 700,
    color: 'var(--secondary)',
  },
  sliderSubtitle: {
    fontSize: '14px',
    color: 'var(--text-muted)',
  },
  slider: {
    width: '100%',
    height: '6px',
    accentColor: 'var(--primary)',
    cursor: 'pointer',
    marginTop: '10px',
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
    backgroundColor: 'rgba(44, 182, 125, 0.15)',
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
  detailsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))',
    gap: '24px',
  },
  detailCard: {
    padding: '30px',
  },
  cardTitle: {
    fontSize: '18px',
    fontWeight: 700,
  },
  cardSubtitle: {
    fontSize: '13px',
    color: 'var(--text-muted)',
    marginTop: '4px',
    marginBottom: '20px',
  },
  headcountList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
  },
  headcountItem: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  headcountHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '14px',
  },
  roleName: {
    fontWeight: 600,
  },
  roleCount: {
    color: 'var(--text-muted)',
  },
  barContainer: {
    height: '8px',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: '4px',
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: '4px',
    transition: 'width 0.3s ease',
  }
};
