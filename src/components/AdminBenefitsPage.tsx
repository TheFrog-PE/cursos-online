import React, { useState, useEffect } from 'react';
import {
  Tag,
  Plus,
  Search,
  Edit2,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  Calendar,
  Power,
  X,
  CheckCircle2,
} from 'lucide-react';
import { communityService } from '../services/communityService';
import {
  BENEFIT_CATEGORIES,
  type Benefit,
  type BenefitCategory,
} from '../types/benefits';
import { openSafeExternalUrl } from '../utils/security';

const emptyForm = {
  id: '',
  title: '',
  partner: '',
  category: 'Educación' as BenefitCategory,
  discountLabel: '20% OFF',
  couponCode: '',
  description: '',
  terms: '',
  validUntil: '2026-12-31',
  redeemUrl: '',
  status: 'Activo' as 'Activo' | 'Pausado',
  featured: false,
};

export const AdminBenefitsPage: React.FC = () => {
  const [benefits, setBenefits] = useState<Benefit[]>(() => communityService.getBenefits());
  const [search, setSearch] = useState('');
  const [filterCat, setFilterCat] = useState<string>('Todos');
  const [form, setForm] = useState(emptyForm);
  const [isEditing, setIsEditing] = useState(false);
  const [showFormModal, setShowFormModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    void communityService.syncFromSupabase().then(() => {
      setBenefits(communityService.getBenefits());
    });
  }, []);

  const filtered = benefits.filter(b => {
    const matchCat = filterCat === 'Todos' || b.category === filterCat;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      b.title.toLowerCase().includes(q) ||
      b.partner.toLowerCase().includes(q) ||
      b.couponCode.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const handleSave = () => {
    if (!form.title.trim() || !form.partner.trim() || !form.couponCode.trim()) {
      setError('El título, la marca/convenio y el código de cupón son obligatorios.');
      return;
    }

    const benefitToSave: Benefit = {
      id: isEditing && form.id ? form.id : `ben-${Date.now()}`,
      title: form.title.trim(),
      partner: form.partner.trim(),
      category: form.category,
      discountLabel: form.discountLabel.trim() || 'DESCUENTO',
      couponCode: form.couponCode.trim().toUpperCase(),
      description: form.description.trim() || 'Beneficio exclusivo para miembros activos del club.',
      terms: form.terms.trim() || 'Aplica presentando el código vigente.',
      validUntil: form.validUntil || '2026-12-31',
      redeemUrl: form.redeemUrl.trim(),
      status: form.status,
      featured: form.featured,
      createdAt: new Date().toISOString(),
    };

    const next = communityService.upsertBenefit(benefitToSave);
    setBenefits(next);
    setError(null);
    setFeedback(isEditing ? 'Beneficio actualizado correctamente.' : 'Nuevo cupón publicado para los miembros.');
    setForm(emptyForm);
    setIsEditing(false);
    setShowFormModal(false);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const handleEdit = (b: Benefit) => {
    setForm({
      id: b.id,
      title: b.title,
      partner: b.partner,
      category: b.category,
      discountLabel: b.discountLabel,
      couponCode: b.couponCode,
      description: b.description,
      terms: b.terms,
      validUntil: b.validUntil,
      redeemUrl: b.redeemUrl,
      status: b.status,
      featured: !!b.featured,
    });
    setIsEditing(true);
    setError(null);
    setShowFormModal(true);
  };

  const handleToggleStatus = (b: Benefit) => {
    const updated: Benefit = { ...b, status: b.status === 'Activo' ? 'Pausado' : 'Activo' };
    setBenefits(communityService.upsertBenefit(updated));
  };

  const handleDelete = (id: string) => {
    if (!window.confirm('¿Eliminar este beneficio/cupón?')) return;
    setBenefits(communityService.deleteBenefit(id));
    if (form.id === id) {
      setForm(emptyForm);
      setIsEditing(false);
      setShowFormModal(false);
    }
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '10px',
    color: 'var(--text-dim)',
    marginBottom: '6px',
    letterSpacing: '0.12em',
    fontWeight: 700,
    textTransform: 'uppercase',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    boxSizing: 'border-box',
    backgroundColor: 'var(--overlay-light)',
    border: '1px solid var(--border-color)',
    borderRadius: '10px',
    color: 'var(--text-main)',
    fontSize: '13px',
    padding: '10px 12px',
    outline: 'none',
  };

  return (
    <div style={{ fontFamily: 'var(--font-body)' }}>
      {/* Header */}
      <div style={{ marginBottom: '28px' }}>
        <h2 style={{ fontSize: '34px', fontWeight: 800, margin: '0 0 6px 0', fontFamily: 'var(--font-title)', textTransform: 'uppercase', letterSpacing: '-0.02em', color: 'var(--text-main)' }}>
          Beneficios y Cupones
        </h2>
        <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-muted)' }}>
          Administra los descuentos, convenios y códigos promocionales visibles en la intranet de miembros.
        </p>
      </div>

      {/* KPIs */}
      <div className="kpi-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <div className="glass-panel" style={{ padding: '18px 22px', borderRadius: '12px', border: '1px solid var(--overlay-light)' }}>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '6px' }}>Cupones Activos</div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#4ade80' }}>{benefits.filter(b => b.status === 'Activo').length}</div>
        </div>
        <div className="glass-panel" style={{ padding: '18px 22px', borderRadius: '12px', border: '1px solid var(--overlay-light)' }}>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '6px' }}>Pausados</div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: '#f59e0b' }}>{benefits.filter(b => b.status === 'Pausado').length}</div>
        </div>
        <div className="glass-panel" style={{ padding: '18px 22px', borderRadius: '12px', border: '1px solid var(--overlay-light)' }}>
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: '6px' }}>Categorías Cubiertas</div>
          <div style={{ fontSize: '26px', fontWeight: 800, color: 'var(--primary-text)' }}>{new Set(benefits.map(b => b.category)).size}</div>
        </div>
      </div>

      {/* Big CTA Button: Crear nuevo beneficio (right below KPIs, above Search) */}
      <div style={{ marginBottom: '18px' }}>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setForm(emptyForm);
            setIsEditing(false);
            setError(null);
            setShowFormModal(true);
          }}
          style={{
            width: '100%',
            padding: '14px 20px',
            borderRadius: '12px',
            fontSize: '14px',
            fontWeight: 800,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            cursor: 'pointer',
          }}
        >
          <Plus size={18} /> Crear nuevo beneficio
        </button>
      </div>

      {feedback && !showFormModal && (
        <div style={{ padding: '10px 14px', borderRadius: '10px', backgroundColor: 'rgba(34,197,94,0.12)', border: '1px solid rgba(74,222,128,0.4)', color: '#4ade80', fontSize: '12px', fontWeight: 600, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <CheckCircle2 size={14} /> {feedback}
        </div>
      )}

      {/* Full-width Benefits List & Cards */}
      <div>
        <div style={{ minWidth: 0 }}>
          {/* Toolbar */}
          <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center', marginBottom: '16px' }}>
            <div style={{ position: 'relative', flex: 1, minWidth: '220px' }}>
              <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Buscar beneficio, marca o cupón..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{ ...inputStyle, paddingLeft: '36px' }}
              />
            </div>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              {['Todos', ...BENEFIT_CATEGORIES].map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCat(cat)}
                  style={{
                    padding: '7px 12px',
                    borderRadius: '8px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    border: filterCat === cat ? '1px solid var(--primary-border)' : '1px solid var(--border-color)',
                    backgroundColor: filterCat === cat ? 'var(--primary-tint)' : 'transparent',
                    color: filterCat === cat ? 'var(--primary-text)' : 'var(--text-muted)',
                  }}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Cards Grid of benefits */}
          {filtered.length === 0 ? (
            <div className="glass-panel" style={{ padding: '40px 24px', borderRadius: '14px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '13px' }}>
              No hay beneficios que coincidan con la búsqueda.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(270px, 1fr))', gap: '16px' }}>
              {filtered.map(b => {
                const isActive = b.status === 'Activo';
                const isCopied = copiedId === b.id;
                return (
                  <div
                    key={b.id}
                    className="glass-panel"
                    style={{
                      padding: '18px',
                      borderRadius: '16px',
                      border: form.id === b.id ? '1.5px solid var(--primary)' : '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-card)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '10px',
                      transition: 'border-color 0.2s ease, transform 0.2s ease',
                    }}
                  >
                    {/* Card top bar: badges + compact actions */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                        <span style={{
                          fontSize: '10px',
                          fontWeight: 800,
                          padding: '3px 8px',
                          borderRadius: '999px',
                          backgroundColor: 'rgba(34, 197, 94, 0.15)',
                          color: '#4ade80',
                          border: '1px solid rgba(74, 222, 128, 0.45)',
                          whiteSpace: 'nowrap',
                        }}>
                          {b.discountLabel}
                        </span>
                        <span style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '3px 8px',
                          borderRadius: '999px',
                          backgroundColor: isActive ? 'var(--primary-tint)' : 'rgba(245, 158, 11, 0.14)',
                          color: isActive ? 'var(--primary-text)' : '#f59e0b',
                        }}>
                          {b.status}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                        <button
                          type="button"
                          onClick={() => openSafeExternalUrl(b.redeemUrl)}
                          title="Probar enlace"
                          style={{ padding: '5px', borderRadius: '6px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex' }}
                        >
                          <ExternalLink size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(b)}
                          title={isActive ? 'Pausar cupón' : 'Activar cupón'}
                          style={{ padding: '5px', borderRadius: '6px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: isActive ? '#4ade80' : '#f59e0b', cursor: 'pointer', display: 'flex' }}
                        >
                          <Power size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(b)}
                          title="Editar beneficio"
                          style={{ padding: '5px', borderRadius: '6px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: 'var(--primary-text)', cursor: 'pointer', display: 'flex' }}
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(b.id)}
                          title="Eliminar beneficio"
                          style={{ padding: '5px', borderRadius: '6px', border: '1px solid var(--border-color)', backgroundColor: 'transparent', color: '#ef4444', cursor: 'pointer', display: 'flex' }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    {/* Partner & Category */}
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>
                      {b.partner} <span style={{ opacity: 0.5 }}>•</span> {b.category}
                    </div>

                    {/* Title & Description */}
                    <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.35 }}>
                      {b.title}
                    </h4>
                    <p style={{
                      margin: 0,
                      fontSize: '12px',
                      color: 'var(--text-muted)',
                      lineHeight: 1.45,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}>
                      {b.description}
                    </p>

                    {/* Footer: Coupon pill + expiry */}
                    <div style={{ marginTop: 'auto', paddingTop: '10px', borderTop: '1px solid var(--overlay-light)', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(b.couponCode).catch(() => {});
                          setCopiedId(b.id);
                          window.setTimeout(() => setCopiedId(null), 1800);
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 11px',
                          borderRadius: '8px',
                          border: isCopied ? '1px dashed rgba(74, 222, 128, 0.65)' : '1px dashed var(--primary-border)',
                          backgroundColor: isCopied ? 'rgba(34, 197, 94, 0.12)' : 'var(--primary-tint)',
                          color: isCopied ? '#4ade80' : 'var(--primary-text)',
                          fontFamily: 'monospace',
                          fontSize: '12.5px',
                          fontWeight: 800,
                          letterSpacing: '0.06em',
                          cursor: 'pointer',
                        }}
                      >
                        <span>{b.couponCode}</span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontFamily: 'var(--font-body)', fontSize: '10.5px', fontWeight: 700 }}>
                          {isCopied ? <><Check size={12} /> Copiado</> : <><Copy size={12} /> Copiar</>}
                        </span>
                      </button>

                      <div style={{ fontSize: '11px', color: 'var(--text-dim)', display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <Calendar size={12} /> Vigencia: {b.validUntil}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Blocking Modal for Creating / Editing Benefit (only closes via Cerrar, Eliminar or Guardar) */}
      {showFormModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 300,
            backgroundColor: 'rgba(5, 8, 16, 0.85)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            overflowY: 'auto',
          }}
        >
          <div
            className="glass-panel"
            style={{
              width: '100%',
              maxWidth: '520px',
              maxHeight: '92dvh',
              overflowY: 'auto',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-color)',
              borderRadius: '16px',
              padding: '24px',
              position: 'relative',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: 32, height: 32, borderRadius: 8, backgroundColor: 'var(--primary-tint)', border: '1px solid var(--primary-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-text)' }}>
                  {isEditing ? <Edit2 size={15} /> : <Plus size={16} />}
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, fontFamily: 'var(--font-title)', textTransform: 'uppercase' }}>
                    {isEditing ? 'Editar Beneficio' : 'Nuevo Beneficio / Cupón'}
                  </h3>
                  <p style={{ margin: 0, fontSize: '11px', color: 'var(--text-muted)' }}>
                    Visible al instante para todos los miembros.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Cerrar formulario"
                onClick={() => {
                  setShowFormModal(false);
                  setForm(emptyForm);
                  setIsEditing(false);
                  setError(null);
                }}
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  backgroundColor: 'var(--overlay-light)',
                  color: 'var(--text-main)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {error && (
              <div style={{ padding: '9px 12px', borderRadius: '8px', backgroundColor: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444', fontSize: '12px', marginBottom: '14px' }}>
                {error}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={labelStyle}>Título del Beneficio</label>
                <input type="text" placeholder="Ej. 25% OFF en Programas de Especialización" value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} style={inputStyle} />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Marca / Convenio</label>
                  <input type="text" placeholder="Ej. Alianza Institucional" value={form.partner} onChange={e => setForm(p => ({ ...p, partner: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Etiqueta Descuento</label>
                  <input type="text" placeholder="Ej. 25% OFF" value={form.discountLabel} onChange={e => setForm(p => ({ ...p, discountLabel: e.target.value }))} style={inputStyle} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Código de Cupón</label>
                  <input type="text" placeholder="Ej. BENEFICIO25" value={form.couponCode} onChange={e => setForm(p => ({ ...p, couponCode: e.target.value.toUpperCase() }))} style={{ ...inputStyle, fontFamily: 'monospace', fontWeight: 700 }} />
                </div>
                <div>
                  <label style={labelStyle}>Categoría</label>
                  <select value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value as BenefitCategory }))} style={inputStyle}>
                    {BENEFIT_CATEGORIES.map(c => <option key={c} value={c} style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}>{c}</option>)}
                  </select>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                <div>
                  <label style={labelStyle}>Válido Hasta</label>
                  <input type="date" value={form.validUntil} onChange={e => setForm(p => ({ ...p, validUntil: e.target.value }))} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Estado</label>
                  <select value={form.status} onChange={e => setForm(p => ({ ...p, status: e.target.value as 'Activo' | 'Pausado' }))} style={inputStyle}>
                    <option value="Activo" style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}>Activo</option>
                    <option value="Pausado" style={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)' }}>Pausado</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={labelStyle}>Enlace de Canje (URL Opcional)</label>
                <input type="url" placeholder="https://convenio-aliado.com" value={form.redeemUrl} onChange={e => setForm(p => ({ ...p, redeemUrl: e.target.value }))} style={inputStyle} />
              </div>

              <div>
                <label style={labelStyle}>Descripción</label>
                <textarea rows={2} placeholder="Detalle del beneficio para el miembro..." value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} style={{ ...inputStyle, resize: 'vertical' }} />
              </div>

              <div>
                <label style={labelStyle}>Condiciones / Términos</label>
                <input type="text" placeholder="Ej. Válido para miembros activos" value={form.terms} onChange={e => setForm(p => ({ ...p, terms: e.target.value }))} style={inputStyle} />
              </div>

              <div style={{ display: 'flex', gap: '10px', marginTop: '6px' }}>
                {isEditing && form.id && (
                  <button
                    type="button"
                    onClick={() => handleDelete(form.id)}
                    style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid rgba(239, 68, 68, 0.35)', backgroundColor: 'rgba(239, 68, 68, 0.1)', color: '#ef4444', fontSize: '12px', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Trash2 size={14} /> Eliminar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setForm(emptyForm);
                    setIsEditing(false);
                    setError(null);
                    setShowFormModal(false);
                  }}
                  style={{ padding: '10px 14px', borderRadius: '10px', border: '1px solid var(--border-color)', backgroundColor: 'var(--overlay-light)', color: 'var(--text-muted)', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  className="btn-primary"
                  style={{ flex: 1, padding: '10px', borderRadius: '10px', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '6px', border: 'none', cursor: 'pointer' }}
                >
                  <Tag size={14} /> {isEditing ? 'Guardar Cambios' : 'Guardar Cupón'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
