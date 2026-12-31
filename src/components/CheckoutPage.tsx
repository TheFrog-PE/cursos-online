import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Copy,
  Check,
  ArrowRight,
  X,
  CreditCard,
  Landmark,
  UploadCloud,
  CheckCircle2,
  Clock,
  Banknote,
  FileText,
  Info,
} from 'lucide-react';
import { StudentFooter } from './StudentFooter';
import { BrandName } from './BrandName';
import { paymentService } from '../services/api';
import { useBrand } from '../contexts/BrandContext';
import { formatCurrencyAmount } from '../services/brandingService';

export interface CheckoutPageProps {
  onNavigateToHome: () => void;
  isModal?: boolean;
  onClose?: () => void;
  onSuccess?: (method: 'card' | 'transfer') => void;
  courseId?: string;
  courseTitle?: string;
  coursePrice?: string;
}

export const CheckoutPage: React.FC<CheckoutPageProps> = ({
  onNavigateToHome,
  isModal,
  onClose,
  onSuccess,
  courseId,
  courseTitle,
  coursePrice: propCoursePrice,
}) => {
  const navigate = useNavigate();
  const { brand } = useBrand();
  const [activeTab, setActiveTab] = useState<'card' | 'transfer'>('transfer');
  const [voucherFile, setVoucherFile] = useState<File | null>(null);
  const [voucherPreviewUrl, setVoucherPreviewUrl] = useState<string | null>(null);
  const [copiedAccountKey, setCopiedAccountKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const resolvedPriceDisplay = React.useMemo(() => {
    if (propCoursePrice && propCoursePrice.trim()) {
      const numeric = parseFloat(propCoursePrice.replace(/[^0-9.]/g, ''));
      if (Number.isFinite(numeric) && numeric > 0) {
        return formatCurrencyAmount(numeric, brand.currency);
      }
    }
    const saved = localStorage.getItem('ipc_courses');
    if (saved && (courseId || courseTitle)) {
      try {
        const list = JSON.parse(saved);
        const found = list.find((c: any) =>
          courseId
            ? String(c.id) === String(courseId)
            : c.title?.toLowerCase().trim() === courseTitle?.toLowerCase().trim()
        );
        if (found && found.price) {
          return formatCurrencyAmount(found.price, brand.currency);
        }
      } catch {
        // fallback below
      }
    }
    return formatCurrencyAmount(150, brand.currency);
  }, [propCoursePrice, courseId, courseTitle, brand.currency]);

  useEffect(() => {
    if (!voucherFile || !voucherFile.type.startsWith('image/')) {
      setVoucherPreviewUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(voucherFile);
    setVoucherPreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [voucherFile]);

  const handleCopyValue = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedAccountKey(key);
    window.setTimeout(() => {
      setCopiedAccountKey((prev) => (prev === key ? null : prev));
    }, 1800);
  };

  const handleContactSupport = () => {
    const cleanPhone = (brand.supportWhatsapp || '').replace(/[^0-9]/g, '');
    if (cleanPhone.length >= 8) {
      const msg = `Hola, deseo asistencia sobre el pago del programa: ${courseTitle || 'Curso'}.`;
      const win = window.open(
        `https://wa.me/${cleanPhone}?text=${encodeURIComponent(msg)}`,
        '_blank',
        'noopener,noreferrer'
      );
      if (win) win.opener = null;
      return;
    }
    if (onClose) onClose();
    navigate('/soporte');
  };

  const handlePaymentSubmit = async () => {
    if (activeTab === 'card') {
      setErrorMsg(
        'El pago directo con tarjeta estará disponible próximamente. Por favor utiliza Transferencia / Depósito adjuntando tu comprobante.'
      );
      return;
    }

    if (!voucherFile) {
      setErrorMsg('El archivo del comprobante es obligatorio para validar tu inscripción.');
      return;
    }

    if (voucherFile.size > 5 * 1024 * 1024) {
      setErrorMsg('El archivo supera el límite de 5 MB. Por favor sube una imagen o PDF más ligero.');
      return;
    }

    setErrorMsg(null);
    setLoading(true);

    try {
      const numericPrice = resolvedPriceDisplay.replace(/[^0-9.]/g, '');
      const parsedAmount = parseFloat(numericPrice) || 150.0;

      const formData = new FormData();
      formData.append('amount', String(parsedAmount));
      formData.append('currency', brand.currency || 'PEN');
      if (courseId) formData.append('courseId', String(courseId));
      formData.append('courseTitle', courseTitle || 'Curso');
      formData.append('file', voucherFile);

      await paymentService.uploadPayment(formData);

      setIsSuccess(true);
      setLoading(false);
      if (onSuccess) onSuccess('transfer');
    } catch (err: any) {
      setErrorMsg(err.response?.data?.error || err.message || 'Error al procesar el comprobante');
      setLoading(false);
    }
  };

  const isCloseButtonVisible = () => Boolean(isModal);
  const configuredAccounts = Array.isArray(brand.bankAccounts) ? brand.bankAccounts : [];

  if (isSuccess) {
    const successOverlay = (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '48px 32px',
          textAlign: 'center',
          gap: '20px',
          minHeight: isModal ? 'auto' : '60vh',
        }}
      >
        <div
          style={{
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            background: 'linear-gradient(135deg, rgba(34,197,94,0.2), rgba(34,197,94,0.05))',
            border: '2px solid rgba(34,197,94,0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 0 32px rgba(34,197,94,0.2)',
          }}
        >
          <CheckCircle2 size={40} color="#22c55e" />
        </div>

        <div>
          <h2
            style={{
              fontSize: '22px',
              fontWeight: 800,
              color: 'var(--text-main)',
              margin: '0 0 12px 0',
              fontFamily: 'var(--font-title)',
              letterSpacing: '-0.01em',
            }}
          >
            ¡Comprobante Enviado!
          </h2>
          <p
            style={{
              fontSize: '14px',
              color: 'var(--text-muted)',
              lineHeight: 1.7,
              maxWidth: '380px',
              margin: '0 auto',
            }}
          >
            Tu constancia de pago fue recibida correctamente. Nuestro equipo administrativo validará la operación para habilitar tu acceso al curso.
          </p>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            padding: '12px 20px',
            backgroundColor: 'rgba(34,197,94,0.08)',
            border: '1px solid rgba(34,197,94,0.2)',
            borderRadius: '10px',
            fontSize: '12px',
            color: '#22c55e',
            fontWeight: 600,
          }}
        >
          <Clock size={14} />
          Tiempo estimado de validación: <strong>24 a 48 horas hábiles</strong>
        </div>

        <p style={{ fontSize: '11px', color: 'var(--text-dim)', marginTop: '4px', maxWidth: '380px', lineHeight: 1.5 }}>
          Una vez aprobado el pago, podrás consultar el estado y descargar tu comprobante tributario (Boleta o Factura Electrónica SUNAT, cuando sea adjuntado por la institución) en la sección Mis Pagos.
        </p>

        {isModal && onClose && (
          <button
            onClick={onClose}
            style={{
              marginTop: '8px',
              padding: '12px 32px',
              borderRadius: '10px',
              backgroundColor: 'var(--overlay-light)',
              border: '1px solid var(--border-color)',
              color: 'var(--text-main)',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              letterSpacing: '0.05em',
              transition: 'all 0.2s',
            }}
          >
            Cerrar
          </button>
        )}
      </div>
    );

    if (isModal) {
      return (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            width: '100vw',
            height: '100vh',
            backgroundColor: 'rgba(0,0,0,0.7)',
            backdropFilter: 'blur(10px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '480px',
              borderRadius: '20px',
              border: '1px solid var(--overlay-light)',
              backgroundColor: 'var(--bg-card)',
              boxShadow: '0 40px 80px rgba(0,0,0,0.6)',
            }}
          >
            {successOverlay}
          </div>
        </div>
      );
    }
    return (
      <div
        style={{
          width: '100%',
          minHeight: '100vh',
          backgroundColor: 'var(--bg-main)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
        }}
      >
        <div
          className="glass-panel"
          style={{
            width: '100%',
            maxWidth: '480px',
            margin: '0 auto',
            borderRadius: '20px',
            border: '1px solid var(--overlay-light)',
            backgroundColor: 'var(--bg-card)',
            boxShadow: '0 40px 80px rgba(0,0,0,0.35)',
          }}
        >
          {successOverlay}
        </div>
      </div>
    );
  }

  const content = (
    <div
      className="checkout-container"
      style={{
        width: '100%',
        minHeight: isModal ? 'auto' : '100vh',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: isModal ? 'transparent' : 'var(--bg-main)',
      }}
    >
      {!isModal && (
        <header
          style={{
            position: 'sticky',
            top: 0,
            zIndex: 50,
            background: 'var(--bg-card)',
            backdropFilter: 'blur(12px)',
            borderBottom: '1px solid var(--overlay-light)',
            padding: '20px 8%',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              fontSize: '20px',
              fontWeight: 800,
              fontFamily: 'var(--font-title)',
              color: 'var(--text-main)',
              letterSpacing: '-0.02em',
              cursor: 'pointer',
            }}
            onClick={onNavigateToHome}
          >
            <BrandName style={{ textTransform: 'uppercase' }} />
          </div>

          <div style={{ display: 'flex', gap: '24px', alignItems: 'center' }}>
            <span style={{ color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }} onClick={onNavigateToHome}>
              Inicio
            </span>
            <span style={{ color: 'var(--text-muted)', fontSize: '13px', cursor: 'pointer' }} onClick={onNavigateToHome}>
              Cursos
            </span>
            <button
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--text-main)',
                cursor: 'pointer',
                marginLeft: '8px',
              }}
              onClick={onNavigateToHome}
              aria-label="Cerrar checkout"
            >
              <X size={24} />
            </button>
          </div>
        </header>
      )}

      <section
        style={{
          padding: isModal ? '0' : '64px 8%',
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          backgroundColor: isModal ? 'transparent' : 'var(--bg-main)',
        }}
      >
        {!isModal && (
          <div
            style={{
              width: '100%',
              maxWidth: '800px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'flex-start',
              flexWrap: 'wrap',
              gap: '20px',
              marginBottom: '24px',
            }}
          >
            <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
              <div
                style={{
                  width: '72px',
                  height: '72px',
                  backgroundColor: 'var(--primary)',
                  borderRadius: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 8px 32px rgba(var(--primary-rgb), 0.2)',
                  flexShrink: 0,
                }}
              >
                <ShieldCheck color="var(--primary-foreground, #ffffff)" size={36} />
              </div>
              <div>
                <h1
                  style={{
                    color: 'var(--text-main)',
                    fontSize: '24px',
                    margin: '0 0 8px 0',
                    fontWeight: 700,
                    letterSpacing: '-0.01em',
                    lineHeight: 1.2,
                  }}
                >
                  {courseTitle ? courseTitle.toUpperCase() : 'INSCRIPCIÓN A CURSO'}
                </h1>
                <span
                  style={{
                    backgroundColor: 'var(--bg-card)',
                    border: '1px solid var(--border-color)',
                    padding: '5px 10px',
                    borderRadius: '6px',
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                  }}
                >
                  PRECIO FINAL (IMPUESTOS INCLUIDOS SEGÚN RÉGIMEN DEL TITULAR)
                </span>
              </div>
            </div>

            <div style={{ textAlign: 'right' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                  gap: '6px',
                  color: 'var(--text-dim)',
                  fontSize: '10px',
                  letterSpacing: '0.1em',
                  marginBottom: '8px',
                }}
              >
                <Banknote size={14} color="var(--primary)" /> IMPORTE TOTAL
              </div>
              <div
                style={{
                  color: 'var(--text-main)',
                  fontSize: '36px',
                  fontWeight: 800,
                  fontFamily: 'var(--font-title)',
                  lineHeight: 1,
                }}
              >
                {resolvedPriceDisplay}
              </div>
            </div>
          </div>
        )}

        <div
          className={isModal ? 'checkout-modal-card' : 'glass-panel'}
          style={
            isModal
              ? undefined
              : {
                  width: '100%',
                  maxWidth: '800px',
                  padding: '40px',
                  borderRadius: '20px',
                  border: '1px solid var(--overlay-light)',
                  backgroundColor: 'var(--bg-card)',
                  boxShadow: '0 30px 70px rgba(0,0,0,0.35)',
                }
          }
        >
          {isCloseButtonVisible() && (
            <button
              onClick={onClose}
              aria-label="Cerrar ventana de pago"
              style={{
                float: 'right',
                background: 'none',
                border: 'none',
                color: 'var(--text-muted)',
                cursor: 'pointer',
                marginTop: '-12px',
                marginRight: '-12px',
              }}
            >
              <X size={24} />
            </button>
          )}

          {courseTitle && (
            <div
              style={{
                marginBottom: '20px',
                paddingBottom: '16px',
                borderBottom: '1px solid var(--overlay-light)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-end',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div>
                <span
                  style={{
                    fontSize: '10px',
                    color: 'var(--primary)',
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                  }}
                >
                  PROGRAMA SELECCIONADO
                </span>
                <h3 style={{ margin: '4px 0 0 0', fontSize: '18px', color: 'var(--text-main)', fontWeight: 800 }}>
                  {courseTitle}
                </h3>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '10px', color: 'var(--text-dim)', fontWeight: 700, letterSpacing: '0.08em' }}>
                  TOTAL A ABONAR
                </span>
                <div style={{ fontSize: '20px', fontWeight: 800, color: 'var(--primary)' }}>{resolvedPriceDisplay}</div>
              </div>
            </div>
          )}

          {/* Selector de método de pago */}
          <div
            style={{
              display: 'flex',
              borderBottom: '1px solid var(--overlay-light)',
              marginBottom: isModal ? '20px' : '28px',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setActiveTab('transfer');
                setErrorMsg(null);
              }}
              style={{
                flex: 1,
                textAlign: 'center',
                padding: isModal ? '12px' : '14px',
                cursor: 'pointer',
                background: 'none',
                border: 'none',
                color: activeTab === 'transfer' ? 'var(--primary)' : 'var(--text-dim)',
                borderBottom: activeTab === 'transfer' ? '2px solid var(--primary)' : '2px solid transparent',
                fontSize: isModal ? '11px' : '12px',
                fontWeight: 700,
                letterSpacing: '0.05em',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
              }}
            >
              <Landmark size={14} />
              TRANSFERENCIA / DEPÓSITO
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('card');
                setErrorMsg(null);
              }}
              style={{
                flex: 1,
                textAlign: 'center',
                padding: isModal ? '12px' : '14px',
                cursor: 'pointer',
                background: 'none',
                border: 'none',
                color: activeTab === 'card' ? 'var(--primary)' : 'var(--text-dim)',
                borderBottom: activeTab === 'card' ? '2px solid var(--primary)' : '2px solid transparent',
                fontSize: isModal ? '11px' : '12px',
                fontWeight: 600,
                letterSpacing: '0.05em',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                opacity: 0.85,
              }}
            >
              <CreditCard size={14} />
              TARJETA (PRÓXIMAMENTE)
            </button>
          </div>

          {activeTab === 'card' && (
            <div
              style={{
                width: '100%',
                textAlign: 'center',
                padding: '32px 20px',
                color: 'var(--text-muted)',
                backgroundColor: 'var(--overlay-light)',
                borderRadius: '12px',
                border: '1px solid var(--border-color)',
              }}
            >
              <CreditCard size={36} color="var(--primary)" style={{ margin: '0 auto 12px' }} />
              <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-main)', marginBottom: '6px' }}>
                Pasarela con tarjeta próximamente
              </div>
              <p style={{ margin: '0 auto 16px', fontSize: '12.5px', maxWidth: '420px', lineHeight: 1.55 }}>
                Por el momento las inscripciones se procesan mediante transferencia bancaria, depósito o billetera digital adjuntando la constancia de operación.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('transfer')}
                className="btn-primary"
                style={{ padding: '10px 18px', borderRadius: '8px', fontSize: '12px', fontWeight: 700 }}
              >
                Usar Transferencia / Depósito
              </button>
            </div>
          )}

          {activeTab === 'transfer' && (
            <div style={{ width: '100%' }}>
              {configuredAccounts.length > 0 ? (
                <div
                  className="checkout-accounts-grid"
                  style={{
                    display: 'grid',
                    gridTemplateColumns: configuredAccounts.length === 1 ? '1fr' : 'repeat(auto-fit, minmax(230px, 1fr))',
                    gap: isModal ? '14px' : '20px',
                  }}
                >
                  {configuredAccounts.map((acc) => (
                    <div
                      key={acc.id}
                      style={{
                        backgroundColor: 'var(--bg-main)',
                        border: '1px solid var(--border-color)',
                        borderTop: '3px solid var(--primary)',
                        borderRadius: '12px',
                        padding: isModal ? '16px' : '22px 20px',
                        textAlign: 'left',
                      }}
                    >
                      <div
                        style={{
                          color: 'var(--text-main)',
                          fontWeight: 800,
                          fontSize: '14px',
                          marginBottom: '6px',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                        }}
                      >
                        <Landmark size={15} color="var(--primary)" /> {acc.bankName}
                      </div>
                      {acc.holderName && (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                          Titular: <strong style={{ color: 'var(--text-main)' }}>{acc.holderName}</strong>
                        </div>
                      )}

                      <div style={{ marginBottom: acc.cci ? '10px' : 0 }}>
                        <div style={{ color: 'var(--text-dim)', fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.08em', marginBottom: '3px', textTransform: 'uppercase' }}>
                          {acc.accountLabel || 'NÚMERO DE CUENTA / CELULAR'}
                        </div>
                        <div style={{ color: 'var(--text-main)', fontSize: '12.5px', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                          <span style={{ wordBreak: 'break-all' }}>{acc.accountNumber}</span>
                          <button
                            type="button"
                            onClick={() => handleCopyValue(`${acc.id}-num`, acc.accountNumber)}
                            style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', padding: '4px', display: 'inline-flex', alignItems: 'center' }}
                            title="Copiar número"
                          >
                            {copiedAccountKey === `${acc.id}-num` ? <Check size={13} /> : <Copy size={13} />}
                          </button>
                        </div>
                      </div>

                      {acc.cci && (
                        <div>
                          <div style={{ color: 'var(--text-dim)', fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.08em', marginBottom: '3px' }}>
                            CCI
                          </div>
                          <div style={{ color: 'var(--text-main)', fontSize: '12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                            <span style={{ wordBreak: 'break-all' }}>{acc.cci}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyValue(`${acc.id}-cci`, acc.cci!)}
                              style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', padding: '4px', display: 'inline-flex', alignItems: 'center' }}
                              title="Copiar CCI"
                            >
                              {copiedAccountKey === `${acc.id}-cci` ? <Check size={13} /> : <Copy size={13} />}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  style={{
                    padding: '16px 18px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--bg-main)',
                    border: '1px solid var(--border-color)',
                    fontSize: '12.5px',
                    color: 'var(--text-muted)',
                    lineHeight: 1.55,
                  }}
                >
                  <strong style={{ color: 'var(--text-main)', display: 'block', marginBottom: '4px' }}>
                    Instrucciones de abono institucional — {brand.name}
                  </strong>
                  Realiza el depósito o transferencia en las cuentas oficiales informadas por la coordinación académica y adjunta aquí tu constancia para activar el curso.{' '}
                  <button
                    type="button"
                    onClick={handleContactSupport}
                    style={{ background: 'none', border: 'none', padding: 0, color: 'var(--primary)', fontWeight: 700, cursor: 'pointer', fontSize: '12.5px' }}
                  >
                    Consultar cuentas por soporte
                  </button>
                </div>
              )}

              {/* Uploader de Voucher de Transferencia */}
              <div
                style={{
                  margin: '20px 0 16px',
                  padding: '20px',
                  backgroundColor: 'var(--overlay-light)',
                  borderRadius: '12px',
                  border: '1px dashed var(--primary)',
                  display: voucherFile ? 'grid' : 'block',
                  gridTemplateColumns: voucherFile ? 'repeat(auto-fit, minmax(200px, 1fr))' : 'none',
                  gap: voucherFile ? '18px' : '0',
                  alignItems: voucherFile ? 'center' : 'stretch',
                  textAlign: voucherFile ? 'left' : 'center',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: voucherFile ? 'flex-start' : 'center' }}>
                  <h4 style={{ fontSize: '13px', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 6px 0' }}>
                    Adjunta tu Constancia de Depósito o Transferencia
                  </h4>
                  <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: '0 0 14px 0', maxWidth: '380px', lineHeight: 1.5 }}>
                    Sube la captura o PDF legible del voucher (JPG, PNG, WEBP o PDF, máx. 5 MB) para que administración valide tu inscripción.
                  </p>

                  <input
                    type="file"
                    id="voucherInput"
                    accept="image/*,application/pdf"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        setVoucherFile(e.target.files[0]);
                        setErrorMsg(null);
                      }
                    }}
                  />

                  <label
                    htmlFor="voucherInput"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '10px 18px',
                      backgroundColor: 'rgba(var(--primary-rgb), 0.1)',
                      border: '1px solid var(--primary)',
                      borderRadius: '8px',
                      color: 'var(--primary)',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      maxWidth: '100%',
                    }}
                  >
                    <UploadCloud size={16} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {voucherFile ? voucherFile.name : 'Seleccionar Comprobante'}
                    </span>
                  </label>
                </div>

                {voucherFile && (
                  <div
                    style={{
                      borderRadius: '8px',
                      overflow: 'hidden',
                      border: '1px solid var(--border-color)',
                      maxHeight: '170px',
                      minHeight: '96px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: 'var(--bg-main)',
                      position: 'relative',
                      padding: '8px',
                    }}
                  >
                    {voucherPreviewUrl ? (
                      <img
                        src={voucherPreviewUrl}
                        alt="Vista previa del comprobante"
                        style={{
                          maxHeight: '150px',
                          maxWidth: '100%',
                          objectFit: 'contain',
                          borderRadius: '6px',
                        }}
                      />
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text-main)', fontWeight: 600 }}>
                        <FileText size={20} color="var(--primary)" /> {voucherFile.name}
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setVoucherFile(null);
                      }}
                      style={{
                        position: 'absolute',
                        top: '10px',
                        right: '10px',
                        backgroundColor: 'rgba(239, 68, 68, 0.92)',
                        border: 'none',
                        borderRadius: '50%',
                        width: '24px',
                        height: '24px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#fff',
                        cursor: 'pointer',
                      }}
                      title="Eliminar comprobante"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>

              {/* Aviso Tributario SUNAT (Fase C.1.2) */}
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  fontSize: '11px',
                  color: 'var(--text-muted)',
                  lineHeight: 1.55,
                  textAlign: 'left',
                }}
              >
                <Info size={15} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  <strong style={{ color: 'var(--text-main)' }}>Transparencia Tributaria (SUNAT):</strong> Esta plataforma únicamente recepciona y valida constancias de depósito o transferencia para activar tu acceso académico. Esta operación no emite ni reemplaza Boletas de Venta o Facturas Electrónicas SUNAT, las cuales son emitidas por la institución titular tras verificar el abono.
                </span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              style={{
                padding: '12px',
                backgroundColor: 'rgba(244, 67, 54, 0.1)',
                border: '1px solid #f44336',
                color: '#f44336',
                borderRadius: '8px',
                fontSize: '12px',
                textAlign: 'center',
                marginTop: '16px',
              }}
            >
              {errorMsg}
            </div>
          )}

          {!isSuccess && activeTab === 'transfer' && (
            <div style={{ width: '100%', marginTop: isModal ? '20px' : '32px', textAlign: 'center' }}>
              <button
                type="button"
                onClick={handlePaymentSubmit}
                disabled={loading}
                className="btn-primary"
                style={{
                  width: '400px',
                  maxWidth: '100%',
                  padding: isModal ? '12px' : '15px',
                  justifyContent: 'center',
                  fontSize: isModal ? '12px' : '13.5px',
                  letterSpacing: '0.08em',
                  opacity: loading ? 0.7 : 1,
                }}
              >
                {loading ? 'ENVIANDO COMPROBANTE...' : 'ENVIAR COMPROBANTE PARA VALIDACIÓN'}{' '}
                {!loading && <ArrowRight size={16} />}
              </button>

              <p
                style={{
                  color: 'var(--text-dim)',
                  fontSize: '11px',
                  lineHeight: '1.6',
                  maxWidth: '500px',
                  margin: '14px auto 0',
                }}
              >
                ¿Tienes consultas sobre tu operación? Contáctanos por nuestro canal de asistencia{' '}
                <button
                  type="button"
                  onClick={handleContactSupport}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: 'var(--primary)',
                    cursor: 'pointer',
                    fontWeight: 700,
                    fontSize: '11px',
                  }}
                >
                  aquí
                </button>
                .
              </p>
            </div>
          )}
        </div>
      </section>

      {!isModal && (
        <footer
          style={{
            background: 'var(--bg-main)',
            padding: '0 8% 40px',
            width: '100%',
          }}
        >
          <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
            <StudentFooter />
          </div>
        </footer>
      )}
    </div>
  );

  if (isModal) {
    return <div className="checkout-modal-overlay">{content}</div>;
  }

  return content;
};
