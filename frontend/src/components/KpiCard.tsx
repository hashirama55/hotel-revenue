'use client';

import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  title: string;
  value: string | number;
  change?: string | number;
  isPositive?: boolean;
  icon: LucideIcon;
  color?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger';
}

export default function KpiCard({
  title,
  value,
  change,
  isPositive = true,
  icon: Icon,
  color = 'primary'
}: KpiCardProps) {
  
  const getColorStyle = () => {
    switch (color) {
      case 'secondary': return { glow: 'var(--secondary-glow)', text: 'var(--secondary)' };
      case 'success': return { glow: 'rgba(44, 182, 125, 0.15)', text: 'var(--success)' };
      case 'warning': return { glow: 'rgba(255, 181, 21, 0.15)', text: 'var(--warning)' };
      case 'danger': return { glow: 'rgba(255, 84, 112, 0.15)', text: 'var(--danger)' };
      default: return { glow: 'var(--primary-glow)', text: 'var(--primary)' };
    }
  };

  const styleConfig = getColorStyle();

  return (
    <div className="glass-panel" style={styles.card}>
      <div style={styles.header}>
        <span style={styles.title}>{title}</span>
        <div style={{
          ...styles.iconContainer,
          backgroundColor: styleConfig.glow,
          color: styleConfig.text
        }}>
          <Icon size={20} />
        </div>
      </div>

      <div style={styles.body}>
        <h3 style={styles.value}>{value}</h3>
        {change && (
          <div style={styles.trend}>
            <span style={{
              ...styles.change,
              color: isPositive ? 'var(--success)' : 'var(--danger)'
            }}>
              {isPositive ? '↑' : '↓'} {change}
            </span>
            <span style={styles.subText}>vs last month</span>
          </div>
        )}
      </div>

      {/* Decorative corner glow */}
      <div style={{
        ...styles.glowIndicator,
        background: `radial-gradient(circle, ${styleConfig.text} 0%, transparent 70%)`
      }} />
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  card: {
    padding: '24px',
    display: 'flex',
    flexDirection: 'column',
    gap: '16px',
    position: 'relative',
    overflow: 'hidden',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: '14px',
    fontWeight: 600,
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
  },
  iconContainer: {
    width: '40px',
    height: '40px',
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  value: {
    fontSize: '28px',
    fontWeight: 700,
    color: '#ffffff',
  },
  trend: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  change: {
    fontSize: '13px',
    fontWeight: 700,
  },
  subText: {
    fontSize: '12px',
    color: 'var(--text-muted)',
  },
  glowIndicator: {
    position: 'absolute',
    bottom: '-20px',
    right: '-20px',
    width: '60px',
    height: '60px',
    opacity: 0.1,
  }
};
