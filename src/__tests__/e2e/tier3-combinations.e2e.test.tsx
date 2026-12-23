// @vitest-environment jsdom
import './helpers/setupEnv';
import { resetDomAndStorage } from './helpers/setupEnv';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  assertOnlyLucideSvgs,
  extractButtonHex,
  findEmojis,
  findTailwindClasses,
  getIdentityControls,
  getRootCssVar,
  getRootCssVarUpper,
  hasColorInSubtree,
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

function setupConfiguredAdmin(primaryColor = '#004EBB', name = 'Instituto Peruano de Compliance') {
  seedBrandStorage({
    name,
    primaryColor,
    isConfigured: true,
    category: 'empresas',
  });
  seedSession({
    id: 'demo-admin-ipdcompliance-com',
    name: 'Admin Principal',
    email: 'admin@ipdcompliance.com',
    role: 'ADMIN',
  });
  return renderApp({ initialPath: '/admin' });
}

describe('Tier 3 — Cross-Feature Pairwise Combinations (12 Tests)', () => {
  it('T3-01 (F1+F3): palette click updates live preview immediately without mutating saved state', async () => {
    setupConfiguredAdmin('#004EBB');
    await waitForAuthSettled();
    const section = await openAdminSettings();
    const { paletteButtons, previewContainer } = getIdentityControls(section);

    expect(previewContainer).not.toBeNull();
    const nonBlue = paletteButtons.find((b) => {
      const h = extractButtonHex(b);
      return h !== null && h !== '#004EBB';
    }) ?? paletteButtons[1];
    const draftHex = extractButtonHex(nonBlue)!;

    fireEvent.click(nonBlue);

    expect(hasColorInSubtree(previewContainer!, draftHex)).toBe(true);
    expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
    expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');
  });

  it('T3-02 (F2+F3+F4): visual picker / hex input -> live preview -> GUARDAR CAMBIOS -> global CSS & reload', async () => {
    const app = setupConfiguredAdmin('#004EBB');
    await waitForAuthSettled();
    const section = await openAdminSettings();
    const { colorPicker, hexInput, previewContainer, saveButton } = getIdentityControls(section);

    expect(hexInput).not.toBeNull();
    expect(previewContainer).not.toBeNull();

    fireEvent.change(colorPicker, { target: { value: '#10b981' } });
    expect(hexInput!.value.toUpperCase()).toBe('#10B981');
    expect(hasColorInSubtree(previewContainer!, '#10B981')).toBe(true);
    expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');

    fireEvent.click(saveButton);
    await screen.findByText(/cambios guardados/i);

    expect(getRootCssVarUpper('--primary')).toBe('#10B981');
    expect(getRootCssVar('--primary-rgb')).toBe('16, 185, 129');
    expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#10B981');

    app.reload('/admin');
    await waitForAuthSettled();
    await waitFor(() => {
      expect(getRootCssVarUpper('--primary')).toBe('#10B981');
    });
  });

  it('T3-03 (F2+F4): invalid hex rejection preserves already-configured #059669 brand color', async () => {
    setupConfiguredAdmin('#059669', 'Verde Corp');
    await waitForAuthSettled();
    const section = await openAdminSettings();
    const { hexInput, previewContainer, saveButton } = getIdentityControls(section);

    expect(hexInput).not.toBeNull();
    expect(previewContainer).not.toBeNull();

    fireEvent.change(hexInput!, { target: { value: '#ZZZZZZ' } });
    fireEvent.click(saveButton);

    await waitFor(() => {
      expect(section.textContent).toMatch(/inválid|hex|formato/i);
    });
    expect(getRootCssVarUpper('--primary')).toBe('#059669');
    expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#059669');
    expect(hasColorInSubtree(previewContainer!, '#059669')).toBe(true);
  });

  it('T3-04 (F5+F6): blank neutral login transitions cleanly on @ipc.edu.pe login to /bienvenida', async () => {
    const app = renderApp({ initialPath: '/login' });
    await screen.findByRole('button', { name: /iniciar sesión/i });

    expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
    expect(document.body.textContent).toMatch(/plataforma|comunidad|herramienta|aprendizaje/i);
    expect(document.body.textContent).not.toMatch(/Diana Aponte|Jackeline Acuña/i);

    await loginViaUI('usuario@ipc.edu.pe', '123456');
    await waitFor(() => {
      expect(app.router.state.location.pathname).toBe('/bienvenida');
    });
    expect(
      await screen.findByRole('button', { name: /Empresas e Instituciones Privadas/i }),
    ).toBeInTheDocument();
  });

  it('T3-05 (F6+F7): enabled-domain role gating directs ADMIN, EDITOR, and STUDENT to /bienvenida when unconfigured', async () => {
    const accounts: Array<{ email: string; pass: string }> = [
      { email: 'admin@ipdcompliance.com', pass: '123456' },
      { email: 'editor@ipdcompliance.com', pass: '123456' },
      { email: 'student@demo.ipdcompliance', pass: 'demo123' },
    ];

    for (const acc of accounts) {
      resetDomAndStorage();
      const app = renderApp({ initialPath: '/login' });
      await loginViaUI(acc.email, acc.pass);
      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/bienvenida');
      });
      app.unmount();
    }
  });

  it('T3-06 (F7+F8): selecting "Empresas e Instituciones Privadas" sets IPC preset and lands on role home', async () => {
    // ADMIN -> /admin
    seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
    seedSession({ id: 'ipc-admin', name: 'Admin', email: 'admin@ipc.edu.pe', role: 'ADMIN' });
    const appAdmin = renderApp({ initialPath: '/bienvenida' });
    await waitForAuthSettled();
    await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
    await waitFor(() => expect(appAdmin.router.state.location.pathname).toBe('/admin'));
    expect(readStoredString('ipc_brand_name')).toBe('Instituto Peruano de Compliance');
    expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
    appAdmin.unmount();

    resetDomAndStorage();

    // STUDENT -> /dashboard
    seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
    seedSession({ id: 'ipc-student', name: 'Student', email: 'student@ipc.edu.pe', role: 'STUDENT' });
    const appStudent = renderApp({ initialPath: '/bienvenida' });
    await waitForAuthSettled();
    await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
    await waitFor(() => expect(appStudent.router.state.location.pathname).toBe('/dashboard'));
    expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
  });

  it('T3-07 (F8+F5): IPC onboarding updates /login to IPC testimonials; resetting to blank restores neutral platform state', async () => {
    seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
    seedSession({ id: 'ipc-admin', name: 'Admin', email: 'admin@ipc.edu.pe', role: 'ADMIN' });

    const app = renderApp({ initialPath: '/bienvenida' });
    await waitForAuthSettled();
    await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/admin'));

    await logoutViaUI();
    expect(document.body.textContent).toMatch(/Instituto Peruano de Compliance/i);
    expect(document.body.textContent).toMatch(/Diana Aponte|Jackeline Acuña/i);

    localStorage.removeItem('ipc_brand_name');
    localStorage.removeItem('ipc_brand_primary_color');
    localStorage.setItem('ipc_brand_configured', JSON.stringify(false));
    localStorage.removeItem('ipc_brand_category');
    act(() => {
      window.dispatchEvent(new Event('storage'));
    });

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
      expect(document.body.textContent).not.toMatch(/Diana Aponte|Jackeline Acuña/i);
      expect(getRootCssVarUpper('--primary')).not.toBe('#004EBB');
    });
  });

  it('T3-08 (F8+F1/F4): IPC preset loaded via /bienvenida can be re-customized in Settings and persists on /login', async () => {
    seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
    seedSession({ id: 'ipc-admin', name: 'Admin', email: 'admin@ipc.edu.pe', role: 'ADMIN' });

    const app = renderApp({ initialPath: '/bienvenida' });
    await waitForAuthSettled();
    await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/admin'));

    const section = await openAdminSettings();
    const { nameInput, hexInput, saveButton } = getIdentityControls(section);
    fireEvent.change(nameInput, { target: { value: 'Grupo Violeta' } });
    fireEvent.change(hexInput!, { target: { value: '#7C3AED' } });
    fireEvent.click(saveButton);
    await screen.findByText(/cambios guardados/i);

    expect(readStoredString('ipc_brand_category')).toBe('empresas');
    expect(readStoredString('ipc_brand_configured')).toBe('true');

    await logoutViaUI();
    expect(getRootCssVarUpper('--primary')).toBe('#7C3AED');
    expect(document.body.textContent).toMatch(/Grupo Violeta/i);
  });

  it('T3-09 (F1/F2+F9): bright yellow #FACC15 adapts --primary-foreground across Light and Dark toggles with zero emojis', async () => {
    setupConfiguredAdmin('#004EBB');
    await waitForAuthSettled();
    const section = await openAdminSettings();
    const { hexInput, saveButton } = getIdentityControls(section);

    expect(hexInput).not.toBeNull();
    fireEvent.change(hexInput!, { target: { value: '#FACC15' } });
    fireEvent.click(saveButton);
    await screen.findByText(/cambios guardados/i);
    expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#0f172a');

    const darkLight = getRootCssVar('--primary-light');
    fireEvent.click(screen.getAllByRole('button', { name: /modo claro/i })[0]);
    await waitFor(() => expect(document.documentElement.getAttribute('data-theme')).toBe('light'));
    expect(getRootCssVar('--primary-light')).not.toBe(darkLight);
    expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#0f172a');
    expect(findEmojis(section)).toEqual([]);
  });

  it('T3-10 (F5+F9): Blank Login in Light vs Dark mode keeps neutral palette, Lucide icons, zero emojis, zero Tailwind', async () => {
    for (const theme of ['light', 'dark'] as const) {
      resetDomAndStorage();
      const app = renderApp({ initialPath: '/login', theme });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.documentElement.getAttribute('data-theme')).toBe(theme);
      expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
      expect(getRootCssVarUpper('--primary')).not.toBe('#004EBB');
      assertOnlyLucideSvgs(app.container);
      expect(findEmojis(app.container)).toEqual([]);
      expect(findTailwindClasses(app.container)).toEqual([]);
      app.unmount();
    }
  });

  it('T3-11 (F7+F9): /bienvenida renders cleanly in Light and Dark mode with Lucide icons, pure CSS, zero emojis', async () => {
    for (const theme of ['light', 'dark'] as const) {
      resetDomAndStorage();
      seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
      seedSession({ id: 'ipc-admin', name: 'Admin', email: 'admin@ipc.edu.pe', role: 'ADMIN' });

      const app = renderApp({ initialPath: '/bienvenida', theme });
      await waitForAuthSettled();
      await screen.findByRole('button', { name: /Empresas e Instituciones Privadas/i });
      expect(screen.getByRole('button', { name: /Instituciones Educativas/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Uso Personal \/ Independiente/i })).toBeInTheDocument();
      expect(document.documentElement.getAttribute('data-theme')).toBe(theme);
      assertOnlyLucideSvgs(app.container);
      expect(findEmojis(app.container)).toEqual([]);
      expect(findTailwindClasses(app.container)).toEqual([]);
      app.unmount();
    }
  });

  it('T3-12 (F4+F8): StudentSidebar, StudentFooter, ProfilePage, and AdminDashboardPage mobile header reflect preset or custom rebrand', async () => {
    seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
    seedSession({ id: 'ipc-admin', name: 'Admin', email: 'admin@ipc.edu.pe', role: 'ADMIN' });

    const app = renderApp({ initialPath: '/bienvenida' });
    await waitForAuthSettled();
    await selectWelcomeOption(/Instituciones Educativas/i);
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/admin'));

    const section = await openAdminSettings();
    const { nameInput, hexInput, saveButton } = getIdentityControls(section);
    fireEvent.change(nameInput, { target: { value: 'Universidad Horizonte' } });
    fireEvent.change(hexInput!, { target: { value: '#0284C7' } });
    fireEvent.click(saveButton);
    await screen.findByText(/cambios guardados/i);

    const mobileLogo = document.querySelector('.mobile-logo-text');
    expect(mobileLogo).not.toBeNull();
    expect(mobileLogo!.textContent?.trim()).not.toBe('IPC');

    await logoutViaUI();
    await loginViaUI('student@demo.ipdcompliance', 'demo123');
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/dashboard'));

    expect(await screen.findAllByText(/Universidad Horizonte/i)).not.toHaveLength(0);
    app.reload('/perfil');
    await waitForAuthSettled();
    expect(await screen.findAllByText(/Universidad Horizonte/i)).not.toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/Instituto Peruano de Compliance/i);
  });
});
