import React from 'react';

export const AdminDashboardSkeleton: React.FC = () => {
  return (
    <div style={{ width: '100%', animation: 'fadeIn 0.2s ease-out' }}>
      <style>{`
        @keyframes dashShimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .dash-sk-shimmer {
          background: linear-gradient(90deg, rgba(255, 255, 255, 0.04) 25%, rgba(255, 255, 255, 0.09) 50%, rgba(255, 255, 255, 0.04) 75%);
          background-size: 200% 100%;
          animation: dashShimmer 1.6s infinite ease-in-out;
          border-radius: 6px;
        }
      `}</style>

      {/* 1. Admin KPI Cards Grid (Total Estudiantes, Pagos Pendientes, Cursos Activos, Ingresos del Mes) */}
      <div className="kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: '48px' }}>
        {[
          { labelWidth: '110px', valWidth: '40px' },
          { labelWidth: '120px', valWidth: '35px' },
          { labelWidth: '95px', valWidth: '30px' },
          { labelWidth: '130px', valWidth: '90px' }
        ].map((kpi, idx) => (
          <div
            key={idx}
            className="glass-panel"
            style={{
              padding: '24px',
              borderRadius: '16px',
              border: '1px solid var(--overlay-light)',
              backgroundColor: 'var(--bg-card)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '24px' }}>
              <div className="dash-sk-shimmer" style={{ width: '40px', height: '40px', borderRadius: '8px' }} />
              <div className="dash-sk-shimmer" style={{ width: '35px', height: '14px', borderRadius: '4px' }} />
            </div>
            <div className="dash-sk-shimmer" style={{ width: kpi.labelWidth, height: '12px', marginBottom: '10px' }} />
            <div className="dash-sk-shimmer" style={{ width: kpi.valWidth, height: '28px', borderRadius: '8px' }} />
          </div>
        ))}
      </div>

      {/* 2. Main Grid: Left (Shortcuts & Directory) + Right (Notifications Panel) */}
      <div className="admin-dashboard-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 340px', gap: '32px', marginBottom: '32px' }}>
        
        {/* Left column */}
        <div>
          {/* Shortcuts Header & Row */}
          <div className="dash-sk-shimmer" style={{ width: '80px', height: '16px', marginBottom: '24px' }} />
          <div className="admin-shortcuts-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '48px' }}>
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                className="glass-panel"
                style={{
                  height: '90px',
                  borderRadius: '14px',
                  padding: '16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  border: '1px solid var(--overlay-light)',
                  backgroundColor: 'var(--bg-card)'
                }}
              >
                <div className="dash-sk-shimmer" style={{ width: '24px', height: '24px', borderRadius: '6px' }} />
                <div className="dash-sk-shimmer" style={{ width: '70px', height: '10px' }} />
              </div>
            ))}
          </div>

          {/* Directory Header & Filters */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div className="dash-sk-shimmer" style={{ width: '160px', height: '18px' }} />
              <div className="dash-sk-shimmer" style={{ width: '100px', height: '12px' }} />
            </div>
            <div style={{ display: 'flex', gap: '12px' }}>
              <div className="dash-sk-shimmer" style={{ width: '140px', height: '36px', borderRadius: '8px' }} />
              <div className="dash-sk-shimmer" style={{ width: '140px', height: '36px', borderRadius: '8px' }} />
              <div className="dash-sk-shimmer" style={{ width: '60px', height: '36px', borderRadius: '8px' }} />
            </div>
          </div>

          {/* Table Container Skeleton */}
          <div className="glass-panel" style={{ borderRadius: '16px', overflow: 'hidden', border: '1px solid var(--overlay-light)', backgroundColor: 'var(--bg-card)' }}>
            <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--overlay-light)', display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: '16px' }}>
              {['80px', '50px', '60px', '70px'].map((w, idx) => (
                <div key={idx} className="dash-sk-shimmer" style={{ width: w, height: '11px' }} />
              ))}
            </div>
            {[1, 2, 3].map((row) => (
              <div
                key={row}
                style={{
                  padding: '16px 24px',
                  borderBottom: '1px solid var(--overlay-light)',
                  display: 'grid',
                  gridTemplateColumns: '2fr 1fr 1fr 1fr',
                  alignItems: 'center',
                  gap: '16px'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div className="dash-sk-shimmer" style={{ width: '32px', height: '32px', borderRadius: '50%', flexShrink: 0 }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <div className="dash-sk-shimmer" style={{ width: '130px', height: '13px' }} />
                    <div className="dash-sk-shimmer" style={{ width: '150px', height: '10px' }} />
                  </div>
                </div>
                <div className="dash-sk-shimmer" style={{ width: '70px', height: '20px', borderRadius: '6px' }} />
                <div className="dash-sk-shimmer" style={{ width: '60px', height: '12px' }} />
                <div style={{ display: 'flex', gap: '8px' }}>
                  <div className="dash-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
                  <div className="dash-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right column: Notifications Panel */}
        <div>
          <div className="glass-panel" style={{ padding: '28px 24px', borderRadius: '16px', border: '1px solid var(--overlay-light)', backgroundColor: 'var(--bg-card)' }}>
            <div className="dash-sk-shimmer" style={{ width: '120px', height: '18px', marginBottom: '24px' }} />
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {[1, 2].map((n) => (
                <div
                  key={n}
                  style={{
                    padding: '16px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--overlay-light)',
                    border: '1px solid var(--overlay-light)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px'
                  }}
                >
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <div className="dash-sk-shimmer" style={{ width: '36px', height: '36px', borderRadius: '50%', flexShrink: 0 }} />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1 }}>
                      <div className="dash-sk-shimmer" style={{ width: '80px', height: '10px' }} />
                      <div className="dash-sk-shimmer" style={{ width: '140px', height: '12px' }} />
                      <div className="dash-sk-shimmer" style={{ width: '110px', height: '10px' }} />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <div className="dash-sk-shimmer" style={{ flex: 1, height: '30px', borderRadius: '8px' }} />
                    <div className="dash-sk-shimmer" style={{ width: '60px', height: '30px', borderRadius: '8px' }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
};
