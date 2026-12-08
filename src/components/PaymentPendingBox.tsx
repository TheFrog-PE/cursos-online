import React, { useState, useEffect } from 'react';

interface PaymentPendingBoxProps {
  submittedAt?: string;
}

export const PaymentPendingBox: React.FC<PaymentPendingBoxProps> = ({ submittedAt }) => {
  const [timeLeft, setTimeLeft] = useState('');

  useEffect(() => {
    const calculateTime = () => {
      const submittedDate = submittedAt ? new Date(submittedAt) : new Date();
      const targetDate = new Date(submittedDate.getTime() + 24 * 60 * 60 * 1000);
      const diff = targetDate.getTime() - Date.now();

      if (diff <= 0) {
        setTimeLeft('Activación en proceso...');
        return;
      }

      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setTimeLeft(
        `${hours.toString().padStart(2, '0')}:${minutes
          .toString()
          .padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`
      );
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [submittedAt]);

  return (
    <div style={{
      padding: '24px',
      borderRadius: '16px',
      backgroundColor: 'rgba(245, 158, 11, 0.06)',
      border: '1px solid rgba(245, 158, 11, 0.25)',
      color: '#f59e0b',
      marginBottom: '24px',
      boxShadow: '0 8px 32px rgba(245, 158, 11, 0.05)'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
        <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#f59e0b', animation: 'pulse 2s infinite' }}></span>
        <h4 style={{ margin: 0, fontWeight: 700, fontSize: '13px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          Pago en Revisión
        </h4>
      </div>
      <p style={{ margin: '0 0 16px 0', fontSize: '12px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
        El administrador está validando su comprobante. Su acceso será habilitado automáticamente una vez procesado.
      </p>
      <div style={{ fontSize: '11px', color: 'var(--text-dim)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '4px' }}>
        Tiempo máximo de activación
      </div>
      <div style={{ fontSize: '24px', fontWeight: 800, fontFamily: 'monospace', color: '#f59e0b' }}>
        {timeLeft}
      </div>
    </div>
  );
};
