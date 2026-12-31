import React from 'react';

export const StudentCertificatesSkeleton: React.FC = () => {
  return (
    <div style={{ width: '100%', animation: 'fadeIn 0.2s ease-out' }}>
      <style>{`
        @keyframes certShimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .cert-sk-shimmer {
          background: linear-gradient(90deg, var(--overlay-light) 25%, var(--overlay-medium) 50%, var(--overlay-light) 75%);
          background-size: 200% 100%;
          animation: certShimmer 1.6s infinite ease-in-out;
          border-radius: 6px;
        }
      `}</style>

      {/* Title skeleton */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
        <div className="cert-sk-shimmer" style={{ width: '20px', height: '20px', borderRadius: '4px' }} />
        <div className="cert-sk-shimmer" style={{ width: '220px', height: '18px' }} />
      </div>

      {/* Certificate cards list */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {[1, 2, 3].map((card) => (
          <div
            key={card}
            className="glass-panel"
            style={{
              padding: '20px',
              borderRadius: '16px',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              borderLeft: '4px solid rgba(76, 175, 80, 0.4)',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--overlay-light)'
            }}
          >
            {/* Award icon square */}
            <div className="cert-sk-shimmer" style={{ width: '48px', height: '48px', borderRadius: '12px' }} />

            {/* Course Title + Date/ID */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div className="cert-sk-shimmer" style={{ width: '260px', height: '16px' }} />
              <div className="cert-sk-shimmer" style={{ width: '180px', height: '12px' }} />
            </div>

            {/* Calificación */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', paddingRight: '16px' }}>
              <div className="cert-sk-shimmer" style={{ width: '60px', height: '10px' }} />
              <div className="cert-sk-shimmer" style={{ width: '40px', height: '18px' }} />
            </div>

            {/* Button */}
            <div className="cert-sk-shimmer" style={{ width: '140px', height: '42px', borderRadius: '8px' }} />
          </div>
        ))}
      </div>
    </div>
  );
};
