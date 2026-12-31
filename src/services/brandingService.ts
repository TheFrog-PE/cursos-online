/**
 * brandingService.ts
 * ----------------------------------------------------------------------------
 * Gestión de la identidad institucional (marca blanca / white-label), parámetros
 * comerciales (moneda, cuentas bancarias, soporte) y cumplimiento legal Perú
 * (Libro de Reclamaciones INDECOPI, Política de Privacidad, Términos, aviso de
 * certificados).
 *
 * Persistencia: Sincronización bidireccional con Supabase (`public.brand_settings`)
 * utilizando `localStorage` como caché inmediata y respaldo offline/demo.
 * ----------------------------------------------------------------------------
 */

import { compressImageFileToDataUrl } from '../utils/media';
import { normalizeHexColor } from '../utils/brandColor';
import { fetchSingleFromSupabase, syncRowToSupabase } from './supabaseSyncService';

const BRAND_NAME_KEY = 'ipc_brand_name';
const BRAND_LOGO_KEY = 'ipc_brand_logo';
const BRAND_PRIMARY_COLOR_KEY = 'ipc_brand_primary_color';
const BRAND_CONFIGURED_KEY = 'ipc_brand_configured';
const BRAND_CATEGORY_KEY = 'ipc_brand_category';
const BRAND_BG_COLOR_KEY = 'ipc_brand_bg_color';
const BRAND_SURFACE_COLOR_KEY = 'ipc_brand_surface_color';
const BRAND_EXTRA_KEY = 'ipc_brand_extra_config';
const BRAND_PREVIOUS_KEY = 'ipc_brand_previous';
const MODULES_STORAGE_KEY = 'ipc_platform_modules';

export const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export type BrandCategory = 'empresas' | 'educativas' | 'personal';
export type CurrencyCode = 'PEN' | 'USD';

export interface BankAccountConfig {
  id: string;
  bankName: string;
  accountLabel: string;
  holderName: string;
  accountNumber: string;
  cci?: string;
}

const VALID_BRAND_CATEGORIES: ReadonlyArray<BrandCategory> = [
  'empresas',
  'educativas',
  'personal',
];

export interface BrandSettings {
  /** Nombre de la empresa / institución mostrado en headers, footer y login. */
  name: string;
  /** URL o data-URL del logo de la empresa. `null` si no hay logo personalizado. */
  logoUrl: string | null;
  /** Color primario de la marca (hex). Se aplica como variable CSS `--brand-primary`. */
  primaryColor: string;
  /** Indica si la marca ha sido configurada explícitamente por el usuario/organización. */
  isConfigured: boolean;
  /** Categoría institucional seleccionada durante la configuración o bienvenida. */
  category: BrandCategory | null;
  /** Color personalizado de fondo principal (`--bg-main`), opcional. */
  backgroundColor?: string | null;
  /** Color personalizado de tarjetas/overlays (`--bg-card`), opcional. */
  surfaceColor?: string | null;
  /** Moneda global de la institución ('PEN' -> S/, 'USD' -> $). */
  currency?: CurrencyCode;
  /** Cuentas bancarias / billeteras configuradas por la institución para Checkout. */
  bankAccounts?: BankAccountConfig[];
  /** Correo de soporte institucional. */
  supportEmail?: string | null;
  /** Número WhatsApp de soporte (solo dígitos con código país, ej. 51999888777). */
  supportWhatsapp?: string | null;
  /** Enlace opcional a portal o campus externo de la institución. */
  externalCampusUrl?: string | null;
  /** Enlace al Libro de Reclamaciones Virtual (INDECOPI Perú). */
  complaintsBookUrl?: string | null;
  /** Enlace a la Política de Privacidad (Ley N.° 29733). */
  privacyPolicyUrl?: string | null;
  /** Enlace a Términos y Condiciones del servicio. */
  termsUrl?: string | null;
  /** Aviso legal configurable en certificados (capacitación privada vs valor oficial MINEDU/SUNEDU). */
  certificateDisclaimer?: string | null;
  /** URL del avatar del Administrador persistido en brand_settings. */
  adminAvatarUrl?: string | null;
}

interface BrandExtraConfig {
  currency: CurrencyCode;
  bankAccounts: BankAccountConfig[];
  supportEmail: string | null;
  supportWhatsapp: string | null;
  externalCampusUrl: string | null;
  complaintsBookUrl: string | null;
  privacyPolicyUrl: string | null;
  termsUrl: string | null;
  certificateDisclaimer: string | null;
  adminAvatarUrl: string | null;
}

const DEFAULT_CERTIFICATE_DISCLAIMER =
  'Certificado de capacitación privada emitido por la institución organizadora. No equivale a grado académico ni título profesional a nombre de la Nación (SUNEDU / MINEDU), salvo indicación expresa.';

const DEFAULT_EXTRA: BrandExtraConfig = {
  currency: 'PEN',
  bankAccounts: [],
  supportEmail: null,
  supportWhatsapp: null,
  externalCampusUrl: null,
  complaintsBookUrl: null,
  privacyPolicyUrl: null,
  termsUrl: null,
  certificateDisclaimer: DEFAULT_CERTIFICATE_DISCLAIMER,
  adminAvatarUrl: null,
};

export const BLANK_BRAND: BrandSettings = {
  name: 'The Frog',
  logoUrl: null,
  primaryColor: '#52525B',
  isConfigured: false,
  category: null,
  backgroundColor: null,
  surfaceColor: null,
  ...DEFAULT_EXTRA,
};

export const DEFAULT_BRAND: BrandSettings = BLANK_BRAND;

export const IPC_PRESET: BrandSettings = {
  name: 'Instituto Peruano de Compliance',
  logoUrl: null,
  primaryColor: '#004EBB',
  isConfigured: true,
  category: 'empresas',
  backgroundColor: null,
  surfaceColor: null,
  ...DEFAULT_EXTRA,
};

export const EDUCATIONAL_PRESET: BrandSettings = {
  name: 'Campus Educativo',
  logoUrl: null,
  primaryColor: '#0369A1',
  isConfigured: true,
  category: 'educativas',
  backgroundColor: null,
  surfaceColor: null,
  ...DEFAULT_EXTRA,
};

export const PERSONAL_PRESET: BrandSettings = {
  name: 'Espacio Independiente',
  logoUrl: null,
  primaryColor: '#059669',
  isConfigured: true,
  category: 'personal',
  backgroundColor: null,
  surfaceColor: null,
  ...DEFAULT_EXTRA,
};

export const BRAND_PRESETS: Record<BrandCategory, BrandSettings> = {
  empresas: IPC_PRESET,
  educativas: EDUCATIONAL_PRESET,
  personal: PERSONAL_PRESET,
};

export function formatCurrencyAmount(amount: number | string, currency?: CurrencyCode): string {
  const code = currency === 'USD' ? 'USD' : 'PEN';
  const symbol = code === 'USD' ? '$ ' : 'S/ ';
  const cleaned = typeof amount === 'number'
    ? amount
    : parseFloat(String(amount || '0').replace(/[^0-9.-]+/g, '')) || 0;
  return `${symbol}${cleaned.toFixed(2)}`;
}

export function getCurrencySymbol(currency?: CurrencyCode): string {
  return currency === 'USD' ? '$' : 'S/';
}

function readStorageString(key: string): string | null {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === 'string') return parsed;
      if (parsed === null) return null;
    } catch {
      // Valor almacenado como texto plano sin comillas JSON
    }
    return raw;
  } catch {
    return null;
  }
}

function readExtraConfig(): BrandExtraConfig {
  try {
    const raw = localStorage.getItem(BRAND_EXTRA_KEY);
    if (!raw) return { ...DEFAULT_EXTRA };
    const parsed = JSON.parse(raw) as Partial<BrandExtraConfig>;
    return {
      currency: parsed.currency === 'USD' ? 'USD' : 'PEN',
      bankAccounts: Array.isArray(parsed.bankAccounts) ? parsed.bankAccounts : [],
      supportEmail: typeof parsed.supportEmail === 'string' ? parsed.supportEmail : null,
      supportWhatsapp: typeof parsed.supportWhatsapp === 'string' ? parsed.supportWhatsapp : null,
      externalCampusUrl: typeof parsed.externalCampusUrl === 'string' ? parsed.externalCampusUrl : null,
      complaintsBookUrl: typeof parsed.complaintsBookUrl === 'string' ? parsed.complaintsBookUrl : null,
      privacyPolicyUrl: typeof parsed.privacyPolicyUrl === 'string' ? parsed.privacyPolicyUrl : null,
      termsUrl: typeof parsed.termsUrl === 'string' ? parsed.termsUrl : null,
      certificateDisclaimer:
        typeof parsed.certificateDisclaimer === 'string' && parsed.certificateDisclaimer.trim()
          ? parsed.certificateDisclaimer.trim()
          : DEFAULT_CERTIFICATE_DISCLAIMER,
      adminAvatarUrl: typeof parsed.adminAvatarUrl === 'string' ? parsed.adminAvatarUrl : null,
    };
  } catch {
    return { ...DEFAULT_EXTRA };
  }
}

function readConfigured(): boolean {
  try {
    const raw = localStorage.getItem(BRAND_CONFIGURED_KEY);
    if (raw === 'true' || raw === '"true"') return true;
    if (raw === 'false' || raw === '"false"') return false;
  } catch {
    // ignore
  }
  return BLANK_BRAND.isConfigured;
}

function readCategory(): BrandCategory | null {
  const value = readStorageString(BRAND_CATEGORY_KEY);
  if (value && VALID_BRAND_CATEGORIES.includes(value as BrandCategory)) {
    return value as BrandCategory;
  }
  return null;
}

function writeStorageItem(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch (err) {
    console.error(`[brandingService] Error guardando ${key}:`, err);
  }
}

function removeStorageItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

function notifyBrandChange(): void {
  try {
    window.dispatchEvent(new Event('storage'));
  } catch {
    // ignore
  }
}

function isValidCategory(value: unknown): value is BrandCategory {
  return typeof value === 'string' && VALID_BRAND_CATEGORIES.includes(value as BrandCategory);
}

function persistBrandToLocal(next: BrandSettings): void {
  writeStorageItem(BRAND_NAME_KEY, JSON.stringify(next.name));
  writeStorageItem(BRAND_LOGO_KEY, JSON.stringify(next.logoUrl));
  writeStorageItem(BRAND_PRIMARY_COLOR_KEY, JSON.stringify(next.primaryColor));
  writeStorageItem(BRAND_CONFIGURED_KEY, next.isConfigured ? 'true' : 'false');
  writeStorageItem(BRAND_CATEGORY_KEY, JSON.stringify(next.category));
  if (next.backgroundColor) {
    writeStorageItem(BRAND_BG_COLOR_KEY, JSON.stringify(next.backgroundColor));
  } else {
    removeStorageItem(BRAND_BG_COLOR_KEY);
  }
  if (next.surfaceColor) {
    writeStorageItem(BRAND_SURFACE_COLOR_KEY, JSON.stringify(next.surfaceColor));
  } else {
    removeStorageItem(BRAND_SURFACE_COLOR_KEY);
  }

  const extra: BrandExtraConfig = {
    currency: next.currency === 'USD' ? 'USD' : 'PEN',
    bankAccounts: Array.isArray(next.bankAccounts) ? next.bankAccounts : [],
    supportEmail: next.supportEmail ?? null,
    supportWhatsapp: next.supportWhatsapp ?? null,
    externalCampusUrl: next.externalCampusUrl ?? null,
    complaintsBookUrl: next.complaintsBookUrl ?? null,
    privacyPolicyUrl: next.privacyPolicyUrl ?? null,
    termsUrl: next.termsUrl ?? null,
    certificateDisclaimer: next.certificateDisclaimer ?? DEFAULT_CERTIFICATE_DISCLAIMER,
    adminAvatarUrl: next.adminAvatarUrl ?? null,
  };
  writeStorageItem(BRAND_EXTRA_KEY, JSON.stringify(extra));
  if (extra.adminAvatarUrl) {
    writeStorageItem('ipc_admin_avatar', extra.adminAvatarUrl);
  } else {
    removeStorageItem('ipc_admin_avatar');
  }
}

function syncBrandToSupabase(next: BrandSettings): void {
  let modulesConfig: Record<string, boolean> = {
    benefits: true,
    events: true,
    typing: true,
    payments: true,
    engagement: true,
  };
  try {
    const rawMod = localStorage.getItem(MODULES_STORAGE_KEY);
    if (rawMod) modulesConfig = { ...modulesConfig, ...(JSON.parse(rawMod) as Record<string, boolean>) };
  } catch {
    // ignore
  }

  void syncRowToSupabase('brand_settings', {
    id: 'default',
    name: next.name,
    logo_url: next.logoUrl,
    primary_color: next.primaryColor,
    background_color: next.backgroundColor ?? null,
    surface_color: next.surfaceColor ?? null,
    institution_category: next.category,
    is_configured: next.isConfigured,
    currency: next.currency === 'USD' ? 'USD' : 'PEN',
    bank_accounts: Array.isArray(next.bankAccounts) ? next.bankAccounts : [],
    support_email: next.supportEmail ?? null,
    support_whatsapp: next.supportWhatsapp ?? null,
    external_campus_url: next.externalCampusUrl ?? null,
    complaints_book_url: next.complaintsBookUrl ?? null,
    privacy_policy_url: next.privacyPolicyUrl ?? null,
    terms_url: next.termsUrl ?? null,
    certificate_disclaimer: next.certificateDisclaimer ?? DEFAULT_CERTIFICATE_DISCLAIMER,
    admin_avatar_url: next.adminAvatarUrl ?? null,
    modules_config: modulesConfig,
    updated_at: new Date().toISOString(),
  });
}

function performResetToBlank(): BrandSettings {
  const reset: BrandSettings = { ...BLANK_BRAND };
  persistBrandToLocal(reset);
  removeStorageItem(BRAND_BG_COLOR_KEY);
  removeStorageItem(BRAND_SURFACE_COLOR_KEY);
  syncBrandToSupabase(reset);
  notifyBrandChange();
  return reset;
}

interface SupabaseBrandRow {
  id: string;
  name?: string;
  logo_url?: string | null;
  primary_color?: string;
  background_color?: string | null;
  surface_color?: string | null;
  institution_category?: string | null;
  is_configured?: boolean;
  currency?: string | null;
  bank_accounts?: BankAccountConfig[] | null;
  support_email?: string | null;
  support_whatsapp?: string | null;
  external_campus_url?: string | null;
  complaints_book_url?: string | null;
  privacy_policy_url?: string | null;
  terms_url?: string | null;
  certificate_disclaimer?: string | null;
  admin_avatar_url?: string | null;
  modules_config?: Record<string, boolean> | null;
}

export const brandingService = {
  /** Lee la configuración de marca actual (en blanco neutro si aún no ha sido configurada). */
  getBrand(): BrandSettings {
    const isConfigured = readConfigured();
    if (!isConfigured) {
      return { ...BLANK_BRAND };
    }

    const rawName = readStorageString(BRAND_NAME_KEY);
    const rawLogo = readStorageString(BRAND_LOGO_KEY);
    const rawColor = readStorageString(BRAND_PRIMARY_COLOR_KEY);
    const rawBg = readStorageString(BRAND_BG_COLOR_KEY);
    const rawSurface = readStorageString(BRAND_SURFACE_COLOR_KEY);
    const extra = readExtraConfig();

    return {
      name: rawName && rawName.trim() ? rawName.trim() : BLANK_BRAND.name,
      logoUrl: rawLogo && rawLogo.trim() ? rawLogo : null,
      primaryColor:
        (rawColor ? normalizeHexColor(rawColor) : null) ?? BLANK_BRAND.primaryColor,
      isConfigured: true,
      category: readCategory(),
      backgroundColor: rawBg ? normalizeHexColor(rawBg) : null,
      surfaceColor: rawSurface ? normalizeHexColor(rawSurface) : null,
      ...extra,
    };
  },

  /** Hidrata la configuración de marca e interruptores de módulos desde Supabase. */
  async syncFromSupabase(): Promise<BrandSettings | null> {
    const row = await fetchSingleFromSupabase<SupabaseBrandRow>('brand_settings', 'id', 'default');
    if (!row) return null;

    if (row.modules_config && typeof row.modules_config === 'object') {
      writeStorageItem(MODULES_STORAGE_KEY, JSON.stringify(row.modules_config));
    }

    if (!row.is_configured) {
      const blank = { ...BLANK_BRAND };
      persistBrandToLocal(blank);
      notifyBrandChange();
      return blank;
    }

    const hydrated: BrandSettings = {
      name: row.name?.trim() || BLANK_BRAND.name,
      logoUrl: row.logo_url || null,
      primaryColor: (row.primary_color ? normalizeHexColor(row.primary_color) : null) ?? BLANK_BRAND.primaryColor,
      isConfigured: Boolean(row.is_configured),
      category: isValidCategory(row.institution_category) ? row.institution_category : null,
      backgroundColor: row.background_color ? normalizeHexColor(row.background_color) : null,
      surfaceColor: row.surface_color ? normalizeHexColor(row.surface_color) : null,
      currency: row.currency === 'USD' ? 'USD' : 'PEN',
      bankAccounts: Array.isArray(row.bank_accounts) ? row.bank_accounts : [],
      supportEmail: row.support_email ?? null,
      supportWhatsapp: row.support_whatsapp ?? null,
      externalCampusUrl: row.external_campus_url ?? null,
      complaintsBookUrl: row.complaints_book_url ?? null,
      privacyPolicyUrl: row.privacy_policy_url ?? null,
      termsUrl: row.terms_url ?? null,
      certificateDisclaimer: row.certificate_disclaimer || DEFAULT_CERTIFICATE_DISCLAIMER,
      adminAvatarUrl: row.admin_avatar_url ?? null,
    };

    persistBrandToLocal(hydrated);
    notifyBrandChange();
    return hydrated;
  },

  /** Fusiona cambios parciales y los persiste en localStorage + Supabase. */
  setBrand(partial: Partial<BrandSettings>): BrandSettings {
    const current = this.getBrand();
    const currentExtra = readExtraConfig();

    let nextName = current.name;
    let hasNameUpdate = false;
    if (typeof partial.name === 'string' && partial.name.trim()) {
      nextName = partial.name.trim();
      hasNameUpdate = true;
    }

    let nextLogoUrl = current.logoUrl;
    let hasLogoUpdate = false;
    if ('logoUrl' in partial && partial.logoUrl !== undefined) {
      nextLogoUrl = partial.logoUrl ? partial.logoUrl : null;
      hasLogoUpdate = true;
    }

    let nextPrimaryColor = current.primaryColor;
    let hasValidColorUpdate = false;
    if (partial.primaryColor !== undefined) {
      const normalized = normalizeHexColor(partial.primaryColor);
      if (normalized) {
        nextPrimaryColor = normalized;
        hasValidColorUpdate = true;
      } else {
        console.warn('[brandingService] Color primario inválido ignorado:', partial.primaryColor);
      }
    }

    let nextCategory = current.category;
    let hasCategoryUpdate = false;
    if ('category' in partial && partial.category !== undefined) {
      if (partial.category === null || isValidCategory(partial.category)) {
        nextCategory = partial.category;
        hasCategoryUpdate = true;
      }
    }

    let nextBgColor = current.backgroundColor ?? null;
    let hasBgUpdate = false;
    if ('backgroundColor' in partial && partial.backgroundColor !== undefined) {
      if (partial.backgroundColor === null || partial.backgroundColor === '') {
        nextBgColor = null;
        hasBgUpdate = true;
      } else {
        const normalizedBg = normalizeHexColor(partial.backgroundColor);
        if (normalizedBg) {
          nextBgColor = normalizedBg;
          hasBgUpdate = true;
        }
      }
    }

    let nextSurfaceColor = current.surfaceColor ?? null;
    let hasSurfaceUpdate = false;
    if ('surfaceColor' in partial && partial.surfaceColor !== undefined) {
      if (partial.surfaceColor === null || partial.surfaceColor === '') {
        nextSurfaceColor = null;
        hasSurfaceUpdate = true;
      } else {
        const normalizedSurface = normalizeHexColor(partial.surfaceColor);
        if (normalizedSurface) {
          nextSurfaceColor = normalizedSurface;
          hasSurfaceUpdate = true;
        }
      }
    }

    const extraKeys: Array<keyof BrandExtraConfig> = [
      'currency',
      'bankAccounts',
      'supportEmail',
      'supportWhatsapp',
      'externalCampusUrl',
      'complaintsBookUrl',
      'privacyPolicyUrl',
      'termsUrl',
      'certificateDisclaimer',
      'adminAvatarUrl',
    ];
    let hasExtraUpdate = false;
    const nextExtra: BrandExtraConfig = { ...currentExtra };
    for (const k of extraKeys) {
      if (k in partial && partial[k] !== undefined) {
        hasExtraUpdate = true;
        (nextExtra as unknown as Record<string, unknown>)[k] = partial[k];
      }
    }

    let nextConfigured = current.isConfigured;
    if (partial.isConfigured !== undefined) {
      nextConfigured = Boolean(partial.isConfigured);
    } else if (
      hasNameUpdate ||
      hasLogoUpdate ||
      hasValidColorUpdate ||
      hasCategoryUpdate ||
      hasBgUpdate ||
      hasSurfaceUpdate ||
      hasExtraUpdate
    ) {
      nextConfigured = true;
    }

    const hasAnyWrite =
      hasNameUpdate ||
      hasLogoUpdate ||
      hasValidColorUpdate ||
      hasCategoryUpdate ||
      hasBgUpdate ||
      hasSurfaceUpdate ||
      hasExtraUpdate ||
      partial.isConfigured !== undefined;

    if (!hasAnyWrite) {
      return current;
    }

    const next: BrandSettings = {
      name: nextName,
      logoUrl: nextLogoUrl,
      primaryColor: nextPrimaryColor,
      isConfigured: nextConfigured,
      category: nextCategory,
      backgroundColor: nextBgColor,
      surfaceColor: nextSurfaceColor,
      ...nextExtra,
    };

    writeStorageItem(BRAND_PREVIOUS_KEY, JSON.stringify(current));
    persistBrandToLocal(next);
    syncBrandToSupabase(next);
    notifyBrandChange();

    return next;
  },

  /** Devuelve el último respaldo guardado antes del cambio actual, si existe. */
  getPreviousBrand(): BrandSettings | null {
    try {
      const raw = localStorage.getItem(BRAND_PREVIOUS_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as BrandSettings;
    } catch {
      return null;
    }
  },

  /** Restaura la configuración inmediatamente anterior al último guardado. */
  restorePreviousBrand(): BrandSettings | null {
    const prev = this.getPreviousBrand();
    if (!prev) return null;
    const current = this.getBrand();
    writeStorageItem(BRAND_PREVIOUS_KEY, JSON.stringify(current));
    persistBrandToLocal(prev);
    syncBrandToSupabase(prev);
    notifyBrandChange();
    return prev;
  },

  /** Aplica y persiste una plantilla preconfigurada según la categoría elegida. */
  applyPreset(category: BrandCategory): BrandSettings {
    const preset = BRAND_PRESETS[category];
    if (!preset) {
      throw new Error(`Categoría de marca inválida: ${String(category)}`);
    }
    const next: BrandSettings = { ...preset, backgroundColor: null, surfaceColor: null };
    persistBrandToLocal(next);
    removeStorageItem(BRAND_BG_COLOR_KEY);
    removeStorageItem(BRAND_SURFACE_COLOR_KEY);
    syncBrandToSupabase(next);
    notifyBrandChange();
    return next;
  },

  /** Restaura el estado en blanco neutro del producto. */
  resetToBlank(): BrandSettings {
    return performResetToBlank();
  },

  /** Restaura los valores por defecto del producto. */
  resetBrand(): BrandSettings {
    return performResetToBlank();
  },

  /** Valida y comprime un archivo de imagen (PNG/JPG/WEBP) a data-URL ligero (máx. 512px). */
  toDataUrl(file: File): Promise<string> {
    if (!ALLOWED_LOGO_TYPES.includes(file.type as (typeof ALLOWED_LOGO_TYPES)[number])) {
      return Promise.reject(new Error('Formato no permitido. Usa PNG, JPG o WEBP.'));
    }
    return compressImageFileToDataUrl(file, 512, 512, 0.85);
  },
};
