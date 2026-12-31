/**
 * BrandContext.tsx
 * ----------------------------------------------------------------------------
 * Contexto React que expone la identidad institucional (nombre, logo, color,
 * moneda, cuentas bancarias, enlaces legales) a toda la aplicación.
 * Hidrata desde Supabase (`brand_settings`) y reacciona a cambios en
 * localStorage y al tema activo (`data-theme`) respetando contraste WCAG AA.
 * ----------------------------------------------------------------------------
 */
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import {
  brandingService,
  BLANK_BRAND,
  type BrandCategory,
  type BrandSettings,
} from '../services/brandingService';
import {
  deriveBrandTokens,
  normalizeHexColor,
  getRelativeLuminance,
  hexToRgb,
} from '../utils/brandColor';

interface BrandContextValue {
  brand: BrandSettings;
  /** Guarda cambios parciales de la marca (nombre, logo, color, parámetros legales/bancarios). */
  setBrand: (partial: Partial<BrandSettings>) => void;
  /** Aplica una vista previa temporal en toda la ventana sin guardar en localStorage. Pasar null revierte. */
  previewBrand: (partial: Partial<BrandSettings> | null) => void;
  /** Aplica y persiste una plantilla preconfigurada según categoría. */
  applyBrandCategory: (category: BrandCategory) => BrandSettings;
  /** Restaura los valores en blanco neutro del producto. */
  resetToBlank: () => BrandSettings;
  /** Restaura los valores por defecto del producto. */
  resetBrand: () => void;
  /** Aplica el color primario y sus tokens derivados como variables CSS en <html>. */
  applyPrimaryColor: (color: string) => void;
}

const BrandContext = createContext<BrandContextValue | null>(null);

function getActiveTheme(): 'dark' | 'light' {
  try {
    const attr = document.documentElement.getAttribute('data-theme');
    return attr === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function syncConfiguredAttribute(isConfigured: boolean): void {
  try {
    document.documentElement.setAttribute(
      'data-brand-configured',
      isConfigured ? 'true' : 'false',
    );
  } catch {
    // ignore
  }
}

function syncDocumentTitle(next: BrandSettings): void {
  try {
    document.title = next.isConfigured ? next.name || BLANK_BRAND.name : BLANK_BRAND.name;
  } catch {
    // ignore
  }
}

function shiftHexLightness(hex: string, delta: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return hex;
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const r = clamp(rgb.r + delta);
  const g = clamp(rgb.g + delta);
  const b = clamp(rgb.b + delta);
  return `#${[r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
}

/**
 * Aplica colores personalizados de fondo/superficie manteniendo jerarquía visual
 * distinta entre `--bg-card`, `--bg-card-alt` y `--overlay-light`, y recalculando
 * `--text-main`, `--text-muted` y `--border-color` con contraste WCAG AA.
 */
function syncSurfaceTokens(next: BrandSettings): void {
  try {
    const root = document.documentElement.style;
    const bg = next.backgroundColor ? normalizeHexColor(next.backgroundColor) : null;
    const surface = next.surfaceColor ? normalizeHexColor(next.surfaceColor) : null;

    if (bg) {
      root.setProperty('--bg-main', bg);
    } else {
      root.removeProperty('--bg-main');
    }

    if (surface) {
      const lum = getRelativeLuminance(surface);
      const isLightSurface = lum > 0.36;
      const altSurface = isLightSurface
        ? shiftHexLightness(surface, -12)
        : shiftHexLightness(surface, 14);
      const overlayLight = isLightSurface
        ? 'rgba(15, 23, 42, 0.06)'
        : 'rgba(255, 255, 255, 0.07)';
      const overlayMedium = isLightSurface
        ? 'rgba(15, 23, 42, 0.12)'
        : 'rgba(255, 255, 255, 0.14)';

      root.setProperty('--bg-card', surface);
      root.setProperty('--bg-card-alt', altSurface);
      root.setProperty('--overlay-light', overlayLight);
      root.setProperty('--overlay-medium', overlayMedium);
    } else {
      root.removeProperty('--bg-card');
      root.removeProperty('--bg-card-alt');
      root.removeProperty('--overlay-light');
      root.removeProperty('--overlay-medium');
    }

    const referenceHex = surface || bg;
    if (referenceHex) {
      const lum = getRelativeLuminance(referenceHex);
      const isLight = lum > 0.36;
      root.setProperty('--text-main', isLight ? '#0F172A' : '#FFFFFF');
      root.setProperty('--text-muted', isLight ? '#475569' : '#9CA3AF');
      root.setProperty('--text-dim', isLight ? '#64748B' : '#6B7280');
      root.setProperty(
        '--border-color',
        isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.12)'
      );
    } else {
      root.removeProperty('--text-main');
      root.removeProperty('--text-muted');
      root.removeProperty('--text-dim');
      root.removeProperty('--border-color');
    }
  } catch {
    // ignore
  }
}

function isSameBrand(a: BrandSettings, b: BrandSettings): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export const BrandProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [savedBrand, setSavedBrandState] = useState<BrandSettings>(() => brandingService.getBrand());
  const [draftPreview, setDraftPreview] = useState<Partial<BrandSettings> | null>(null);
  const brand = useMemo<BrandSettings>(
    () => (draftPreview ? { ...savedBrand, ...draftPreview } : savedBrand),
    [savedBrand, draftPreview],
  );
  const brandRef = useRef<BrandSettings>(savedBrand);
  const appliedColorRef = useRef<string>(
    normalizeHexColor(brand.primaryColor) ?? BLANK_BRAND.primaryColor,
  );

  const applyPrimaryColor = useCallback((color: string) => {
    const normalized = normalizeHexColor(color);
    if (!normalized) return;

    appliedColorRef.current = normalized;
    try {
      const tokens = deriveBrandTokens(normalized, getActiveTheme());
      for (const [key, value] of Object.entries(tokens)) {
        document.documentElement.style.setProperty(key, value);
      }
      if (tokens['--primary-tint']) {
        document.documentElement.style.setProperty('--primary-subtle', tokens['--primary-tint']);
      }
    } catch {
      // ignore
    }
  }, []);

  const syncAppliedBrand = useCallback(
    (next: BrandSettings) => {
      brandRef.current = next;
      setDraftPreview(null);
      setSavedBrandState((prev) => (isSameBrand(prev, next) ? prev : next));
      applyPrimaryColor(next.primaryColor);
      syncSurfaceTokens(next);
      syncConfiguredAttribute(next.isConfigured);
      syncDocumentTitle(next);
    },
    [applyPrimaryColor],
  );

  const previewBrand = useCallback((partial: Partial<BrandSettings> | null) => {
    setDraftPreview(partial);
  }, []);

  const setBrand = useCallback(
    (partial: Partial<BrandSettings>) => {
      const next = brandingService.setBrand(partial);
      syncAppliedBrand(next);
    },
    [syncAppliedBrand],
  );

  const applyBrandCategory = useCallback(
    (category: BrandCategory): BrandSettings => {
      const next = brandingService.applyPreset(category);
      syncAppliedBrand(next);
      return next;
    },
    [syncAppliedBrand],
  );

  const resetToBlank = useCallback((): BrandSettings => {
    const next = brandingService.resetToBlank();
    syncAppliedBrand(next);
    return next;
  }, [syncAppliedBrand]);

  const resetBrand = useCallback(() => {
    resetToBlank();
  }, [resetToBlank]);

  useEffect(() => {
    applyPrimaryColor(brand.primaryColor);
    syncSurfaceTokens(brand);
    syncConfiguredAttribute(brand.isConfigured);
    syncDocumentTitle(brand);
  }, [applyPrimaryColor, brand]);

  // Hydrate brand settings & active modules from Supabase on mount
  useEffect(() => {
    let active = true;
    void brandingService.syncFromSupabase().then((cloudBrand) => {
      if (active && cloudBrand) {
        syncAppliedBrand(cloudBrand);
      }
    });
    return () => {
      active = false;
    };
  }, [syncAppliedBrand]);

  useEffect(() => {
    const handleStorage = () => {
      const next = brandingService.getBrand();
      if (isSameBrand(brandRef.current, next)) {
        return;
      }
      brandRef.current = next;
      setDraftPreview(null);
      setSavedBrandState(next);
      applyPrimaryColor(next.primaryColor);
      syncSurfaceTokens(next);
      syncConfiguredAttribute(next.isConfigured);
      syncDocumentTitle(next);
    };

    window.addEventListener('storage', handleStorage);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === 'attributes' && mutation.attributeName === 'data-theme') {
          applyPrimaryColor(appliedColorRef.current);
          syncSurfaceTokens(brandRef.current);
          break;
        }
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });

    return () => {
      window.removeEventListener('storage', handleStorage);
      observer.disconnect();
    };
  }, [applyPrimaryColor]);

  return (
    <BrandContext.Provider
      value={{
        brand,
        setBrand,
        previewBrand,
        applyBrandCategory,
        resetToBlank,
        resetBrand,
        applyPrimaryColor,
      }}
    >
      {children}
    </BrandContext.Provider>
  );
};

export const useBrand = (): BrandContextValue => {
  const ctx = useContext(BrandContext);
  if (!ctx) {
    throw new Error('useBrand must be used within BrandProvider');
  }
  return ctx;
};
