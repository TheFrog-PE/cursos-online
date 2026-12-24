import React, { useState, useEffect, useRef } from 'react';
import {
  User,
  Lock,
  Palette,
  Sun,
  Moon,
  ExternalLink,
  CheckCircle2,
  Image,
  ImageMinus,
  Check,
  AlertCircle,
  RotateCcw,
  Sliders,
  ShieldCheck,
  ChevronDown,
} from 'lucide-react';
import { communityService } from '../services/communityService';
import {
  brandingService,
  type BrandSettings,
  DEFAULT_BRAND,
  ALLOWED_LOGO_TYPES,
} from '../services/brandingService';
import { useBrand } from '../contexts/BrandContext';
import { moduleConfigService, type PlatformModulesConfig } from '../services/moduleConfigService';
import { auditService } from '../services/auditService';
import { optimizeAvatarImage } from '../utils/imageOptimizer';
import { uploadMediaToStorage, syncRowToSupabase } from '../services/supabaseSyncService';
import {
  BRAND_COLOR_PALETTES,
  normalizeHexColor,
  getContrastTextColor,
} from '../utils/brandColor';

export const AdminSettingsPage: React.FC = () => {
  const { brand, setBrand, previewBrand, resetBrand, applyPrimaryColor } = useBrand();
  const [modulesConfig, setModulesConfig] = useState<PlatformModulesConfig>(() =>
    moduleConfigService.getModules(),
  );
  const [auditLogs, setAuditLogs] = useState(() => auditService.getLogs());
  const [auditExpanded, setAuditExpanded] = useState(false);
  const [theme, setTheme] = useState(
    () => document.documentElement.getAttribute('data-theme') || 'dark',
  );
  const [lexeduUrl, setLexeduUrl] = useState(() => communityService.getLexeduUrl());
  const [savedNotice, setSavedNotice] = useState(false);

  const initialColor = normalizeHexColor(brand.primaryColor) ?? DEFAULT_BRAND.primaryColor;

  const [brandName, setBrandName] = useState(brand.name);
  const [brandLogo, setBrandLogo] = useState(brand.logoUrl ?? '');
  const [bgColorDraft, setBgColorDraft] = useState(brand.backgroundColor ?? '');
  const [surfaceColorDraft, setSurfaceColorDraft] = useState(brand.surfaceColor ?? '');
  const [hasPreviousBrand, setHasPreviousBrand] = useState(() => Boolean(brandingService.getPreviousBrand()));
  const hasEditedRef = useRef(false);

  const handleRestorePreviousBrand = () => {
    const restored = brandingService.restorePreviousBrand();
    if (!restored) return;
    setBrandName(restored.name);
    setBrandLogo(restored.logoUrl ?? '');
    setPreviewColor(restored.primaryColor);
    setHexInput(restored.primaryColor);
    setBgColorDraft(restored.backgroundColor ?? '');
    setSurfaceColorDraft(restored.surfaceColor ?? '');
    setColorError(null);
    setHasPreviousBrand(Boolean(brandingService.getPreviousBrand()));
    auditService.record({
      actorEmail: 'admin',
      actorRole: 'ADMIN',
      action: 'RESTORE_PREVIOUS_BRAND',
      entity: 'brand_settings',
      details: `Restaurada configuración anterior (${restored.name})`,
    });
    setAuditLogs(auditService.getLogs());
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };
  const [previewColor, setPreviewColor] = useState<string>(initialColor);
  const [hexInput, setHexInput] = useState<string>(initialColor);
  const [colorError, setColorError] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [removingLogo, setRemovingLogo] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const saveTimerRef = useRef<number | null>(null);
  const [adminAvatar, setAdminAvatar] = useState<string>(() => {
    try {
      return localStorage.getItem('ipc_admin_avatar') || '';
    } catch {
      return '';
    }
  });
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_LOGO_TYPES.includes(file.type as (typeof ALLOWED_LOGO_TYPES)[number])) {
      setAvatarError('Formato no permitido. Usa PNG, JPG o WEBP.');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setAvatarError('La foto es demasiado grande. Máximo 2 MB.');
      return;
    }

    try {
      const optimized = await optimizeAvatarImage(file, 256, 0.82);
      // Try uploading optimized WebP to Supabase Storage; fall back to compact dataUrl
      const cloudUrl = await uploadMediaToStorage(optimized.file, 'avatars');
      const finalUrl = cloudUrl || optimized.dataUrl;

      setAdminAvatar(finalUrl);
      setAvatarError(null);
      try {
        localStorage.setItem('ipc_admin_avatar', finalUrl);
        window.dispatchEvent(new Event('storage'));
      } catch {
        // ignore quota errors
      }
      // Persist to Supabase platform_settings when configured
      void syncRowToSupabase('platform_settings', {
        key: 'admin_avatar_url',
        value: finalUrl,
        updated_at: new Date().toISOString(),
      });
    } catch {
      setAvatarError('No se pudo optimizar o leer la imagen seleccionada.');
    }
  };

  const handleRemoveAvatar = () => {
    setAdminAvatar('');
    setAvatarError(null);
    try {
      localStorage.removeItem('ipc_admin_avatar');
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }
    void syncRowToSupabase('platform_settings', {
      key: 'admin_avatar_url',
      value: '',
      updated_at: new Date().toISOString(),
    });
  };

  // Live full-window preview: applies draft edits immediately across the entire window
  // without persisting to localStorage. Unmounting (switching tabs) discards unsaved changes.
  useEffect(() => {
    const saved = brandingService.getBrand();
    const nextLogo = removingLogo ? null : brandLogo.trim() || null;
    const nextBg = bgColorDraft.trim() ? normalizeHexColor(bgColorDraft) : null;
    const nextSurface = surfaceColorDraft.trim() ? normalizeHexColor(surfaceColorDraft) : null;
    const isDirty =
      brandName !== saved.name ||
      nextLogo !== (saved.logoUrl ?? null) ||
      previewColor !== (normalizeHexColor(saved.primaryColor) ?? DEFAULT_BRAND.primaryColor) ||
      nextBg !== (saved.backgroundColor ?? null) ||
      nextSurface !== (saved.surfaceColor ?? null);

    if (isDirty) {
      hasEditedRef.current = true;
      previewBrand({
        name: brandName.trim() || DEFAULT_BRAND.name,
        logoUrl: nextLogo,
        primaryColor: previewColor,
        backgroundColor: nextBg,
        surfaceColor: nextSurface,
      });
    } else if (hasEditedRef.current) {
      previewBrand(null);
    }
  }, [brandName, brandLogo, removingLogo, previewColor, bgColorDraft, surfaceColorDraft, previewBrand]);

  useEffect(() => {
    return () => {
      previewBrand(null);
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [previewBrand]);

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!ALLOWED_LOGO_TYPES.includes(file.type as (typeof ALLOWED_LOGO_TYPES)[number])) {
      setLogoError('Formato no permitido. Selecciona una imagen PNG, JPG o WEBP.');
      return;
    }

    const maxSize = 2 * 1024 * 1024; // 2 MB
    if (file.size > maxSize) {
      setLogoError('La imagen es demasiado grande. Máximo 2 MB.');
      return;
    }

    try {
      const dataUrl = await brandingService.toDataUrl(file);
      setLogoPreview(dataUrl);
      setBrandLogo(dataUrl);
      setLogoError(null);
      setRemovingLogo(false);
    } catch {
      setLogoError('No se pudo leer la imagen seleccionada.');
    }
  };

  const handleRemoveLogo = () => {
    setLogoPreview(null);
    setBrandLogo('');
    setLogoError(null);
    setRemovingLogo(true);
  };

  const handleSelectPalette = (paletteColor: string) => {
    const normalized = normalizeHexColor(paletteColor) ?? DEFAULT_BRAND.primaryColor;
    setPreviewColor(normalized);
    setHexInput(normalized);
    setColorError(null);
  };

  const handleVisualColorChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const normalized = normalizeHexColor(e.target.value);
    if (!normalized) return;
    setPreviewColor(normalized);
    setHexInput(normalized);
    setColorError(null);
  };

  const handleHexInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setHexInput(raw);
    const normalized = normalizeHexColor(raw);
    if (normalized) {
      setPreviewColor(normalized);
      setColorError(null);
    } else {
      setColorError('Código hexadecimal inválido. Usa formato #RRGGBB o #RGB (ej. #004EBB).');
    }
  };

  const handleHexInputBlur = () => {
    const normalized = normalizeHexColor(hexInput);
    if (normalized) {
      setHexInput(normalized);
      setPreviewColor(normalized);
      setColorError(null);
    }
  };

  const handleResetDraftColor = () => {
    setPreviewColor(DEFAULT_BRAND.primaryColor);
    setHexInput(DEFAULT_BRAND.primaryColor);
    setColorError(null);
  };

  const handleSaveSettings = () => {
    const validatedColor = normalizeHexColor(hexInput);
    if (!validatedColor) {
      setColorError('No se pueden guardar los cambios: ingresa un color hexadecimal válido.');
      setSavedNotice(false);
      return;
    }

    communityService.setLexeduUrl(lexeduUrl);

    const nextBrand: Partial<BrandSettings> = {
      name: brandName.trim() || DEFAULT_BRAND.name,
      logoUrl: removingLogo ? null : brandLogo.trim() || null,
      primaryColor: validatedColor,
      backgroundColor: bgColorDraft.trim() ? normalizeHexColor(bgColorDraft) : null,
      surfaceColor: surfaceColorDraft.trim() ? normalizeHexColor(surfaceColorDraft) : null,
    };
    setBrand(nextBrand);
    applyPrimaryColor(validatedColor);
    setPreviewColor(validatedColor);
    setHexInput(validatedColor);
    setColorError(null);
    setLogoPreview(null);
    setRemovingLogo(false);
    setHasPreviousBrand(Boolean(brandingService.getPreviousBrand()));

    setSavedNotice(true);
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const changeTheme = (newTheme: string) => {
    setTheme(newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  const activeLogoSrc = logoPreview || brandLogo;

  return (
    <div
      className="settings-page-container"
      style={{ padding: '48px 64px', maxWidth: '1000px', margin: '0 auto', width: '100%' }}
    >
      <div style={{ marginBottom: '40px' }}>
        <h1
          style={{
            fontSize: '36px',
            fontWeight: 800,
            fontFamily: 'var(--font-title)',
            color: 'var(--text-main)',
            margin: '0 0 8px 0',
            letterSpacing: '-0.02em',
            textTransform: 'uppercase',
          }}
        >
          Configuración
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '14px', margin: 0 }}>
          Gestiona tu identidad institucional y parámetros de seguridad de la plataforma.
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', paddingBottom: '40px' }}>
        {/* Profile Section */}
        <section
          className="settings-section"
          style={{
            backgroundColor: 'var(--overlay-light)',
            border: '1px solid var(--overlay-light)',
            borderRadius: '16px',
            padding: '32px 40px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
            <User size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>
              Perfil del Administrador
            </h2>
          </div>

          <div
            className="profile-layout"
            style={{ display: 'flex', gap: '64px', alignItems: 'flex-start' }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleAvatarChange}
                style={{ display: 'none' }}
                aria-label="Subir foto de perfil del administrador"
              />
              <div
                onClick={() => avatarInputRef.current?.click()}
                title="Haz clic para cambiar tu foto de perfil"
                style={{
                  width: '100px',
                  height: '100px',
                  borderRadius: '50%',
                  backgroundColor: 'var(--overlay-light)',
                  border: adminAvatar
                    ? '2px solid var(--primary)'
                    : '1px dashed rgba(var(--primary-rgb), 0.45)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  cursor: 'pointer',
                }}
              >
                {adminAvatar ? (
                  <img
                    src={adminAvatar}
                    alt="Foto de perfil del administrador"
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <span style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-dim)' }}>
                    AP
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--primary)',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  letterSpacing: '0.02em',
                }}
              >
                Cambiar foto de perfil
              </button>
              {adminAvatar && (
                <button
                  type="button"
                  onClick={handleRemoveAvatar}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: '#ef4444',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Quitar foto
                </button>
              )}
              {avatarError && (
                <span role="alert" style={{ fontSize: '11px', color: '#f87171', textAlign: 'center', maxWidth: '140px' }}>
                  {avatarError}
                </span>
              )}
            </div>

            <div style={{ flexGrow: 1, display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    letterSpacing: '0.15em',
                    fontWeight: 700,
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                  }}
                >
                  NOMBRE COMPLETO
                </label>
                <input
                  type="text"
                  defaultValue="Administrador"
                  style={{
                    width: '100%',
                    backgroundColor: 'var(--overlay-light)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '14px 16px',
                    color: 'var(--text-main)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    letterSpacing: '0.15em',
                    fontWeight: 700,
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                  }}
                >
                  CORREO ELECTRÓNICO
                </label>
                <input
                  type="email"
                  defaultValue="contacto@organizacion.com"
                  style={{
                    width: '100%',
                    backgroundColor: 'var(--overlay-light)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '14px 16px',
                    color: 'var(--text-main)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Empresa / Identidad de Marca Section */}
        <section
          className="settings-section"
          style={{
            backgroundColor: 'var(--overlay-light)',
            border: '1px solid var(--overlay-light)',
            borderRadius: '16px',
            padding: '32px 40px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <Palette size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>
              Identidad de la Empresa
            </h2>
          </div>
          <p style={{ margin: '0 0 24px 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Personaliza el nombre, el logo y la paleta primaria de la institución. Los cambios se
            previsualizan en tiempo real y se aplican globalmente al guardar.
          </p>

          <div className="brand-settings-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
              <div>
                <label
                  htmlFor="brand-name-input"
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    letterSpacing: '0.15em',
                    fontWeight: 700,
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                  }}
                >
                  NOMBRE DE LA EMPRESA
                </label>
                <input
                  id="brand-name-input"
                  type="text"
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="Nombre de la empresa"
                  style={{
                    width: '100%',
                    backgroundColor: 'var(--overlay-light)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '14px 16px',
                    color: 'var(--text-main)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>

              <div>
                <div
                  style={{
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    letterSpacing: '0.15em',
                    fontWeight: 700,
                    marginBottom: '10px',
                    textTransform: 'uppercase',
                  }}
                >
                  PALETAS PREDEFINIDAS
                </div>
                <div className="brand-palettes-grid" role="group" aria-label="Paletas predefinidas">
                  {BRAND_COLOR_PALETTES.map((palette) => {
                    const isActive = previewColor === palette.primaryColor;
                    return (
                      <button
                        key={palette.id}
                        type="button"
                        className={`brand-palette-btn${isActive ? ' active' : ''}`}
                        onClick={() => handleSelectPalette(palette.primaryColor)}
                        aria-pressed={isActive}
                        title={palette.description}
                      >
                        <span
                          className="brand-palette-swatch"
                          style={{ backgroundColor: palette.primaryColor }}
                        >
                          {isActive && (
                            <Check size={14} color={getContrastTextColor(palette.primaryColor)} />
                          )}
                        </span>
                        <span className="brand-palette-meta">
                          <span className="brand-palette-name">{palette.name}</span>
                          <span className="brand-palette-hex">{palette.primaryColor}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="brand-hex-input"
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    letterSpacing: '0.15em',
                    fontWeight: 700,
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                  }}
                >
                  COLOR PRIMARIO DE MARCA (SELECTOR Y HEXADECIMAL)
                </label>
                <div className="brand-color-inputs-row">
                  <div className="brand-color-picker-wrap">
                    <input
                      id="brand-color-picker"
                      type="color"
                      aria-label="Selector visual de color primario"
                      className="brand-color-picker"
                      value={previewColor}
                      onChange={handleVisualColorChange}
                    />
                  </div>
                  <input
                    id="brand-hex-input"
                    type="text"
                    aria-label="Código hexadecimal del color primario"
                    aria-invalid={colorError ? 'true' : 'false'}
                    className={`brand-hex-input${colorError ? ' is-invalid' : ''}`}
                    value={hexInput}
                    onChange={handleHexInputChange}
                    onBlur={handleHexInputBlur}
                    placeholder="#004EBB"
                  />
                  <button
                    type="button"
                    className="brand-reset-color-btn"
                    onClick={handleResetDraftColor}
                    title="Restablecer color por defecto"
                  >
                    <RotateCcw size={14} /> Restablecer
                  </button>
                </div>
                {colorError && (
                  <div className="brand-color-error" role="alert">
                    <AlertCircle size={14} />
                    <span>{colorError}</span>
                  </div>
                )}
                <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '6px' }}>
                  Acepta códigos hexadecimales #RRGGBB o #RGB. Se refleja en botones, navegación y
                  acentos tras guardar.
                </div>
              </div>

              {/* Fondos y Overlays personalizados */}
              <div style={{ marginTop: '22px', paddingTop: '18px', borderTop: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '8px', flexWrap: 'wrap' }}>
                  <label style={{ fontSize: '10px', color: 'var(--text-muted)', letterSpacing: '0.15em', fontWeight: 700, textTransform: 'uppercase', margin: 0 }}>
                    FONDOS Y OVERLAYS (OPCIONAL)
                  </label>
                  {(bgColorDraft || surfaceColorDraft) && (
                    <button
                      type="button"
                      onClick={() => {
                        setBgColorDraft('');
                        setSurfaceColorDraft('');
                      }}
                      style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '11px', fontWeight: 700, cursor: 'pointer', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <RotateCcw size={12} /> Usar tema por defecto
                    </button>
                  )}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '12px' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>Fondo principal</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        type="color"
                        aria-label="Color de fondo principal"
                        value={normalizeHexColor(bgColorDraft) || (theme === 'light' ? '#F8FAFC' : '#0A0D14')}
                        onChange={e => setBgColorDraft(e.target.value.toUpperCase())}
                        style={{ width: '38px', height: '38px', padding: '2px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-main)', cursor: 'pointer' }}
                      />
                      <input
                        type="text"
                        placeholder="#0A0D14"
                        value={bgColorDraft}
                        onChange={e => setBgColorDraft(e.target.value)}
                        style={{ flex: 1, minWidth: 0, backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '9px 10px', color: 'var(--text-main)', fontSize: '12px', fontFamily: 'monospace', outline: 'none' }}
                      />
                    </div>
                  </div>

                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '6px', fontWeight: 600 }}>Tarjetas y Overlays</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <input
                        type="color"
                        aria-label="Color de tarjetas y overlays"
                        value={normalizeHexColor(surfaceColorDraft) || (theme === 'light' ? '#FFFFFF' : '#111622')}
                        onChange={e => setSurfaceColorDraft(e.target.value.toUpperCase())}
                        style={{ width: '38px', height: '38px', padding: '2px', borderRadius: '8px', border: '1px solid var(--border-color)', backgroundColor: 'var(--bg-main)', cursor: 'pointer' }}
                      />
                      <input
                        type="text"
                        placeholder="#111622"
                        value={surfaceColorDraft}
                        onChange={e => setSurfaceColorDraft(e.target.value)}
                        style={{ flex: 1, minWidth: 0, backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '9px 10px', color: 'var(--text-main)', fontSize: '12px', fontFamily: 'monospace', outline: 'none' }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'center' }}>
              <div
                style={{
                  width: '150px',
                  height: '150px',
                  borderRadius: '16px',
                  backgroundColor: 'var(--overlay-light)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  overflow: 'hidden',
                  position: 'relative',
                }}
              >
                {activeLogoSrc ? (
                  <img
                    src={activeLogoSrc}
                    alt="Logo de la empresa"
                    style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                  />
                ) : (
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '8px',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <Image size={32} />
                    <span style={{ fontSize: '12px', fontWeight: 600 }}>Sin logo</span>
                  </div>
                )}
                {activeLogoSrc ? (
                  <button
                    type="button"
                    aria-label="Eliminar logo"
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
              <label
                style={{
                  display: 'block',
                  fontSize: '10px',
                  color: 'var(--text-muted)',
                  letterSpacing: '0.15em',
                  fontWeight: 700,
                  marginBottom: '4px',
                  textTransform: 'uppercase',
                  textAlign: 'center',
                }}
              >
                LOGO DE LA EMPRESA
              </label>
              <input
                ref={logoInputRef}
                type="file"
                accept={ALLOWED_LOGO_TYPES.join(',')}
                onChange={handleImageChange}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                style={{
                  background: 'var(--primary)',
                  border: 'none',
                  borderRadius: '8px',
                  color: 'var(--primary-foreground, #ffffff)',
                  fontSize: '13px',
                  fontWeight: 700,
                  padding: '12px 24px',
                  cursor: 'pointer',
                  width: '100%',
                  transition: 'background 0.2s',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'var(--primary-hover)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = 'var(--primary)';
                }}
              >
                Seleccionar logo
              </button>
              {logoError && (
                <div className="brand-color-error" role="alert">
                  <AlertCircle size={14} />
                  <span>{logoError}</span>
                </div>
              )}
              {removingLogo && (
                <span style={{ fontSize: '12px', color: '#ef4444', fontWeight: 600 }}>
                  (se eliminará al guardar)
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Security Section */}
        <section
          className="settings-section"
          style={{
            backgroundColor: 'var(--overlay-light)',
            border: '1px solid var(--overlay-light)',
            borderRadius: '16px',
            padding: '32px 40px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
            <Lock size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>
              Seguridad
            </h2>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div>
              <label
                style={{
                  display: 'block',
                  fontSize: '10px',
                  color: 'var(--text-muted)',
                  letterSpacing: '0.15em',
                  fontWeight: 700,
                  marginBottom: '8px',
                  textTransform: 'uppercase',
                }}
              >
                CONTRASEÑA ACTUAL
              </label>
              <input
                type="password"
                placeholder="••••••••••••"
                style={{
                  width: '100%',
                  backgroundColor: 'var(--overlay-light)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '14px 16px',
                  color: 'var(--text-main)',
                  fontSize: '14px',
                  outline: 'none',
                }}
              />
            </div>

            <div
              className="security-grid"
              style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px' }}
            >
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    letterSpacing: '0.15em',
                    fontWeight: 700,
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                  }}
                >
                  NUEVA CONTRASEÑA
                </label>
                <input
                  type="password"
                  placeholder="Mínimo 8 caracteres"
                  style={{
                    width: '100%',
                    backgroundColor: 'var(--overlay-light)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '14px 16px',
                    color: 'var(--text-main)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>
              <div>
                <label
                  style={{
                    display: 'block',
                    fontSize: '10px',
                    color: 'var(--text-muted)',
                    letterSpacing: '0.15em',
                    fontWeight: 700,
                    marginBottom: '8px',
                    textTransform: 'uppercase',
                  }}
                >
                  CONFIRMAR NUEVA CONTRASEÑA
                </label>
                <input
                  type="password"
                  placeholder="Repetir nueva contraseña"
                  style={{
                    width: '100%',
                    backgroundColor: 'var(--overlay-light)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '14px 16px',
                    color: 'var(--text-main)',
                    fontSize: '14px',
                    outline: 'none',
                  }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Interface Preferences Section */}
        <section
          className="settings-section"
          style={{
            backgroundColor: 'var(--overlay-light)',
            border: '1px solid var(--overlay-light)',
            borderRadius: '16px',
            padding: '32px 40px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '32px' }}>
            <Palette size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>
              Preferencias de Interfaz
            </h2>
          </div>

          <div
            className="preferences-row"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <div>
              <div
                style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px' }}
              >
                Apariencia del Sistema
              </div>
              <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                Selecciona el tema visual de tu panel administrativo.
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                backgroundColor: 'var(--bg-main)',
                borderRadius: '99px',
                padding: '4px',
                border: '1px solid var(--border-color)',
              }}
            >
              <button
                type="button"
                onClick={() => changeTheme('light')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 16px',
                  borderRadius: '99px',
                  background: theme === 'light' ? 'var(--primary)' : 'transparent',
                  border: 'none',
                  color:
                    theme === 'light'
                      ? 'var(--primary-foreground, #ffffff)'
                      : 'var(--text-muted)',
                  fontSize: '12px',
                  fontWeight: theme === 'light' ? 700 : 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                <Sun size={14} /> Modo Claro
              </button>
              <button
                type="button"
                onClick={() => changeTheme('dark')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 16px',
                  borderRadius: '99px',
                  background: theme === 'dark' ? 'var(--primary)' : 'transparent',
                  border: 'none',
                  color:
                    theme === 'dark'
                      ? 'var(--primary-foreground, #ffffff)'
                      : 'var(--text-muted)',
                  fontSize: '12px',
                  fontWeight: theme === 'dark' ? 700 : 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                <Moon size={14} /> Modo Oscuro
              </button>
            </div>
          </div>
        </section>

        {/* Campus LEXEDU External Link Section */}
        <section
          className="settings-section"
          style={{
            backgroundColor: 'var(--overlay-light)',
            border: '1px solid var(--overlay-light)',
            borderRadius: '16px',
            padding: '32px 40px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
            <ExternalLink size={20} color="var(--primary)" />
            <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>
              Enlace al Campus Externo (LEXEDU)
            </h2>
          </div>
          <p style={{ margin: '0 0 16px 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Los miembros verán un acceso directo desde su intranet hacia este campus para visualizar
            sus clases en video.
          </p>
          <div>
            <label
              style={{
                display: 'block',
                fontSize: '10px',
                color: 'var(--text-muted)',
                letterSpacing: '0.15em',
                fontWeight: 700,
                marginBottom: '8px',
                textTransform: 'uppercase',
              }}
            >
              URL DEL CAMPUS LEXEDU
            </label>
            <input
              type="url"
              value={lexeduUrl}
              onChange={(e) => setLexeduUrl(e.target.value)}
              placeholder="https://lexedu.pe"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                backgroundColor: 'var(--bg-main)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                padding: '14px 16px',
                color: 'var(--text-main)',
                fontSize: '14px',
                outline: 'none',
              }}
            />
          </div>
        </section>

        {/* Módulos Activos Multi-Edu + Cajón Deslizable de Auditoría (unificado) */}
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <section
            className="settings-section"
            style={{
              backgroundColor: 'var(--overlay-light)',
              border: '1px solid var(--border-color)',
              borderRadius: auditExpanded ? '16px 16px 0 0' : '16px',
              padding: '32px 40px',
              position: 'relative',
              zIndex: 2,
              transition: 'border-radius 0.25s ease',
            }}
          >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px', marginBottom: '20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <Sliders size={20} color="var(--primary)" />
              <h2 style={{ fontSize: '18px', fontWeight: 600, color: 'var(--text-main)', margin: 0 }}>
                Módulos Activos (Multi-Edu)
              </h2>
            </div>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('¿Restablecer toda la plataforma al modo neutro en blanco? Se limpiará la marca actual y volverá a mostrarse la pantalla de bienvenida en el próximo ingreso.')) {
                  resetBrand();
                  moduleConfigService.resetModules();
                  setModulesConfig(moduleConfigService.getModules());
                  auditService.record({
                    actorEmail: 'admin',
                    actorRole: 'ADMIN',
                    action: 'RESET_NEUTRAL_MODE',
                    entity: 'brand_settings',
                    details: 'Restablecido a estado en blanco neutro',
                  });
                  setAuditLogs(auditService.getLogs());
                }
              }}
              style={{
                padding: '9px 14px',
                borderRadius: '8px',
                border: '1px solid rgba(239, 68, 68, 0.45)',
                backgroundColor: 'rgba(239, 68, 68, 0.08)',
                color: '#ef4444',
                fontSize: '12px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <RotateCcw size={13} /> Restablecer a Modo Neutro (En blanco)
            </button>
          </div>
          <p style={{ margin: '0 0 20px 0', fontSize: '13px', color: 'var(--text-muted)' }}>
            Activa o desactiva secciones según el tipo de institución (academia, empresa, colegio o universidad).
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px' }}>
            {(
              [
                { key: 'benefits', label: 'Beneficios y Cupones' },
                { key: 'events', label: 'Calendario de Eventos' },
                { key: 'typing', label: 'Práctica de Mecanografía' },
                { key: 'payments', label: 'Módulo de Pagos' },
                { key: 'engagement', label: 'Comentarios y Reseñas' },
              ] as const
            ).map(item => {
              const enabled = modulesConfig[item.key];
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    const next = moduleConfigService.setModules({ [item.key]: !enabled });
                    setModulesConfig(next);
                    auditService.record({
                      actorEmail: 'admin',
                      actorRole: 'ADMIN',
                      action: 'TOGGLE_MODULE',
                      entity: item.key,
                      details: `${item.label}: ${!enabled ? 'Activado' : 'Desactivado'}`,
                    });
                    setAuditLogs(auditService.getLogs());
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '12px 16px',
                    borderRadius: '10px',
                    border: enabled ? '1px solid var(--primary)' : '1px solid var(--border-color)',
                    backgroundColor: enabled ? 'var(--primary-subtle)' : 'var(--bg-main)',
                    color: 'var(--text-main)',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}
                >
                  <span>{item.label}</span>
                  <span style={{ fontSize: '10.5px', fontWeight: 800, color: enabled ? '#4ade80' : 'var(--text-dim)' }}>
                    {enabled ? 'ACTIVO' : 'OCULTO'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Cajón deslizable de Auditoría que sale desde abajo del bloque superior */}
        <div
          style={{
            display: 'grid',
            gridTemplateRows: auditExpanded ? '1fr' : '0fr',
            transition: 'grid-template-rows 0.32s cubic-bezier(0.16, 1, 0.3, 1)',
            overflow: 'hidden',
          }}
        >
          <div style={{ minHeight: 0, overflow: 'hidden' }}>
            <div
              style={{
                backgroundColor: 'var(--overlay-light)',
                border: '1px solid var(--border-color)',
                borderTop: '1px dashed var(--border-color)',
                borderRadius: '0 0 16px 16px',
                padding: '24px 40px 28px 40px',
                opacity: auditExpanded ? 1 : 0,
                transform: auditExpanded ? 'translateY(0)' : 'translateY(-10px)',
                transition: 'opacity 0.25s ease, transform 0.32s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                <ShieldCheck size={17} color="#4ade80" />
                <h3 style={{ margin: 0, fontSize: '14px', fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--text-main)' }}>
                  Registro de Auditoría Reciente
                </h3>
              </div>

              {auditLogs.length === 0 ? (
                <div style={{ textAlign: 'center', fontSize: '12.5px', color: 'var(--text-muted)', padding: '12px 0' }}>
                  Aún no se han registrado acciones de auditoría.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {auditLogs.slice(0, 8).map(log => (
                    <div key={log.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', padding: '10px 14px', borderRadius: '8px', backgroundColor: 'var(--bg-main)', border: '1px solid var(--border-color)', fontSize: '12px' }}>
                      <span>
                        <strong style={{ color: 'var(--text-main)' }}>{log.action}</strong> — {log.details || log.entity}
                      </span>
                      <span style={{ color: 'var(--text-dim)', fontSize: '11px' }}>
                        {log.actorEmail} • {new Date(log.createdAt).toLocaleString('es-PE')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Lengüeta tirador pegada al borde inferior izquierdo (baja junto con el cajón) */}
        <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
          <button
            type="button"
            onClick={() => setAuditExpanded(prev => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              marginLeft: '32px',
              marginTop: '-1px',
              padding: '8px 18px',
              borderRadius: '0 0 12px 12px',
              border: '1px solid var(--border-color)',
              borderTop: 'none',
              backgroundColor: 'var(--overlay-light)',
              color: 'var(--text-muted)',
              fontSize: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
          >
            <ShieldCheck size={14} color="#4ade80" />
            <span>Registro de Auditoría ({auditLogs.length})</span>
            <ChevronDown
              size={14}
              style={{
                transition: 'transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)',
                transform: auditExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
              }}
            />
          </button>
        </div>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'center',
            gap: '14px',
            marginTop: '16px',
          }}
        >
          {savedNotice && (
            <span
              style={{
                fontSize: '13px',
                fontWeight: 600,
                color: theme === 'light' ? '#15803d' : '#4ade80',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <CheckCircle2 size={15} /> Cambios guardados
            </span>
          )}
          {hasPreviousBrand && (
            <button
              type="button"
              onClick={handleRestorePreviousBrand}
              style={{
                padding: '13px 20px',
                borderRadius: '8px',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--overlay-light)',
                color: 'var(--text-main)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
              }}
            >
              <RotateCcw size={14} /> Volver a la configuración anterior
            </button>
          )}
          <button
            type="button"
            onClick={handleSaveSettings}
            className="btn-primary"
            style={{
              padding: '14px 32px',
              borderRadius: '8px',
              fontSize: '13px',
              fontWeight: 700,
              cursor: 'pointer',
              border: 'none',
            }}
          >
            GUARDAR CAMBIOS
          </button>
        </div>
      </div>
    </div>
  );
};
