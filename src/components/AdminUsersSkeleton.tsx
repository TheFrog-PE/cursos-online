import React from 'react';

interface AdminUsersSkeletonProps {
  viewType?: 'list' | 'cards';
}

export const AdminUsersSkeleton: React.FC<AdminUsersSkeletonProps> = ({ viewType = 'list' }) => {
  return (
    <div style={{ width: '100%', animation: 'fadeIn 0.2s ease-out' }}>
      <style>{`
        @keyframes usersShimmer {
          0% { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }
        .users-sk-shimmer {
          background: linear-gradient(90deg, rgba(255, 255, 255, 0.04) 25%, rgba(255, 255, 255, 0.09) 50%, rgba(255, 255, 255, 0.04) 75%);
          background-size: 200% 100%;
          animation: usersShimmer 1.6s infinite ease-in-out;
          border-radius: 6px;
        }
      `}</style>

      {viewType === 'list' ? (
        <div className="table-scroll-wrap" style={{ overflow: 'auto' }}>
          <table className="admin-users-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                {['INFORMACIÓN DE USUARIO', 'ESTADO', 'ACCIONES'].map((h, i) => {
                  const widths = ['60%', '20%', '20%'];
                  return (
                    <th
                      key={h}
                      style={{
                        padding: '14px 20px',
                        fontSize: '10px',
                        color: 'var(--primary)',
                        letterSpacing: '0.1em',
                        fontWeight: 700,
                        textAlign: 'left',
                        width: widths[i]
                      }}
                    >
                      {h}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {[
                { nameW: '130px', roleW: '88px', emailW: '185px', actW: '110px' },
                { nameW: '145px', roleW: '55px', emailW: '170px', actW: '115px' },
                { nameW: '135px', roleW: '75px', emailW: '195px', actW: '110px' }
              ].map((row, idx) => (
                <tr
                  key={idx}
                  style={{
                    borderBottom: idx === 2 ? 'none' : '1px solid var(--overlay-light)'
                  }}
                >
                  {/* User info column */}
                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                      {/* Avatar circle */}
                      <div className="users-sk-shimmer" style={{ width: 40, height: 40, borderRadius: '50%', flexShrink: 0 }} />
                      
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                        {/* Name */}
                        <div className="users-sk-shimmer" style={{ width: row.nameW, height: 14 }} />
                        {/* Role badge */}
                        <div className="users-sk-shimmer" style={{ width: row.roleW, height: 16, borderRadius: 4 }} />
                        {/* Email */}
                        <div className="users-sk-shimmer" style={{ width: row.emailW, height: 11 }} />
                        {/* Activity */}
                        <div className="users-sk-shimmer" style={{ width: row.actW, height: 10 }} />
                      </div>
                    </div>
                  </td>

                  {/* Estado column */}
                  <td style={{ padding: '16px 20px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <div className="users-sk-shimmer" style={{ width: 7, height: 7, borderRadius: '50%', flexShrink: 0 }} />
                      <div className="users-sk-shimmer" style={{ width: 45, height: 12 }} />
                    </div>
                  </td>

                  {/* Acciones column */}
                  <td style={{ padding: '16px 20px' }}>
                    <div className="users-sk-shimmer" style={{ width: 28, height: 28, borderRadius: 6 }} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        /* Cards view skeleton */
        <div style={{ padding: '24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: '20px', borderBottom: '1px solid var(--overlay-light)' }}>
          {[1, 2, 3].map((card) => (
            <div
              key={card}
              style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid var(--border-color)',
                borderRadius: 14,
                padding: '20px',
                display: 'flex',
                flexDirection: 'column',
                gap: 16
              }}
            >
              {/* Top row: Role badge + Action icon */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div className="users-sk-shimmer" style={{ width: 75, height: 18, borderRadius: 4 }} />
                <div className="users-sk-shimmer" style={{ width: 24, height: 24, borderRadius: 6 }} />
              </div>

              {/* Middle: Avatar + Name + Email */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div className="users-sk-shimmer" style={{ width: 44, height: 44, borderRadius: '50%', flexShrink: 0 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                  <div className="users-sk-shimmer" style={{ width: '80%', height: 14 }} />
                  <div className="users-sk-shimmer" style={{ width: '90%', height: 11 }} />
                </div>
              </div>

              {/* Bottom: Status & Activity */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: 12, borderTop: '1px solid var(--overlay-light)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <div className="users-sk-shimmer" style={{ width: 6, height: 6, borderRadius: '50%' }} />
                  <div className="users-sk-shimmer" style={{ width: 40, height: 11 }} />
                </div>
                <div className="users-sk-shimmer" style={{ width: 70, height: 10 }} />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination footer skeleton */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 20px',
          borderTop: '1px solid var(--overlay-light)',
          flexWrap: 'wrap',
          gap: 10
        }}
      >
        <div className="users-sk-shimmer" style={{ width: 170, height: 14 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <div className="users-sk-shimmer" style={{ width: 28, height: 28, borderRadius: 6 }} />
          <div className="users-sk-shimmer" style={{ width: 28, height: 28, borderRadius: 6 }} />
          <div className="users-sk-shimmer" style={{ width: 28, height: 28, borderRadius: 6 }} />
        </div>
      </div>
    </div>
  );
};
