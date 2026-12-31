import React from 'react';

interface PaymentsSkeletonProps {
  isAdmin?: boolean;
}

export const PaymentsSkeleton: React.FC<PaymentsSkeletonProps> = ({ isAdmin = false }) => {
  return (
    <div style={{ width: '100%', animation: 'fadeIn 0.25s ease-out' }}>
      <style>{`
        @keyframes shimmerSkeleton {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .skeleton-shimmer {
          background: linear-gradient(90deg, var(--overlay-light) 25%, var(--overlay-medium) 50%, var(--overlay-light) 75%);
          background-size: 200% 100%;
          animation: shimmerSkeleton 1.8s infinite linear;
          border-radius: 8px;
        }
      `}</style>

      {/* KPI Cards Skeleton */}
      <div className="kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '32px' }}>
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="glass-panel"
            style={{
              padding: '24px',
              borderRadius: '14px',
              border: '1px solid var(--overlay-light)',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px'
            }}
          >
            <div className="skeleton-shimmer" style={{ width: '90px', height: '12px' }} />
            <div className="skeleton-shimmer" style={{ width: '120px', height: '36px', borderRadius: '10px' }} />
            <div className="skeleton-shimmer" style={{ width: '140px', height: '14px' }} />
          </div>
        ))}
      </div>

      {/* Filter Tabs Skeleton */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '8px' }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton-shimmer" style={{ width: '80px', height: '32px', borderRadius: '8px' }} />
          ))}
        </div>
        <div className="skeleton-shimmer" style={{ width: '70px', height: '32px', borderRadius: '8px' }} />
      </div>

      {/* Table Skeleton */}
      <div
        className="glass-panel"
        style={{
          borderRadius: '16px',
          border: '1px solid var(--overlay-light)',
          overflow: 'hidden',
          backgroundColor: 'var(--bg-card)'
        }}
      >
        <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--overlay-light)', display: 'flex', gap: '20px' }}>
          <div className="skeleton-shimmer" style={{ width: isAdmin ? '25%' : '40%', height: '14px' }} />
          <div className="skeleton-shimmer" style={{ width: '20%', height: '14px' }} />
          <div className="skeleton-shimmer" style={{ width: '15%', height: '14px' }} />
          <div className="skeleton-shimmer" style={{ width: '20%', height: '14px' }} />
        </div>

        {[1, 2, 3, 4].map((row) => (
          <div
            key={row}
            style={{
              padding: '20px 24px',
              borderBottom: row === 4 ? 'none' : '1px solid var(--overlay-light)',
              display: 'flex',
              alignItems: 'center',
              gap: '20px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: isAdmin ? '25%' : '40%' }}>
              <div className="skeleton-shimmer" style={{ width: '38px', height: '38px', borderRadius: '50%', flexShrink: 0 }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                <div className="skeleton-shimmer" style={{ width: '85%', height: '14px' }} />
                <div className="skeleton-shimmer" style={{ width: '50%', height: '10px' }} />
              </div>
            </div>

            <div className="skeleton-shimmer" style={{ width: '20%', height: '16px' }} />
            <div className="skeleton-shimmer" style={{ width: '15%', height: '14px' }} />
            <div className="skeleton-shimmer" style={{ width: '80px', height: '24px', borderRadius: '20px' }} />
            <div className="skeleton-shimmer" style={{ width: '70px', height: '28px', marginLeft: 'auto', borderRadius: '6px' }} />
          </div>
        ))}
      </div>
    </div>
  );
};
