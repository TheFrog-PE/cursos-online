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

const BRAND_NAME_KEY = 'ipc_brand_name';
const BRAND_LOGO_KEY = 'ipc_brand_logo';
const BRAND_PRIMARY_COLOR_KEY = 'ipc_brand_primary_color';
const ALLOWED_LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

export interface BrandSettings {
  /** Nombre de la empresa / institución mostrado en headers, footer y login. */
  name: string;
  /** URL o data-URL del logo de la empresa. `null` si no hay logo personalizado. */
  logoUrl: string | null;
  /** Color primario de la marca (hex). Se aplica como variable CSS `--brand-primary`. */
  primaryColor: string;
}

export const DEFAULT_BRAND: BrandSettings = {
  name: 'Instituto Peruano de Compliance',
  logoUrl: null,
  primaryColor: '#004EBB',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw) return JSON.parse(raw) as T;
  } catch {
    // ignore
  }
  return fallback;
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event('storage'));
  } catch (err) {
    console.error(`[brandingService] Error guardando ${key}:`, err);
  }
}

export const brandingService = {
  /** Lee la configuración de marca actual (con valores por defecto si no hay nada guardado). */
  getBrand(): BrandSettings {
    return {
      name: readJson(BRAND_NAME_KEY, DEFAULT_BRAND.name),
      logoUrl: readJson(BRAND_LOGO_KEY, DEFAULT_BRAND.logoUrl),
      primaryColor: readJson(BRAND_PRIMARY_COLOR_KEY, DEFAULT_BRAND.primaryColor),
    };
  },

  /** Fusiona cambios parciales y los persiste. Devuelve la marca resultante. */
  setBrand(partial: Partial<BrandSettings>): BrandSettings {
    const current = this.getBrand();
    const next: BrandSettings = { ...current, ...partial };
    writeJson(BRAND_NAME_KEY, next.name);
    writeJson(BRAND_LOGO_KEY, next.logoUrl);
    writeJson(BRAND_PRIMARY_COLOR_KEY, next.primaryColor);
    return next;
  },

  /** Restaura los valores por defecto del producto. */
  resetBrand(): BrandSettings {
    writeJson(BRAND_NAME_KEY, DEFAULT_BRAND.name);
    writeJson(BRAND_LOGO_KEY, DEFAULT_BRAND.logoUrl);
    writeJson(BRAND_PRIMARY_COLOR_KEY, DEFAULT_BRAND.primaryColor);
    return DEFAULT_BRAND;
  },

  /** Valida y comprime un archivo de imagen (PNG/JPG/WEBP) a data-URL ligero (máx. 512px). */
  toDataUrl(file: File): Promise<string> {
    if (!ALLOWED_LOGO_TYPES.includes(file.type)) {
      return Promise.reject(new Error('Formato no permitido. Usa PNG, JPG o WEBP.'));
    }
    return compressImageFileToDataUrl(file, 512, 512, 0.85);
  },
};
