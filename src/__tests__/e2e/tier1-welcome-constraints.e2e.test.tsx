// @vitest-environment jsdom
import './helpers/setupEnv';
import { resetDomAndStorage } from './helpers/setupEnv';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  assertOnlyLucideSvgs,
  findEmojis,
  findTailwindClasses,
  getIdentityControls,
  getRootCssVar,
  getRootCssVarUpper,
  loginViaUI,
  logoutViaUI,
  openAdminSettings,
  readStoredString,
  renderApp,
  seedBrandStorage,
  seedSession,
  selectWelcomeOption,
  waitForAuthSettled,
} from './helpers/renderApp';

function seedUnconfiguredDomainUser(role: 'ADMIN' | 'EDITOR' | 'STUDENT' = 'ADMIN') {
  seedBrandStorage({
    name: 'The Frog',
    primaryColor: '#52525b',
    isConfigured: false,
    category: null,
  });
  seedSession({
    id: `ipc-${role.toLowerCase()}`,
    name: `${role} IPC`,
    email: `${role.toLowerCase()}@ipc.edu.pe`,
    role,
  });
}

describe('Tier 1 — Welcome Onboarding & Technical Constraints (F7–F9)', () => {
  describe('F7: Welcome Category Selection Screen (/bienvenida)', () => {
    it('T1-F7-01: /bienvenida renders all three exact required institution category options', async () => {
      seedUnconfiguredDomainUser('ADMIN');
      renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      expect(
        await screen.findByRole('button', { name: /Empresas e Instituciones Privadas/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Instituciones Educativas/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /Uso Personal \/ Independiente/i }),
      ).toBeInTheDocument();
    });

    it('T1-F7-02: unconfigured enabled-domain STUDENT visiting /bienvenida is blocked and redirected to /dashboard', async () => {
      seedUnconfiguredDomainUser('STUDENT');
      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/dashboard');
      });
      expect(
        screen.queryByRole('button', { name: /Empresas e Instituciones Privadas/i }),
      ).not.toBeInTheDocument();
    });

    it('T1-F7-03: unconfigured enabled-domain ADMIN visiting /admin is gated to /bienvenida', async () => {
      seedUnconfiguredDomainUser('ADMIN');
      const app = renderApp({ initialPath: '/admin' });
      await waitForAuthSettled();

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/bienvenida');
      });
      expect(
        await screen.findByRole('button', { name: /Instituciones Educativas/i }),
      ).toBeInTheDocument();
    });

    it('T1-F7-04: unauthenticated user visiting /bienvenida is redirected to /login', async () => {
      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/login');
      });
      expect(await screen.findByRole('heading', { name: /acceso seguro/i })).toBeInTheDocument();
    });

    it('T1-F7-05: each category card on /bienvenida includes descriptive text, Lucide SVG icon, and zero emojis', async () => {
      seedUnconfiguredDomainUser('ADMIN');
      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      const btnEmpresas = await screen.findByRole('button', {
        name: /Empresas e Instituciones Privadas/i,
      });
      const btnEducativas = screen.getByRole('button', {
        name: /Instituciones Educativas/i,
      });
      const btnPersonal = screen.getByRole('button', {
        name: /Uso Personal \/ Independiente/i,
      });

      for (const btn of [btnEmpresas, btnEducativas, btnPersonal]) {
        expect(btn.textContent?.trim().length).toBeGreaterThan(20);
        expect(btn.querySelector('svg')).not.toBeNull();
      }
      expect(findEmojis(app.container)).toEqual([]);
    });
  });

  describe('F8: IPC Preset Loading, Edu/Personal Templates & Repeat-Login Skip', () => {
    it('T1-F8-01: selecting "Empresas e Instituciones Privadas" loads & persists IPC brand and redirects ADMIN to /admin', async () => {
      seedUnconfiguredDomainUser('ADMIN');
      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      await selectWelcomeOption(/Empresas e Instituciones Privadas/i);

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/admin');
      });
      expect(readStoredString('ipc_brand_name')).toBe('Instituto Peruano de Compliance');
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');
      expect(readStoredString('ipc_brand_configured')).toBe('true');
      expect(readStoredString('ipc_brand_category')).toBe('empresas');
      expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
    });

    it('T1-F8-02: after ADMIN selects "Empresas e Instituciones Privadas", STUDENT lands on /dashboard with IPC applied', async () => {
      seedUnconfiguredDomainUser('ADMIN');
      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/admin');
      });

      seedSession({
        id: 'ipc-student',
        name: 'STUDENT IPC',
        email: 'student@ipc.edu.pe',
        role: 'STUDENT',
      });
      const studentApp = app.reload('/dashboard');
      await waitForAuthSettled();

      await waitFor(() => {
        expect(studentApp.router.state.location.pathname).toBe('/dashboard');
      });
      expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
      const ipcMatches = await screen.findAllByText(/Instituto Peruano de Compliance/i);
      expect(ipcMatches.length).toBeGreaterThan(0);
    });

    it('T1-F8-03: selecting "Empresas e Instituciones Privadas" restores IPC testimonials on /login after logout', async () => {
      seedUnconfiguredDomainUser('ADMIN');
      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/admin');
      });

      await logoutViaUI();
      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/login');
      });

      expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
      expect(document.body.textContent).toMatch(/Instituto Peruano de Compliance/i);
      expect(document.body.textContent).toMatch(/Diana Aponte|Jackeline Acuña|Carlos Mendoza|Andrea Torres/i);
    });

    it('T1-F8-04: selecting "Instituciones Educativas" or "Uso Personal / Independiente" loads respective preset and persists', async () => {
      // Run A: Instituciones Educativas
      seedUnconfiguredDomainUser('ADMIN');
      const appA = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      await selectWelcomeOption(/Instituciones Educativas/i);
      await waitFor(() => {
        expect(appA.router.state.location.pathname).toBe('/admin');
      });
      expect(readStoredString('ipc_brand_configured')).toBe('true');
      expect(readStoredString('ipc_brand_category')).toBe('educativas');
      expect(readStoredString('ipc_brand_name')?.trim().length).toBeGreaterThan(0);
      expect(getRootCssVar('--primary')).toMatch(/^#[0-9a-f]{6}$/i);

      appA.unmount();
      resetDomAndStorage();

      // Run B: Uso Personal / Independiente (ADMIN initializes brand)
      seedUnconfiguredDomainUser('ADMIN');
      const appB = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      await selectWelcomeOption(/Uso Personal \/ Independiente/i);
      await waitFor(() => {
        expect(appB.router.state.location.pathname).toBe('/admin');
      });
      expect(readStoredString('ipc_brand_configured')).toBe('true');
      expect(readStoredString('ipc_brand_category')).toBe('personal');
      expect(readStoredString('ipc_brand_name')?.trim().length).toBeGreaterThan(0);
      expect(getRootCssVar('--primary')).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it('T1-F8-05: subsequent enabled-domain login after category selection skips /bienvenida', async () => {
      seedBrandStorage({
        name: 'The Frog',
        primaryColor: '#52525b',
        isConfigured: false,
        category: null,
      });
      seedSession({
        id: 'demo-admin-ipdcompliance-com',
        name: 'Admin Principal',
        email: 'admin@ipdcompliance.com',
        role: 'ADMIN',
      });
      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/admin');
      });

      await logoutViaUI();
      await loginViaUI('admin@ipdcompliance.com', '123456');

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/admin');
      });
      expect(
        screen.queryByRole('button', { name: /Empresas e Instituciones Privadas/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe('F9: Technical & Visual Constraints (Lucide SVG, Pure CSS Vars, Light/Dark)', () => {
    it('T1-F9-01: Login page supports Light and Dark modes without forced dark override', async () => {
      const app = renderApp({ initialPath: '/login', theme: 'light' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      const loginLayout = app.container.querySelector('.login-layout');
      expect(loginLayout).not.toBeNull();
      expect(loginLayout!.classList.contains('theme-dark')).toBe(false);
      expect(loginLayout!.getAttribute('data-theme')).not.toBe('dark');

      app.unmount();
      renderApp({ initialPath: '/login', theme: 'dark' });
      await screen.findByRole('button', { name: /iniciar sesión/i });
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });

    it('T1-F9-02: AdminSettingsPage theme toggle switches data-theme and updates derived CSS vars', async () => {
      seedBrandStorage({
        name: 'Instituto Peruano de Compliance',
        primaryColor: '#004EBB',
        isConfigured: true,
        category: 'empresas',
      });
      seedSession({
        id: 'demo-admin-ipdcompliance-com',
        name: 'Admin Principal',
        email: 'admin@ipdcompliance.com',
        role: 'ADMIN',
      });

      renderApp({ initialPath: '/admin', theme: 'dark' });
      await waitForAuthSettled();
      await openAdminSettings();

      const darkPrimaryText = getRootCssVar('--primary-text');
      const darkPrimaryLight = getRootCssVar('--primary-light');

      const lightBtn = screen.getAllByRole('button', { name: /modo claro/i })[0];
      fireEvent.click(lightBtn);

      await waitFor(() => {
        expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      });
      const lightPrimaryText = getRootCssVar('--primary-text');
      const lightPrimaryLight = getRootCssVar('--primary-light');
      expect(lightPrimaryText).not.toBe('');
      expect(lightPrimaryLight).not.toBe('');
      expect(lightPrimaryText !== darkPrimaryText || lightPrimaryLight !== darkPrimaryLight).toBe(
        true,
      );

      const darkBtn = screen.getAllByRole('button', { name: /modo oscuro/i })[0];
      fireEvent.click(darkBtn);
      await waitFor(() => {
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      });
    });

    it('T1-F9-03: all icons on Blank Login, /bienvenida, and AdminSettingsPage are Lucide SVGs with zero emojis', async () => {
      // 1. Blank Login
      const loginApp = renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });
      assertOnlyLucideSvgs(loginApp.container);
      expect(findEmojis(loginApp.container)).toEqual([]);
      loginApp.unmount();
      resetDomAndStorage();

      // 2. Welcome /bienvenida
      seedUnconfiguredDomainUser('ADMIN');
      const welcomeApp = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();
      await screen.findByRole('button', { name: /Empresas e Instituciones Privadas/i });
      assertOnlyLucideSvgs(welcomeApp.container);
      expect(findEmojis(welcomeApp.container)).toEqual([]);
      welcomeApp.unmount();
      resetDomAndStorage();

      // 3. AdminSettingsPage
      seedBrandStorage({
        name: 'Test Corp',
        primaryColor: '#004EBB',
        isConfigured: true,
        category: 'empresas',
      });
      seedSession({
        id: 'demo-admin',
        name: 'Admin',
        email: 'admin@ipdcompliance.com',
        role: 'ADMIN',
      });
      const settingsApp = renderApp({ initialPath: '/admin' });
      await waitForAuthSettled();
      const section = await openAdminSettings();
      assertOnlyLucideSvgs(section);
      expect(findEmojis(settingsApp.container)).toEqual([]);
    });

    it('T1-F9-04: zero Tailwind utility classes appear in LoginPage, WelcomeOnboardingPage, or AdminSettingsPage', async () => {
      // 1. LoginPage
      const loginApp = renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });
      expect(findTailwindClasses(loginApp.container)).toEqual([]);
      loginApp.unmount();
      resetDomAndStorage();

      // 2. WelcomeOnboardingPage
      seedUnconfiguredDomainUser('ADMIN');
      const welcomeApp = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();
      await screen.findByRole('button', { name: /Empresas e Instituciones Privadas/i });
      expect(findTailwindClasses(welcomeApp.container)).toEqual([]);
      welcomeApp.unmount();
      resetDomAndStorage();

      // 3. AdminSettingsPage
      seedBrandStorage({
        name: 'Test Corp',
        primaryColor: '#004EBB',
        isConfigured: true,
        category: 'empresas',
      });
      seedSession({
        id: 'demo-admin',
        name: 'Admin',
        email: 'admin@ipdcompliance.com',
        role: 'ADMIN',
      });
      const settingsApp = renderApp({ initialPath: '/admin' });
      await waitForAuthSettled();
      await openAdminSettings();
      expect(findTailwindClasses(settingsApp.container)).toEqual([]);
    });

    it('T1-F9-05: --primary-foreground adapts cleanly between dark brand color (#004EBB) and bright yellow (#FACC15)', async () => {
      seedBrandStorage({
        name: 'Contrast Corp',
        primaryColor: '#004EBB',
        isConfigured: true,
        category: 'empresas',
      });
      seedSession({
        id: 'demo-admin',
        name: 'Admin',
        email: 'admin@ipdcompliance.com',
        role: 'ADMIN',
      });

      renderApp({ initialPath: '/admin' });
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, saveButton } = getIdentityControls(section);

      expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#ffffff');

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '#FACC15' } });
      fireEvent.click(saveButton);
      await screen.findByText(/cambios guardados/i);

      expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#0f172a');
    });
  });
});
