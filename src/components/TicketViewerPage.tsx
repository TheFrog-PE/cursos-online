import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Clock,
  AlertCircle,
  ShieldAlert,
  FileImage,
  Download,
  Send,
  CheckCircle2,
  UploadCloud,
  X,
} from 'lucide-react';
import type { TicketData } from '../types/ticket';
import { supportService } from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export const TicketViewerPage: React.FC = () => {
  const { ticketId } = useParams<{ ticketId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [ticket, setTicket] = useState<TicketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  const [newMessage, setNewMessage] = useState('');
  const [chatFile, setChatFile] = useState<File | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const loadTicket = useCallback(async () => {
    if (!user) return;
    try {
      const res = await supportService.getTicketById(ticketId || '');
      const data = res.ticket || res;
      const ownerId = data.userId || data.user_id || data.user?.id || null;
      const ownerEmail = (data.user?.email || '').toLowerCase().trim();
      const isOwnerOrAdmin =
        user.role === 'ADMIN' ||
        (ownerId && String(ownerId) === String(user.id)) ||
        (ownerEmail && ownerEmail === user.email.toLowerCase().trim());

      if (!isOwnerOrAdmin) {
        setAccessDenied(true);
        setTicket(null);
        return;
      }

      setAccessDenied(false);
      setTicket({
        id: data.id,
        userId: ownerId,
        userEmail: ownerEmail || null,
        title: data.title,
        description: data.description,
        date: new Date(data.date).toLocaleDateString('es-PE'),
        status: data.status === 'ABIERTO' ? 'Abierto' : 'Resuelto',
        image: data.image,
        imageName: null,
        messages:
          data.messages?.map((m: any) => ({
            id: m.id,
            sender: m.sender,
            text: m.text,
            image: m.image,
            date: new Date(m.date).toLocaleString('es-PE'),
            devName: m.devName,
          })) || [],
        adminAgreedToClose: data.adminAgreedToClose,
        devAgreedToClose: data.devAgreedToClose,
      });
    } catch {
      setTicket(null);
    } finally {
      setLoading(false);
    }
  }, [ticketId, user]);

  useEffect(() => {
    let active = true;
    const fetchTicket = async () => {
      if (active) {
        await loadTicket();
      }
    };
    fetchTicket();
    return () => {
      active = false;
    };
  }, [loadTicket]);

  const handleSendMessage = async () => {
    if (!ticket || !user) return;
    if (!newMessage.trim() && !chatFile) return;

    if (chatFile && chatFile.size > 5 * 1024 * 1024) {
      showToast('El archivo supera el límite de 5 MB.');
      return;
    }

    try {
      const formData = new FormData();
      const senderLabel = user.role === 'ADMIN' ? 'Admin' : 'Student';
      formData.append('sender', senderLabel);
      formData.append('text', newMessage.trim());
      formData.append('devName', user.name);
      if (chatFile) {
        formData.append('file', chatFile);
      }

      await supportService.addMessage(ticket.id, formData);
      setNewMessage('');
      setChatFile(null);
      await loadTicket();
    } catch {
      showToast('Error al enviar mensaje');
    }
  };

  const handleSolveTicket = async () => {
    if (!ticket || !user) return;
    try {
      await supportService.resolveTicket(ticket.id);
      showToast('Ticket marcado como resuelto');
      await loadTicket();
    } catch {
      showToast('Error al cerrar el ticket');
    }
  };

  const handleBack = () => {
    navigate(user?.role === 'ADMIN' ? '/admin' : '/soporte');
  };

  if (loading) {
    return (
      <div style={{ color: 'var(--text-main)', padding: '40px', textAlign: 'center' }}>
        Cargando ticket...
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div
        style={{
          minHeight: '100vh',
          backgroundColor: 'var(--bg-main)',
          color: 'var(--text-main)',
          fontFamily: 'var(--font-body)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          textAlign: 'center',
        }}
      >
        <ShieldAlert size={48} color="#ef4444" style={{ marginBottom: '16px' }} />
        <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px' }}>Acceso restringido</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px', maxWidth: '420px', fontSize: '14px' }}>
          Solo el titular que creó este ticket o un Administrador autorizado puede acceder a esta conversación.
        </p>
        <button
          onClick={handleBack}
          style={{
            padding: '10px 20px',
            backgroundColor: 'var(--primary)',
            color: 'var(--primary-foreground, #ffffff)',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontWeight: 700,
          }}
        >
          <ArrowLeft size={16} /> Volver
        </button>
      </div>
    );
  }

  if (!ticket) {
    return (
      <div
        style={{
          minHeight: '100vh',
          backgroundColor: 'var(--bg-main)',
          color: 'var(--text-main)',
          fontFamily: 'var(--font-body)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          textAlign: 'center',
        }}
      >
        <AlertCircle size={48} color="#ef4444" style={{ marginBottom: '16px' }} />
        <h1 style={{ fontSize: '22px', fontWeight: 800, marginBottom: '8px' }}>Ticket no encontrado</h1>
        <p style={{ color: 'var(--text-muted)', marginBottom: '24px' }}>
          El ticket solicitado no existe o no está disponible.
        </p>
        <button
          onClick={handleBack}
          style={{
            padding: '10px 20px',
            backgroundColor: 'var(--overlay-medium)',
            color: 'var(--text-main)',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          <ArrowLeft size={16} /> Volver
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: 'var(--bg-main)',
        color: 'var(--text-main)',
        fontFamily: 'var(--font-body)',
        padding: 'clamp(16px, 4vw, 40px)',
      }}
    >
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <button
          onClick={handleBack}
          style={{
            marginBottom: '16px',
            padding: '8px 14px',
            backgroundColor: 'var(--overlay-light)',
            border: '1px solid var(--border-color)',
            color: 'var(--text-main)',
            borderRadius: '8px',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '12px',
            fontWeight: 600,
          }}
        >
          <ArrowLeft size={14} /> Volver a Soporte
        </button>

        <div
          className="glass-panel"
          style={{
            borderRadius: '16px',
            overflow: 'hidden',
            border: '1px solid var(--border-color)',
          }}
        >
          <div style={{ padding: 'clamp(18px, 4vw, 32px)', borderBottom: '1px solid var(--border-color)' }}>
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                flexWrap: 'wrap',
                gap: '12px',
                marginBottom: '16px',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '10px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: '11px',
                      color: 'var(--primary)',
                      fontWeight: 800,
                      letterSpacing: '0.08em',
                      wordBreak: 'break-all',
                    }}
                  >
                    TICKET #{ticket.id}
                  </span>
                  <span
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      backgroundColor:
                        ticket.status === 'Abierto' ? 'rgba(245,158,11,0.12)' : 'rgba(34,197,94,0.12)',
                      color: ticket.status === 'Abierto' ? '#f59e0b' : '#22c55e',
                      padding: '4px 10px',
                      borderRadius: '20px',
                      fontSize: '10px',
                      fontWeight: 700,
                    }}
                  >
                    <span
                      style={{
                        width: '5px',
                        height: '5px',
                        borderRadius: '50%',
                        backgroundColor: 'currentColor',
                      }}
                    />
                    {ticket.status.toUpperCase()}
                  </span>
                </div>
                <h1
                  style={{
                    fontSize: 'clamp(20px, 4vw, 26px)',
                    fontWeight: 800,
                    color: 'var(--text-main)',
                    margin: 0,
                    fontFamily: 'var(--font-title)',
                  }}
                >
                  {ticket.title}
                </h1>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text-muted)', fontSize: '12px' }}>
                <Clock size={14} /> {ticket.date}
              </div>
            </div>

            <div
              style={{
                marginTop: '16px',
                padding: '16px',
                backgroundColor: 'var(--overlay-light)',
                borderRadius: '12px',
                fontSize: '14px',
                lineHeight: 1.6,
                color: 'var(--text-main)',
                whiteSpace: 'pre-wrap',
              }}
            >
              {ticket.description}
            </div>
          </div>

          {ticket.image && (
            <div
              style={{
                padding: 'clamp(18px, 4vw, 32px)',
                backgroundColor: 'var(--overlay-light)',
                borderBottom: '1px solid var(--border-color)',
              }}
            >
              <h3
                style={{
                  fontSize: '13px',
                  fontWeight: 700,
                  color: 'var(--text-main)',
                  marginBottom: '14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <FileImage size={16} color="var(--primary)" /> Archivo Adjunto
              </h3>
              <div
                style={{
                  position: 'relative',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--bg-card-alt)',
                }}
              >
                <img
                  src={ticket.image}
                  alt="Captura adjunta"
                  style={{ width: '100%', display: 'block', maxHeight: '460px', objectFit: 'contain' }}
                />
                <a
                  href={ticket.image}
                  download={ticket.imageName || 'adjunto.webp'}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    position: 'absolute',
                    top: '12px',
                    right: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '7px 12px',
                    backgroundColor: 'rgba(15, 23, 42, 0.78)',
                    color: '#ffffff',
                    textDecoration: 'none',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontWeight: 600,
                  }}
                >
                  <Download size={14} /> Descargar
                </a>
              </div>
            </div>
          )}

          <div style={{ padding: 'clamp(18px, 4vw, 32px)', backgroundColor: 'var(--bg-card)' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 700, color: 'var(--text-main)', marginBottom: '20px' }}>
              Historial de Conversación
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginBottom: '28px' }}>
              {(!ticket.messages || ticket.messages.length === 0) && (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px', padding: '20px' }}>
                  Aún no hay mensajes en este ticket.
                </div>
              )}
              {ticket.messages &&
                ticket.messages.map((msg) => {
                  const isAdminMsg = msg.sender === 'Admin' || msg.sender === 'Soporte';
                  const isMine =
                    (user?.role === 'ADMIN' && isAdminMsg) || (user?.role !== 'ADMIN' && !isAdminMsg);
                  const authorLabel = isAdminMsg
                    ? msg.devName || 'Soporte Institucional'
                    : msg.devName || 'Estudiante';

                  return (
                    <div
                      key={msg.id}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: isMine ? 'flex-end' : 'flex-start',
                      }}
                    >
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px', padding: '0 4px' }}>
                        {authorLabel} • {msg.date}
                      </div>
                      <div
                        style={{
                          maxWidth: '88%',
                          backgroundColor: isMine ? 'rgba(var(--primary-rgb), 0.16)' : 'var(--bg-card-alt)',
                          border: '1px solid',
                          borderColor: isMine ? 'rgba(var(--primary-rgb), 0.4)' : 'var(--border-color)',
                          padding: '14px',
                          borderRadius: '12px',
                        }}
                      >
                        {msg.text && (
                          <div
                            style={{
                              fontSize: '14px',
                              lineHeight: 1.5,
                              whiteSpace: 'pre-wrap',
                              color: 'var(--text-main)',
                            }}
                          >
                            {msg.text}
                          </div>
                        )}
                        {msg.image && (
                          <div
                            style={{
                              marginTop: msg.text ? '10px' : '0',
                              borderRadius: '8px',
                              overflow: 'hidden',
                              border: '1px solid var(--border-color)',
                            }}
                          >
                            <img
                              src={msg.image}
                              alt="Adjunto"
                              style={{ display: 'block', maxWidth: '100%', maxHeight: '280px' }}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>

            {ticket.status === 'Abierto' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div
                  style={{
                    backgroundColor: 'var(--bg-card-alt)',
                    borderRadius: '12px',
                    border: '1px solid var(--border-color)',
                    padding: '14px',
                  }}
                >
                  {chatFile && (
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '12px',
                        backgroundColor: 'var(--overlay-light)',
                        padding: '8px',
                        borderRadius: '8px',
                      }}
                    >
                      <FileImage size={14} color="var(--primary)" />
                      <span style={{ fontSize: '12px', color: 'var(--text-main)', flexGrow: 1 }}>
                        {chatFile.name}
                      </span>
                      <button
                        onClick={() => setChatFile(null)}
                        style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}

                  <textarea
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Escribe una respuesta..."
                    style={{
                      width: '100%',
                      background: 'none',
                      border: 'none',
                      color: 'var(--text-main)',
                      fontSize: '14px',
                      outline: 'none',
                      resize: 'none',
                    }}
                    rows={3}
                  />

                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '8px',
                      flexWrap: 'wrap',
                      gap: '8px',
                    }}
                  >
                    <label
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        color: 'var(--text-muted)',
                        fontSize: '12px',
                        cursor: 'pointer',
                        padding: '6px 12px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--overlay-light)',
                      }}
                    >
                      <UploadCloud size={14} /> Adjuntar imagen
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          if (e.target.files?.[0]) setChatFile(e.target.files[0]);
                        }}
                      />
                    </label>

                    <button
                      onClick={handleSendMessage}
                      disabled={!newMessage.trim() && !chatFile}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '8px 16px',
                        borderRadius: '6px',
                        backgroundColor: 'var(--primary)',
                        color: 'var(--primary-foreground, #ffffff)',
                        fontSize: '13px',
                        fontWeight: 700,
                        border: 'none',
                        cursor: !newMessage.trim() && !chatFile ? 'not-allowed' : 'pointer',
                        opacity: !newMessage.trim() && !chatFile ? 0.5 : 1,
                      }}
                    >
                      Enviar <Send size={14} />
                    </button>
                  </div>
                </div>

                {user?.role === 'ADMIN' && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                      paddingTop: '12px',
                      borderTop: '1px solid var(--border-color)',
                    }}
                  >
                    <button
                      onClick={handleSolveTicket}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '11px 22px',
                        backgroundColor: '#22c55e',
                        color: '#052e16',
                        fontSize: '13px',
                        fontWeight: 700,
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                      }}
                    >
                      <CheckCircle2 size={16} /> Marcar como Ticket Resuelto
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'center',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '16px',
                  backgroundColor: 'rgba(34,197,94,0.12)',
                  color: '#22c55e',
                  borderRadius: '8px',
                  fontWeight: 600,
                  fontSize: '14px',
                }}
              >
                <CheckCircle2 size={18} /> Este ticket ha sido resuelto y cerrado.
              </div>
            )}
          </div>
        </div>
      </div>

      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            bottom: '24px',
            left: '50%',
            transform: 'translateX(-50%)',
            backgroundColor: '#22c55e',
            color: '#052e16',
            padding: '12px 24px',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 700,
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
            zIndex: 1000,
          }}
        >
          <CheckCircle2 size={16} /> {toastMessage}
        </div>
      )}
    </div>
  );
};
