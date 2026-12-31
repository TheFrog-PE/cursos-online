// @vitest-environment jsdom
import './helpers/setupEnv';
import { resetDomAndStorage } from './helpers/setupEnv';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  extractButtonHex,
  findEmojis,
  findTailwindClasses,
  getActiveShowcaseText,
  getIdentityControls,
  getIdentitySection,
  getLoginCarouselDots,
  getRootCssVar,
  getRootCssVarUpper,
  hasColorInSubtree,
  hexToRgbString,
  isPaletteButtonActive,
  loginViaUI,
  logoutViaUI,
  openAdminSettings,
  readStoredJson,
  readStoredString,
  registerViaUI,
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

function hasTextColorInSubtree(root: HTMLElement, expectedHex: '#ffffff' | '#0f172a'): boolean {
  const targetHex = expectedHex.toLowerCase();
  const targetRgb = hexToRgbString(expectedHex).toLowerCase();
  const nodes = [root, ...Array.from(root.querySelectorAll('*'))] as HTMLElement[];
  return nodes.some((el) => {
    const styleAttr = (el.getAttribute('style') ?? '').toLowerCase();
    const inlineColor = el.style?.color?.toLowerCase() ?? '';
    if (inlineColor === targetRgb || inlineColor === targetHex) {
      return true;
    }
    const fgVarMatch = styleAttr.match(/--primary-foreground\s*:\s*([^;]+)/i);
    if (fgVarMatch) {
      const fgVal = fgVarMatch[1].trim().toLowerCase();
      if (fgVal === targetHex || fgVal === targetRgb) {
        return true;
      }
    }
    const colorPropMatch = styleAttr.match(/(?:^|;)\s*color\s*:\s*([^;]+)/i);
    if (colorPropMatch) {
      const colorVal = colorPropMatch[1].trim().toLowerCase();
      if (colorVal === targetHex || colorVal === targetRgb) {
        return true;
      }
    }
    return false;
  });
}

describe('Tier 2 — Boundary & Negative Cases (F1–F9: 47 Tests)', () => {
  describe('F1 Boundaries: Predefined Palettes', () => {
    it('T2-F1-01: clicking the already-active palette is idempotent', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { paletteButtons, hexInput, previewContainer } = getIdentityControls(section);

      const blueBtn = paletteButtons.find((b) => extractButtonHex(b) === '#004EBB') ?? paletteButtons[0];
      fireEvent.click(blueBtn);
      fireEvent.click(blueBtn);

      expect(isPaletteButtonActive(blueBtn)).toBe(true);
      expect(hexInput?.value.toUpperCase()).toBe('#004EBB');
      if (previewContainer) {
        expect(hasColorInSubtree(previewContainer, '#004EBB')).toBe(true);
      }
    });

    it('T2-F1-02: palette selection followed by navigation away without saving discards draft and reverts full-window preview', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { paletteButtons } = getIdentityControls(section);

      const otherBtn = paletteButtons.find((b) => extractButtonHex(b) !== '#004EBB') ?? paletteButtons[1];
      const draftHex = extractButtonHex(otherBtn)!;
      fireEvent.click(otherBtn);

      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');
      expect(getRootCssVarUpper('--primary')).toBe(draftHex);

      const dashboardNav = screen.getAllByRole('button', { name: /^dashboard$/i })[0];
      fireEvent.click(dashboardNav);
      await waitFor(() => {
        expect(screen.queryByRole('heading', { name: /identidad de la empresa/i })).not.toBeInTheDocument();
      });
      expect(getRootCssVarUpper('--primary')).toBe('#004EBB');

      const returnedSection = await openAdminSettings();
      const { hexInput } = getIdentityControls(returnedSection);
      expect(hexInput?.value.toUpperCase()).toBe('#004EBB');
    });

    it('T2-F1-03: typing custom non-palette hex deselects predefined palette active states', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { paletteButtons, hexInput } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      const blueBtn = paletteButtons.find((b) => extractButtonHex(b) === '#004EBB');
      if (blueBtn) {
        fireEvent.click(blueBtn);
        expect(isPaletteButtonActive(blueBtn)).toBe(true);
      }

      fireEvent.change(hexInput!, { target: { value: '#123456' } });
      expect(paletteButtons.some((b) => isPaletteButtonActive(b))).toBe(false);
    });

    it('T2-F1-04: selecting a valid palette clears any prior invalid-hex validation error', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { paletteButtons, hexInput, colorPicker, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '#12Z' } });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(section.textContent).toMatch(/inválid|hex|formato/i);
      });

      const validBtn = paletteButtons.find((b) => extractButtonHex(b) !== '#004EBB') ?? paletteButtons[1];
      const expectedHex = extractButtonHex(validBtn)!;
      fireEvent.click(validBtn);

      expect(hexInput!.value.toUpperCase()).toBe(expectedHex);
      expect(colorPicker.value.toUpperCase()).toBe(expectedHex);
      expect(within(section).queryByText(/hexadecimal inválido|código hex inválido|formato inválido/i)).not.toBeInTheDocument();
    });

    it('T2-F1-05: palette selection works cleanly in both Light and Dark themes', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();

      fireEvent.click(screen.getAllByRole('button', { name: /modo claro/i })[0]);
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');

      const { paletteButtons, saveButton } = getIdentityControls(section);
      const otherBtn = paletteButtons.find((b) => extractButtonHex(b) !== '#004EBB') ?? paletteButtons[1];
      const hexA = extractButtonHex(otherBtn)!;
      fireEvent.click(otherBtn);
      fireEvent.click(saveButton);
      await screen.findByText(/cambios guardados/i);
      expect(getRootCssVarUpper('--primary')).toBe(hexA);
      const lightPrimaryText = getRootCssVar('--primary-text');

      fireEvent.click(screen.getAllByRole('button', { name: /modo oscuro/i })[0]);
      await waitFor(() => {
        expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
        expect(getRootCssVar('--primary-text')).not.toBe(lightPrimaryText);
      });
    });
  });

  describe('F2 Boundaries: Hex Validation & Edge Inputs', () => {
    it('T2-F2-01: rejects invalid hex #12Z without corrupting theme or localStorage', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '#12Z' } });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(section.textContent).toMatch(/inválid|hex|formato/i);
      });
      expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');
    });

    it('T2-F2-02: rejects non-hex string "nothex" without corrupting saved brand color', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: 'nothex' } });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(section.textContent).toMatch(/inválid|hex|formato/i);
      });
      expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');
    });

    it('T2-F2-03: rejects empty hex string "" without saving empty or corrupt color', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '' } });
      fireEvent.click(saveButton);

      await waitFor(() => {
        expect(section.textContent).toMatch(/inválid|hex|obligatorio|requerido|formato/i);
      });
      expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
      expect(readStoredString('ipc_brand_primary_color')).not.toBe('');
    });

    it('T2-F2-04: rejects 4-digit #1234 and out-of-range #GGGGGG hex inputs', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      for (const badHex of ['#1234', '#GGGGGG']) {
        fireEvent.change(hexInput!, { target: { value: badHex } });
        fireEvent.click(saveButton);

        await waitFor(() => {
          expect(section.textContent).toMatch(/inválid|hex|formato/i);
        });
        expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
        expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');
      }
    });

    it('T2-F2-05: normalizes trimmed 3-digit shorthand "  #abc  " to #AABBCC', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, colorPicker, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '  #abc  ' } });
      expect(colorPicker.value.toLowerCase()).toBe('#aabbcc');

      fireEvent.click(saveButton);
      await screen.findByText(/cambios guardados/i);

      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#AABBCC');
      expect(getRootCssVarUpper('--primary')).toBe('#AABBCC');
    });

    it('T2-F2-06: handles pure black #000000 and pure white #FFFFFF extremes with proper contrast foreground', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '#000000' } });
      fireEvent.click(saveButton);
      await screen.findByText(/cambios guardados/i);
      expect(getRootCssVarUpper('--primary')).toBe('#000000');
      expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#ffffff');

      fireEvent.change(hexInput!, { target: { value: '#FFFFFF' } });
      fireEvent.click(saveButton);
      await screen.findByText(/cambios guardados/i);
      expect(getRootCssVarUpper('--primary')).toBe('#FFFFFF');
      expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#0f172a');
    });
  });

  describe('F3 Boundaries: Full-Window Live Preview', () => {
    it('T2-F3-01: typing invalid hex #GGGGGG keeps full-window preview in last valid color without NaN or crash', async () => {
      setupConfiguredAdmin('#004EBB');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, previewContainer } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      expect(previewContainer).toBeNull();

      fireEvent.change(hexInput!, { target: { value: '#059669' } });
      expect(getRootCssVarUpper('--primary')).toBe('#059669');

      fireEvent.change(hexInput!, { target: { value: '#GGGGGG' } });
      expect(section.innerHTML).not.toMatch(/NaN/);
      expect(getRootCssVarUpper('--primary')).toBe('#059669');
    });

    it('T2-F3-02: very long 120-character company name renders safely in full-window preview without throwing', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { nameInput } = getIdentityControls(section);

      const longName = 'A'.repeat(120);
      fireEvent.change(nameInput, { target: { value: longName } });

      const sidebar = document.querySelector('aside.app-sidebar');
      expect(sidebar).not.toBeNull();
      expect(sidebar!.textContent).toContain(longName.slice(0, 30));
    });

    it('T2-F3-03: whitespace-only company name falls back safely in full-window preview without blank title', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { nameInput } = getIdentityControls(section);

      fireEvent.change(nameInput, { target: { value: '   ' } });
      const sidebar = document.querySelector('aside.app-sidebar');
      expect(sidebar).not.toBeNull();
      expect(sidebar!.textContent?.trim().length).toBeGreaterThan(0);
      expect(document.title.trim().length).toBeGreaterThan(0);
    });

    it('T2-F3-04: high-luminance draft color #FEF08A uses dark contrast text in full-window preview', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '#FEF08A' } });

      expect(getRootCssVarUpper('--primary')).toBe('#FEF08A');
      expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#0f172a');
      expect(hasTextColorInSubtree(section, '#0f172a') || getRootCssVar('--primary-foreground').toLowerCase() === '#0f172a').toBe(true);
    });

    it('T2-F3-05: dark-luminance draft color #1E1B4B uses white contrast text in full-window preview', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '#1E1B4B' } });

      expect(getRootCssVarUpper('--primary')).toBe('#1E1B4B');
      expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#ffffff');
      expect(hasTextColorInSubtree(section, '#ffffff') || getRootCssVar('--primary-foreground').toLowerCase() === '#ffffff').toBe(true);
    });
  });

  describe('F4 Boundaries: Storage Recovery, Sync & White-Label Propagation', () => {
    it('T2-F4-01: recovers safely when localStorage contains corrupt primary color "not-a-color"', async () => {
      localStorage.setItem('ipc_brand_primary_color', JSON.stringify('not-a-color'));
      localStorage.setItem('ipc_brand_configured', JSON.stringify(true));

      renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(getRootCssVar('--primary')).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it('T2-F4-02: recovers safely when localStorage contains malformed JSON in brand keys', async () => {
      localStorage.setItem('ipc_brand_name', '{bad-json');
      localStorage.setItem('ipc_brand_configured', 'invalid');

      renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.title.trim().length).toBeGreaterThan(0);
      expect(getRootCssVar('--primary')).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it('T2-F4-03: cross-tab storage event updates BrandProvider CSS variables live', async () => {
      seedBrandStorage({
        name: 'Sync Corp',
        primaryColor: '#004EBB',
        isConfigured: true,
        category: 'empresas',
      });

      renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });
      expect(getRootCssVarUpper('--primary')).toBe('#004EBB');

      localStorage.setItem('ipc_brand_primary_color', JSON.stringify('#DC2626'));
      act(() => {
        window.dispatchEvent(new Event('storage'));
      });

      await waitFor(() => {
        expect(getRootCssVarUpper('--primary')).toBe('#DC2626');
      });
    });

    it('T2-F4-04: resetting brand state restores neutral blank defaults and clears institutional color', async () => {
      setupConfiguredAdmin('#E11D48', 'Custom Brand');
      await waitForAuthSettled();
      const section = await openAdminSettings();
      expect(getRootCssVarUpper('--primary')).toBe('#E11D48');

      const resetBtn = within(section).queryByRole('button', {
        name: /restablecer marca|restaurar identidad|modo en blanco/i,
      });
      if (resetBtn) {
        fireEvent.click(resetBtn);
      } else {
        localStorage.removeItem('ipc_brand_name');
        localStorage.removeItem('ipc_brand_logo');
        localStorage.removeItem('ipc_brand_primary_color');
        localStorage.setItem('ipc_brand_configured', JSON.stringify(false));
        localStorage.removeItem('ipc_brand_category');
        act(() => {
          window.dispatchEvent(new Event('storage'));
        });
      }

      await waitFor(() => {
        expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
        expect(getRootCssVarUpper('--primary')).not.toBe('#E11D48');
        expect(document.title).toMatch(/The Frog/i);
      });
    });

    it('T2-F4-05: ProfilePage footer and AdminDashboardPage mobile header show zero hardcoded IPC when rebranded', async () => {
      seedBrandStorage({
        name: 'Banco Andino',
        primaryColor: '#0F766E',
        isConfigured: true,
        category: 'empresas',
      });
      seedSession({
        id: 'demo-student',
        name: 'Estudiante',
        email: 'student@demo.ipdcompliance',
        role: 'STUDENT',
      });

      const studentApp = renderApp({ initialPath: '/perfil' });
      await waitForAuthSettled();
      await screen.findAllByText(/Banco Andino/i);
      expect(document.body.textContent).not.toMatch(/Instituto Peruano de Compliance/i);
      studentApp.unmount();
      resetDomAndStorage();

      setupConfiguredAdmin('#0F766E', 'Banco Andino');
      await waitForAuthSettled();
      await screen.findAllByText(/Banco Andino/i);
      const mobileLogo = document.querySelector('.mobile-logo-text');
      expect(mobileLogo).not.toBeNull();
      expect(mobileLogo!.textContent?.trim()).not.toBe('IPC');
    });
  });

  describe('F5 Boundaries: Blank Login Neutral State', () => {
    it('T2-F5-01: ipc_brand_configured=false overrides stale primary color on /login', async () => {
      seedBrandStorage({
        name: 'Instituto Peruano de Compliance',
        primaryColor: '#004EBB',
        isConfigured: false,
        category: null,
      });

      renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
      expect(getRootCssVarUpper('--primary')).not.toBe('#004EBB');
      expect(document.body.textContent).not.toMatch(/Diana Aponte|Jackeline Acuña/i);
    });

    it('T2-F5-02: missing ipc_brand_configured key defaults cleanly to blank neutral /login', async () => {
      localStorage.clear();
      renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
      expect(document.body.textContent).toMatch(/The Frog/i);
    });

    it('T2-F5-03: blank login carousel navigates cleanly from last slide back to first slide', async () => {
      const app = renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
      const dotButtons = getLoginCarouselDots(app.container);
      expect(dotButtons.length).toBeGreaterThanOrEqual(2);

      const initialText = getActiveShowcaseText(app.container);
      expect(initialText.length).toBeGreaterThan(0);

      fireEvent.click(dotButtons[dotButtons.length - 1]);
      await waitFor(
        () => {
          const lastSlideText = getActiveShowcaseText(app.container);
          expect(lastSlideText.length).toBeGreaterThan(0);
          expect(lastSlideText).not.toBe(initialText);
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

      expect(screen.getByRole('heading', { name: /acceso seguro/i })).toBeInTheDocument();
    });

    it('T2-F5-04: blank login registration validates mismatched passwords', async () => {
      renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      fireEvent.click(screen.getByText(/regístrate aquí/i));
      await screen.findByRole('heading', { name: /registro/i });

      const nameInput = document.querySelector('input[placeholder*="Nombres"], input[type="text"]') as HTMLInputElement;
      const emailInput = document.querySelector('input[type="email"]') as HTMLInputElement;
      const phoneInput = document.querySelector('input[placeholder*="Teléfono"]') as HTMLInputElement | null;
      const countryInput = document.querySelector('input[placeholder*="País"]') as HTMLInputElement | null;
      const dniInput = document.querySelector('input[placeholder*="Documento"]') as HTMLInputElement | null;
      const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement | null;
      const passwordInputs = Array.from(document.querySelectorAll('input[type="password"]')) as HTMLInputElement[];

      fireEvent.change(nameInput, { target: { value: 'Usuario Test' } });
      fireEvent.change(emailInput, { target: { value: 'nuevo@ipc.edu.pe' } });
      if (phoneInput) fireEvent.change(phoneInput, { target: { value: '999888777' } });
      if (countryInput) fireEvent.change(countryInput, { target: { value: 'Perú' } });
      if (dniInput) fireEvent.change(dniInput, { target: { value: '12345678' } });
      if (dateInput) fireEvent.change(dateInput, { target: { value: '1995-05-10' } });
      fireEvent.change(passwordInputs[0], { target: { value: 'Password123!' } });
      fireEvent.change(passwordInputs[1], { target: { value: 'Different456!' } });

      const submitBtn = screen.getByRole('button', { name: /registrarse|crear cuenta/i });
      fireEvent.submit(submitBtn.closest('form')!);

      expect(await screen.findByText(/las contraseñas no coinciden/i)).toBeInTheDocument();
    });

    it('T2-F5-05: blank login renders legibly in both light and dark modes without forced dark lock', async () => {
      const app = renderApp({ initialPath: '/login', theme: 'light' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      const rootEl = app.container.querySelector('.login-layout');
      expect(rootEl?.classList.contains('theme-dark')).toBe(false);

      app.unmount();
      renderApp({ initialPath: '/login', theme: 'dark' });
      await screen.findByRole('button', { name: /iniciar sesión/i });
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });
  });

  describe('F6 Boundaries: Enabled Domain Auth Edge Cases', () => {
    it('T2-F6-01: uppercase and whitespace-padded enabled domain email "  USER@IPC.EDU.PE  " succeeds', async () => {
      const app = renderApp({ initialPath: '/login' });
      await registerViaUI({
        name: 'Usuario Normalizado',
        email: 'user@ipc.edu.pe',
        password: 'Password123!',
      });
      localStorage.removeItem('user_session');
      const reloaded = app.reload('/login');

      await loginViaUI('  USER@IPC.EDU.PE  ', 'Password123!');

      await waitFor(() => {
        expect(reloaded.router.state.location.pathname).toBe('/dashboard');
      });
      const session = readStoredJson<{ email: string }>('user_session');
      expect(session?.email.toLowerCase()).toBe('user@ipc.edu.pe');
    });

    it('T2-F6-02: non-enabled external domain user@gmail.com fails login when unregistered', async () => {
      const app = renderApp({ initialPath: '/login' });
      await loginViaUI('user@gmail.com', '123456');

      expect(await screen.findByText(/correo o contraseña incorrectos/i)).toBeInTheDocument();
      expect(app.router.state.location.pathname).toBe('/login');
      expect(localStorage.getItem('user_session')).toBeNull();
    });

    it('T2-F6-03: lookalike/spoofed domain user@fakeipc.edu.pe or user@ipc.edu.pe.evil.com is rejected', async () => {
      const app = renderApp({ initialPath: '/login' });
      await loginViaUI('user@fakeipc.edu.pe', '123456');
      expect(await screen.findByText(/correo o contraseña incorrectos/i)).toBeInTheDocument();
      expect(app.router.state.location.pathname).toBe('/login');

      await loginViaUI('user@ipc.edu.pe.evil.com', '123456');
      expect(await screen.findByText(/correo o contraseña incorrectos/i)).toBeInTheDocument();
      expect(app.router.state.location.pathname).toBe('/login');
    });

    it('T2-F6-04: enabled domain @ipc.edu.pe with wrong password is rejected', async () => {
      const app = renderApp({ initialPath: '/login' });
      await loginViaUI('usuario@ipc.edu.pe', 'wrongpass');

      expect(await screen.findByText(/correo o contraseña incorrectos/i)).toBeInTheDocument();
      expect(app.router.state.location.pathname).toBe('/login');
      expect(localStorage.getItem('user_session')).toBeNull();
    });

    it('T2-F6-05: malformed email ("not-an-email", "@ipc.edu.pe") is rejected without authenticating', async () => {
      const app = renderApp({ initialPath: '/login' });
      const form = (await screen.findByRole('button', { name: /iniciar sesión/i })).closest('form')!;
      const emailInput = form.querySelector('input[type="email"]') as HTMLInputElement;
      const passwordInput = form.querySelector('input[type="password"]') as HTMLInputElement;

      for (const badEmail of ['not-an-email', '@ipc.edu.pe']) {
        fireEvent.change(emailInput, { target: { value: badEmail } });
        fireEvent.change(passwordInput, { target: { value: '123456' } });
        fireEvent.submit(form);

        await new Promise((r) => setTimeout(r, 50));
        expect(app.router.state.location.pathname).toBe('/login');
        expect(localStorage.getItem('user_session')).toBeNull();
      }
    });
  });

  describe('F7 Boundaries: Welcome Route Gate Edge Cases', () => {
    it('T2-F7-01: configured user manually navigating to /bienvenida is handled safely without corrupting session', async () => {
      seedBrandStorage({
        name: 'Instituto Peruano de Compliance',
        primaryColor: '#004EBB',
        isConfigured: true,
        category: 'empresas',
      });
      seedSession({
        id: 'ipc-admin',
        name: 'Admin',
        email: 'admin@ipc.edu.pe',
        role: 'ADMIN',
      });

      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      await waitFor(() => {
        const path = app.router.state.location.pathname;
        expect(path).not.toBe('/bienvenida');
        expect(['/admin', '/dashboard']).toContain(path);
      });
      expect(readStoredJson<{ email: string }>('user_session')?.email).toBe('admin@ipc.edu.pe');
    });

    it('T2-F7-02: EDITOR role with enabled domain and unconfigured brand lands on /admin and is blocked from /bienvenida', async () => {
      seedBrandStorage({
        name: 'The Frog',
        primaryColor: '#52525b',
        isConfigured: false,
        category: null,
      });
      seedSession({
        id: 'demo-editor',
        name: 'Editor',
        email: 'editor@ipdcompliance.com',
        role: 'EDITOR',
      });

      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/admin');
      });
    });

    it('T2-F7-03: deep protected routes (/perfil, /pagos) gate unconfigured enabled-domain ADMIN to /bienvenida', async () => {
      seedBrandStorage({
        name: 'The Frog',
        primaryColor: '#52525b',
        isConfigured: false,
        category: null,
      });
      seedSession({
        id: 'ipc-admin',
        name: 'Admin IPC',
        email: 'admin@ipc.edu.pe',
        role: 'ADMIN',
      });

      const appA = renderApp({ initialPath: '/perfil' });
      await waitForAuthSettled();
      await waitFor(() => {
        expect(appA.router.state.location.pathname).toBe('/bienvenida');
      });
      appA.unmount();

      const appB = renderApp({ initialPath: '/pagos' });
      await waitForAuthSettled();
      await waitFor(() => {
        expect(appB.router.state.location.pathname).toBe('/bienvenida');
      });
    });

    it('T2-F7-04: /ticket/:ticketId enforces authentication (redirects anonymous users to /login; allows authenticated session)', async () => {
      // 1. Anonymous visitor is redirected to /login
      const anonApp = renderApp({ initialPath: '/ticket/123' });
      await waitForAuthSettled();
      await waitFor(() => {
        expect(anonApp.router.state.location.pathname).toBe('/login');
      });
      anonApp.unmount();

      // 2. Authenticated student accesses /ticket/123 without triggering /bienvenida gate
      seedBrandStorage({
        name: 'The Frog',
        primaryColor: '#52525b',
        isConfigured: false,
        category: null,
      });
      seedSession({
        id: 'ipc-student',
        name: 'Student IPC',
        email: 'student@ipc.edu.pe',
        role: 'STUDENT',
      });

      const authApp = renderApp({ initialPath: '/ticket/123' });
      await waitForAuthSettled();

      await waitFor(() => {
        expect(authApp.router.state.location.pathname).toBe('/ticket/123');
      });
      expect(authApp.router.state.location.pathname).not.toBe('/bienvenida');
    });

    it('T2-F7-05: reloading while on /bienvenida preserves session and keeps all 3 options visible', async () => {
      seedBrandStorage({
        name: 'The Frog',
        primaryColor: '#52525b',
        isConfigured: false,
        category: null,
      });
      seedSession({
        id: 'ipc-admin',
        name: 'Admin',
        email: 'admin@ipc.edu.pe',
        role: 'ADMIN',
      });

      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();
      await screen.findByRole('button', { name: /Empresas e Instituciones Privadas/i });

      app.reload('/bienvenida');
      await waitForAuthSettled();

      expect(
        await screen.findByRole('button', { name: /Empresas e Instituciones Privadas/i }),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Instituciones Educativas/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Uso Personal \/ Independiente/i })).toBeInTheDocument();
    });
  });

  describe('F8 Boundaries: Preset Isolation & Re-Trigger Rules', () => {
    it('T2-F8-01: selecting IPC preset overwrites blank neutral name and color completely', async () => {
      seedBrandStorage({
        name: 'The Frog',
        primaryColor: '#52525b',
        isConfigured: false,
        category: null,
      });
      seedSession({
        id: 'ipc-admin',
        name: 'Admin',
        email: 'admin@ipc.edu.pe',
        role: 'ADMIN',
      });

      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();
      await selectWelcomeOption(/Empresas e Instituciones Privadas/i);

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/admin');
      });
      expect(readStoredString('ipc_brand_name')).toBe('Instituto Peruano de Compliance');
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');
      expect(readStoredString('ipc_brand_category')).toBe('empresas');
    });

    it('T2-F8-02: Educational and Personal presets produce distinct non-IPC brands and no IPC testimonials', async () => {
      // Educational
      seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
      seedSession({ id: 'ipc-admin', name: 'Admin', email: 'admin@ipc.edu.pe', role: 'ADMIN' });
      const appEdu = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();
      await selectWelcomeOption(/Instituciones Educativas/i);
      await waitFor(() => expect(appEdu.router.state.location.pathname).toBe('/admin'));
      const eduName = readStoredString('ipc_brand_name');
      expect(eduName).not.toBe('Instituto Peruano de Compliance');
      expect(readStoredString('ipc_brand_category')).toBe('educativas');
      await logoutViaUI();
      expect(document.body.textContent).not.toMatch(/Diana Aponte|Jackeline Acuña/i);
      appEdu.unmount();

      resetDomAndStorage();

      // Personal
      seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
      seedSession({ id: 'ipc-admin', name: 'Admin', email: 'admin@ipc.edu.pe', role: 'ADMIN' });
      const appPer = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();
      await selectWelcomeOption(/Uso Personal \/ Independiente/i);
      await waitFor(() => expect(appPer.router.state.location.pathname).toBe('/admin'));
      const perName = readStoredString('ipc_brand_name');
      expect(perName).not.toBe('Instituto Peruano de Compliance');
      expect(perName).not.toBe(eduName);
      expect(readStoredString('ipc_brand_category')).toBe('personal');
      await logoutViaUI();
      expect(document.body.textContent).not.toMatch(/Diana Aponte|Jackeline Acuña/i);
    });

    it('T2-F8-03: IPC preset persistence survives full browser reload at /login and /dashboard', async () => {
      seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
      seedSession({ id: 'ipc-admin', name: 'Admin', email: 'admin@ipc.edu.pe', role: 'ADMIN' });

      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();
      await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
      await waitFor(() => expect(app.router.state.location.pathname).toBe('/admin'));

      seedSession({ id: 'ipc-student', name: 'Student', email: 'student@ipc.edu.pe', role: 'STUDENT' });
      app.reload('/dashboard');
      await waitForAuthSettled();
      expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
      expect(await screen.findAllByText(/Instituto Peruano de Compliance/i)).not.toHaveLength(0);

      app.reload('/login');
      await screen.findByRole('button', { name: /iniciar sesión/i });
      expect(document.body.textContent).toMatch(/Instituto Peruano de Compliance/i);
      expect(document.body.textContent).toMatch(/Diana Aponte|Jackeline Acuña|Carlos Mendoza|Andrea Torres/i);
    });

    it('T2-F8-04: clearing ipc_brand_configured re-enables /bienvenida on next enabled-domain ADMIN login', async () => {
      seedBrandStorage({
        name: 'Instituto Peruano de Compliance',
        primaryColor: '#004EBB',
        isConfigured: true,
        category: 'empresas',
      });
      localStorage.setItem('ipc_brand_configured', JSON.stringify(false));

      const app = renderApp({ initialPath: '/login' });
      await loginViaUI('admin@ipdcompliance.com', '123456');

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/bienvenida');
      });
    });

    it('T2-F8-05: rebranding IPC preset via AdminSettingsPage keeps isConfigured=true and skips /bienvenida', async () => {
      seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
      seedSession({
        id: 'demo-admin-ipdcompliance-com',
        name: 'Admin Principal',
        email: 'admin@ipdcompliance.com',
        role: 'ADMIN',
      });

      const app = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();
      await selectWelcomeOption(/Empresas e Instituciones Privadas/i);
      await waitFor(() => expect(app.router.state.location.pathname).toBe('/admin'));

      const section = await openAdminSettings();
      const { nameInput, hexInput, saveButton } = getIdentityControls(section);
      fireEvent.change(nameInput, { target: { value: 'Mi Empresa SAC' } });
      fireEvent.change(hexInput!, { target: { value: '#16A34A' } });
      fireEvent.click(saveButton);
      await screen.findByText(/cambios guardados/i);

      await logoutViaUI();
      await loginViaUI('admin@ipdcompliance.com', '123456');

      await waitFor(() => {
        expect(app.router.state.location.pathname).toBe('/admin');
      });
      expect(readStoredString('ipc_brand_name')).toBe('Mi Empresa SAC');
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#16A34A');
    });
  });

  describe('F9 Boundaries: Technical & Visual Constraints', () => {
    it('T2-F9-01: emoji regex scan finds zero emojis in /login (blank and IPC configured)', async () => {
      const blankApp = renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });
      expect(findEmojis(blankApp.container)).toEqual([]);
      blankApp.unmount();

      resetDomAndStorage();
      seedBrandStorage({
        name: 'Instituto Peruano de Compliance',
        primaryColor: '#004EBB',
        isConfigured: true,
        category: 'empresas',
      });
      const ipcApp = renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });
      expect(findEmojis(ipcApp.container)).toEqual([]);
    });

    it('T2-F9-02: emoji regex scan finds zero emojis on /bienvenida and AdminSettingsPage', async () => {
      seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
      seedSession({ id: 'ipc-admin', name: 'Admin', email: 'admin@ipc.edu.pe', role: 'ADMIN' });
      const welcomeApp = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();
      await screen.findByRole('button', { name: /Empresas e Instituciones Privadas/i });
      expect(findEmojis(welcomeApp.container)).toEqual([]);
      welcomeApp.unmount();

      resetDomAndStorage();
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await getIdentitySection().catch(() => openAdminSettings());
      expect(findEmojis(section)).toEqual([]);
    });

    it('T2-F9-03: Light/Dark theme persists via AdminSettingsPage toggle and updates --primary-text', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      await openAdminSettings();

      const darkText = getRootCssVar('--primary-text');
      fireEvent.click(screen.getAllByRole('button', { name: /modo claro/i })[0]);

      await waitFor(() => {
        expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      });
      const lightText = getRootCssVar('--primary-text');
      expect(lightText).not.toBe('');
      expect(lightText).not.toBe(darkText);
    });

    it('T2-F9-04: contrast foreground flips cleanly between #EAB308 and #0F172A in both Light and Dark modes', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, saveButton } = getIdentityControls(section);

      for (const theme of ['light', 'dark'] as const) {
        const btnName = theme === 'light' ? /modo claro/i : /modo oscuro/i;
        fireEvent.click(screen.getAllByRole('button', { name: btnName })[0]);
        await waitFor(() => expect(document.documentElement.getAttribute('data-theme')).toBe(theme));

        fireEvent.change(hexInput!, { target: { value: '#EAB308' } });
        fireEvent.click(saveButton);
        await screen.findByText(/cambios guardados/i);
        expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#0f172a');

        fireEvent.change(hexInput!, { target: { value: '#0F172A' } });
        fireEvent.click(saveButton);
        await screen.findByText(/cambios guardados/i);
        expect(getRootCssVar('--primary-foreground').toLowerCase()).toBe('#ffffff');
      }
    });

    it('T2-F9-05: pure CSS variables audit finds zero Tailwind classes across Login, /bienvenida, and AdminSettingsPage', async () => {
      const loginApp = renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });
      expect(findTailwindClasses(loginApp.container)).toEqual([]);
      loginApp.unmount();

      resetDomAndStorage();
      seedBrandStorage({ name: 'The Frog', primaryColor: '#52525b', isConfigured: false, category: null });
      seedSession({ id: 'ipc-admin', name: 'Admin', email: 'admin@ipc.edu.pe', role: 'ADMIN' });
      const welcomeApp = renderApp({ initialPath: '/bienvenida' });
      await waitForAuthSettled();
      await screen.findByRole('button', { name: /Empresas e Instituciones Privadas/i });
      expect(findTailwindClasses(welcomeApp.container)).toEqual([]);
      welcomeApp.unmount();

      resetDomAndStorage();
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      expect(findTailwindClasses(section)).toEqual([]);
    });

    it('T2-F9-06: LoginPage in light mode does not hardcode dark-only #131419 / #08090c / rgba(16, 17, 21) backgrounds', async () => {
      const app = renderApp({ initialPath: '/login', theme: 'light' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      const html = app.container.innerHTML.toLowerCase();
      expect(html).not.toContain('#131419');
      expect(html).not.toContain('#08090c');
      expect(html).not.toContain('rgb(19, 20, 25)');
      expect(html).not.toContain('rgba(16, 17, 21');
    });
  });
});
