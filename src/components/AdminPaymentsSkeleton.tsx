import React from 'react';

export const AdminPaymentsSkeleton: React.FC = () => {
  return (
    <div style={{ width: '100%', animation: 'fadeIn 0.2s ease-out' }}>
      <style>{`
        @keyframes adminShimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .admin-sk-shimmer {
          background: linear-gradient(90deg, rgba(255, 255, 255, 0.04) 25%, rgba(255, 255, 255, 0.09) 50%, rgba(255, 255, 255, 0.04) 75%);
          background-size: 200% 100%;
          animation: adminShimmer 1.6s infinite ease-in-out;
          border-radius: 6px;
        }
      `}</style>

      {/* 1. Admin KPI Cards Grid (PAGOS PENDIENTES, TOTAL RECAUDADO, PERFILES POR ACTIVAR) */}
      <div className="kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '32px' }}>
        {[
          { labelWidth: '120px', valWidth: '40px', subWidth: '100px' },
          { labelWidth: '140px', valWidth: '110px', subWidth: '130px' },
          { labelWidth: '130px', valWidth: '40px', subWidth: '150px' }
        ].map((kpi, idx) => (
          <div
            key={idx}
            className="glass-panel"
            style={{
              padding: '24px',
              borderRadius: '14px',
              border: '1px solid var(--overlay-light)',
              backgroundColor: 'var(--bg-card)',
              display: 'flex',
              flexDirection: 'column',
              minHeight: '140px'
            }}
          >
            <div className="admin-sk-shimmer" style={{ width: kpi.labelWidth, height: '11px', marginBottom: '18px' }} />
            <div className="admin-sk-shimmer" style={{ width: kpi.valWidth, height: '36px', borderRadius: '8px', marginBottom: '12px' }} />
            <div className="admin-sk-shimmer" style={{ width: kpi.subWidth, height: '12px' }} />
          </div>
        ))}
      </div>

      {/* 2. Admin Filter Tabs & View Toggles */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '4px', backgroundColor: 'var(--overlay-light)', padding: '4px', borderRadius: '10px', border: '1px solid var(--overlay-light)' }}>
          {[80, 95, 75, 90].map((width, idx) => (
            <div
              key={idx}
              className="admin-sk-shimmer"
              style={{ width: `${width}px`, height: '30px', borderRadius: '8px' }}
            />
          ))}
        </div>

        <div style={{ display: 'flex', gap: '4px', backgroundColor: 'var(--overlay-light)', padding: '4px', borderRadius: '8px' }}>
          <div className="admin-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
          <div className="admin-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
        </div>
      </div>

      {/* 3. Cards Grid (Exact replica of Admin Validator cards with Initials, User, Email, Pill, Course Box, and Action Buttons) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        {[1, 2, 3].map((card) => (
          <div
            key={card}
            className="glass-panel"
            style={{
              borderRadius: '16px',
              padding: '24px',
              border: '1px solid var(--overlay-light)',
              backgroundColor: 'var(--bg-card)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* Top row: Avatar + Name + Email + Pill */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div className="admin-sk-shimmer" style={{ width: '40px', height: '40px', borderRadius: '50%', flexShrink: 0 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div className="admin-sk-shimmer" style={{ width: '130px', height: '14px' }} />
                  <div className="admin-sk-shimmer" style={{ width: '150px', height: '11px' }} />
                </div>
              </div>
              <div className="admin-sk-shimmer" style={{ width: '80px', height: '22px', borderRadius: '20px' }} />
            </div>

            {/* Inner box: Curso + Monto + Fecha */}
            <div style={{ backgroundColor: 'var(--bg-main)', padding: '16px', borderRadius: '12px', marginBottom: '20px' }}>
              <div className="admin-sk-shimmer" style={{ width: '90px', height: '10px', marginBottom: '8px' }} />
              <div className="admin-sk-shimmer" style={{ width: '180px', height: '14px', marginBottom: '14px' }} />
              
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <div className="admin-sk-shimmer" style={{ width: '40px', height: '10px' }} />
                  <div className="admin-sk-shimmer" style={{ width: '80px', height: '20px' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                  <div className="admin-sk-shimmer" style={{ width: '70px', height: '10px' }} />
                  <div className="admin-sk-shimmer" style={{ width: '80px', height: '13px' }} />
                </div>
              </div>
            </div>

            {/* Action buttons (Ver Comprobante / Activar) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: 'auto' }}>
              <div className="admin-sk-shimmer" style={{ height: '36px', borderRadius: '8px' }} />
              <div className="admin-sk-shimmer" style={{ height: '36px', borderRadius: '8px' }} />
            </div>
          </div>
        ))}
      </div>

      {/* 4. Action Banner Skeleton */}
      <div
        className="glass-panel"
        style={{
          borderRadius: '14px',
          padding: '20px 24px',
          border: '1px solid var(--overlay-light)',
          backgroundColor: 'var(--bg-card)'
        }}
      >
        <div className="admin-sk-shimmer" style={{ width: '180px', height: '14px', marginBottom: '8px' }} />
        <div className="admin-sk-shimmer" style={{ width: '70%', height: '12px' }} />
      </div>
    </div>
  );
};
