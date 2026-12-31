// @vitest-environment jsdom
import './helpers/setupEnv';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  extractButtonHex,
  getIdentityControls,
  getRootCssVar,
  getRootCssVarUpper,
  isPaletteButtonActive,
  openAdminSettings,
  readStoredString,
  renderApp,
  seedBrandStorage,
  seedSession,
  waitForAuthSettled,
} from './helpers/renderApp';

function setupConfiguredAdmin(initialPath = '/admin') {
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
  return renderApp({ initialPath });
}

describe('Tier 1 — Company Identity (F1–F4)', () => {
  describe('F1: Predefined Brand Color Palettes', () => {
    it('T1-F1-01: renders at least 6 curated palette options including Corporate Blue (#004EBB)', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { paletteButtons } = getIdentityControls(section);

      expect(paletteButtons.length).toBeGreaterThanOrEqual(6);
      const hexes = paletteButtons
        .map((btn) => extractButtonHex(btn))
        .filter((hex): hex is string => Boolean(hex));
      expect(new Set(hexes).size).toBeGreaterThanOrEqual(6);
      expect(hexes).toContain('#004EBB');
    });

    it('T1-F1-02: selecting a non-default palette updates synced hex text input and visual color picker', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { paletteButtons, colorPicker, hexInput } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      const targetBtn =
        paletteButtons.find((btn) => {
          const hex = extractButtonHex(btn);
          return hex !== null && hex !== '#004EBB';
        }) ?? paletteButtons[1];
      expect(targetBtn).toBeDefined();

      const expectedHex = extractButtonHex(targetBtn);
      expect(expectedHex).toMatch(/^#[0-9A-F]{6}$/);

      fireEvent.click(targetBtn);

      expect(colorPicker.value.toUpperCase()).toBe(expectedHex);
      expect(hexInput!.value.toUpperCase()).toBe(expectedHex);
    });

    it('T1-F1-03: selecting a palette marks it active and clears active state from previous palette', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { paletteButtons } = getIdentityControls(section);

      const firstBtn =
        paletteButtons.find((btn) => extractButtonHex(btn) === '#004EBB') ?? paletteButtons[0];
      const secondBtn =
        paletteButtons.find((btn) => btn !== firstBtn) ?? paletteButtons[1];

      fireEvent.click(firstBtn);
      expect(isPaletteButtonActive(firstBtn)).toBe(true);

      fireEvent.click(secondBtn);
      expect(isPaletteButtonActive(secondBtn)).toBe(true);
      expect(isPaletteButtonActive(firstBtn)).toBe(false);
    });

    it('T1-F1-04: sequential palette selections update draft inputs without stale state', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { paletteButtons, colorPicker, hexInput } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      const corporateBlueBtn = paletteButtons.find((btn) => extractButtonHex(btn) === '#004EBB');
      const otherPalettes = paletteButtons.filter((btn) => extractButtonHex(btn) !== '#004EBB');
      expect(corporateBlueBtn).toBeDefined();
      expect(otherPalettes.length).toBeGreaterThanOrEqual(2);

      const hexA = extractButtonHex(otherPalettes[0])!;
      const hexB = extractButtonHex(otherPalettes[1])!;

      fireEvent.click(otherPalettes[0]);
      expect(hexInput!.value.toUpperCase()).toBe(hexA);
      expect(colorPicker.value.toUpperCase()).toBe(hexA);

      fireEvent.click(otherPalettes[1]);
      expect(hexInput!.value.toUpperCase()).toBe(hexB);
      expect(colorPicker.value.toUpperCase()).toBe(hexB);

      fireEvent.click(corporateBlueBtn!);
      expect(hexInput!.value.toUpperCase()).toBe('#004EBB');
      expect(colorPicker.value.toUpperCase()).toBe('#004EBB');
    });

    it('T1-F1-05: saving a selected palette persists to localStorage and applies global CSS tokens', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { paletteButtons, saveButton } = getIdentityControls(section);

      const targetBtn =
        paletteButtons.find((btn) => {
          const hex = extractButtonHex(btn);
          return hex !== null && hex !== '#004EBB';
        }) ?? paletteButtons[1];
      const expectedHex = extractButtonHex(targetBtn)!;

      fireEvent.click(targetBtn);
      fireEvent.click(saveButton);

      await screen.findByText(/cambios guardados/i);
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe(expectedHex);
      expect(getRootCssVarUpper('--primary')).toBe(expectedHex);
      expect(getRootCssVarUpper('--brand-primary')).toBe(expectedHex);
    });
  });

  describe('F2: Visual Color Picker & Synced Hex Input', () => {
    it('T1-F2-01: initializes visual color picker and hex text input to current brand color', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { colorPicker, hexInput } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      expect(colorPicker.value.toLowerCase()).toBe('#004ebb');
      expect(hexInput!.value.toUpperCase()).toBe('#004EBB');
    });

    it('T1-F2-02: changing visual <input type="color"> syncs hex text input', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { colorPicker, hexInput } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(colorPicker, { target: { value: '#e11d48' } });

      expect(colorPicker.value.toLowerCase()).toBe('#e11d48');
      expect(hexInput!.value.toUpperCase()).toBe('#E11D48');
    });

    it('T1-F2-03: typing valid 6-digit hex with # syncs visual <input type="color">', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { colorPicker, hexInput } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '#0f766e' } });

      expect(colorPicker.value.toLowerCase()).toBe('#0f766e');
      expect(within(section).queryByText(/inválid|formato/i)).not.toBeInTheDocument();
    });

    it('T1-F2-04: typing lowercase hex without # normalizes cleanly to uppercase #RRGGBB on save', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { colorPicker, hexInput, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '7c3aed' } });
      expect(colorPicker.value.toLowerCase()).toBe('#7c3aed');

      fireEvent.click(saveButton);
      await screen.findByText(/cambios guardados/i);

      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#7C3AED');
      expect(getRootCssVarUpper('--primary')).toBe('#7C3AED');
    });

    it('T1-F2-05: editing company name alongside custom hex persists both fields and updates document.title', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { nameInput, hexInput, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(nameInput, { target: { value: 'Acme Corp' } });
      fireEvent.change(hexInput!, { target: { value: '#0D9488' } });
      fireEvent.click(saveButton);

      await screen.findByText(/cambios guardados/i);
      expect(document.title).toBe('Acme Corp');
      expect(readStoredString('ipc_brand_name')).toBe('Acme Corp');
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#0D9488');
      expect(getRootCssVarUpper('--brand-primary')).toBe('#0D9488');
    });
  });

  describe('F3: Full-Window Live Preview (No Bottom Preview Card)', () => {
    it('T1-F3-01: removes bottom preview card and renders live identity + 3 color pickers inside Identidad de la Empresa', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { previewContainer, bgColorPicker, bgHexInput, surfaceColorPicker, surfaceHexInput } =
        getIdentityControls(section);

      expect(previewContainer).toBeNull();
      expect(bgColorPicker).not.toBeNull();
      expect(bgHexInput).not.toBeNull();
      expect(surfaceColorPicker).not.toBeNull();
      expect(surfaceHexInput).not.toBeNull();
      expect(document.querySelector('aside.app-sidebar')?.textContent).toMatch(
        /Instituto Peruano de Compliance/i,
      );
      expect(getRootCssVarUpper('--primary')).toBe('#004EBB');
    });

    it('T1-F3-02: full-window live preview updates immediately on palette click before GUARDAR CAMBIOS', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { paletteButtons } = getIdentityControls(section);

      const nonDefaultBtn =
        paletteButtons.find((btn) => {
          const hex = extractButtonHex(btn);
          return hex !== null && hex !== '#004EBB';
        }) ?? paletteButtons[1];
      const draftHex = extractButtonHex(nonDefaultBtn)!;

      fireEvent.click(nonDefaultBtn);

      expect(getRootCssVarUpper('--primary')).toBe(draftHex);
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');
    });

    it('T1-F3-03: full-window live preview updates immediately on visual color picker change before saving', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { colorPicker } = getIdentityControls(section);

      fireEvent.change(colorPicker, { target: { value: '#9333ea' } });

      expect(getRootCssVarUpper('--primary')).toBe('#9333EA');
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');
    });

    it('T1-F3-04: full-window live preview updates immediately on valid hex text input before saving', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '#059669' } });

      expect(getRootCssVarUpper('--primary')).toBe('#059669');
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#004EBB');
    });

    it('T1-F3-05: full-window live preview reflects draft brand name in sidebar before saving while storage keeps saved name', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { nameInput } = getIdentityControls(section);

      fireEvent.change(nameInput, { target: { value: 'Nova Academy' } });

      const sidebar = document.querySelector('aside.app-sidebar');
      expect(sidebar).not.toBeNull();
      expect(sidebar!.textContent).toContain('Nova Academy');
      expect(readStoredString('ipc_brand_name')).toBe('Instituto Peruano de Compliance');
    });
  });

  describe('F4: Global Color Persistence & Reload Propagation', () => {
    it('T1-F4-01: saving brand color populates all derived CSS custom properties on document.documentElement', async () => {
      setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '#0F766E' } });
      fireEvent.click(saveButton);

      await screen.findByText(/cambios guardados/i);

      expect(getRootCssVarUpper('--brand-primary')).toBe('#0F766E');
      expect(getRootCssVarUpper('--primary')).toBe('#0F766E');
      expect(getRootCssVar('--primary-rgb')).toBe('15, 118, 110');
      expect(getRootCssVar('--primary-hover')).not.toBe('');
      expect(getRootCssVar('--primary-light')).not.toBe('');
      expect(getRootCssVar('--primary-text')).not.toBe('');
      expect(getRootCssVar('--primary-tint')).not.toBe('');
      expect(getRootCssVar('--primary-border')).not.toBe('');
      expect(getRootCssVar('--primary-glow')).not.toBe('');
      expect(getRootCssVar('--primary-foreground')).toMatch(/^#(ffffff|0f172a)$/i);
      expect(getRootCssVar('--accent')).not.toBe('');
    });

    it('T1-F4-02: saved brand color persists across full app unmount and remount (reload)', async () => {
      const app = setupConfiguredAdmin();
      await waitForAuthSettled();
      const section = await openAdminSettings();
      const { hexInput, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(hexInput!, { target: { value: '#B91C1C' } });
      fireEvent.click(saveButton);
      await screen.findByText(/cambios guardados/i);

      app.reload('/admin');
      await waitForAuthSettled();

      await waitFor(() => {
        expect(getRootCssVarUpper('--primary')).toBe('#B91C1C');
      });
      expect(readStoredString('ipc_brand_primary_color')?.toUpperCase()).toBe('#B91C1C');
    });

    it('T1-F4-03: saved brand color and company name propagate to Student routes (/dashboard and /perfil)', async () => {
      seedBrandStorage({
        name: 'Corporación Andina',
        primaryColor: '#0D9488',
        isConfigured: true,
        category: 'empresas',
      });
      seedSession({
        id: 'demo-student-ipdcompliance',
        name: 'Estudiante Prueba',
        email: 'student@demo.ipdcompliance',
        role: 'STUDENT',
      });

      const app = renderApp({ initialPath: '/dashboard' });
      await waitForAuthSettled();

      await waitFor(() => {
        expect(getRootCssVarUpper('--primary')).toBe('#0D9488');
        expect(getRootCssVarUpper('--brand-primary')).toBe('#0D9488');
      });
      const brandMentionsDashboard = await screen.findAllByText(/Corporación Andina/i);
      expect(brandMentionsDashboard.length).toBeGreaterThan(0);

      app.reload('/perfil');
      await waitForAuthSettled();

      const brandMentionsPerfil = await screen.findAllByText(/Corporación Andina/i);
      expect(brandMentionsPerfil.length).toBeGreaterThan(0);
      expect(getRootCssVarUpper('--primary')).toBe('#0D9488');
    });

    it('T1-F4-04: saved brand color and name propagate to /login when configured', async () => {
      seedBrandStorage({
        name: 'Empresa Alpha',
        primaryColor: '#7C3AED',
        isConfigured: true,
        category: 'empresas',
      });

      renderApp({ initialPath: '/login' });
      await screen.findByRole('button', { name: /iniciar sesión/i });

      expect(document.documentElement.getAttribute('data-brand-configured')).toBe('true');
      expect(getRootCssVarUpper('--brand-primary')).toBe('#7C3AED');
      expect(getRootCssVarUpper('--primary')).toBe('#7C3AED');
      const alphaMatches = await screen.findAllByText(/Empresa Alpha/i);
      expect(alphaMatches.length).toBeGreaterThan(0);
    });

    it('T1-F4-05: ipc_brand_configured transitions to true upon saving Company Identity', async () => {
      seedBrandStorage({
        name: 'The Frog',
        primaryColor: '#52525b',
        isConfigured: false,
        category: null,
      });
      seedSession({
        id: 'local-custom-admin',
        name: 'Admin Local',
        email: 'admin@customorg.org',
        role: 'ADMIN',
      });

      renderApp({ initialPath: '/admin' });
      await waitForAuthSettled();

      const section = await openAdminSettings();
      const { nameInput, hexInput, saveButton } = getIdentityControls(section);

      expect(hexInput).not.toBeNull();
      fireEvent.change(nameInput, { target: { value: 'Organización Beta' } });
      fireEvent.change(hexInput!, { target: { value: '#16A34A' } });
      fireEvent.click(saveButton);

      await screen.findByText(/cambios guardados/i);
      expect(readStoredString('ipc_brand_configured')).toBe('true');
      expect(document.documentElement.getAttribute('data-brand-configured')).toBe('true');
    });
  });
});
