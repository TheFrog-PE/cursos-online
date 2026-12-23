/**
 * brandingService.ts
 * ----------------------------------------------------------------------------
 * Gestión de la identidad institucional (marca blanca / white-label).
 * Permite que cualquier empresa configure su nombre, logo y color primario
 * desde el panel de Administración.
 *
 * Persistencia: localStorage (clave `ipc_brand_*`) para funcionar offline y
 * en modo demo sin Supabase. En producción puede migrarse a una tabla de
 * configuración en Supabase sin cambiar los componentes consumidores.
 * ----------------------------------------------------------------------------
 */

import { compressImageFileToDataUrl } from '../utils/media';
import { normalizeHexColor } from '../utils/brandColor';

const BRAND_NAME_KEY = 'ipc_brand_name';
const BRAND_LOGO_KEY = 'ipc_brand_logo';
const BRAND_PRIMARY_COLOR_KEY = 'ipc_brand_primary_color';
const BRAND_CONFIGURED_KEY = 'ipc_brand_configured';
const BRAND_CATEGORY_KEY = 'ipc_brand_category';
const BRAND_BG_COLOR_KEY = 'ipc_brand_bg_color';
const BRAND_SURFACE_COLOR_KEY = 'ipc_brand_surface_color';
const BRAND_PREVIOUS_KEY = 'ipc_brand_previous';

export const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export type BrandCategory = 'empresas' | 'educativas' | 'personal';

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
  /** Color personalizado de tarjetas/overlays (`--bg-card` / `--overlay-light`), opcional. */
  surfaceColor?: string | null;
}

export const BLANK_BRAND: BrandSettings = {
  name: 'The Frog',
  logoUrl: null,
  primaryColor: '#52525B',
  isConfigured: false,
  category: null,
  backgroundColor: null,
  surfaceColor: null,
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
};

export const EDUCATIONAL_PRESET: BrandSettings = {
  name: 'Campus Educativo',
  logoUrl: null,
  primaryColor: '#0369A1',
  isConfigured: true,
  category: 'educativas',
  backgroundColor: null,
  surfaceColor: null,
};

export const PERSONAL_PRESET: BrandSettings = {
  name: 'Espacio Independiente',
  logoUrl: null,
  primaryColor: '#059669',
  isConfigured: true,
  category: 'personal',
  backgroundColor: null,
  surfaceColor: null,
};

export const BRAND_PRESETS: Record<BrandCategory, BrandSettings> = {
  empresas: IPC_PRESET,
  educativas: EDUCATIONAL_PRESET,
  personal: PERSONAL_PRESET,
};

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

function performResetToBlank(): BrandSettings {
  const reset: BrandSettings = { ...BLANK_BRAND };
  writeStorageItem(BRAND_NAME_KEY, JSON.stringify(reset.name));
  writeStorageItem(BRAND_LOGO_KEY, JSON.stringify(reset.logoUrl));
  writeStorageItem(BRAND_PRIMARY_COLOR_KEY, JSON.stringify(reset.primaryColor));
  writeStorageItem(BRAND_CONFIGURED_KEY, 'false');
  writeStorageItem(BRAND_CATEGORY_KEY, JSON.stringify(null));
  notifyBrandChange();
  return reset;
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

    return {
      name: rawName && rawName.trim() ? rawName.trim() : BLANK_BRAND.name,
      logoUrl: rawLogo && rawLogo.trim() ? rawLogo : null,
      primaryColor:
        (rawColor ? normalizeHexColor(rawColor) : null) ?? BLANK_BRAND.primaryColor,
      isConfigured: true,
      category: readCategory(),
      backgroundColor: rawBg ? normalizeHexColor(rawBg) : null,
      surfaceColor: rawSurface ? normalizeHexColor(rawSurface) : null,
    };
  },

  /** Fusiona cambios parciales y los persiste. Devuelve la marca resultante. */
  setBrand(partial: Partial<BrandSettings>): BrandSettings {
    const current = this.getBrand();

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

    let nextConfigured = current.isConfigured;
    if (partial.isConfigured !== undefined) {
      nextConfigured = Boolean(partial.isConfigured);
    } else if (hasNameUpdate || hasLogoUpdate || hasValidColorUpdate || hasCategoryUpdate || hasBgUpdate || hasSurfaceUpdate) {
      nextConfigured = true;
    }

    const next: BrandSettings = {
      name: nextName,
      logoUrl: nextLogoUrl,
      primaryColor: nextPrimaryColor,
      isConfigured: nextConfigured,
      category: nextCategory,
      backgroundColor: nextBgColor,
      surfaceColor: nextSurfaceColor,
    };

    const hasAnyWrite =
      hasNameUpdate ||
      hasLogoUpdate ||
      hasValidColorUpdate ||
      hasCategoryUpdate ||
      hasBgUpdate ||
      hasSurfaceUpdate ||
      partial.isConfigured !== undefined;

    if (!hasAnyWrite) {
      return current;
    }

    writeStorageItem(BRAND_PREVIOUS_KEY, JSON.stringify(current));
    writeStorageItem(BRAND_NAME_KEY, JSON.stringify(next.name));
    writeStorageItem(BRAND_LOGO_KEY, JSON.stringify(next.logoUrl));
    writeStorageItem(BRAND_PRIMARY_COLOR_KEY, JSON.stringify(next.primaryColor));
    writeStorageItem(BRAND_CONFIGURED_KEY, next.isConfigured ? 'true' : 'false');
    writeStorageItem(BRAND_CATEGORY_KEY, JSON.stringify(next.category));
    writeStorageItem(BRAND_BG_COLOR_KEY, JSON.stringify(next.backgroundColor ?? null));
    writeStorageItem(BRAND_SURFACE_COLOR_KEY, JSON.stringify(next.surfaceColor ?? null));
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
    writeStorageItem(BRAND_NAME_KEY, JSON.stringify(prev.name));
    writeStorageItem(BRAND_LOGO_KEY, JSON.stringify(prev.logoUrl));
    writeStorageItem(BRAND_PRIMARY_COLOR_KEY, JSON.stringify(prev.primaryColor));
    writeStorageItem(BRAND_CONFIGURED_KEY, prev.isConfigured ? 'true' : 'false');
    writeStorageItem(BRAND_CATEGORY_KEY, JSON.stringify(prev.category));
    writeStorageItem(BRAND_BG_COLOR_KEY, JSON.stringify(prev.backgroundColor ?? null));
    writeStorageItem(BRAND_SURFACE_COLOR_KEY, JSON.stringify(prev.surfaceColor ?? null));
    notifyBrandChange();
    return prev;
  },

  /** Aplica y persiste una plantilla preconfigurada según la categoría elegida. */
  applyPreset(category: BrandCategory): BrandSettings {
    const preset = BRAND_PRESETS[category];
    if (!preset) {
      throw new Error(`Categoría de marca inválida: ${String(category)}`);
    }
    const next: BrandSettings = { ...preset };
    writeStorageItem(BRAND_NAME_KEY, JSON.stringify(next.name));
    writeStorageItem(BRAND_LOGO_KEY, JSON.stringify(next.logoUrl));
    writeStorageItem(BRAND_PRIMARY_COLOR_KEY, JSON.stringify(next.primaryColor));
    writeStorageItem(BRAND_CONFIGURED_KEY, 'true');
    writeStorageItem(BRAND_CATEGORY_KEY, JSON.stringify(next.category));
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
