import './setupEnv';
import { expect } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
  type RenderResult,
} from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { AuthProvider } from '../../../contexts/AuthContext';
import { BrandProvider } from '../../../contexts/BrandContext';
import { router as appRouter } from '../../../router';

export interface RenderAppOptions {
  initialPath?: string;
  theme?: 'dark' | 'light';
}

export interface RenderedApp extends RenderResult {
  router: ReturnType<typeof createMemoryRouter>;
  reload: (nextPath?: string, nextTheme?: 'dark' | 'light') => RenderedApp;
}

export function renderApp(options: RenderAppOptions = {}): RenderedApp {
  const { initialPath = '/login', theme } = options;
  if (theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  const memoryRouter = createMemoryRouter(appRouter.routes, {
    initialEntries: [initialPath],
  });

  const view = render(
    <AuthProvider>
      <BrandProvider>
        <RouterProvider router={memoryRouter} />
      </BrandProvider>
    </AuthProvider>,
  );

  const reload = (nextPath?: string, nextTheme?: 'dark' | 'light'): RenderedApp => {
    const targetPath = nextPath ?? memoryRouter.state.location.pathname;
    const preservedTheme =
      nextTheme ??
      (document.documentElement.getAttribute('data-theme') as 'dark' | 'light' | null) ??
      undefined;
    view.unmount();
    return renderApp({
      initialPath: targetPath,
      theme: preservedTheme,
    });
  };

  return {
    ...view,
    router: memoryRouter,
    reload,
  };
}

export function readStoredJson<T = unknown>(key: string): T | null {
  const raw = localStorage.getItem(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return raw as unknown as T;
  }
}

export function readStoredString(key: string): string | null {
  const val = readStoredJson<unknown>(key);
  if (val === null || val === undefined) return null;
  return String(val);
}

export function seedBrandStorage(opts: {
  name?: string;
  logoUrl?: string | null;
  primaryColor?: string;
  isConfigured?: boolean;
  category?: 'empresas' | 'educativas' | 'personal' | null;
}): void {
  if (opts.name !== undefined) {
    localStorage.setItem('ipc_brand_name', JSON.stringify(opts.name));
  }
  if (opts.logoUrl !== undefined) {
    localStorage.setItem('ipc_brand_logo', JSON.stringify(opts.logoUrl));
  }
  if (opts.primaryColor !== undefined) {
    localStorage.setItem('ipc_brand_primary_color', JSON.stringify(opts.primaryColor));
  }
  if (opts.isConfigured !== undefined) {
    localStorage.setItem('ipc_brand_configured', JSON.stringify(opts.isConfigured));
  }
  if (opts.category !== undefined) {
    localStorage.setItem('ipc_brand_category', JSON.stringify(opts.category));
  }
}

export function seedSession(user: {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'EDITOR' | 'STUDENT';
}): void {
  localStorage.setItem('user_session', JSON.stringify(user));
}

export function getRootCssVar(name: string): string {
  return document.documentElement.style.getPropertyValue(name).trim();
}

export function getRootCssVarUpper(name: string): string {
  return getRootCssVar(name).toUpperCase();
}

export async function waitForAuthSettled(): Promise<void> {
  await waitFor(
    () => {
      expect(screen.queryByText(/verificando sesión/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/cargando página/i)).not.toBeInTheDocument();
    },
    { timeout: 5000 },
  );
}

export async function loginViaUI(email: string, password: string): Promise<void> {
  const submitBtn = await screen.findByRole('button', { name: /iniciar sesión/i }, { timeout: 5000 });
  const form = submitBtn.closest('form') ?? document.body;
  const emailInput = form.querySelector('input[type="email"]') as HTMLInputElement | null;
  const passwordInput = form.querySelector('input[type="password"], input[placeholder*="••••"]') as HTMLInputElement | null;

  if (!emailInput || !passwordInput) {
    throw new Error('Login form email/password inputs not found in DOM');
  }

  fireEvent.change(emailInput, { target: { value: email } });
  fireEvent.change(passwordInput, { target: { value: password } });
  fireEvent.click(submitBtn);
}

export async function registerViaUI(opts: {
  name: string;
  email: string;
  password: string;
}): Promise<void> {
  await screen.findByRole('button', { name: /iniciar sesión/i }, { timeout: 5000 });
  fireEvent.click(screen.getByText(/regístrate aquí/i));
  await screen.findByRole('heading', { name: /registro/i }, { timeout: 5000 });

  const nameInput = document.querySelector(
    'input[placeholder*="Nombres"], input[type="text"]',
  ) as HTMLInputElement | null;
  const emailInput = document.querySelector('input[type="email"]') as HTMLInputElement | null;
  const phoneInput = document.querySelector('input[placeholder*="Teléfono"]') as HTMLInputElement | null;
  const countryInput = document.querySelector('input[placeholder*="País"]') as HTMLInputElement | null;
  const dniInput = document.querySelector('input[placeholder*="Documento"]') as HTMLInputElement | null;
  const dateInput = document.querySelector('input[type="date"]') as HTMLInputElement | null;
  const passwordInputs = Array.from(
    document.querySelectorAll('input[type="password"]'),
  ) as HTMLInputElement[];

  if (!nameInput || !emailInput || passwordInputs.length < 2) {
    throw new Error('Registration form inputs not found in DOM');
  }

  fireEvent.change(nameInput, { target: { value: opts.name } });
  fireEvent.change(emailInput, { target: { value: opts.email } });
  if (phoneInput) fireEvent.change(phoneInput, { target: { value: '999888777' } });
  if (countryInput) fireEvent.change(countryInput, { target: { value: 'Perú' } });
  if (dniInput) fireEvent.change(dniInput, { target: { value: '12345678' } });
  if (dateInput) fireEvent.change(dateInput, { target: { value: '1995-05-10' } });
  fireEvent.change(passwordInputs[0], { target: { value: opts.password } });
  fireEvent.change(passwordInputs[1], { target: { value: opts.password } });

  const submitBtn = screen.getByRole('button', { name: /registrarse|crear cuenta/i });
  const regForm = submitBtn.closest('form')!;
  const checkboxes = Array.from(
    regForm.querySelectorAll('input[type="checkbox"]'),
  ) as HTMLInputElement[];
  for (const cb of checkboxes) {
    if (!cb.checked) {
      fireEvent.click(cb);
    }
  }

  fireEvent.submit(regForm);
  await waitFor(
    () => {
      expect(localStorage.getItem('user_session')).not.toBeNull();
    },
    { timeout: 5000 },
  );
}

export async function logoutViaUI(): Promise<void> {
  const logoutControl = await waitFor(
    () => {
      const candidates = Array.from(
        document.querySelectorAll('button, a, [role="menuitem"], [role="button"]'),
      ) as HTMLElement[];
      const match = candidates.find((el) =>
        /cerrar sesión|logout|salir/i.test(
          `${el.textContent ?? ''} ${el.getAttribute('aria-label') ?? ''}`,
        ),
      );
      if (!match) {
        throw new Error('Logout control not found in DOM');
      }
      return match;
    },
    { timeout: 5000 },
  );
  fireEvent.click(logoutControl);
  await screen.findByRole('button', { name: /iniciar sesión/i }, { timeout: 5000 });
}

export async function openAdminSettings(): Promise<HTMLElement> {
  const settingsButtons = await screen.findAllByRole(
    'button',
    {
      name: /settings|configuración/i,
    },
    { timeout: 5000 },
  );
  fireEvent.click(settingsButtons[0]);
  return getIdentitySection();
}

export async function getIdentitySection(): Promise<HTMLElement> {
  const heading = await screen.findByRole(
    'heading',
    {
      name: /identidad de la empresa/i,
    },
    { timeout: 5000 },
  );
  const section = heading.closest('section');
  if (!section) {
    throw new Error('Could not locate parent <section> for Identidad de la Empresa');
  }
  return section;
}

export interface IdentityControls {
  section: HTMLElement;
  nameInput: HTMLInputElement;
  colorPicker: HTMLInputElement;
  hexInput: HTMLInputElement | null;
  bgColorPicker: HTMLInputElement | null;
  bgHexInput: HTMLInputElement | null;
  surfaceColorPicker: HTMLInputElement | null;
  surfaceHexInput: HTMLInputElement | null;
  paletteButtons: HTMLButtonElement[];
  saveButton: HTMLButtonElement;
  previewContainer: HTMLElement | null;
}

export function getIdentityControls(section: HTMLElement): IdentityControls {
  const nameInput =
    (within(section).queryByPlaceholderText(/nombre de la empresa/i) as HTMLInputElement | null) ??
    (section.querySelector('input[type="text"]') as HTMLInputElement | null);

  if (!nameInput) {
    throw new Error('Company name input not found in Identidad de la Empresa');
  }

  const colorPicker =
    (section.querySelector('#brand-color-picker') as HTMLInputElement | null) ??
    (section.querySelector('input[type="color"]') as HTMLInputElement | null);
  if (!colorPicker) {
    throw new Error('Visual color picker (<input type="color">) not found in Identidad de la Empresa');
  }

  const allTextInputs = Array.from(section.querySelectorAll('input[type="text"]')) as HTMLInputElement[];
  const hexInput =
    (section.querySelector('#brand-hex-input') as HTMLInputElement | null) ??
    allTextInputs.find((inp) => inp !== nameInput) ??
    null;

  const bgColorPicker = section.querySelector('#brand-bg-picker') as HTMLInputElement | null;
  const bgHexInput = section.querySelector('#brand-bg-hex-input') as HTMLInputElement | null;
  const surfaceColorPicker = section.querySelector('#brand-surface-picker') as HTMLInputElement | null;
  const surfaceHexInput = section.querySelector('#brand-surface-hex-input') as HTMLInputElement | null;

  const allButtons = Array.from(section.querySelectorAll('button')) as HTMLButtonElement[];
  const preferredPaletteButtons = Array.from(
    section.querySelectorAll('[aria-label*="paleta" i] button, button[aria-pressed]'),
  ) as HTMLButtonElement[];
  const paletteCandidates = preferredPaletteButtons.length > 0 ? preferredPaletteButtons : allButtons;
  const paletteButtons = paletteCandidates.filter((btn) => {
    const label = `${btn.textContent ?? ''} ${btn.getAttribute('aria-label') ?? ''} ${btn.getAttribute('title') ?? ''}`;
    if (/seleccionar logo|quitar logo|eliminar logo|guardar|restablecer|reset/i.test(label)) {
      return false;
    }
    if (
      btn.getAttribute('data-palette') ||
      btn.getAttribute('data-color') ||
      btn.getAttribute('aria-pressed') !== null ||
      btn.getAttribute('aria-checked') !== null
    ) {
      return true;
    }
    const hasHexOrColorStyle =
      /#[0-9a-f]{3,6}/i.test(label) ||
      Boolean(btn.style.backgroundColor) ||
      Boolean(btn.querySelector('[style*="background"]'));
    return hasHexOrColorStyle;
  });

  const saveButton = screen.getByRole('button', { name: /guardar cambios/i }) as HTMLButtonElement;

  // Bottom inline preview card was intentionally removed in favor of full-window live CSS preview
  const previewContainer = section.querySelector('[data-testid="brand-live-preview"]') as HTMLElement | null;

  return {
    section,
    nameInput,
    colorPicker,
    hexInput,
    bgColorPicker,
    bgHexInput,
    surfaceColorPicker,
    surfaceHexInput,
    paletteButtons,
    saveButton,
    previewContainer,
  };
}

export function isPaletteButtonActive(btn: HTMLButtonElement): boolean {
  if (btn.getAttribute('aria-pressed') === 'true') return true;
  if (btn.getAttribute('aria-checked') === 'true') return true;
  if (btn.getAttribute('data-active') === 'true') return true;
  if (btn.getAttribute('data-selected') === 'true') return true;
  if (/\b(active|selected)\b/i.test(btn.className)) return true;
  return false;
}

export function extractButtonHex(btn: HTMLButtonElement): string | null {
  const candidates = [
    btn.getAttribute('data-color'),
    btn.getAttribute('data-hex'),
    btn.getAttribute('aria-label'),
    btn.getAttribute('title'),
    btn.textContent,
  ];
  for (const cand of candidates) {
    if (!cand) continue;
    const match = cand.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i);
    if (match) {
      return expandHexUpper(match[0]);
    }
  }
  const rgbMatch = btn.style.backgroundColor.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/i);
  if (rgbMatch) {
    return rgbToHexUpper(Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3]));
  }
  const childSwatch = btn.querySelector('[style*="background"]') as HTMLElement | null;
  if (childSwatch) {
    const childRgb = childSwatch.style.backgroundColor.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)$/i);
    if (childRgb) {
      return rgbToHexUpper(Number(childRgb[1]), Number(childRgb[2]), Number(childRgb[3]));
    }
  }
  return null;
}

export function expandHexUpper(hex: string): string {
  const clean = hex.trim().replace(/^#/, '').toUpperCase();
  if (clean.length === 3) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
  }
  return `#${clean}`;
}

export function rgbToHexUpper(r: number, g: number, b: number): string {
  const toHex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgbString(hex: string): string {
  const full = expandHexUpper(hex).slice(1);
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgb(${r}, ${g}, ${b})`;
}

export function hasColorInSubtree(root: HTMLElement, hex: string): boolean {
  const upperHex = expandHexUpper(hex);
  const rgb = hexToRgbString(upperHex).toLowerCase();
  const nodes = [root, ...Array.from(root.querySelectorAll('*'))] as HTMLElement[];

  return nodes.some((el) => {
    const styleAttr = (el.getAttribute('style') ?? '').toLowerCase();
    if (styleAttr.includes(upperHex.toLowerCase()) || styleAttr.includes(rgb)) {
      return true;
    }
    const bg = el.style?.backgroundColor?.toLowerCase() ?? '';
    const color = el.style?.color?.toLowerCase() ?? '';
    const border = el.style?.borderColor?.toLowerCase() ?? '';
    const bgImg = el.style?.background?.toLowerCase() ?? '';
    return (
      bg === rgb ||
      color === rgb ||
      border === rgb ||
      bgImg.includes(rgb) ||
      bgImg.includes(upperHex.toLowerCase())
    );
  });
}

export function getLoginCarouselDots(root: Element = document.body): HTMLButtonElement[] {
  const layout = root.querySelector('.login-layout') ?? root;
  const allButtons = Array.from(layout.querySelectorAll('button')) as HTMLButtonElement[];
  const ariaLabeled = allButtons.filter((b) =>
    /slide|testimonio|comentario|diapositiva/i.test(b.getAttribute('aria-label') ?? ''),
  );
  if (ariaLabeled.length >= 2) {
    return ariaLabeled;
  }
  return allButtons.filter(
    (b) => !b.closest('form') && !b.textContent?.trim() && !b.querySelector('svg'),
  );
}

export function getActiveShowcaseText(root: Element = document.body): string {
  const showcaseCard = Array.from(root.querySelectorAll('.login-layout .glass-panel')).find(
    (el) => !el.querySelector('form'),
  );
  if (!showcaseCard) return '';
  return (showcaseCard.textContent ?? '').replace(/\s+/g, ' ').trim();
}

export async function selectWelcomeOption(labelRegex: RegExp): Promise<void> {
  const optionBtn = await screen.findByRole('button', { name: labelRegex }, { timeout: 5000 });
  fireEvent.click(optionBtn);

  // Support both 1-click immediate selection and 2-step select + confirm button
  const confirmBtn = screen.queryByRole('button', {
    name: /continuar|confirmar|comenzar|empezar|aplicar|seleccionar y continuar/i,
  });
  if (confirmBtn && !confirmBtn.hasAttribute('disabled')) {
    fireEvent.click(confirmBtn);
  }
}

const EMOJI_REGEX =
  /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/gu;

export function findEmojis(root: Element = document.body): string[] {
  const text = root.textContent ?? '';
  const matches = text.match(EMOJI_REGEX);
  return matches ? Array.from(new Set(matches)) : [];
}

export function assertOnlyLucideSvgs(root: Element): void {
  const svgs = Array.from(root.querySelectorAll('svg'));
  expect(svgs.length).toBeGreaterThan(0);
  const nonLucide = svgs.filter((svg) => {
    const isLogo = Boolean(svg.closest('[data-testid="brand-logo"], .brand-logo'));
    if (isLogo) return false;
    const hasLucideClass = svg.classList.contains('lucide');
    const isLineSvg =
      svg.getAttribute('stroke') === 'currentColor' &&
      (svg.getAttribute('fill') ?? 'none') === 'none';
    return !hasLucideClass && !isLineSvg;
  });
  expect(nonLucide).toEqual([]);
}

const TAILWIND_TOKEN_REGEX =
  /^(?:dark:|hover:|focus:)?(?:bg-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black|transparent)(?:-\d+)?|text-(?:xs|sm|base|lg|xl|\dxl|left|center|right|white|black|slate-\d+|gray-\d+|zinc-\d+|blue-\d+)|(?:p|px|py|pt|pb|pl|pr|m|mx|my|mt|mb|ml|mr)-(?:\d+|auto|px)|flex-(?:row|col|wrap|1|auto|none)|grid-cols-\d+|rounded-(?:none|sm|md|lg|xl|2xl|full)|shadow-(?:sm|md|lg|xl|2xl|none))$/;

export function findTailwindClasses(root: Element = document.body): string[] {
  const found: string[] = [];
  const elements = [root, ...Array.from(root.querySelectorAll('*'))];
  for (const el of elements) {
    const className = typeof el.className === 'string' ? el.className : '';
    if (!className) continue;
    for (const token of className.split(/\s+/)) {
      if (token && TAILWIND_TOKEN_REGEX.test(token)) {
        found.push(token);
      }
    }
  }
  return Array.from(new Set(found));
}
