'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  LayoutDashboard, 
  TrendingUp, 
  LineChart, 
  Users, 
  ShieldAlert, 
  Briefcase 
} from 'lucide-react';

const navItems = [
  { name: 'Overview', path: '/', icon: LayoutDashboard },
  { name: 'Dynamic Pricing', path: '/pricing', icon: TrendingUp },
  { name: 'Demand Forecasting', path: '/forecasting', icon: LineChart },
  { name: 'Resource Opt.', path: '/resources', icon: Briefcase },
  { name: 'Personalized Mkt.', path: '/marketing', icon: Users },
  { name: 'Fraud Detection', path: '/fraud', icon: ShieldAlert },
];

export default function Sidebar() {
  const pathname = usePathname();

  return (
    <aside style={styles.sidebar}>
      <div style={styles.logoContainer}>
        <div style={styles.logoIcon}>🏨</div>
        <h1 style={styles.logoText}>
          REVNET<span style={styles.logoSpan}>.AI</span>
        </h1>
      </div>
      
      <nav style={styles.nav}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.path;
          return (
            <Link key={item.path} href={item.path} style={{ textDecoration: 'none' }}>
              <div style={{
                ...styles.navItem,
                ...(isActive ? styles.navItemActive : {}),
              }}>
                <Icon size={20} style={isActive ? styles.iconActive : styles.icon} />
                <span style={isActive ? styles.textActive : styles.text}>{item.name}</span>
                {isActive && <div style={styles.activeIndicator} />}
              </div>
            </Link>
          );
        })}
      </nav>

      <div style={styles.footer}>
        <p style={styles.footerText}>Hotel RMS v2.0</p>
        <span style={styles.statusDot}></span>
        <p style={styles.statusText}>Systems Online</p>
      </div>
    </aside>
  );
}

const styles: Record<string, React.CSSProperties> = {
  sidebar: {
    width: 'var(--sidebar-width)',
    height: '100vh',
    position: 'fixed',
    top: 0,
    left: 0,
    backgroundColor: 'var(--bg-sidebar)',
    borderRight: '1px solid var(--card-border)',
    display: 'flex',
    flexDirection: 'column',
    padding: '24px 16px',
    zIndex: 100,
  },
  logoContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '40px',
    paddingLeft: '8px',
  },
  logoIcon: {
    fontSize: '24px',
  },
  logoText: {
    fontSize: '20px',
    fontWeight: 800,
    letterSpacing: '1px',
    color: '#ffffff',
  },
  logoSpan: {
    color: 'var(--primary)',
  },
  nav: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
    flexGrow: 1,
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: '12px 16px',
    borderRadius: '12px',
    cursor: 'pointer',
    position: 'relative',
    transition: 'all 0.2s ease',
    color: 'var(--text-muted)',
    border: '1px solid transparent',
  },
  navItemActive: {
    background: 'rgba(127, 90, 240, 0.12)',
    border: '1px solid rgba(127, 90, 240, 0.25)',
    color: '#ffffff',
  },
  icon: {
    color: 'var(--text-muted)',
    transition: 'color 0.2s ease',
  },
  iconActive: {
    color: 'var(--primary)',
  },
  text: {
    fontSize: '15px',
    fontWeight: 500,
  },
  textActive: {
    fontSize: '15px',
    fontWeight: 600,
    color: '#ffffff',
  },
  activeIndicator: {
    position: 'absolute',
    left: '0',
    top: '25%',
    width: '4px',
    height: '50%',
    backgroundColor: 'var(--primary)',
    borderRadius: '0 4px 4px 0',
  },
  footer: {
    marginTop: 'auto',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '12px 8px',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
  },
  footerText: {
    fontSize: '12px',
    color: 'var(--text-muted)',
  },
  statusDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: 'var(--success)',
    boxShadow: '0 0 8px var(--success)',
    marginLeft: 'auto',
  },
  statusText: {
    fontSize: '12px',
    color: 'var(--success)',
    fontWeight: 600,
  }
};
