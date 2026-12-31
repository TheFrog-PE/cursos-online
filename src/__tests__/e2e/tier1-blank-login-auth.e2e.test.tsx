// @vitest-environment jsdom
import './helpers/setupEnv';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  getActiveShowcaseText,
  getLoginCarouselDots,
  getRootCssVarUpper,
  loginViaUI,
  readStoredJson,
  registerViaUI,
  renderApp,
  seedBrandStorage,
} from './helpers/renderApp';

const IPC_TESTIMONIAL_FRAGMENTS = [
  /Diana Aponte/i,
  /Jackeline Acuña/i,
  /Carlos Mendoza/i,
  /Andrea Torres/i,
  /Toyota del Peru/i,
  /Betsson Group/i,
  /\bSMV\b/i,
  /\bOCPD\b/i,
  /CORPORATE GOVERNANCE & RISK MANAGEMENT/i,
];

describe('Tier 1 — Blank Login & Domain Authentication (F5–F6)', () => {
  describe('F5: Blank Login Neutral State & Platform Comments', () => {
    it('T1-F5-01: fresh app with empty localStorage opens /login in blank neutral state without IPC accent', async () => {
      renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
      expect(getRootCssVarUpper('--primary')).not.toBe('#004EBB');
      expect(getRootCssVarUpper('--brand-primary')).not.toBe('#004EBB');
      expect(document.body.textContent).not.toMatch(/Instituto Peruano de Compliance/i);
    });

    it('T1-F5-02: blank login displays neutral platform name and neutral document.title', async () => {
      renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.title).not.toMatch(/Instituto Peruano de Compliance/i);
      const heading = screen.getByRole('heading', { level: 1 });
      expect(heading.textContent).toMatch(/The Frog/i);
    });

    it('T1-F5-03: blank login shows comments about platform facilities, community, and capabilities with working carousel', async () => {
      const app = renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
      const bodyText = document.body.textContent ?? '';
      expect(bodyText).toMatch(/plataforma|comunidad|herramienta|aprendizaje|gesti[oó]n|facilidad|curso/i);

      const dotButtons = getLoginCarouselDots(app.container);
      expect(dotButtons.length).toBeGreaterThanOrEqual(2);

      const initialText = getActiveShowcaseText(app.container);
      expect(initialText.length).toBeGreaterThan(0);

      fireEvent.click(dotButtons[1]);
      await waitFor(
        () => {
          const updatedText = getActiveShowcaseText(app.container);
          expect(updatedText.length).toBeGreaterThan(0);
          expect(updatedText).not.toBe(initialText);
          expect(updatedText).toMatch(/plataforma|comunidad|herramienta|aprendizaje|gesti[oó]n|facilidad|curso/i);
        },
        { timeout: 2000 },
      );

      fireEvent.click(dotButtons[0]);
      await waitFor(
        () => {
          expect(getActiveShowcaseText(app.container)).toBe(initialText);
        },
        { timeout: 2000 },
      );
    });

    it('T1-F5-04: blank login excludes Compliance/IPC-specific course testimonials across all carousel slides', async () => {
      const app = renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      for (const pattern of IPC_TESTIMONIAL_FRAGMENTS) {
        expect(document.body.textContent).not.toMatch(pattern);
      }

      const dotButtons = getLoginCarouselDots(app.container);
      expect(dotButtons.length).toBeGreaterThanOrEqual(2);

      for (const dot of dotButtons) {
        fireEvent.click(dot);
        await new Promise((r) => setTimeout(r, 420));
        for (const pattern of IPC_TESTIMONIAL_FRAGMENTS) {
          expect(document.body.textContent).not.toMatch(pattern);
        }
      }
    });

    it('T1-F5-05: blank login preserves functional login, register, and password-recovery mode toggles', async () => {
      renderApp({ initialPath: '/login' });
      expect(await screen.findByRole('heading', { name: /acceso seguro/i })).toBeInTheDocument();

      fireEvent.click(screen.getByText(/¿olvidaste tu contraseña\?/i));
      expect(await screen.findByRole('heading', { name: /recuperar/i })).toBeInTheDocument();

      fireEvent.click(screen.getByText(/^volver/i));
      expect(await screen.findByRole('heading', { name: /acceso seguro/i })).toBeInTheDocument();

      fireEvent.click(screen.getByText(/regístrate aquí/i));
      expect(await screen.findByRole('heading', { name: /registro/i })).toBeInTheDocument();

      fireEvent.click(screen.getByText(/inicia sesión aquí/i));
      expect(await screen.findByRole('heading', { name: /acceso seguro/i })).toBeInTheDocument();
    });
  });

  describe('F6: Enabled Domain Login (@ipc.edu.pe & Configured Domains)', () => {
    it('T1-F6-01: sign in with @ipc.edu.pe STUDENT succeeds when unconfigured and navigates to /dashboard (protected from /bienvenida)', async () => {
      const app = renderApp({ initialPath: '/login' });
      await loginViaUI('usuario@ipc.edu.pe', '123456');

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/dashboard');
      });
      const session = readStoredJson<{ email: string }>('user_session');
      expect(session?.email.toLowerCase()).toBe('usuario@ipc.edu.pe');
    });

    it('T1-F6-02: sign in with @ipdcompliance.com demo admin succeeds and gates to /bienvenida when unconfigured', async () => {
      const app = renderApp({ initialPath: '/login' });
      await loginViaUI('admin@ipdcompliance.com', '123456');

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/bienvenida');
      });
      const session = readStoredJson<{ email: string; role: string }>('user_session');
      expect(session?.email).toBe('admin@ipdcompliance.com');
      expect(session?.role).toBe('ADMIN');
    });

    it('T1-F6-03: sign in with @demo.ipdcompliance demo student succeeds and lands on /dashboard when unconfigured', async () => {
      const app = renderApp({ initialPath: '/login' });
      await loginViaUI('student@demo.ipdcompliance', 'demo123');

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/dashboard');
      });
      const session = readStoredJson<{ email: string; role: string }>('user_session');
      expect(session?.email).toBe('student@demo.ipdcompliance');
      expect(session?.role).toBe('STUDENT');
    });

    it('T1-F6-04: accepts registered local-part under @ipc.edu.pe (e.g. maria.garcia@ipc.edu.pe)', async () => {
      const app = renderApp({ initialPath: '/login' });
      await registerViaUI({
        name: 'María García',
        email: 'maria.garcia@ipc.edu.pe',
        password: 'Password123!',
      });
      localStorage.removeItem('user_session');
      const reloaded = app.reload('/login');

      await loginViaUI('maria.garcia@ipc.edu.pe', 'Password123!');

      await waitFor(() => {
        expect(reloaded.router.state.location.pathname).toBe('/dashboard');
      });
      const session = readStoredJson<{ email: string }>('user_session');
      expect(session?.email.toLowerCase()).toBe('maria.garcia@ipc.edu.pe');
    });

    it('T1-F6-05: enabled-domain user with pre-configured brand logs directly into role home without /bienvenida', async () => {
      seedBrandStorage({
        name: 'Instituto Peruano de Compliance',
        primaryColor: '#004EBB',
        isConfigured: true,
        category: 'empresas',
      });

      const app = renderApp({ initialPath: '/login' });
      await loginViaUI('admin@ipdcompliance.com', '123456');

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/admin');
      });
    });
  });
});
