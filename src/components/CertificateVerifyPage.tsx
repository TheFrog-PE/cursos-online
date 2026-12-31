import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Award, CheckCircle2, AlertCircle, Calendar, ArrowLeft, ShieldCheck, Info } from 'lucide-react';
import { certificateService, type VerifiableCertificate } from '../services/certificateService';
import { useBrand } from '../contexts/BrandContext';
import { BrandLogo } from './BrandLogo';
import { BrandName } from './BrandName';

export const CertificateVerifyPage: React.FC = () => {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { brand } = useBrand();
  const [loading, setLoading] = useState(true);
  const [cert, setCert] = useState<VerifiableCertificate | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    certificateService.verifyByCode(code || '').then((result) => {
      if (active) {
        setCert(result);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [code]);

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--bg-main)',
        color: 'var(--text-main)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '28px 16px',
      }}
    >
      <div
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: '620px',
          borderRadius: '20px',
          border: '1px solid var(--border-color)',
          backgroundColor: 'var(--bg-card)',
          padding: 'clamp(22px, 5vw, 36px)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: '24px',
            gap: '12px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <BrandLogo size={34} />
            <span
              style={{
                fontFamily: 'var(--font-title)',
                fontWeight: 800,
                fontSize: '15px',
                textTransform: 'uppercase',
              }}
            >
              <BrandName />
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('/login')}
            style={{
              background: 'none',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '7px 12px',
              color: 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <ArrowLeft size={14} /> Ir al Portal
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)', fontSize: '14px' }}>
            Verificando autenticidad del certificado...
          </div>
        ) : cert ? (
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '6px 12px',
                borderRadius: '999px',
                backgroundColor: 'rgba(34, 197, 94, 0.14)',
                border: '1px solid rgba(74, 222, 128, 0.45)',
                color: '#4ade80',
                fontSize: '11px',
                fontWeight: 800,
                letterSpacing: '0.08em',
                marginBottom: '16px',
              }}
            >
              <CheckCircle2 size={14} /> CERTIFICADO AUTÉNTICO VERIFICADO
            </div>

            <h1
              style={{
                margin: '0 0 8px 0',
                fontSize: 'clamp(19px, 5vw, 24px)',
                fontWeight: 800,
                fontFamily: 'var(--font-title)',
                lineHeight: 1.25,
              }}
            >
              {cert.courseTitle}
            </h1>
            <p style={{ margin: '0 0 20px 0', fontSize: '13px', color: 'var(--text-muted)' }}>
              Emitido por <strong style={{ color: 'var(--text-main)' }}>{cert.institutionName}</strong>
            </p>

            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: '20px',
                alignItems: 'center',
                padding: '20px',
                borderRadius: '14px',
                backgroundColor: 'var(--overlay-light)',
                border: '1px solid var(--border-color)',
              }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '13px', flex: '1 1 210px', minWidth: 0 }}>
                <div>
                  <div
                    style={{
                      fontSize: '10px',
                      color: 'var(--text-dim)',
                      fontWeight: 700,
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                    }}
                  >
                    OTORGADO A
                  </div>
                  <div style={{ fontSize: '17px', fontWeight: 800, color: 'var(--text-main)', marginTop: '2px', wordBreak: 'break-word' }}>
                    {cert.studentName}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '12px' }}>
                  <Calendar size={14} color="var(--primary)" />
                  Emitido el{' '}
                  {new Date(cert.issuedAt).toLocaleDateString('es-PE', {
                    day: '2-digit',
                    month: 'long',
                    year: 'numeric',
                  })}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '12px', flexWrap: 'wrap' }}>
                  <ShieldCheck size={14} color="#4ade80" />
                  Código: <code style={{ color: 'var(--text-main)', fontWeight: 700 }}>{cert.verificationCode}</code>
                </div>
                {typeof cert.score === 'number' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '12px' }}>
                    <Award size={14} color="#f59e0b" />
                    Calificación obtenida: <strong style={{ color: 'var(--text-main)' }}>{cert.score}%</strong>
                  </div>
                )}
              </div>

              <img
                src={certificateService.getQrImageUrl(cert.verificationCode)}
                alt={`QR ${cert.verificationCode}`}
                style={{ width: '112px', height: '112px', borderRadius: '10px', backgroundColor: '#fff', padding: '4px', flexShrink: 0 }}
              />
            </div>

            {/* Aviso INDECOPI sobre alcance de la certificación (Fase C.1.3) */}
            <div
              style={{
                marginTop: '18px',
                padding: '12px 14px',
                borderRadius: '10px',
                backgroundColor: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                fontSize: '11.5px',
                color: 'var(--text-muted)',
                lineHeight: 1.55,
              }}
            >
              <Info size={15} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
              <span>
                {brand.certificateDisclaimer ||
                  'Certificado de capacitación privada emitido por la institución organizadora. No equivale a grado académico ni título profesional a nombre de la Nación (SUNEDU / MINEDU), salvo indicación expresa.'}
              </span>
            </div>
          </div>
        ) : (
          <div style={{ textAlign: 'center', padding: '28px 12px' }}>
            <AlertCircle size={40} color="#ef4444" style={{ marginBottom: '12px' }} />
            <h2 style={{ margin: '0 0 8px 0', fontSize: '20px', fontWeight: 800 }}>Certificado no encontrado</h2>
            <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
              No se encontró ningún registro válido para el código <code>{code}</code>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
