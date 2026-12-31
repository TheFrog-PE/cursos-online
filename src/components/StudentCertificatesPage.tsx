import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StudentSidebar } from './StudentSidebar';
import { StudentHeader } from './StudentHeader';
import { StudentFooter } from './StudentFooter';
import { useAuth } from '../contexts/AuthContext';
import { useBrand } from '../contexts/BrandContext';
import { progressService } from '../services/api';
import { certificateService, type VerifiableCertificate } from '../services/certificateService';
import { quizService } from '../services/quizService';
import { getMergedCourses, resolveCoursePath, type Course } from '../types/courses';
import { Award, Printer, ExternalLink, AlertCircle, BookOpen, ShieldCheck } from 'lucide-react';
import { StudentCertificatesSkeleton } from './StudentCertificatesSkeleton';

interface PendingCourseProgress {
  id: number;
  title: string;
  progress: number;
  completedLessons: number;
  totalLessons: number;
  path: string;
}

function countCourseLessons(course: Course): number {
  if (course.modulesJson) {
    try {
      const parsed = JSON.parse(course.modulesJson);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sum = parsed.reduce((acc: number, m: any) => {
          const subs = Array.isArray(m?.subModules) ? m.subModules.length : Number(m?.lessons || 1);
          return acc + Math.max(1, subs);
        }, 0);
        if (sum > 0) return sum;
      }
    } catch {
      // fallback below
    }
  }
  if (Number(course.id) === 2) return 68;
  if (Number(course.id) === 1) return 56;
  return Math.max(1, Number(course.modules || 1));
}

export const StudentCertificatesPage: React.FC = () => {
  const { user } = useAuth();
  const { brand } = useBrand();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [completedCerts, setCompletedCerts] = useState<VerifiableCertificate[]>([]);
  const [pendingCourses, setPendingCourses] = useState<PendingCourseProgress[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const fetchCertsAndProgress = async () => {
      if (!user) {
        if (active) {
          setCompletedCerts([]);
          setPendingCourses([]);
          setIsLoading(false);
        }
        return;
      }

      try {
        setIsLoading(true);
        await Promise.all([
          certificateService.syncUserCertificatesFromSupabase(user.id),
          quizService.syncFromSupabase(user.id),
        ]);

        const catalog = getMergedCourses().filter(
          (c) => c.itemType !== 'event' && c.status === 'Publicado'
        );

        const pending: PendingCourseProgress[] = [];

        for (const course of catalog) {
          const totalLessons = countCourseLessons(course);
          const prog = await progressService.getProgress(String(course.id));
          const completedCount = prog.completedLessons?.length || 0;
          const pct = Math.min(100, Math.round((completedCount / totalLessons) * 100));
          const latestQuiz = quizService.getLatestAttempt(course.id, user.id);

          if (pct === 100 || latestQuiz?.passed) {
            certificateService.issueCertificate({
              userId: user.id,
              studentEmail: user.email,
              studentName: user.name,
              courseId: course.id,
              courseTitle: course.title,
              institutionName: brand.name,
              score: latestQuiz?.score ?? 100,
            });
          } else if (completedCount > 0) {
            pending.push({
              id: course.id,
              title: course.title,
              progress: pct,
              completedLessons: completedCount,
              totalLessons,
              path: resolveCoursePath(course),
            });
          }
        }

        const realCerts = certificateService.getUserCertificates(user.id, user.name);
        if (active) {
          setCompletedCerts(realCerts);
          setPendingCourses(pending);
        }
      } catch (e) {
        console.error('Error fetching certificates:', e);
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void fetchCertsAndProgress();
    const onStorage = () => {
      void fetchCertsAndProgress();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      window.removeEventListener('storage', onStorage);
    };
  }, [user, brand.name]);

  const handlePrintDiploma = (cert: VerifiableCertificate) => {
    const qrUrl = certificateService.getQrImageUrl(cert.verificationCode);
    const verifyUrl = certificateService.getVerificationUrl(cert.verificationCode);
    const disclaimer =
      brand.certificateDisclaimer ||
      'Certificado de capacitación privada emitido por la institución organizadora. No equivale a grado académico ni título profesional a nombre de la Nación (SUNEDU / MINEDU), salvo indicación expresa.';
    const win = window.open('', '_blank', 'noopener,noreferrer');
    if (!win) {
      navigate(`/verificar/${encodeURIComponent(cert.verificationCode)}`);
      return;
    }
    const safeHtml = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Certificado - ${cert.verificationCode}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; margin: 0; padding: 32px; color: #0f172a; }
  .diploma { max-width: 860px; margin: 0 auto; background: #ffffff; border: 8px double ${brand.primaryColor || '#004EBB'}; border-radius: 16px; padding: 48px; text-align: center; box-shadow: 0 20px 50px rgba(15,23,42,0.08); }
  .inst { font-size: 13px; letter-spacing: 0.2em; text-transform: uppercase; color: ${brand.primaryColor || '#004EBB'}; font-weight: 800; margin-bottom: 12px; }
  h1 { font-size: 32px; margin: 0 0 18px; letter-spacing: 0.04em; text-transform: uppercase; }
  .sub { font-size: 14px; color: #475569; margin-bottom: 12px; }
  .student { font-size: 30px; font-weight: 800; color: #0f172a; margin: 12px 0 20px; border-bottom: 2px solid #e2e8f0; display: inline-block; padding: 0 24px 8px; }
  .course { font-size: 20px; font-weight: 700; color: ${brand.primaryColor || '#004EBB'}; margin: 8px 0 24px; }
  .meta { display: flex; justify-content: space-between; align-items: center; margin-top: 32px; padding-top: 24px; border-top: 1px solid #e2e8f0; text-align: left; gap: 20px; flex-wrap: wrap; }
  .legal { margin-top: 24px; font-size: 11px; color: #64748b; line-height: 1.5; text-align: center; }
  @media print { body { background: #fff; padding: 0; } .no-print { display: none; } }
</style>
</head>
<body>
  <div class="diploma">
    <div class="inst">${cert.institutionName}</div>
    <h1>Certificado de Aprobación</h1>
    <div class="sub">Se otorga la presente constancia a:</div>
    <div class="student">${cert.studentName}</div>
    <div class="sub">Por haber culminado satisfactoriamente el programa académico:</div>
    <div class="course">${cert.courseTitle}</div>
    ${cert.score !== undefined ? `<div class="sub">Calificación obtenida: <strong>${cert.score}%</strong></div>` : ''}
    <div class="meta">
      <div>
        <div style="font-size:12px;color:#475569;">Fecha de emisión: <strong>${new Date(cert.issuedAt).toLocaleDateString('es-PE', { day: '2-digit', month: 'long', year: 'numeric' })}</strong></div>
        <div style="font-size:12px;color:#475569;margin-top:4px;">Código único verificable: <strong>${cert.verificationCode}</strong></div>
        <div style="font-size:11px;color:#64748b;margin-top:4px;">Verificación pública: ${verifyUrl}</div>
      </div>
      <img src="${qrUrl}" alt="QR de verificación" width="110" height="110" />
    </div>
    <div class="legal">${disclaimer}</div>
    <div class="no-print" style="margin-top:24px;">
      <button onclick="window.print()" style="padding:10px 22px;background:${brand.primaryColor || '#004EBB'};color:#fff;border:none;border-radius:8px;font-weight:700;cursor:pointer;">Imprimir o Guardar como PDF</button>
    </div>
  </div>
</body>
</html>`;
    win.document.open();
    win.document.write(safeHtml);
    win.document.close();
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
        style={{ marginLeft: '280px', flexGrow: 1, display: 'flex', flexDirection: 'column' }}
      >
        <StudentHeader onMenuClick={() => setSidebarOpen(true)} />

        <div
          style={{
            padding: 'clamp(24px, 5vw, 48px) clamp(16px, 4vw, 24px) 60px',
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
              ACREDITACIONES VERIFICABLES CON QR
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
              MIS CERTIFICADOS
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '13px', maxWidth: '640px', lineHeight: '1.6' }}>
              Tus certificados se emiten automáticamente con código QR único cuando completas el 100% de las lecciones o apruebas la evaluación final del programa.
            </p>
          </div>

          {isLoading ? (
            <StudentCertificatesSkeleton />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '28px' }}>
              <div>
                <h3
                  style={{
                    fontSize: '17px',
                    fontWeight: 800,
                    marginBottom: '16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <Award size={20} color="var(--primary)" /> Certificados Obtenidos ({completedCerts.length})
                </h3>

                {completedCerts.length === 0 ? (
                  <div
                    className="glass-panel"
                    style={{
                      padding: '32px 24px',
                      borderRadius: '16px',
                      textAlign: 'center',
                      border: '1px dashed var(--border-color)',
                    }}
                  >
                    <Award size={36} color="var(--text-muted)" style={{ marginBottom: '12px' }} />
                    <h4 style={{ margin: '0 0 6px 0', fontSize: '15px', fontWeight: 700 }}>
                      Aún no tienes certificados emitidos
                    </h4>
                    <p style={{ margin: '0 auto 18px', fontSize: '13px', color: 'var(--text-muted)', maxWidth: '460px' }}>
                      Completa las lecciones o aprueba la evaluación final de cualquiera de tus cursos para generar tu certificado digital con código QR verificable.
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate('/dashboard?vista=cursos')}
                      className="btn-primary"
                      style={{
                        padding: '10px 18px',
                        borderRadius: '8px',
                        fontSize: '12.5px',
                        fontWeight: 700,
                        border: 'none',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <BookOpen size={14} /> Ir a Mis Cursos
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                    {completedCerts.map((cert) => (
                      <div
                        key={cert.verificationCode}
                        className="glass-panel certificate-card-row"
                        style={{
                          padding: '20px',
                          borderRadius: '16px',
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '16px',
                          borderLeft: '4px solid #22c55e',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: '1 1 240px', minWidth: 0 }}>
                          <div
                            style={{
                              width: '46px',
                              height: '46px',
                              borderRadius: '12px',
                              backgroundColor: 'rgba(34, 197, 94, 0.14)',
                              color: '#22c55e',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <Award size={22} />
                          </div>

                          <div style={{ minWidth: 0 }}>
                            <h4
                              style={{
                                fontSize: '15px',
                                fontWeight: 700,
                                margin: '0 0 4px 0',
                                color: 'var(--text-main)',
                                wordBreak: 'break-word',
                              }}
                            >
                              {cert.courseTitle}
                            </h4>
                            <div style={{ fontSize: '12px', color: 'var(--text-muted)', wordBreak: 'break-word' }}>
                              Emitido el {new Date(cert.issuedAt).toLocaleDateString('es-PE')} • Código:{' '}
                              <strong>{cert.verificationCode}</strong>
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                          {cert.score !== undefined && (
                            <div style={{ paddingRight: '8px' }}>
                              <div style={{ fontSize: '9px', color: 'var(--text-muted)', letterSpacing: '0.08em' }}>
                                NOTA
                              </div>
                              <div style={{ fontSize: '15px', fontWeight: 800, color: 'var(--primary)' }}>
                                {cert.score}%
                              </div>
                            </div>
                          )}

                          <a
                            href={`/verificar/${encodeURIComponent(cert.verificationCode)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              padding: '9px 14px',
                              borderRadius: '8px',
                              fontSize: '12px',
                              fontWeight: 700,
                              backgroundColor: 'var(--overlay-light)',
                              border: '1px solid var(--border-color)',
                              color: 'var(--text-main)',
                              textDecoration: 'none',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <ExternalLink size={13} /> Verificar QR
                          </a>

                          <button
                            type="button"
                            onClick={() => handlePrintDiploma(cert)}
                            className="btn-primary"
                            style={{
                              padding: '10px 16px',
                              borderRadius: '8px',
                              fontSize: '12px',
                              fontWeight: 700,
                              backgroundColor: '#22c55e',
                              border: 'none',
                              color: '#052e16',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              cursor: 'pointer',
                            }}
                          >
                            <Printer size={14} /> Imprimir / PDF
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {pendingCourses.length > 0 && (
                <div>
                  <h3
                    style={{
                      fontSize: '16px',
                      fontWeight: 800,
                      marginBottom: '14px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      color: 'var(--text-muted)',
                    }}
                  >
                    <AlertCircle size={18} /> Programas en Progreso ({pendingCourses.length})
                  </h3>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    {pendingCourses.map((item) => (
                      <div
                        key={item.id}
                        className="glass-panel"
                        style={{
                          padding: '18px 20px',
                          borderRadius: '14px',
                          display: 'flex',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '16px',
                        }}
                      >
                        <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                          <h4 style={{ fontSize: '14px', fontWeight: 700, margin: '0 0 8px 0' }}>{item.title}</h4>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div
                              style={{
                                flex: 1,
                                maxWidth: '200px',
                                height: '5px',
                                backgroundColor: 'var(--overlay-medium)',
                                borderRadius: '999px',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${item.progress}%`,
                                  height: '100%',
                                  backgroundColor: 'var(--primary)',
                                }}
                              />
                            </div>
                            <span style={{ fontSize: '11.5px', color: 'var(--text-muted)', fontWeight: 600 }}>
                              {item.progress}% ({item.completedLessons}/{item.totalLessons})
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => navigate(item.path)}
                          style={{
                            padding: '8px 14px',
                            borderRadius: '8px',
                            backgroundColor: 'var(--primary-tint)',
                            border: '1px solid var(--primary-border)',
                            color: 'var(--primary-text)',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          Continuar Curso
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Aviso de transparencia INDECOPI sobre validez de certificados */}
              <div
                style={{
                  padding: '14px 18px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--overlay-light)',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '10px',
                  fontSize: '12px',
                  color: 'var(--text-muted)',
                  lineHeight: 1.55,
                }}
              >
                <ShieldCheck size={16} color="var(--primary)" style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>
                  {brand.certificateDisclaimer ||
                    'Certificado de capacitación privada emitido por la institución organizadora. No equivale a grado académico ni título profesional a nombre de la Nación (SUNEDU / MINEDU), salvo indicación expresa.'}
                </span>
              </div>
            </div>
          )}
        </div>

        <StudentFooter />
      </main>
    </div>
  );
};
