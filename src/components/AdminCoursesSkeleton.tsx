import React from 'react';

export const AdminCoursesSkeleton: React.FC = () => {
  return (
    <div style={{ width: '100%', animation: 'fadeIn 0.2s ease-out' }}>
      <style>{`
        @keyframes courseShimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .course-sk-shimmer {
          background: linear-gradient(90deg, rgba(255, 255, 255, 0.04) 25%, rgba(255, 255, 255, 0.09) 50%, rgba(255, 255, 255, 0.04) 75%);
          background-size: 200% 100%;
          animation: courseShimmer 1.6s infinite ease-in-out;
          border-radius: 6px;
        }
      `}</style>

      {/* 1. Header is already in parent, or we render skeleton KPIs */}
      <div className="kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '20px', marginBottom: '40px' }}>
        {[
          { labelWidth: '110px', valWidth: '40px' },
          { labelWidth: '90px', valWidth: '35px' },
          { labelWidth: '120px', valWidth: '70px' },
          { labelWidth: '115px', valWidth: '55px' }
        ].map((item, idx) => (
          <div
            key={idx}
            className="glass-panel"
            style={{
              padding: '20px 24px',
              borderRadius: '12px',
              border: '1px solid var(--overlay-light)',
              backgroundColor: 'var(--bg-card)'
            }}
          >
            <div className="course-sk-shimmer" style={{ width: item.labelWidth, height: '11px', marginBottom: '14px' }} />
            <div className="course-sk-shimmer" style={{ width: item.valWidth, height: '28px', borderRadius: '8px' }} />
          </div>
        ))}
      </div>

      {/* 2. Toolbar Skeleton */}
      <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '24px', flexWrap: 'wrap' }}>
        {/* Category dropdown */}
        <div className="course-sk-shimmer" style={{ width: '200px', height: '42px', borderRadius: '10px' }} />
        {/* Status dropdown */}
        <div className="course-sk-shimmer" style={{ width: '200px', height: '42px', borderRadius: '10px' }} />
        {/* Search bar */}
        <div className="course-sk-shimmer" style={{ flexGrow: 1, minWidth: '240px', height: '42px', borderRadius: '10px' }} />
        {/* View toggle */}
        <div className="course-sk-shimmer" style={{ width: '76px', height: '42px', borderRadius: '8px' }} />
        {/* Trash button */}
        <div className="course-sk-shimmer" style={{ width: '130px', height: '42px', borderRadius: '8px' }} />
        {/* Create course button */}
        <div className="course-sk-shimmer" style={{ width: '140px', height: '42px', borderRadius: '8px' }} />
      </div>

      {/* 3. Course Cards Grid Skeleton */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
        {[1, 2, 3, 4, 5, 6].map((card) => (
          <div
            key={card}
            className="glass-panel"
            style={{
              borderRadius: '16px',
              padding: '24px',
              border: '1px solid var(--overlay-light)',
              backgroundColor: 'var(--bg-card)',
              display: 'flex',
              flexDirection: 'column',
              minHeight: '260px'
            }}
          >
            {/* Top row: Icon box + Action icons */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '18px' }}>
              <div className="course-sk-shimmer" style={{ width: '40px', height: '40px', borderRadius: '10px', flexShrink: 0 }} />
              <div style={{ display: 'flex', gap: '8px' }}>
                <div className="course-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
                <div className="course-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
                <div className="course-sk-shimmer" style={{ width: '28px', height: '28px', borderRadius: '6px' }} />
              </div>
            </div>

            {/* Category tag */}
            <div className="course-sk-shimmer" style={{ width: '70px', height: '16px', borderRadius: '12px', marginBottom: '12px' }} />

            {/* Title & Instructor */}
            <div className="course-sk-shimmer" style={{ width: '85%', height: '18px', marginBottom: '8px' }} />
            <div className="course-sk-shimmer" style={{ width: '60%', height: '14px', marginBottom: '14px' }} />
            <div className="course-sk-shimmer" style={{ width: '45%', height: '11px', marginBottom: '22px' }} />

            {/* Bottom Info: Duration & Students */}
            <div style={{ display: 'flex', gap: '16px', marginBottom: '20px', marginTop: 'auto' }}>
              <div className="course-sk-shimmer" style={{ width: '60px', height: '12px' }} />
              <div className="course-sk-shimmer" style={{ width: '70px', height: '12px' }} />
            </div>

            {/* Footer row: Price & Status */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '16px', borderTop: '1px solid var(--overlay-light)' }}>
              <div className="course-sk-shimmer" style={{ width: '75px', height: '22px' }} />
              <div className="course-sk-shimmer" style={{ width: '80px', height: '22px', borderRadius: '12px' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
