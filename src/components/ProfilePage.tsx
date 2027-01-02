import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { authService } from '../services/api';
import { supabase } from '../services/supabase';
import { optimizeAvatarImage } from '../utils/imageOptimizer';
import { uploadMediaToStorage, isDemoModeEnabled, isSupabaseConfigured } from '../services/supabaseSyncService';
import { hashPasswordSha256 } from '../utils/security';
import { StudentSidebar } from './StudentSidebar';
import { StudentHeader } from './StudentHeader';
import { StudentFooter } from './StudentFooter';
import { CustomSelect } from './CustomSelect';
import {
  Edit2,
  Eye,
  EyeOff,
  MapPin,
  Fingerprint,
  Lock,
  Headphones,
  CheckCircle2,
  AlertCircle,
  Download,
  ShieldCheck,
} from 'lucide-react';

const ROLE_TRANSLATIONS: Record<string, string> = {
  ADMIN: 'Administrador',
  STUDENT: 'Estudiante',
  EDITOR: 'Docente / Editor',
};

function computePasswordStrength(pw: string): number {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (pw.length >= 12) score += 1;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  return Math.max(1, score);
}

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, updateCurrentUser } = useAuth();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const avatarStorageKey = user?.id ? `user_avatar_${user.id}` : null;
  const [avatar, setAvatar] = useState<string | null>(() => {
    if (user?.avatarUrl) return user.avatarUrl;
    if (!user?.id) return null;
    try {
      return localStorage.getItem(`user_avatar_${user.id}`);
    } catch {
      return null;
    }
  });
  const [avatarError, setAvatarError] = useState<string | null>(null);

  // Real user profile state (no hardcoded fake phone/DNI)
  const [name, setName] = useState(user?.name || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [country, setCountry] = useState(user?.country || 'PERÚ');
  const [dni, setDni] = useState(user?.dni || '');
  const [birthday, setBirthday] = useState(user?.birthday || '');
  const [gender, setGender] = useState(user?.gender || '');

  const [originalValues, setOriginalValues] = useState({
    name: user?.name || '',
    lastName: user?.lastName || '',
    email: user?.email || '',
    phone: user?.phone || '',
    country: user?.country || 'PERÚ',
    dni: user?.dni || '',
    birthday: user?.birthday || '',
    gender: user?.gender || '',
  });

  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Password change states
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwFeedback, setPwFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [updatingPw, setUpdatingPw] = useState(false);

  const pwStrength = useMemo(() => computePasswordStrength(newPassword), [newPassword]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;

    void authService.getOwnProfile(user.id).then((profile) => {
      if (!active || !profile) return;
      const loaded = {
        name: profile.name || user.name || '',
        lastName: profile.lastName || '',
        email: profile.email || user.email || '',
        phone: profile.phone || '',
        country: profile.country || 'PERÚ',
        dni: profile.dni || '',
        birthday: profile.birthday || '',
        gender: profile.gender || '',
      };
      setName(loaded.name);
      setLastName(loaded.lastName);
      setEmail(loaded.email);
      setPhone(loaded.phone);
      setCountry(loaded.country);
      setDni(loaded.dni);
      setBirthday(loaded.birthday);
      setGender(loaded.gender);
      setOriginalValues(loaded);

      if (profile.avatarUrl) {
        setAvatar(profile.avatarUrl);
        if (avatarStorageKey) {
          try {
            localStorage.setItem(avatarStorageKey, profile.avatarUrl);
          } catch {
            // ignore
          }
        }
      }
    });

    return () => {
      active = false;
    };
  }, [user?.id, user?.name, user?.email, avatarStorageKey]);

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !user?.id) return;

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setAvatarError('Usa una imagen PNG, JPG o WEBP.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      setAvatarError('La foto supera el límite de 4 MB.');
      return;
    }

    try {
      const optimized = await optimizeAvatarImage(file, 256, 0.82);
      const cloudUrl = await uploadMediaToStorage(optimized.file, 'avatars', user.id);
      const finalUrl = cloudUrl || optimized.dataUrl;

      setAvatar(finalUrl);
      setAvatarError(null);
      if (avatarStorageKey) {
        try {
          localStorage.setItem(avatarStorageKey, finalUrl);
          window.dispatchEvent(new Event('storage'));
        } catch {
          // ignore quota errors
        }
      }

      await authService.updateUser(user.id, { avatarUrl: finalUrl });
      updateCurrentUser({ avatarUrl: finalUrl });
    } catch {
      setAvatarError('No se pudo procesar la foto de perfil.');
    }
  };

  const handleSave = async () => {
    if (!user?.id) return;
    if (!name.trim()) {
      setErrorMessage('El nombre es obligatorio.');
      return;
    }
    setSaving(true);
    setErrorMessage(null);

    try {
      const patch = {
        name: name.trim(),
        lastName: lastName.trim(),
        phone: phone.trim(),
        country,
        dni: dni.trim(),
        birthday: birthday.trim(),
        gender,
      };
      await authService.updateUser(user.id, patch);
      updateCurrentUser(patch);
      setOriginalValues({
        ...patch,
        email,
      });
      setSuccessMessage('Información personal guardada correctamente.');
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch {
      setErrorMessage('No se pudieron guardar los cambios. Intenta nuevamente.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdatePassword = async () => {
    setPwFeedback(null);
    if (!newPassword || newPassword.length < 6) {
      setPwFeedback({ type: 'err', text: 'La nueva contraseña debe tener al menos 6 caracteres.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwFeedback({ type: 'err', text: 'Las contraseñas nuevas no coinciden.' });
      return;
    }

    setUpdatingPw(true);
    try {
      if (isSupabaseConfigured() && user && !user.id.startsWith('demo-') && !user.id.startsWith('local-')) {
        const { error } = await supabase.auth.updateUser({ password: newPassword });
        if (error) {
          setPwFeedback({ type: 'err', text: error.message || 'No se pudo actualizar la contraseña.' });
          return;
        }
      } else if (isDemoModeEnabled() && user) {
        const newHash = await hashPasswordSha256(newPassword);
        const localUsers = JSON.parse(localStorage.getItem('ipc_local_users') || '[]');
        const nextLocal = localUsers.map((u: any) =>
          u.id === user.id || u.email === user.email ? { ...u, passwordHash: newHash } : u
        );
        localStorage.setItem('ipc_local_users', JSON.stringify(nextLocal));
      } else {
        setPwFeedback({ type: 'err', text: 'Debes iniciar sesión real para cambiar tu contraseña.' });
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwFeedback({ type: 'ok', text: 'Contraseña actualizada correctamente.' });
    } catch {
      setPwFeedback({ type: 'err', text: 'Error al actualizar la contraseña.' });
    } finally {
      setUpdatingPw(false);
    }
  };

  const isModified =
    name !== originalValues.name ||
    lastName !== originalValues.lastName ||
    phone !== originalValues.phone ||
    country !== originalValues.country ||
    dni !== originalValues.dni ||
    birthday !== originalValues.birthday ||
    gender !== originalValues.gender;

  const inputStyle: React.CSSProperties = {
    width: '100%',
    backgroundColor: 'var(--bg-card)',
    border: '1px solid var(--border-color)',
    padding: '12px 16px',
    borderRadius: '8px',
    color: 'var(--text-main)',
    fontSize: '13px',
    outline: 'none',
    fontFamily: 'var(--font-body)',
  };

  const labelStyle: React.CSSProperties = {
    display: 'block',
    fontSize: '10px',
    color: 'var(--text-muted)',
    textTransform: 'uppercase',
    letterSpacing: '0.1em',
    marginBottom: '8px',
    fontWeight: 700,
  };

  return (
    <div
      style={{
        display: 'flex',
        minHeight: '100vh',
        backgroundColor: 'var(--bg-main)',
        color: 'var(--text-main)',
        fontFamily: 'var(--font-body)',
      }}
    >
      <StudentSidebar sidebarOpen={sidebarOpen} onCloseSidebar={() => setSidebarOpen(false)} />

      <main
        className="app-main"
        style={{
          marginLeft: '280px',
          flexGrow: 1,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
        }}
      >
        <StudentHeader onMenuClick={() => setSidebarOpen(true)} />
        <div
          style={{
            padding: 'clamp(20px, 5vw, 48px) clamp(16px, 4vw, 24px) 60px',
            maxWidth: '1000px',
            width: '100%',
            margin: '0 auto',
            flexGrow: 1,
          }}
        >
          <div style={{ marginBottom: '32px' }}>
            <p
              style={{
                fontSize: '10px',
                color: 'var(--primary)',
                textTransform: 'uppercase',
                letterSpacing: '0.15em',
                marginBottom: '8px',
                fontWeight: 700,
              }}
            >
              MI PERFIL PERSONAL
            </p>
            <h2
              style={{
                fontSize: 'clamp(26px, 6vw, 40px)',
                fontWeight: 800,
                margin: '0 0 12px 0',
                fontFamily: 'var(--font-title)',
                letterSpacing: '-0.02em',
                lineHeight: 1.2,
              }}
            >
              {name || user?.name || 'Usuario'}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '13px', maxWidth: '520px', lineHeight: '1.6' }}>
              Actualiza tus datos de contacto, foto optimizada y credenciales de acceso.
            </p>
          </div>

          <div
            className="profile-responsive-grid"
            style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '28px' }}
          >
            {/* LEFT COLUMN */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div className="glass-panel" style={{ padding: 'clamp(20px, 4vw, 32px)', borderRadius: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginBottom: '28px' }}>
                  <div style={{ position: 'relative', flexShrink: 0 }}>
                    <input
                      type="file"
                      id="avatar-input"
                      accept="image/png,image/jpeg,image/webp"
                      style={{ display: 'none' }}
                      onChange={handleAvatarChange}
                    />
                    <div
                      onClick={() => document.getElementById('avatar-input')?.click()}
                      style={{
                        width: '80px',
                        height: '80px',
                        borderRadius: '16px',
                        backgroundColor: 'var(--bg-card-alt)',
                        border: '1px solid var(--border-color)',
                        overflow: 'hidden',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {avatar ? (
                        <img
                          src={avatar}
                          alt="Foto de perfil"
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <div style={{ fontSize: '24px', fontWeight: 800, color: 'var(--primary)' }}>
                          {(name || user?.name || 'U')
                            .split(' ')
                            .map((w) => w[0])
                            .join('')
                            .slice(0, 2)
                            .toUpperCase()}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label="Cambiar foto de perfil"
                      onClick={() => document.getElementById('avatar-input')?.click()}
                      style={{
                        position: 'absolute',
                        bottom: '-8px',
                        right: '-8px',
                        width: '28px',
                        height: '28px',
                        borderRadius: '50%',
                        backgroundColor: 'var(--primary)',
                        border: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--primary-foreground, #ffffff)',
                        cursor: 'pointer',
                        boxShadow: '0 4px 12px rgba(var(--primary-rgb), 0.3)',
                      }}
                    >
                      <Edit2 size={12} />
                    </button>
                  </div>
                  <div>
                    <h3 style={{ fontSize: '20px', fontWeight: 700, margin: '0 0 6px 0' }}>
                      {name || user?.name || 'Usuario'}
                    </h3>
                    <div
                      style={{
                        fontSize: '10px',
                        color: 'var(--text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.1em',
                        fontWeight: 700,
                      }}
                    >
                      ROL: <span style={{ color: 'var(--text-main)' }}>{(user?.role && ROLE_TRANSLATIONS[user.role]) || 'Estudiante'}</span>
                    </div>
                    {avatarError && (
                      <div style={{ fontSize: '11px', color: '#ef4444', marginTop: '6px' }}>{avatarError}</div>
                    )}
                  </div>
                </div>

                <div
                  className="profile-inputs-grid"
                  style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '18px' }}
                >
                  <div>
                    <label style={labelStyle}>NOMBRES</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>APELLIDOS (OPCIONAL)</label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Tus apellidos"
                      style={inputStyle}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>CORREO ELECTRÓNICO</label>
                    <input
                      type="email"
                      value={email}
                      disabled
                      title="El correo de inicio de sesión está vinculado a tu cuenta"
                      style={{ ...inputStyle, opacity: 0.7, cursor: 'not-allowed' }}
                    />
                  </div>
                  <div>
                    <label style={labelStyle}>TELÉFONO (OPCIONAL)</label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Ej. +51 999 000 000"
                      style={inputStyle}
                    />
                  </div>
                </div>
              </div>

              <div
                className="profile-panels-grid"
                style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}
              >
                <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                    <MapPin size={18} color="var(--primary)" />
                    <h4 style={{ fontSize: '15px', fontWeight: 600, margin: 0 }}>Ubicación e Identidad</h4>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    <div>
                      <label style={labelStyle}>PAÍS</label>
                      <CustomSelect
                        value={country}
                        onChange={setCountry}
                        style={{ width: '100%', minWidth: '100%', height: '44px' }}
                        options={[
                          { value: 'PERÚ', label: 'PERÚ' },
                          { value: 'MÉXICO', label: 'MÉXICO' },
                          { value: 'COLOMBIA', label: 'COLOMBIA' },
                          { value: 'CHILE', label: 'CHILE' },
                          { value: 'OTRO', label: 'OTRO' },
                        ]}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>DOCUMENTO DE IDENTIDAD (OPCIONAL)</label>
                      <input
                        type="text"
                        value={dni}
                        onChange={(e) => setDni(e.target.value)}
                        placeholder="DNI / CE / Pasaporte"
                        style={inputStyle}
                      />
                    </div>
                  </div>
                </div>

                <div className="glass-panel" style={{ padding: '24px', borderRadius: '16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px' }}>
                    <Fingerprint size={18} color="var(--primary)" />
                    <h4 style={{ fontSize: '15px', fontWeight: 600, margin: 0 }}>Datos Adicionales</h4>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
                    <div>
                      <label style={labelStyle}>FECHA DE NACIMIENTO (OPCIONAL)</label>
                      <input
                        type="date"
                        value={birthday}
                        onChange={(e) => setBirthday(e.target.value)}
                        style={inputStyle}
                      />
                    </div>
                    <div>
                      <label style={labelStyle}>GÉNERO (OPCIONAL)</label>
                      <CustomSelect
                        value={gender}
                        onChange={setGender}
                        style={{ width: '100%', minWidth: '100%', height: '44px' }}
                        options={[
                          { value: '', label: 'Prefiero no especificar' },
                          { value: 'Masculino', label: 'Masculino' },
                          { value: 'Femenino', label: 'Femenino' },
                          { value: 'Otro', label: 'Otro' },
                        ]}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {successMessage && (
                <div
                  style={{
                    padding: '14px 18px',
                    borderRadius: '12px',
                    backgroundColor: 'rgba(34,197,94,0.12)',
                    color: '#22c55e',
                    border: '1px solid rgba(34,197,94,0.25)',
                    fontSize: '13px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <CheckCircle2 size={16} /> {successMessage}
                </div>
              )}

              {errorMessage && (
                <div
                  style={{
                    padding: '14px 18px',
                    borderRadius: '12px',
                    backgroundColor: 'rgba(239,68,68,0.12)',
                    color: '#ef4444',
                    border: '1px solid rgba(239,68,68,0.25)',
                    fontSize: '13px',
                    fontWeight: 600,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                  }}
                >
                  <AlertCircle size={16} /> {errorMessage}
                </div>
              )}

              <button
                type="button"
                disabled={!isModified || saving}
                onClick={handleSave}
                className="btn-primary"
                style={{
                  padding: '16px',
                  borderRadius: '12px',
                  fontSize: '13px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  opacity: isModified && !saving ? 1 : 0.5,
                  cursor: isModified && !saving ? 'pointer' : 'not-allowed',
                  border: 'none',
                  color: 'var(--primary-foreground, #ffffff)',
                  width: '100%',
                }}
              >
                <CheckCircle2 size={16} /> {saving ? 'GUARDANDO...' : 'GUARDAR INFORMACIÓN PERSONAL'}
              </button>
            </div>

            {/* RIGHT COLUMN - Security & Support */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
              <div className="glass-panel" style={{ padding: 'clamp(20px, 4vw, 32px)', borderRadius: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '24px' }}>
                  <Lock size={18} color="var(--primary)" />
                  <h4 style={{ fontSize: '16px', fontWeight: 600, margin: 0 }}>Seguridad de Cuenta</h4>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                  <div>
                    <label style={labelStyle}>CONTRASEÑA ACTUAL</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••"
                        style={inputStyle}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        style={{
                          position: 'absolute',
                          right: '14px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                        }}
                      >
                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle}>NUEVA CONTRASEÑA</label>
                    <div style={{ position: 'relative', marginBottom: '10px' }}>
                      <input
                        type={showNewPassword ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        style={inputStyle}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        style={{
                          position: 'absolute',
                          right: '14px',
                          top: '50%',
                          transform: 'translateY(-50%)',
                          background: 'none',
                          border: 'none',
                          color: 'var(--text-muted)',
                          cursor: 'pointer',
                        }}
                      >
                        {showNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    <div style={{ display: 'flex', gap: '4px', marginBottom: '6px' }}>
                      {[1, 2, 3, 4].map((bar) => (
                        <div
                          key={bar}
                          style={{
                            height: '3px',
                            flex: 1,
                            borderRadius: '2px',
                            backgroundColor:
                              pwStrength >= bar
                                ? pwStrength >= 3
                                  ? '#22c55e'
                                  : 'var(--primary)'
                                : 'var(--overlay-medium)',
                          }}
                        />
                      ))}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                      Recomendado: 8+ caracteres combinando letras, números y símbolos.
                    </div>
                  </div>

                  <div>
                    <label style={labelStyle}>REPETIR NUEVA CONTRASEÑA</label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirmar contraseña"
                      style={inputStyle}
                    />
                  </div>

                  {pwFeedback && (
                    <div
                      style={{
                        fontSize: '12px',
                        padding: '10px 12px',
                        borderRadius: '8px',
                        backgroundColor:
                          pwFeedback.type === 'ok' ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
                        color: pwFeedback.type === 'ok' ? '#22c55e' : '#ef4444',
                        fontWeight: 600,
                      }}
                    >
                      {pwFeedback.text}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={updatingPw}
                    onClick={handleUpdatePassword}
                    style={{
                      padding: '13px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      backgroundColor: 'var(--bg-card-alt)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                      cursor: updatingPw ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {updatingPw ? 'ACTUALIZANDO...' : 'ACTUALIZAR CONTRASEÑA'}
                  </button>
                </div>
              </div>

              <div
                className="glass-panel"
                style={{
                  padding: 'clamp(20px, 4vw, 32px)',
                  borderRadius: '16px',
                  border: '1px solid rgba(var(--primary-rgb), 0.35)',
                }}
              >
                <h4 style={{ fontSize: '15px', fontWeight: 600, margin: '0 0 12px 0' }}>Mesa de Ayuda</h4>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.6', marginBottom: '20px' }}>
                  ¿Necesitas asistencia con tu cuenta, certificados o acceso a tus programas? Nuestro equipo te atenderá por ticket interno.
                </p>
                <button
                  type="button"
                  onClick={() => navigate('/soporte')}
                  className="btn-primary"
                  style={{
                    padding: '13px',
                    borderRadius: '8px',
                    fontSize: '12px',
                    fontWeight: 700,
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                    cursor: 'pointer',
                    border: 'none',
                  }}
                >
                  <Headphones size={16} /> IR A SOPORTE
                </button>
              </div>

              {/* Ley N.° 29733 — Privacidad y Derechos ARCO */}
              <div
                className="glass-panel"
                style={{
                  padding: 'clamp(20px, 4vw, 28px)',
                  borderRadius: '16px',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                  <ShieldCheck size={17} color="var(--primary)" />
                  <h4 style={{ fontSize: '14px', fontWeight: 700, margin: 0 }}>
                    Privacidad y Derechos ARCO (Ley N.° 29733)
                  </h4>
                </div>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', lineHeight: '1.6', marginBottom: '16px' }}>
                  Puedes descargar una copia estructurada de tus datos personales registrados o solicitar la baja y cancelación de tu cuenta mediante Mesa de Ayuda.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      const exportPayload = {
                        exportedAt: new Date().toISOString(),
                        legalBasis: 'Ley N.° 29733 - Ley de Protección de Datos Personales (Perú) - Derecho de Acceso',
                        profile: {
                          id: user?.id,
                          name: name || user?.name,
                          lastName,
                          email: user?.email,
                          role: user?.role,
                          phone: phone || null,
                          country: country || null,
                          dni: dni || null,
                          birthday: birthday || null,
                          gender: gender || null,
                        },
                      };
                      const blob = new Blob([JSON.stringify(exportPayload, null, 2)], {
                        type: 'application/json;charset=utf-8',
                      });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `mis-datos-personales-${(user?.email || 'cuenta').replace(/[^a-z0-9]/gi, '-')}.json`;
                      a.click();
                      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                    }}
                    style={{
                      padding: '11px 14px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      cursor: 'pointer',
                      backgroundColor: 'var(--bg-card-alt)',
                      border: '1px solid var(--border-color)',
                      color: 'var(--text-main)',
                    }}
                  >
                    <Download size={14} /> DESCARGAR MIS DATOS (JSON)
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/soporte')}
                    style={{
                      padding: '10px 14px',
                      borderRadius: '8px',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      width: '100%',
                      cursor: 'pointer',
                      backgroundColor: 'transparent',
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      color: '#f87171',
                    }}
                  >
                    Solicitar baja o cancelación ARCO
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <StudentFooter />
      </main>
    </div>
  );
};
