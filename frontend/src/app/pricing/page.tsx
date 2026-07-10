'use client';

import { useEffect, useState } from 'react';
import { Play, Pause, RefreshCw, Calculator, HelpCircle } from 'lucide-react';
import { getWebSocketURL, fetchFromAPI } from '@/lib/api';

const ROOM_TYPES = ["Standard", "Deluxe", "Suite", "Penthouse"];

export default function PricingPage() {
  // Real-time WebSocket connection state
  const [wsData, setWsData] = useState<any[]>([]);
  const [isLive, setIsLive] = useState(true);
  const [socket, setSocket] = useState<WebSocket | null>(null);

  // Manual Calculator States
  const [calcRoom, setCalcRoom] = useState('Standard');
  const [calcOccupancy, setCalcOccupancy] = useState(0.6);
  const [calcCompetitor, setCalcCompetitor] = useState<string | number>('110.0');
  const [calcWeekend, setCalcWeekend] = useState(false);
  const [calcSeason, setCalcSeason] = useState('Mid');
  const [calcResult, setCalcResult] = useState<any>(null);
  const [calcLoading, setCalcLoading] = useState(false);

  // Connect to live pricing simulation via WebSocket
  useEffect(() => {
    if (!isLive) {
      if (socket) socket.close();
      return;
    }

    const wsUrl = getWebSocketURL('/pricing/live-stream');
    const ws = new WebSocket(wsUrl);

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setWsData(data);
      } catch (err) {
        console.error('Failed to parse pricing websocket frame:', err);
      }
    };

    ws.onerror = (err) => {
      console.error('WebSocket pricing connection error:', err);
    };

    ws.onclose = () => {
      console.log('WebSocket pricing connection closed');
    };

    setSocket(ws);

    return () => {
      ws.close();
    };
  }, [isLive]);

  // Run manual pricing calculation
  const handleCalculate = async () => {
    setCalcLoading(true);
    try {
      const response = await fetchFromAPI('/pricing/recommend', {
        method: 'POST',
        body: JSON.stringify({
          room_type: calcRoom,
          occupancy_rate: calcOccupancy,
          competitor_price: calcCompetitor === '' ? 0.0 : Number(calcCompetitor),
          is_weekend: calcWeekend,
          season: calcSeason
        })
      });
      setCalcResult(response);
    } catch (err) {
      console.error('Failed to calculate manual pricing:', err);
    } finally {
      setCalcLoading(false);
    }
  };

  // Run initial calculator run
  useEffect(() => {
    handleCalculate();
  }, []);

  const getOccupancyColor = (rate: number) => {
    if (rate >= 0.8) return 'var(--danger)'; // high occupancy (can raise prices)
    if (rate >= 0.5) return 'var(--success)';
    return 'var(--warning)'; // low occupancy (needs discount)
  };

  return (
    <div className="animate-fade-in" style={styles.container}>
      {/* Real-time Streaming Panel */}
      <div className="glass-panel" style={styles.sectionCard}>
        <div style={styles.sectionHeader}>
          <div>
            <h3 style={styles.sectionTitle}>Real-Time Optimization Engine</h3>
            <p style={styles.sectionSubtitle}>Streaming live simulated booking activity and automated pricing decisions</p>
          </div>
          <button 
            onClick={() => setIsLive(!isLive)} 
            style={{
              ...styles.liveBtn,
              backgroundColor: isLive ? 'rgba(239, 68, 68, 0.15)' : 'rgba(127, 90, 240, 0.15)',
              color: isLive ? 'var(--danger)' : 'var(--primary)',
              borderColor: isLive ? 'var(--danger)' : 'var(--primary)',
            }}
          >
            {isLive ? <Pause size={16} /> : <Play size={16} />}
            {isLive ? 'Pause Stream' : 'Go Live'}
          </button>
        </div>

        <div style={styles.roomGrid}>
          {wsData.length > 0 ? (
            wsData.map((room) => (
              <div key={room.room_type} className="glass-panel" style={styles.roomCard}>
                <div style={styles.roomHeader}>
                  <h4 style={styles.roomName}>{room.room_type} Room</h4>
                  <span style={{
                    ...styles.liveDot,
                    backgroundColor: isLive ? 'var(--secondary)' : 'var(--text-muted)',
                  }} />
                </div>

                <div style={styles.metricRow}>
                  <span style={styles.metricLabel}>Base Rate:</span>
                  <span style={styles.metricValue}>${room.base_price}</span>
                </div>

                <div style={styles.metricRow}>
                  <span style={styles.metricLabel}>Simulated Occupancy:</span>
                  <span style={{ ...styles.metricValue, color: getOccupancyColor(room.occupancy_rate) }}>
                    {(room.occupancy_rate * 100).toFixed(0)}%
                  </span>
                </div>
                
                {/* Progress bar */}
                <div style={styles.progressBarBg}>
                  <div style={{
                    ...styles.progressBarFill,
                    width: `${room.occupancy_rate * 100}%`,
                    backgroundColor: getOccupancyColor(room.occupancy_rate)
                  }} />
                </div>

                <div style={styles.metricRow}>
                  <span style={styles.metricLabel}>Competitor Price:</span>
                  <span style={styles.metricValue}>${room.competitor_price}</span>
                </div>

                <div style={styles.recommendationContainer}>
                  <p style={styles.recommendationLabel}>Optimal Price Recommendation</p>
                  <p style={styles.recommendationPrice}>${room.recommended_price}</p>
                </div>
              </div>
            ))
          ) : (
            <div style={styles.noDataContainer}>
              <RefreshCw size={24} style={styles.spin} />
              <p>Waiting for dynamic pricing stream data...</p>
            </div>
          )}
        </div>
      </div>

      {/* Manual Pricing Simulator */}
      <div className="glass-panel" style={styles.sectionCard}>
        <div style={styles.sectionHeader}>
          <div>
            <h3 style={styles.sectionTitle}>Dynamic Pricing Simulator</h3>
            <p style={styles.sectionSubtitle}>Manually simulate booking environment parameters to query the ML model</p>
          </div>
        </div>

        <div style={styles.simContainer}>
          <div style={styles.simForm}>
            <div className="form-group">
              <label className="form-label">Room Type</label>
              <select 
                className="form-select" 
                value={calcRoom} 
                onChange={(e) => setCalcRoom(e.target.value)}
              >
                {ROOM_TYPES.map(rt => (
                  <option key={rt} value={rt}>{rt}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">Occupancy Rate: {(calcOccupancy * 100).toFixed(0)}%</label>
              <input 
                type="range" 
                min="0.0" 
                max="1.0" 
                step="0.05"
                value={calcOccupancy}
                onChange={(e) => setCalcOccupancy(parseFloat(e.target.value))}
                style={styles.slider}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Competitor Price ($)</label>
              <input 
                type="number" 
                className="form-input" 
                value={calcCompetitor}
                onChange={(e) => setCalcCompetitor(e.target.value)}
              />
            </div>

            <div style={styles.formRow}>
              <div className="form-group" style={{ flexGrow: 1 }}>
                <label className="form-label">Season</label>
                <select 
                  className="form-select" 
                  value={calcSeason} 
                  onChange={(e) => setCalcSeason(e.target.value)}
                >
                  <option value="Low">Low Season</option>
                  <option value="Mid">Mid Season</option>
                  <option value="Peak">Peak Season</option>
                </select>
              </div>

              <div className="form-group" style={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}>
                <label className="form-label" style={{ marginBottom: '12px' }}>Is Weekend</label>
                <input 
                  type="checkbox" 
                  checked={calcWeekend}
                  onChange={(e) => setCalcWeekend(e.target.checked)}
                  style={styles.checkbox}
                />
              </div>
            </div>

            <button 
              className="btn btn-primary" 
              onClick={handleCalculate}
              disabled={calcLoading}
              style={{ marginTop: '10px' }}
            >
              <Calculator size={18} />
              {calcLoading ? 'Evaluating...' : 'Query ML Model'}
            </button>
          </div>

          {/* Result Panel */}
          <div style={styles.simResult}>
            {calcResult ? (
              <div className="glass-panel" style={styles.resultCard}>
                <h4 style={styles.resultTitle}>ML Output Analytics</h4>
                
                <div style={styles.resultPriceBox}>
                  <p style={styles.resultPriceLabel}>Recommended Price</p>
                  <p style={styles.resultPriceValue}>${calcResult.recommended_price}</p>
                </div>

                <div style={styles.resultDetails}>
                  <div style={styles.resultDetailRow}>
                    <span>Base Price:</span>
                    <span>${calcResult.base_price}</span>
                  </div>
                  <div style={styles.resultDetailRow}>
                    <span>Dynamic Premium:</span>
                    <span style={{ color: calcResult.recommended_price >= calcResult.base_price ? 'var(--success)' : 'var(--danger)' }}>
                      {calcResult.recommended_price >= calcResult.base_price ? '+' : ''}
                      {(calcResult.recommended_price - calcResult.base_price).toFixed(2)}
                    </span>
                  </div>
                  <div style={styles.resultDetailRow}>
                    <span>Price Shift (%):</span>
                    <span style={{ fontWeight: 600 }}>
                      {(((calcResult.recommended_price - calcResult.base_price) / calcResult.base_price) * 100).toFixed(1)}%
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div style={styles.noCalcContainer}>
                <HelpCircle size={32} style={{ color: 'var(--text-muted)' }} />
                <p>Run simulation parameters to get model outputs</p>
              </div>
            )}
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
  sectionCard: {
    padding: '30px',
  },
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '24px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    paddingBottom: '16px',
  },
  sectionTitle: {
    fontSize: '20px',
    fontWeight: 700,
  },
  sectionSubtitle: {
    fontSize: '14px',
    color: 'var(--text-muted)',
    marginTop: '4px',
  },
  liveBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 16px',
    borderRadius: '8px',
    border: '1px solid',
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s',
  },
  roomGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
    gap: '20px',
  },
  roomCard: {
    padding: '20px',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  roomHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
  },
  roomName: {
    fontSize: '16px',
    fontWeight: 700,
  },
  liveDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    boxShadow: '0 0 6px rgba(0, 235, 199, 0.5)',
  },
  metricRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '14px',
  },
  metricLabel: {
    color: 'var(--text-muted)',
  },
  metricValue: {
    fontWeight: 600,
    color: '#ffffff',
  },
  progressBarBg: {
    height: '6px',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: '3px',
    overflow: 'hidden',
    margin: '4px 0',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: '3px',
    transition: 'all 0.3s ease',
  },
  recommendationContainer: {
    marginTop: '12px',
    paddingTop: '12px',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
    textAlign: 'center',
  },
  recommendationLabel: {
    fontSize: '11px',
    textTransform: 'uppercase',
    color: 'var(--text-muted)',
    letterSpacing: '0.5px',
  },
  recommendationPrice: {
    fontSize: '28px',
    fontWeight: 800,
    color: 'var(--secondary)',
    textShadow: '0 0 12px var(--secondary-glow)',
    marginTop: '4px',
  },
  noDataContainer: {
    gridColumn: '1 / -1',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    height: '200px',
    gap: '12px',
    color: 'var(--text-muted)',
  },
  spin: {
    animation: 'spin 2s linear infinite',
  },
  simContainer: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '30px',
  },
  simForm: {
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
  },
  formRow: {
    display: 'flex',
    gap: '16px',
  },
  slider: {
    width: '100%',
    cursor: 'pointer',
    accentColor: 'var(--primary)',
  },
  checkbox: {
    width: '20px',
    height: '20px',
    cursor: 'pointer',
    accentColor: 'var(--primary)',
  },
  simResult: {
    display: 'flex',
  },
  resultCard: {
    width: '100%',
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    gap: '20px',
    backgroundColor: 'rgba(127, 90, 240, 0.03)',
    borderColor: 'rgba(127, 90, 240, 0.15)',
  },
  resultTitle: {
    fontSize: '16px',
    fontWeight: 700,
    color: 'var(--primary)',
    textAlign: 'center',
  },
  resultPriceBox: {
    textAlign: 'center',
    padding: '20px',
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    borderRadius: '12px',
    border: '1px solid rgba(255, 255, 255, 0.05)',
  },
  resultPriceLabel: {
    fontSize: '12px',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  resultPriceValue: {
    fontSize: '36px',
    fontWeight: 800,
    color: 'var(--secondary)',
    textShadow: '0 0 16px var(--secondary-glow)',
    marginTop: '6px',
  },
  resultDetails: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  },
  resultDetailRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '14px',
    color: 'var(--text-muted)',
  },
  noCalcContainer: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px dashed rgba(255, 255, 255, 0.1)',
    borderRadius: '16px',
    gap: '12px',
    color: 'var(--text-muted)',
    padding: '40px',
  }
};
