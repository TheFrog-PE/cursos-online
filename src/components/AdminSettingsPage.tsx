import React, { useState, useEffect } from 'react';
import { User, Lock, Palette, Sun, Moon, ExternalLink, CheckCircle2, Image, ImageMinus } from 'lucide-react';
import { communityService } from '../services/communityService';
import { brandingService, type BrandSettings, DEFAULT_BRAND } from '../services/brandingService';
import { useBrand } from '../contexts/BrandContext';

export const AdminSettingsPage: React.FC = () => {
  const { brand, setBrand, applyPrimaryColor } = useBrand();
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute('data-theme') || 'dark');
  const [lexeduUrl, setLexeduUrl] = useState(() => communityService.getLexeduUrl());
  const [savedNotice, setSavedNotice] = useState(false);

  // Campos de identidad de empresa (controlados por el contexto de marca)
  const [brandName, setBrandName] = useState(brand.name);
  const [brandLogo, setBrandLogo] = useState(brand.logoUrl ?? '');
  const [brandColor, setBrandColor] = useState(brand.primaryColor);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [removingLogo, setRemovingLogo] = useState(false);

  useEffect(() => {
    // Sincroniza campos cuando la marca cambie desde otra pestaña
    setBrandName(brand.name);
    setBrandLogo(brand.logoUrl ?? '');
    setBrandColor(brand.primaryColor);
  }, [brand]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      alert('Por favor selecciona una imagen válida (PNG, JPG o WEBP).');
      return;
    }
    const maxSize = 2 * 1024 * 1024; // 2 MB
    if (file.size > maxSize) {
      alert('La imagen es demasiado grande. Máximo 2 MB.');
      return;
    }
    try {
      const dataUrl = await brandingService.toDataUrl(file);
      setLogoPreview(dataUrl);
      setBrandLogo(dataUrl);
      setRemovingLogo(false);
    } catch {
      alert('No se pudo leer la imagen seleccionada.');
    }
  };

  const handleRemoveLogo = () => {
    setLogoPreview(null);
    setBrandLogo('');
    setRemovingLogo(true);
  };

  const handleSaveSettings = () => {
    communityService.setLexeduUrl(lexeduUrl);

    const nextBrand: Partial<BrandSettings> = {
      name: brandName.trim() || DEFAULT_BRAND.name,
      logoUrl: removingLogo ? null : (brandLogo.trim() || null),
      primaryColor: brandColor.trim() || DEFAULT_BRAND.primaryColor,
    };
    setBrand(nextBrand);
    applyPrimaryColor(nextBrand.primaryColor as string);
    setRemovingLogo(false);

    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const changeTheme = (newTheme: string) => {
    setTheme(newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };
  return (
    <div className="settings-page-container" style={{ padding: '48px 64px', maxWidth: '1000px', margin: '0 auto', width: '100%' }}>
      <div style={{ marginBottom: '40px' }}>
        <h1 style={{ fontSize: '36px', fontWeight: 800, fontFamily: 'var(--font-title)', color: 'var(--text-main)', margin: '0 0 8px 0', letterSpacing: '-0.02em', textTransform: 'uppercase' }}>Configuración</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>Gestiona tu identidad institucional y parámetros de seguridad de la plataforma.</p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '40px' }}>
        
        {/* Profile Section */}
        <section className="settings-section" style={{ backgroundColor: 'var(--overlay-light)', border: '1px solid var(--overlay-light)', borderRadius: '16px', padding: '32px 40px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
            <User size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>Perfil del Administrador</h2>
          </div>
          
          <div className="profile-layout" style={{ display: 'flex', gap: '64px', alignItems: 'flex-start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
              <div style={{ width: '100px', height: '100px', borderRadius: '50%', backgroundColor: 'var(--overlay-light)', border: '1px dashed rgba(0, 78, 187, 0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <span style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-dim)' }}>BV</span>
              </div>
              <button style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '12px', fontWeight: 600, cursor: 'pointer', letterSpacing: '0.02em' }}>Cambiar foto de perfil</button>
            </div>
            
            <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.15em', fontWeight: 700, marginBottom: '8px', textTransform: 'uppercase' }}>NOMBRE COMPLETO</label>
                <input type="text" defaultValue="Instituto Peruano de Compliance" style={{ width: '100%', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-main)', fontSize: '14px', outline: 'none' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.15em', fontWeight: 700, marginBottom: '8px', textTransform: 'uppercase' }}>CORREO ELECTRÓNICO</label>
                <input type="email" defaultValue="contacto@ipc.edu.pe" style={{ width: '100%', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-main)', fontSize: '14px', outline: 'none' }} />
              </div>
            </div>
          </div>
        </section>

        {/* Empresa / Identidad de Marca Section */}
        <section className="settings-section" style={{ backgroundColor: 'var(--overlay-light)', border: '1px solid var(--overlay-light)', borderRadius: '16px', padding: '32px 40px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
            <Palette size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>Identidad de la Empresa</h2>
          </div>
          <p style={{ margin: '0 0 24px 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Personaliza el nombre y el logo de la institución. Se reflejará en el inicio de sesión, encabezados, pie de página y panel administrativo, para que cualquier empresa use la plataforma como suya.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '32px', alignItems: 'start' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.15em', fontWeight: 700, marginBottom: '8px', textTransform: 'uppercase' }}>NOMBRE DE LA EMPRESA</label>
                <input
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Nombre de la empresa"
                  style={{ width: '100%', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-main)', fontSize: '14px', outline: 'none' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.15em', fontWeight: 700, marginBottom: '8px', textTransform: 'uppercase' }}>COLOR PRIMARIO DE MARCA</label>
                <input
                  type="color"
                  value={brandColor}
                  onChange={(e) => setBrandColor(e.target.value)}
                  style={{ width: '100%', height: '48px', borderRadius: '8px', border: 'none', backgroundColor: 'transparent', cursor: 'pointer', padding: 0 }}
                />
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>Se aplica a botones, enlaces y acentos de la plataforma.</div>
              </div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', alignItems: 'center' }}>
              <div style={{ width: '150px', height: '150px', borderRadius: '16px', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', position: 'relative' }}>
                {logoPreview || brandLogo ? (
                  <img src={logoPreview || brandLogo} alt="Logo de la empresa" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', color: 'var(--text-muted)' }}>
                    <Image size={32} />
                    <span style={{ fontSize: '12px', fontWeight: 600 }}>Sin logo</span>
                  </div>
                )}
                {logoPreview || brandLogo ? (
                  <button
                    onClick={handleRemoveLogo}
                    style={{
                      position: 'absolute',
                      top: '8px',
                      right: '8px',
                      background: 'rgba(0, 0, 0, 0.6)',
                      border: 'none',
                      borderRadius: '50%',
                      width: '28px',
                      height: '28px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                      cursor: 'pointer',
                      fontSize: '12px',
                    }}
                  >
                    <ImageMinus size={14} />
                  </button>
                ) : null}
              </div>
              <label style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.15em', fontWeight: 700, marginBottom: '8px', textTransform: 'uppercase', textAlign: 'center' }}>LOGO DE LA EMPRESA</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/svg+xml"
                onChange={handleImageChange}
                style={{ display: 'none' }}
              />
              <button
                onClick={(e) => { e.preventDefault(); (document.querySelector('input[type=file]') as HTMLInputElement)?.click(); }}
                style={{
                  background: 'var(--primary)',
                  border: 'none',
                  borderRadius: '8px',
                  color: '#fff',
                  fontSize: '13px',
                  fontWeight: 700,
                  padding: '12px 24px',
                  cursor: 'pointer',
                  width: '100%',
                  transition: 'background 0.2s',
                }}
                onMouseEnter={(e) => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--primary-hover)'; }}
                onMouseLeave={(e) => { (e.currentTarget as HTMLButtonElement).style.background = 'var(--primary)'; }}
              >
                Seleccionar logo
              </button>
              {removingLogo && (
                <span style={{ fontSize: '12px', color: '#ef4444', fontWeight: 600 }}>(se eliminará al guardar)</span>
              )}
            </div>
          </div>
        </section>

        {/* Security Section */}
        <section className="settings-section" style={{ backgroundColor: 'var(--overlay-light)', border: '1px solid var(--overlay-light)', borderRadius: '16px', padding: '32px 40px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
            <Lock size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>Seguridad</h2>
          </div>
          
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.15em', fontWeight: 700, marginBottom: '8px', textTransform: 'uppercase' }}>CONTRASEÑA ACTUAL</label>
              <input type="password" placeholder="••••••••••••" style={{ width: '100%', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-main)', fontSize: '14px', outline: 'none' }} />
            </div>
            
            <div className="security-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.15em', fontWeight: 700, marginBottom: '8px', textTransform: 'uppercase' }}>NUEVA CONTRASEÑA</label>
                <input type="password" placeholder="Mínimo 8 caracteres" style={{ width: '100%', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-main)', fontSize: '14px', outline: 'none' }} />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.15em', fontWeight: 700, marginBottom: '8px', textTransform: 'uppercase' }}>CONFIRMAR NUEVA CONTRASEÑA</label>
                <input type="password" placeholder="Repetir nueva contraseña" style={{ width: '100%', backgroundColor: 'var(--overlay-light)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-main)', fontSize: '14px', outline: 'none' }} />
              </div>
            </div>
          </div>
        </section>

        {/* Interface Preferences Section */}
        <section className="settings-section" style={{ backgroundColor: 'var(--overlay-light)', border: '1px solid var(--overlay-light)', borderRadius: '16px', padding: '32px 40px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
            <Palette size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>Preferencias de Interfaz</h2>
          </div>
          
          <div className="preferences-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px' }}>Apariencia del Sistema</div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Selecciona el tema visual de tu panel administrativo.</div>
            </div>
            
            <div style={{ display: 'flex', backgroundColor: 'var(--bg-main)', borderRadius: '99px', padding: '4px', border: '1px solid var(--border-color)' }}>
              <button 
                onClick={() => changeTheme('light')}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '99px', background: theme === 'light' ? 'var(--primary)' : 'transparent', border: 'none', color: theme === 'light' ? '#fff' : 'var(--text-muted)', fontSize: '12px', fontWeight: theme === 'light' ? 700 : 600, cursor: 'pointer', transition: 'all 0.2s' }}>
                <Sun size={14} /> Modo Claro
              </button>
              <button 
                onClick={() => changeTheme('dark')}
                style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 16px', borderRadius: '99px', background: theme === 'dark' ? 'var(--primary)' : 'transparent', border: 'none', color: theme === 'dark' ? '#fff' : 'var(--text-muted)', fontSize: '12px', fontWeight: theme === 'dark' ? 700 : 600, cursor: 'pointer', transition: 'all 0.2s' }}>
                <Moon size={14} /> Modo Oscuro
              </button>
            </div>
          </div>
        </section>

        {/* Campus LEXEDU External Link Section */}
        <section className="settings-section" style={{ backgroundColor: 'var(--overlay-light)', border: '1px solid var(--overlay-light)', borderRadius: '16px', padding: '32px 40px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <ExternalLink size={20} color="#38bdf8" />
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>Enlace al Campus Externo (LEXEDU)</h2>
          </div>
          <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Los miembros verán un acceso directo desde su intranet hacia este campus para visualizar sus clases en video.
          </p>
          <div>
            <label style={{ display: 'block', fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.15em', fontWeight: 700, marginBottom: '8px', textTransform: 'uppercase' }}>URL DEL CAMPUS LEXEDU</label>
            <input
              type="url"
              value={lexeduUrl}
              onChange={e => setLexeduUrl(e.target.value)}
              placeholder="https://lexedu.pe"
              style={{ width: '100%', boxSizing: 'border-box', backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px 16px', color: 'var(--text-main)', fontSize: '14px', outline: 'none' }}
            />
          </div>
        </section>

        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '14px', marginTop: '16px' }}>
          {savedNotice && (
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#4ade80', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <CheckCircle2 size={15} /> Cambios guardados
            </span>
          )}
          <button onClick={handleSaveSettings} className="btn-primary" style={{ padding: '14px 32px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer', border: 'none' }}>
            GUARDAR CAMBIOS
          </button>
        </div>

      </div>
    </div>
  );
};
