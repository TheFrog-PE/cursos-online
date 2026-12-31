// @vitest-environment jsdom
import './helpers/setupEnv';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  extractButtonHex,
  findEmojis,
  findTailwindClasses,
  getIdentityControls,
  getRootCssVar,
  getRootCssVarUpper,
  loginViaUI,
  logoutViaUI,
  openAdminSettings,
  readStoredString,
  registerViaUI,
  renderApp,
  seedBrandStorage,
  seedSession,
  selectWelcomeOption,
  waitForAuthSettled,
} from './helpers/renderApp';

describe('Tier 4 — Real-World End-to-End User Journeys (7 Tests)', () => {
  it('T4-01: Enterprise enabled-domain onboarding -> IPC preset -> rebranding -> reload -> repeat login skips /bienvenida', async () => {
    const app = renderApp({ initialPath: '/login' });
    await screen.findByRole('button', { name: /iniciar sesión/i });

    // 1. Blank neutral login
    expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
    expect(getRootCssVarUpper('--primary')).not.toBe('#004EBB');
    expect(document.body.textContent).not.toMatch(/Diana Aponte|Jackeline Acuña/i);

    // 2. Sign in with enabled-domain admin
    await loginViaUI('admin@ipdcompliance.com', '123456');
    await waitFor(() => {
      expect(app.router.state.location.pathname).toBe('/bienvenida');
    });

    // 3. Verify 3 options on /bienvenida and select Empresas
    expect(
      await screen.findByRole('button', { name: /Empresas e Instituciones Privadas/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Instituciones Educativas/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Uso Personal \/ Independiente/i })).toBeInTheDocument();

    await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
    await waitFor(() => {
      expect(app.router.state.location.pathname).toBe('/admin');
    });

    // 4. Verify IPC preset applied
    expect(readStoredString('ipc_brand_name')).toBe('Instituto Peruano de Compliance');
    expect(getRootCssVarUpper('--primary')).toBe('#004EBB');

    // 5. Rebrand in Settings with pre-save full-window live preview check
    const section = await openAdminSettings();
    const { hexInput, saveButton } = getIdentityControls(section);
    expect(hexInput).not.toBeNull();

    fireEvent.change(hexInput!, { target: { value: '#0D9488' } });
    expect(getRootCssVarUpper('--primary')).toBe('#0D9488');
    expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');

    fireEvent.click(saveButton);
    await screen.findByText(/cambios guardados/i);

    // 6. Browser reload persistence
    app.reload('/admin');
    await waitForAuthSettled();
    await waitFor(() => {
      expect(getRootCssVarUpper('--primary')).toBe('#0D9488');
    });

    // 7. Logout & re-login skips /bienvenida
    await logoutViaUI();
    await loginViaUI('admin@ipdcompliance.com', '123456');
    await waitFor(() => {
      expect(app.router.state.location.pathname).toBe('/admin');
    });
    expect(getRootCssVarUpper('--primary')).toBe('#0D9488');
  });

  it('T4-02: Educational institution onboarding -> custom school rebrand -> reload & repeat-login skip', async () => {
    const app = renderApp({ initialPath: '/login' });
    await screen.findByRole('button', { name: /iniciar sesión/i });

    await loginViaUI('admin@ipdcompliance.com', '123456');
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/bienvenida'));

    await selectWelcomeOption(/Instituciones Educativas/i);
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/admin'));

    expect(readStoredString('ipc_brand_category')).toBe('educativas');
    expect(readStoredString('ipc_brand_configured')).toBe('true');
    expect(readStoredString('ipc_brand_name')).not.toBe('Instituto Peruano de Compliance');

    const section = await openAdminSettings();
    const { nameInput, hexInput, saveButton } = getIdentityControls(section);
    fireEvent.change(nameInput, { target: { value: 'Colegio San Marcos' } });
    fireEvent.change(hexInput!, { target: { value: '#1D4ED8' } });
    fireEvent.click(saveButton);
    await screen.findByText(/cambios guardados/i);

    app.reload('/admin');
    await waitForAuthSettled();
    expect(getRootCssVarUpper('--primary')).toBe('#1D4ED8');
    expect(document.title).toBe('Colegio San Marcos');

    await logoutViaUI();
    expect(document.body.textContent).not.toMatch(/Diana Aponte|Jackeline Acuña/i);

    await loginViaUI('admin@ipdcompliance.com', '123456');
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/admin'));
  });

  it('T4-03: Personal / Independent onboarding by ADMIN -> @ipc.edu.pe student creator registration -> dashboard & repeat-login skip', async () => {
    const app = renderApp({ initialPath: '/login' });
    await loginViaUI('admin@ipdcompliance.com', '123456');
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/bienvenida'));

    await selectWelcomeOption(/Uso Personal \/ Independiente/i);
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/admin'));
    await logoutViaUI();

    await registerViaUI({
      name: 'Creador Independiente',
      email: 'creador@ipc.edu.pe',
      password: 'Password123!',
    });
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/dashboard'));

    expect(readStoredString('ipc_brand_category')).toBe('personal');
    expect(readStoredString('ipc_brand_configured')).toBe('true');
    const personalBrand = readStoredString('ipc_brand_name')!;
    expect(personalBrand.length).toBeGreaterThan(0);
    expect(await screen.findAllByText(personalBrand)).not.toHaveLength(0);

    await logoutViaUI();
    await loginViaUI('creador@ipc.edu.pe', 'Password123!');
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/dashboard'));
  });

  it('T4-04: Admin rebrands platform -> Student login skips /bienvenida -> white-label propagation across /dashboard and /perfil', async () => {
    const app = renderApp({ initialPath: '/login' });
    await loginViaUI('admin@ipdcompliance.com', '123456');
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/bienvenida'));

    await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/admin'));

    const section = await openAdminSettings();
    const { nameInput, hexInput, saveButton } = getIdentityControls(section);
    fireEvent.change(nameInput, { target: { value: 'Academia Global' } });
    fireEvent.change(hexInput!, { target: { value: '#9333EA' } });
    fireEvent.click(saveButton);
    await screen.findByText(/cambios guardados/i);

    await logoutViaUI();

    await loginViaUI('student@demo.ipdcompliance', 'demo123');
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/dashboard'));

    expect(getRootCssVarUpper('--primary')).toBe('#9333EA');
    expect(await screen.findAllByText(/Academia Global/i)).not.toHaveLength(0);

    app.reload('/perfil');
    await waitForAuthSettled();
    expect(await screen.findAllByText(/Academia Global/i)).not.toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/Instituto Peruano de Compliance/i);
  });

  it('T4-05: Invalid hex recovery flow without breaking live theme -> shorthand #abc normalization & reload', async () => {
    seedBrandStorage({
      name: 'Seguridad Visual SAC',
      primaryColor: '#059669',
      isConfigured: true,
      category: 'empresas',
    });
    seedSession({
      id: 'demo-admin',
      name: 'Admin',
      email: 'admin@ipdcompliance.com',
      role: 'ADMIN',
    });

    const app = renderApp({ initialPath: '/admin' });
    await waitForAuthSettled();
    const section = await openAdminSettings();
    const { hexInput, saveButton } = getIdentityControls(section);

    expect(hexInput).not.toBeNull();

    for (const invalid of ['#12Z', 'nothex', '#1234', '']) {
      fireEvent.change(hexInput!, { target: { value: invalid } });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(section.textContent).toMatch(/inválid|hex|obligatorio|requerido|formato/i);
      });
      expect(getRootCssVarUpper('--primary')).toBe('#059669');
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#059669');
    }

    fireEvent.change(hexInput!, { target: { value: '#abc' } });
    expect(getRootCssVarUpper('--primary')).toBe('#AABBCC');
    fireEvent.click(saveButton);
    await screen.findByText(/cambios guardados/i);

    expect(getRootCssVarUpper('--primary')).toBe('#AABBCC');
    app.reload('/admin');
    await waitForAuthSettled();
    await waitFor(() => {
      expect(getRootCssVarUpper('--primary')).toBe('#AABBCC');
    });
  });

  it('T4-06: Light & Dark theme switching across Blank Login -> /bienvenida -> Settings (#FACC15 contrast + zero emojis/Tailwind)', async () => {
    const app = renderApp({ initialPath: '/login', theme: 'light' });
    await screen.findByRole('button', { name: /iniciar sesión/i });

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(findEmojis(app.container)).toEqual([]);
    expect(findTailwindClasses(app.container)).toEqual([]);

    await loginViaUI('admin@ipdcompliance.com', '123456');
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/bienvenida'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(findEmojis(app.container)).toEqual([]);
    expect(findTailwindClasses(app.container)).toEqual([]);

    await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
    await waitFor(() => expect(app.router.state.location.pathname).toBe('/admin'));

    const section = await openAdminSettings();
    const { hexInput, saveButton } = getIdentityControls(section);

    fireEvent.click(screen.getAllByRole('button', { name: /modo oscuro/i })[0]);
    await waitFor(() => expect(document.documentElement.getAttribute('data-theme')).toBe('dark'));
    const darkPrimaryText = getRootCssVar('--primary-text');

    fireEvent.change(hexInput!, { target: { value: '#FACC15' } });
    fireEvent.click(saveButton);
    await screen.findByText(/cambios guardados/i);
    expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#0f172a');

    fireEvent.click(screen.getAllByRole('button', { name: /modo claro/i })[0]);
    await waitFor(() => expect(document.documentElement.getAttribute('data-theme')).toBe('light'));
    expect(getRootCssVar('--primary-text')).not.toBe(darkPrimaryText);
    expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#0f172a');
    expect(findEmojis(section)).toEqual([]);
    expect(findTailwindClasses(section)).toEqual([]);
  });

  it('T4-07: Pre-save full-window preview isolation & cancel-by-navigation safety -> explicit save persists', async () => {
    seedBrandStorage({
      name: 'Instituto Peruano de Compliance',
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
    const { nameInput, paletteButtons } = getIdentityControls(section);

    const alternateBtn =
      paletteButtons.find((b) => {
        const h = extractButtonHex(b);
        return h !== null && h !== '#004EBB';
      }) ?? paletteButtons[1];
    const draftHex = extractButtonHex(alternateBtn)!;

    fireEvent.change(nameInput, { target: { value: 'Temporal Corp' } });
    fireEvent.click(alternateBtn);

    expect(getRootCssVarUpper('--primary')).toBe(draftHex);
    expect(document.querySelector('aside.app-sidebar')?.textContent).toContain('Temporal Corp');
    expect(readStoredString('ipc_brand_name')).toBe('Instituto Peruano de Compliance');
    expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');

    // Navigate away without saving -> full-window live preview reverts cleanly
    fireEvent.click(screen.getAllByRole('button', { name: /^dashboard$/i })[0]);
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: /identidad de la empresa/i })).not.toBeInTheDocument();
    });
    expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
    expect(document.querySelector('aside.app-sidebar')?.textContent).toContain(
      'Instituto Peruano de Compliance',
    );

    // Return to Settings and confirm draft was discarded
    const returnedSection = await openAdminSettings();
    const returnedControls = getIdentityControls(returnedSection);
    expect(returnedControls.nameInput.value).toBe('Instituto Peruano de Compliance');
    expect(returnedControls.hexInput?.value.toUpperCase()).toBe('#004EBB');

    // Explicit edit & save
    fireEvent.change(returnedControls.hexInput!, { target: { value: '#16A34A' } });
    fireEvent.click(returnedControls.saveButton);
    await screen.findByText(/cambios guardados/i);

    expect(getRootCssVarUpper('--primary')).toBe('#16A34A');
    expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#16A34A');
  });
});
