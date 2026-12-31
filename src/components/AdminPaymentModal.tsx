import React, { useState } from 'react';
import {
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Printer,
  Ban,
  CheckCircle2,
  Landmark,
  Banknote,
  FileText,
  UploadCloud,
  ExternalLink,
} from 'lucide-react';
import { paymentService } from '../services/api';
import { emailNotificationService } from '../services/emailNotificationService';

interface AdminPaymentModalProps {
  payment: any;
  onClose: () => void;
  onStatusUpdate?: (newStatus?: string) => void;
}

export const AdminPaymentModal: React.FC<AdminPaymentModalProps> = ({ payment, onClose, onStatusUpdate }) => {
  const [isActivating, setIsActivating] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);

  const [taxDocUrlInput, setTaxDocUrlInput] = useState<string>(payment?.taxDocumentUrl || '');
  const [currentTaxDocUrl, setCurrentTaxDocUrl] = useState<string | null>(payment?.taxDocumentUrl || null);
  const [uploadingTaxDoc, setUploadingTaxDoc] = useState(false);
  const [taxDocMessage, setTaxDocMessage] = useState<string | null>(null);

  if (!payment) return null;

  const handleActivate = async () => {
    setActionError(null);
    setIsActivating(true);
    try {
      await paymentService.updatePaymentStatus(
        payment.id,
        'APROBADO',
        currentTaxDocUrl ? { taxDocumentUrl: currentTaxDocUrl } : undefined
      );
      if (payment.userEmail) {
        void emailNotificationService.notifyPaymentApproved(
          payment.userEmail,
          payment.userName || 'Estudiante',
          payment.course || 'Curso'
        );
      }
      window.setTimeout(() => {
        if (onStatusUpdate) onStatusUpdate('approved');
        onClose();
      }, 1200);
    } catch {
      setIsActivating(false);
      setActionError('No se pudo aprobar el pago. Verifica tu conexión e inténtalo nuevamente.');
    }
  };

  const handleReject = async () => {
    setActionError(null);
    setIsRejecting(true);
    try {
      await paymentService.updatePaymentStatus(payment.id, 'RECHAZADO');
      window.setTimeout(() => {
        if (onStatusUpdate) onStatusUpdate('rejected');
        onClose();
      }, 1200);
    } catch {
      setIsRejecting(false);
      setActionError('No se pudo rechazar el pago.');
    }
  };

  const handleSaveTaxDocUrl = async () => {
    if (!taxDocUrlInput.trim()) return;
    setUploadingTaxDoc(true);
    setTaxDocMessage(null);
    try {
      const savedUrl = await paymentService.attachTaxDocument(payment.id, { url: taxDocUrlInput.trim() });
      if (savedUrl) {
        setCurrentTaxDocUrl(savedUrl);
        setTaxDocMessage('Comprobante SUNAT vinculado correctamente.');
        onStatusUpdate?.();
      }
    } catch {
      setTaxDocMessage('Error al vincular el comprobante SUNAT.');
    } finally {
      setUploadingTaxDoc(false);
    }
  };

  const handleUploadTaxDocFile = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setTaxDocMessage('El archivo supera los 5 MB permitidos.');
      return;
    }
    setUploadingTaxDoc(true);
    setTaxDocMessage(null);
    try {
      const savedUrl = await paymentService.attachTaxDocument(payment.id, { file });
      if (savedUrl) {
        setCurrentTaxDocUrl(savedUrl);
        setTaxDocUrlInput(savedUrl);
        setTaxDocMessage('PDF/imagen de Boleta o Factura SUNAT adjuntado.');
        onStatusUpdate?.();
      }
    } catch {
      setTaxDocMessage('No se pudo subir el comprobante SUNAT.');
    } finally {
      setUploadingTaxDoc(false);
    }
  };

  const handlePrintVoucher = () => {
    if (!payment.comprobanteUrl) return;
    const win = window.open('', '_blank', 'width=840,height=700');
    if (!win) return;
    win.document.write(`
      <!doctype html>
      <html lang="es">
        <head>
          <meta charset="utf-8" />
          <title>Constancia de Pago - ${String(payment.id)}</title>
          <style>
            body { font-family: system-ui, sans-serif; padding: 24px; color: #111827; }
            .meta { margin-bottom: 16px; padding-bottom: 12px; border-bottom: 1px solid #e5e7eb; font-size: 13px; }
            img { max-width: 100%; max-height: 82vh; object-fit: contain; display: block; margin: 0 auto; }
          </style>
        </head>
        <body>
          <div class="meta">
            <strong>Validación Interna de Abono</strong><br/>
            Alumno: ${String(payment.userName || '')} (${String(payment.userEmail || '')})<br/>
            Programa: ${String(payment.course || '')} — Monto: ${String(payment.amount || '')} — Fecha: ${String(payment.date || '')}
          </div>
          <img src="${String(payment.comprobanteUrl)}" alt="Comprobante" onload="window.print();" />
        </body>
      </html>
    `);
    win.document.close();
  };

  const isPdfVoucher =
    typeof payment.comprobanteUrl === 'string' &&
    (payment.comprobanteUrl.startsWith('data:application/pdf') ||
      payment.comprobanteUrl.toLowerCase().includes('.pdf'));

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.82)',
        backdropFilter: 'blur(4px)',
        zIndex: 100,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
    >
      <div
        className="payment-modal-container"
        style={{
          position: 'relative',
          width: '960px',
          maxWidth: '95vw',
          maxHeight: '90vh',
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--border-color)',
          borderRadius: '24px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {isActivating && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'var(--bg-card)',
              opacity: 0.97,
              zIndex: 50,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backdropFilter: 'blur(8px)',
              padding: '24px',
              textAlign: 'center',
            }}
          >
            <CheckCircle2 size={72} color="#22c55e" />
            <h3
              style={{
                marginTop: '24px',
                fontSize: '26px',
                fontWeight: 800,
                color: 'var(--text-main)',
                textTransform: 'uppercase',
              }}
            >
              Pago Aprobado y Acceso Activado
            </h3>
            <p style={{ color: '#22c55e', fontSize: '15px', fontWeight: 500, marginTop: '8px' }}>
              El estudiante ya cuenta con acceso al programa seleccionado.
            </p>
          </div>
        )}

        {isRejecting && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              backgroundColor: 'var(--bg-card)',
              opacity: 0.97,
              zIndex: 50,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              backdropFilter: 'blur(8px)',
              padding: '24px',
              textAlign: 'center',
            }}
          >
            <Ban size={72} color="#ef4444" />
            <h3
              style={{
                marginTop: '24px',
                fontSize: '26px',
                fontWeight: 800,
                color: 'var(--text-main)',
                textTransform: 'uppercase',
              }}
            >
              Pago Observado / Rechazado
            </h3>
            <p style={{ color: '#ef4444', fontSize: '15px', fontWeight: 500, marginTop: '8px' }}>
              El estado del comprobante fue actualizado a rechazado.
            </p>
          </div>
        )}

        {/* Header */}
        <div
          className="payment-modal-header"
          style={{
            padding: '20px 28px',
            borderBottom: '1px solid var(--overlay-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <ShieldCheck size={22} color="var(--primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 700, margin: 0, color: 'var(--text-main)' }}>
              Detalle de Validación de Pago
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar detalle"
            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div
          className="payment-modal-body"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: '28px',
            padding: '28px',
          }}
        >
          {/* Left Column */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <section>
              <h3
                style={{
                  fontSize: '10px',
                  color: 'var(--primary)',
                  letterSpacing: '0.15em',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  marginBottom: '14px',
                }}
              >
                INFORMACIÓN DEL ESTUDIANTE
              </h3>

              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                {payment.avatarUrl ? (
                  <img
                    src={payment.avatarUrl}
                    alt={payment.userName}
                    style={{ width: '46px', height: '46px', borderRadius: '12px', objectFit: 'cover', flexShrink: 0 }}
                  />
                ) : (
                  <div
                    style={{
                      width: '46px',
                      height: '46px',
                      borderRadius: '12px',
                      backgroundColor: (payment.avatarColor || '#3b82f6') + '22',
                      border: `1px solid ${(payment.avatarColor || '#3b82f6')}44`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: payment.avatarColor || '#3b82f6',
                      fontWeight: 700,
                      fontSize: '15px',
                    }}
                  >
                    {payment.initials}
                  </div>
                )}
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main)', marginBottom: '2px' }}>
                    {payment.userName}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', wordBreak: 'break-all' }}>
                    {payment.userEmail}
                  </div>
                </div>
              </div>

              <div
                style={{
                  backgroundColor: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderBottom: '1px solid var(--border-color)',
                    gap: '8px',
                  }}
                >
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>ID de Operación</span>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-main)' }}>
                    {String(payment.id).slice(0, 14)}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 14px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Estado Actual</span>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--primary)' }}>{payment.status}</span>
                </div>
              </div>
            </section>

            {/* Course Details */}
            <section>
              <h3
                style={{
                  fontSize: '10px',
                  color: 'var(--primary)',
                  letterSpacing: '0.15em',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  marginBottom: '14px',
                }}
              >
                DETALLES DE LA OPERACIÓN
              </h3>

              <div
                style={{
                  backgroundColor: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '18px',
                }}
              >
                <div style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main)', marginBottom: '14px' }}>
                  {payment.course}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Banknote size={14} color="var(--primary)" /> Monto Declarado
                    </span>
                    <span style={{ fontSize: '15px', fontWeight: 800, color: 'var(--text-main)' }}>{payment.amount}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Fecha de Envío</span>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>{payment.date}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Canal</span>
                    <span
                      style={{
                        fontSize: '12px',
                        fontWeight: 600,
                        color: 'var(--text-main)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                      }}
                    >
                      <Landmark size={12} color="var(--text-muted)" /> Depósito / Transferencia
                    </span>
                  </div>
                </div>
              </div>
            </section>

            {/* SUNAT Electronic Receipt Attachment (Fase C.1.2) */}
            <section>
              <h3
                style={{
                  fontSize: '10px',
                  color: 'var(--primary)',
                  letterSpacing: '0.15em',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  marginBottom: '10px',
                }}
              >
                BOLETA / FACTURA ELECTRÓNICA SUNAT (OPCIONAL)
              </h3>
              <div
                style={{
                  backgroundColor: 'var(--bg-main)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '12px',
                  padding: '14px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  Adjunta el PDF o enlace del comprobante electrónico emitido en SUNAT/PSE para que el alumno pueda descargarlo desde su historial de pagos.
                </p>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="url"
                    value={taxDocUrlInput}
                    onChange={(e) => setTaxDocUrlInput(e.target.value)}
                    placeholder="https://.../boleta-sunat.pdf"
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-card)',
                      color: 'var(--text-main)',
                      fontSize: '12px',
                      outline: 'none',
                    }}
                  />
                  <button
                    type="button"
                    disabled={uploadingTaxDoc || !taxDocUrlInput.trim()}
                    onClick={handleSaveTaxDocUrl}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: '1px solid var(--primary)',
                      backgroundColor: 'rgba(var(--primary-rgb), 0.12)',
                      color: 'var(--primary)',
                      fontSize: '11px',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Vincular
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                  <label
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '7px 12px',
                      borderRadius: '8px',
                      backgroundColor: 'var(--overlay-light)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <UploadCloud size={13} color="var(--primary)" />
                    {uploadingTaxDoc ? 'Subiendo...' : 'Subir PDF/Imagen SUNAT'}
                    <input
                      type="file"
                      accept="application/pdf,image/*"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        if (e.target.files?.[0]) {
                          void handleUploadTaxDocFile(e.target.files[0]);
                        }
                      }}
                    />
                  </label>

                  {currentTaxDocUrl && (
                    <a
                      href={currentTaxDocUrl}
                      target="_blank"
                      rel="noreferrer"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontSize: '11px',
                        fontWeight: 700,
                        color: '#22c55e',
                        textDecoration: 'none',
                      }}
                    >
                      <FileText size={13} /> Ver Comprobante SUNAT <ExternalLink size={11} />
                    </a>
                  )}
                </div>

                {taxDocMessage && (
                  <div style={{ fontSize: '11px', color: 'var(--primary)', fontWeight: 600 }}>{taxDocMessage}</div>
                )}
              </div>
            </section>
          </div>

          {/* Right Column: Receipt Image / PDF */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
              <h3
                style={{
                  fontSize: '10px',
                  color: 'var(--primary)',
                  letterSpacing: '0.15em',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  margin: 0,
                }}
              >
                CONSTANCIA ENVIADA POR EL ALUMNO
              </h3>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  title="Alejar"
                  onClick={() => setZoomLevel((z) => Math.max(0.6, Number((z - 0.2).toFixed(2))))}
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--overlay-light)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-main)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  type="button"
                  title="Acercar"
                  onClick={() => setZoomLevel((z) => Math.min(2.4, Number((z + 0.2).toFixed(2))))}
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--overlay-light)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-main)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  title="Rotar 90°"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--overlay-light)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-main)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                >
                  <RotateCw size={14} />
                </button>
                <button
                  type="button"
                  title="Imprimir comprobante"
                  onClick={handlePrintVoucher}
                  disabled={!payment.comprobanteUrl}
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '6px',
                    backgroundColor: 'var(--overlay-light)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-main)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: payment.comprobanteUrl ? 'pointer' : 'not-allowed',
                    opacity: payment.comprobanteUrl ? 1 : 0.45,
                  }}
                >
                  <Printer size={14} />
                </button>
              </div>
            </div>

            <div
              style={{
                flexGrow: 1,
                backgroundColor: 'var(--bg-main)',
                border: '1px solid var(--overlay-light)',
                borderRadius: '16px',
                minHeight: '380px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'auto',
                padding: '16px',
              }}
            >
              {payment.comprobanteUrl ? (
                isPdfVoucher ? (
                  <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                    <FileText size={48} color="var(--primary)" />
                    <span style={{ fontSize: '13px', color: 'var(--text-main)', fontWeight: 700 }}>
                      Comprobante en formato PDF
                    </span>
                    <a
                      href={payment.comprobanteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-primary"
                      style={{ padding: '10px 18px', borderRadius: '8px', fontSize: '12px', fontWeight: 700, textDecoration: 'none' }}
                    >
                      Abrir PDF en nueva pestaña
                    </a>
                  </div>
                ) : (
                  <img
                    src={payment.comprobanteUrl}
                    alt="Comprobante de pago"
                    style={{
                      maxWidth: '100%',
                      maxHeight: '420px',
                      objectFit: 'contain',
                      transform: `scale(${zoomLevel}) rotate(${rotation}deg)`,
                      transition: 'transform 0.2s ease',
                    }}
                  />
                )
              ) : (
                <span style={{ color: 'var(--text-muted)', fontSize: '13px' }}>Sin comprobante adjunto</span>
              )}
            </div>
          </div>
        </div>

        {actionError && (
          <div style={{ margin: '0 28px 16px', padding: '10px 14px', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.12)', border: '1px solid rgba(239,68,68,0.35)', color: '#ef4444', fontSize: '12px' }}>
            {actionError}
          </div>
        )}

        {/* Footer Actions */}
        <div
          className="payment-modal-footer"
          style={{
            padding: '20px 28px',
            backgroundColor: 'var(--bg-main)',
            borderTop: '1px solid var(--border-color)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          <button
            onClick={onClose}
            style={{
              padding: '11px 22px',
              borderRadius: '8px',
              background: 'transparent',
              border: '1px solid var(--overlay-medium)',
              color: 'var(--text-muted)',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cerrar
          </button>
          <div className="payment-modal-footer-actions" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button
              onClick={handleReject}
              style={{
                padding: '11px 20px',
                borderRadius: '8px',
                background: 'transparent',
                border: '1px solid rgba(239,68,68,0.35)',
                color: '#ef4444',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Ban size={16} /> Rechazar Pago
            </button>
            <button
              onClick={handleActivate}
              className="btn-primary"
              style={{
                padding: '11px 22px',
                borderRadius: '8px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <CheckCircle2 size={16} /> Validar y Activar Acceso
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
