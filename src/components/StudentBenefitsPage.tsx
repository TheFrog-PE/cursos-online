import React, { useEffect, useMemo, useState } from 'react';
import {
  Tag,
  Copy,
  Check,
  ExternalLink,
  Search,
  Sparkles,
  Calendar,
  ShieldCheck,
  Gift,
} from 'lucide-react';
import { StudentSidebar } from './StudentSidebar';
import { StudentHeader } from './StudentHeader';
import { StudentFooter } from './StudentFooter';
import { useAuth } from '../contexts/AuthContext';
import { communityService } from '../services/communityService';
import { BENEFIT_CATEGORIES, type Benefit } from '../types/benefits';
import { openSafeExternalUrl } from '../utils/security';

export const StudentBenefitsPage: React.FC = () => {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [benefits, setBenefits] = useState<Benefit[]>(() => communityService.getBenefits());
  const [selectedCategory, setSelectedCategory] = useState<string>('Todos');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lexeduUrl, setLexeduUrl] = useState(() => communityService.getLexeduUrl());

  useEffect(() => {
    const sync = () => {
      setBenefits(communityService.getBenefits());
      setLexeduUrl(communityService.getLexeduUrl());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const activeBenefits = useMemo(
    () => benefits.filter(b => b.status === 'Activo'),
    [benefits]
  );

  const filteredBenefits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeBenefits.filter(b => {
      const matchCat = selectedCategory === 'Todos' || b.category === selectedCategory;
      const matchSearch =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.partner.toLowerCase().includes(q) ||
        b.couponCode.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [activeBenefits, selectedCategory, search]);

  const handleCopyCoupon = (benefit: Benefit) => {
    navigator.clipboard?.writeText(benefit.couponCode).catch(() => {
      // ignore clipboard restrictions
    });
    setCopiedId(benefit.id);
    window.setTimeout(() => {
      setCopiedId(prev => (prev === benefit.id ? null : prev));
    }, 2200);
  };

  const formatExpiry = (isoDate: string) => {
    if (!isoDate) return 'Vigente';
    const d = new Date(`${isoDate}T12:00:00`);
    if (isNaN(d.getTime())) return isoDate;
    return d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--bg-main)', color: 'var(--text-main)' }}>
      <StudentSidebar sidebarOpen={sidebarOpen} onCloseSidebar={() => setSidebarOpen(false)} />

      <main className="app-main" style={{ marginLeft: '280px', flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
        <StudentHeader onMenuClick={() => setSidebarOpen(true)} />

        <div className="resp-pad" style={{ maxWidth: '1200px', width: '100%', margin: '0 auto', padding: '48px 24px 64px 24px' }}>
          {/* Membership Club Hero Banner */}
          <div
            className="glass-panel"
            style={{
              padding: '28px 32px',
              borderRadius: '20px',
              marginBottom: '32px',
              border: '1px solid rgba(56, 189, 248, 0.25)',
              background: 'linear-gradient(135deg, rgba(0, 78, 187, 0.16) 0%, var(--bg-card) 55%, rgba(34, 197, 94, 0.08) 100%)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '24px',
            }}
          >
            <div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '4px 10px', borderRadius: '999px', backgroundColor: 'rgba(34, 197, 94, 0.15)', border: '1px solid rgba(74, 222, 128, 0.45)', color: '#4ade80', fontSize: '10px', fontWeight: 800, letterSpacing: '0.1em', marginBottom: '12px' }}>
                <ShieldCheck size={12} /> MEMBRESÍA ACTIVA • CLUB DE MIEMBROS IPC
              </div>
              <h1 style={{ fontSize: '30px', fontWeight: 800, margin: '0 0 8px 0', fontFamily: 'var(--font-title)', letterSpacing: '-0.02em', color: 'var(--text-main)' }}>
                Beneficios y Cupones Exclusivos
              </h1>
              <p style={{ margin: 0, fontSize: '13.5px', color: 'var(--text-muted)', maxWidth: '580px', lineHeight: 1.55 }}>
                Hola, <strong style={{ color: 'var(--text-main)' }}>{user?.name || 'Miembro'}</strong>. Aquí tienes tus códigos de descuento vigentes en convenios, eventos y programas en el campus LEXEDU.
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
              <div style={{ padding: '14px 20px', borderRadius: '14px', backgroundColor: 'var(--bg-card)', border: '1px solid var(--border-color)', textAlign: 'center', minWidth: '120px' }}>
                <div style={{ fontSize: '24px', fontWeight: 800, color: '#38bdf8', lineHeight: 1 }}>{activeBenefits.length}</div>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', marginTop: '6px' }}>
                  Cupones Activos
                </div>
              </div>
              <button
                type="button"
                onClick={() => openSafeExternalUrl(lexeduUrl)}
                className="btn-primary"
                style={{ padding: '14px 20px', borderRadius: '12px', fontSize: '12px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', border: 'none' }}
              >
                <ExternalLink size={14} /> Ir al Campus LEXEDU
              </button>
            </div>
          </div>

          {/* Filters & Search Toolbar */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', marginBottom: '28px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {['Todos', ...BENEFIT_CATEGORIES].map(cat => {
                const isSelected = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={{
                      padding: '8px 15px',
                      borderRadius: '999px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      border: isSelected ? '1px solid rgba(56, 189, 248, 0.6)' : '1px solid var(--border-color)',
                      backgroundColor: isSelected ? 'rgba(56, 189, 248, 0.16)' : 'var(--overlay-light)',
                      color: isSelected ? '#38bdf8' : 'var(--text-muted)',
                      transition: 'all 0.2s ease',
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            <div style={{ position: 'relative', minWidth: '250px', flex: '0 1 320px' }}>
              <Search size={15} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                placeholder="Buscar beneficio, marca o código..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '10px 14px 10px 38px',
                  borderRadius: '10px',
                  backgroundColor: 'var(--overlay-light)',
                  border: '1px solid var(--border-color)',
                  color: 'var(--text-main)',
                  fontSize: '13px',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          {/* Benefits Cards Grid */}
          {filteredBenefits.length === 0 ? (
            <div className="glass-panel" style={{ padding: '56px 24px', borderRadius: '18px', textAlign: 'center', border: '1px dashed var(--border-color)' }}>
              <Gift size={32} color="var(--text-dim)" style={{ marginBottom: '12px' }} />
              <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', fontWeight: 700 }}>No se encontraron beneficios con ese filtro</h3>
              <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>Prueba cambiando la categoría o limpiando el buscador.</p>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: '22px' }}>
              {filteredBenefits.map(benefit => {
                const isCopied = copiedId === benefit.id;
                return (
                  <div
                    key={benefit.id}
                    className="glass-panel"
                    style={{
                      borderRadius: '18px',
                      padding: '24px',
                      display: 'flex',
                      flexDirection: 'column',
                      border: benefit.featured ? '1px solid rgba(56, 189, 248, 0.35)' : '1px solid var(--border-color)',
                      backgroundColor: 'var(--bg-card)',
                      position: 'relative',
                    }}
                  >
                    {/* Top row: partner + discount pill */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', marginBottom: '14px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                        <Tag size={12} color="#38bdf8" /> {benefit.partner}
                      </span>
                      <span style={{
                        fontSize: '11px',
                        fontWeight: 800,
                        letterSpacing: '0.06em',
                        padding: '4px 10px',
                        borderRadius: '999px',
                        backgroundColor: 'rgba(34, 197, 94, 0.15)',
                        color: '#4ade80',
                        border: '1px solid rgba(74, 222, 128, 0.5)',
                        whiteSpace: 'nowrap',
                      }}>
                        {benefit.discountLabel}
                      </span>
                    </div>

                    <h3 style={{ margin: '0 0 8px 0', fontSize: '17px', fontWeight: 700, color: 'var(--text-main)', lineHeight: 1.35 }}>
                      {benefit.title}
                    </h3>
                    <p style={{ margin: '0 0 14px 0', fontSize: '13px', color: 'var(--text-muted)', lineHeight: 1.55 }}>
                      {benefit.description}
                    </p>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', fontSize: '11px', color: 'var(--text-dim)', marginBottom: '16px' }}>
                      <span style={{ padding: '2px 8px', borderRadius: '6px', backgroundColor: 'var(--overlay-light)', color: 'var(--text-muted)', fontWeight: 600 }}>
                        {benefit.category}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Calendar size={12} /> Válido hasta: {formatExpiry(benefit.validUntil)}
                      </span>
                    </div>

                    {/* Coupon code box */}
                    <div
                      style={{
                        marginTop: 'auto',
                        padding: '12px 14px',
                        borderRadius: '12px',
                        border: '1px dashed rgba(56, 189, 248, 0.5)',
                        backgroundColor: 'rgba(56, 189, 248, 0.06)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '10px',
                        marginBottom: '14px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '9px', fontWeight: 700, letterSpacing: '0.12em', color: 'var(--text-dim)', textTransform: 'uppercase' }}>
                          CÓDIGO DE CUPÓN
                        </div>
                        <div style={{ fontSize: '15px', fontWeight: 800, fontFamily: 'monospace', color: '#38bdf8', letterSpacing: '0.08em', marginTop: '2px' }}>
                          {benefit.couponCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyCoupon(benefit)}
                        style={{
                          padding: '8px 12px',
                          borderRadius: '8px',
                          border: isCopied ? '1px solid rgba(74, 222, 128, 0.6)' : '1px solid rgba(56, 189, 248, 0.4)',
                          backgroundColor: isCopied ? 'rgba(34, 197, 94, 0.18)' : 'rgba(56, 189, 248, 0.14)',
                          color: isCopied ? '#4ade80' : '#38bdf8',
                          fontSize: '11px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          transition: 'all 0.2s ease',
                        }}
                      >
                        {isCopied ? <Check size={13} /> : <Copy size={13} />}
                        {isCopied ? '¡Copiado!' : 'Copiar'}
                      </button>
                    </div>

                    {benefit.terms && (
                      <p style={{ margin: '0 0 14px 0', fontSize: '11px', color: 'var(--text-dim)', lineHeight: 1.4 }}>
                        <Sparkles size={11} style={{ verticalAlign: '-1px', marginRight: '4px' }} />
                        {benefit.terms}
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => openSafeExternalUrl(benefit.redeemUrl)}
                      className="btn-primary"
                      style={{
                        width: '100%',
                        padding: '11px',
                        borderRadius: '10px',
                        fontSize: '12px',
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '8px',
                        border: 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <ExternalLink size={14} /> Canjear Beneficio
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <StudentFooter />
      </main>
    </div>
  );
};
