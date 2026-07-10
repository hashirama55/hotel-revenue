'use client';

import { usePathname } from 'next/navigation';
import { Bell, Calendar, User } from 'lucide-react';
import { useEffect, useState } from 'react';

export default function Header() {
  const pathname = usePathname();
  const [time, setTime] = useState('');

  useEffect(() => {
    setTime(new Date().toLocaleTimeString());
    const interval = setInterval(() => {
      setTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const getPageTitle = () => {
    switch (pathname) {
      case '/': return 'Overview Dashboard';
      case '/pricing': return 'Dynamic Pricing Model';
      case '/forecasting': return 'Demand Forecasting & Predictions';
      case '/resources': return 'Resource & Staffing Optimization';
      case '/marketing': return 'Personalized Marketing & Segment Recommender';
      case '/fraud': return 'Fraud Detection & Anomaly Feed';
      default: return 'Management Console';
    }
  };

  return (
    <header style={styles.header}>
      <div>
        <h2 style={styles.title}>{getPageTitle()}</h2>
        <p style={styles.sub}>Systems operational & optimized</p>
      </div>

      <div style={styles.right}>
        <div style={styles.timeBadge}>
          <Calendar size={16} />
          <span>{new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</span>
          <span style={styles.divider}>|</span>
          <span>{time}</span>
        </div>

        <button style={styles.iconButton}>
          <Bell size={18} />
          <span style={styles.badgeCount}>3</span>
        </button>

        <div style={styles.profile}>
          <div style={styles.avatar}>
            <User size={18} />
          </div>
          <div>
            <p style={styles.profileName}>Admin Portal</p>
            <p style={styles.profileRole}>Revenue Manager</p>
          </div>
        </div>
      </div>
    </header>
  );
}

const styles: Record<string, React.CSSProperties> = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: '24px',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
  },
  title: {
    fontSize: '24px',
    fontWeight: 700,
    color: '#ffffff',
  },
  sub: {
    fontSize: '14px',
    color: 'var(--text-muted)',
    marginTop: '4px',
  },
  right: {
    display: 'flex',
    alignItems: 'center',
    gap: '20px',
  },
  timeBadge: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    padding: '10px 16px',
    borderRadius: '12px',
    fontSize: '14px',
    color: 'var(--text-main)',
  },
  divider: {
    color: 'rgba(255, 255, 255, 0.15)',
  },
  iconButton: {
    background: 'rgba(255, 255, 255, 0.04)',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    color: '#ffffff',
    padding: '12px',
    borderRadius: '12px',
    cursor: 'pointer',
    position: 'relative',
    transition: 'all 0.2s',
  },
  badgeCount: {
    position: 'absolute',
    top: '-4px',
    right: '-4px',
    backgroundColor: 'var(--danger)',
    color: '#ffffff',
    fontSize: '10px',
    fontWeight: 700,
    borderRadius: '50%',
    width: '18px',
    height: '18px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '2px solid var(--bg-main)',
  },
  profile: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  avatar: {
    width: '40px',
    height: '40px',
    borderRadius: '12px',
    backgroundColor: 'var(--primary)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    color: '#ffffff',
  },
  profileName: {
    fontSize: '14px',
    fontWeight: 600,
  },
  profileRole: {
    fontSize: '12px',
    color: 'var(--text-muted)',
  }
};
