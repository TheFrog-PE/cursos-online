import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookMarked, ExternalLink, HelpCircle, Mail, MessageSquare } from 'lucide-react';
import { BrandName } from './BrandName';
import { useBrand } from '../contexts/BrandContext';
import { openSafeExternalUrl } from '../utils/security';

export const StudentFooter: React.FC = () => {
  const { brand } = useBrand();
  const navigate = useNavigate();
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'complaints' | null>(null);

  const cleanWhatsapp = (brand.supportWhatsapp || '').replace(/[^0-9]/g, '');

  const handleOpenLegal = (kind: 'privacy' | 'terms' | 'complaints') => {
    if (kind === 'privacy' && brand.privacyPolicyUrl) {
      openSafeExternalUrl(brand.privacyPolicyUrl);
      return;
    }
    if (kind === 'terms' && brand.termsUrl) {
      openSafeExternalUrl(brand.termsUrl);
      return;
    }
    if (kind === 'complaints' && brand.complaintsBookUrl) {
      openSafeExternalUrl(brand.complaintsBookUrl);
      return;
    }
    setLegalModal(kind);
  };

  return (
    <>
      <div
        className="admin-footer-card"
        style={{
          borderRadius: '24px',
          padding: '40px 48px',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          boxSizing: 'border-box',
          width: '100%',
        }}
      >
        <div
          className="admin-footer-grid"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: '32px',
            marginBottom: '36px',
          }}
        >
          <div style={{ textAlign: 'left' }}>
            <h3
              style={{
                fontSize: '20px',
                fontWeight: 700,
                color: 'var(--text-main)',
                margin: '0 0 12px 0',
                fontFamily: 'var(--font-title)',
              }}
            >
              <BrandName style={{ display: 'block' }} />
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '13px', lineHeight: '1.6', margin: 0 }}>
              Plataforma integral de formación, aprendizaje continuo y certificación verificable.
            </p>
          </div>

          <div style={{ textAlign: 'left' }}>
            <h4
              style={{
                color: 'var(--primary)',
                fontSize: '11px',
                margin: '0 0 18px 0',
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                fontWeight: 700,
              }}
            >
              LEGAL Y TRANSPARENCIA
            </h4>
            <ul
              style={{
                listStyle: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                padding: 0,
                margin: 0,
              }}
            >
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenLegal('privacy')}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--text-muted)',
                    fontSize: '13px',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  Política de Privacidad (Ley N.° 29733)
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenLegal('terms')}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--text-muted)',
                    fontSize: '13px',
                    cursor: 'pointer',
                    textAlign: 'left',
                  }}
                >
                  Términos y Condiciones de Uso
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleOpenLegal('complaints')}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--primary)',
                    fontWeight: 700,
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    textAlign: 'left',
                  }}
                >
                  <BookMarked size={14} /> Libro de Reclamaciones Virtual
                </button>
              </li>
            </ul>
          </div>

          <div style={{ textAlign: 'left' }}>
            <h4
              style={{
                color: 'var(--primary)',
                fontSize: '11px',
                margin: '0 0 18px 0',
                textTransform: 'uppercase',
                letterSpacing: '0.12em',
                fontWeight: 700,
              }}
            >
              ASISTENCIA Y CONTACTO
            </h4>
            <ul
              style={{
                listStyle: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                padding: 0,
                margin: 0,
              }}
            >
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/soporte')}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--text-muted)',
                    fontSize: '13px',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <HelpCircle size={14} color="var(--primary)" /> Mesa de Ayuda / Tickets
                </button>
              </li>
              {brand.supportEmail && (
                <li>
                  <a
                    href={`mailto:${brand.supportEmail}`}
                    style={{
                      color: 'var(--text-muted)',
                      textDecoration: 'none',
                      fontSize: '13px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      wordBreak: 'break-all',
                    }}
                  >
                    <Mail size={14} color="var(--primary)" /> {brand.supportEmail}
                  </a>
                </li>
              )}
              {cleanWhatsapp.length >= 8 && (
                <li>
                  <a
                    href={`https://wa.me/${cleanWhatsapp}`}
                    target="_blank"
                    rel="noreferrer"
                    style={{
                      color: 'var(--text-muted)',
                      textDecoration: 'none',
                      fontSize: '13px',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <MessageSquare size={14} color="#22c55e" /> WhatsApp Institucional
                  </a>
                </li>
              )}
              {brand.externalCampusUrl && (
                <li>
                  <button
                    type="button"
                    onClick={() => openSafeExternalUrl(brand.externalCampusUrl!)}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: 'var(--text-muted)',
                      fontSize: '13px',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <ExternalLink size={14} color="var(--primary)" /> Portal Institucional
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div
          style={{
            borderTop: '1px solid var(--overlay-light)',
            paddingTop: '22px',
            fontSize: '12.5px',
            color: 'var(--text-dim)',
            textAlign: 'left',
          }}
        >
          &copy; {new Date().getFullYear()}{' '}
          <BrandName style={{ fontWeight: 700, display: 'inline-block', marginRight: '4px' }} />. Todos los derechos reservados.
        </div>
      </div>

      {legalModal && (
        <div
          onClick={() => setLegalModal(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.75)',
            backdropFilter: 'blur(6px)',
            zIndex: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="glass-panel"
            style={{
              maxWidth: '520px',
              width: '100%',
              padding: '28px',
              borderRadius: '18px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
            }}
          >
            <h3 style={{ margin: '0 0 12px 0', fontSize: '17px', fontWeight: 800, color: 'var(--text-main)' }}>
              {legalModal === 'privacy' && 'Política de Privacidad (Ley N.° 29733)'}
              {legalModal === 'terms' && 'Términos y Condiciones de Uso'}
              {legalModal === 'complaints' && 'Libro de Reclamaciones Virtual (INDECOPI)'}
            </h3>
            <p style={{ margin: '0 0 18px 0', fontSize: '12.5px', color: 'var(--text-muted)', lineHeight: 1.65 }}>
              {legalModal === 'privacy' &&
                `${brand.name} trata los datos personales conforme a la Ley N.° 29733 (Ley de Protección de Datos Personales del Perú), empleándolos únicamente para la gestión académica, control de avance y emisión de certificados, bajo alojamiento cloud cifrado. Puedes ejercer tus derechos ARCO a través de nuestros canales de soporte.`}
              {legalModal === 'terms' &&
                `Las credenciales del campus de ${brand.name} son de uso personal. La plataforma valida constancias de depósito o transferencia para activar accesos formativos; los comprobantes electrónicos tributarios (Boletas o Facturas SUNAT) son emitidos directamente por la institución titular.`}
              {legalModal === 'complaints' &&
                `Para registrar un reclamo o queja conforme al Código de Protección y Defensa del Consumidor (INDECOPI), puedes comunicarte directamente con la mesa de atención de ${brand.name} o configurar el enlace oficial del Libro de Reclamaciones Virtual en Ajustes del Sistema.`}
            </p>
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              {legalModal === 'complaints' && (
                <button
                  type="button"
                  onClick={() => {
                    setLegalModal(null);
                    navigate('/soporte');
                  }}
                  style={{
                    padding: '10px 16px',
                    borderRadius: '8px',
                    border: '1px solid var(--primary)',
                    backgroundColor: 'rgba(var(--primary-rgb), 0.12)',
                    color: 'var(--primary)',
                    fontSize: '12px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  Ir a Mesa de Atención
                </button>
              )}
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="btn-primary"
                style={{ padding: '10px 18px', borderRadius: '8px', fontSize: '12px', fontWeight: 700 }}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
