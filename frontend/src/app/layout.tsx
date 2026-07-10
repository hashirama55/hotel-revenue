import type { Metadata } from 'next';
import './globals.css';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';

export const metadata: Metadata = {
  title: 'RevNet.AI — Hotel Revenue Optimization System',
  description: 'ML-powered dynamic pricing, demand forecasting, resource scheduling, marketing segmentation, and transaction fraud detection console.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <div className="dashboard-layout">
          <Sidebar />
          <main className="main-content">
            <Header />
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
