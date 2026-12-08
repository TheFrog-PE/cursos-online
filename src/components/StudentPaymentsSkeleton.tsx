import React from 'react';

export const StudentPaymentsSkeleton: React.FC = () => {
  return (
    <div style={{ width: '100%', animation: 'fadeIn 0.2s ease-out' }}>
      <style>{`
        @keyframes shimmerPulse {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .student-sk-shimmer {
          background: linear-gradient(90deg, rgba(255, 255, 255, 0.04) 25%, rgba(255, 255, 255, 0.09) 50%, rgba(255, 255, 255, 0.04) 75%);
          background-size: 200% 100%;
          animation: shimmerPulse 1.6s infinite ease-in-out;
          border-radius: 6px;
        }
      `}</style>

      {/* 1. KPI Cards (Identical layout: 3 columns, clock, dollar, book icons background) */}
      <div className="kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '20px', marginBottom: '32px' }}>
        {[
          { labelWidth: '80px', valWidth: '40px', subWidth: '120px' },
          { labelWidth: '100px', valWidth: '110px', subWidth: '100px' },
          { labelWidth: '110px', valWidth: '40px', subWidth: '140px' }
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
            <div className="student-sk-shimmer" style={{ width: kpi.labelWidth, height: '11px', marginBottom: '18px' }} />
            <div className="student-sk-shimmer" style={{ width: kpi.valWidth, height: '36px', borderRadius: '8px', marginBottom: '12px' }} />
            <div className="student-sk-shimmer" style={{ width: kpi.subWidth, height: '12px' }} />
          </div>
        ))}
      </div>

      {/* 2. Tabs + Grid/List View Toggles Row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', gap: '12px' }}>
        {/* Filter Tabs Container */}
        <div style={{ display: 'flex', gap: '4px', backgroundColor: 'var(--overlay-light)', padding: '4px', borderRadius: '10px', border: '1px solid var(--overlay-light)' }}>
          {[60, 90, 75, 80].map((width, idx) => (
            <div
              key={idx}
              className="student-sk-shimmer"
              style={{ width: `${width}px`, height: '30px', borderRadius: '8px' }}
            />
          ))}
        </div>

        {/* View Mode Toggle Buttons (List / Grid) */}
        <div style={{ display: 'flex', gap: '4px', backgroundColor: 'var(--overlay-light)', padding: '4px', borderRadius: '8px' }}>
          <div className="student-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
          <div className="student-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
        </div>
      </div>

      {/* 3. Cards Grid (Exact replica of the student's voucher card) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px', marginBottom: '32px' }}>
        {[1, 2].map((card) => (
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
            {/* Top row: Initials circle + Course title + ID + Status pill */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                {/* Initials circle */}
                <div className="student-sk-shimmer" style={{ width: '40px', height: '40px', borderRadius: '50%', flexShrink: 0 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, paddingRight: '12px' }}>
                  {/* Course Title line 1 & 2 */}
                  <div className="student-sk-shimmer" style={{ width: '85%', height: '14px' }} />
                  <div className="student-sk-shimmer" style={{ width: '60%', height: '12px' }} />
                  {/* ID */}
                  <div className="student-sk-shimmer" style={{ width: '35%', height: '10px', marginTop: '2px' }} />
                </div>
              </div>
              {/* Status pill (e.g. APROBADO) */}
              <div className="student-sk-shimmer" style={{ width: '75px', height: '22px', borderRadius: '20px', flexShrink: 0 }} />
            </div>

            {/* Inner box: Monto Pagado + Fecha de pago */}
            <div style={{ backgroundColor: 'var(--bg-main)', padding: '16px', borderRadius: '12px', marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div className="student-sk-shimmer" style={{ width: '70px', height: '10px' }} />
                  <div className="student-sk-shimmer" style={{ width: '90px', height: '22px', borderRadius: '4px' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '6px' }}>
                  <div className="student-sk-shimmer" style={{ width: '65px', height: '10px' }} />
                  <div className="student-sk-shimmer" style={{ width: '75px', height: '13px' }} />
                </div>
              </div>
            </div>

            {/* Buttons: Ver Detalle + Descargar PDF */}
            <div style={{ display: 'flex', gap: '10px', marginTop: 'auto' }}>
              <div className="student-sk-shimmer" style={{ flex: 1, height: '36px', borderRadius: '8px' }} />
              <div className="student-sk-shimmer" style={{ flex: 1, height: '36px', borderRadius: '8px' }} />
            </div>
          </div>
        ))}
      </div>

      {/* 4. Pagination bar skeleton */}
      <div
        style={{
          padding: '16px 24px',
          backgroundColor: 'var(--overlay-light)',
          borderRadius: '16px',
          border: '1px solid var(--overlay-light)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '32px'
        }}
      >
        <div className="student-sk-shimmer" style={{ width: '150px', height: '12px' }} />
        <div style={{ display: 'flex', gap: '6px' }}>
          <div className="student-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
          <div className="student-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
          <div className="student-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
        </div>
      </div>
    </div>
  );
};
