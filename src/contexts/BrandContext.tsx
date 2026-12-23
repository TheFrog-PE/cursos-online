/**
 * BrandContext.tsx
 * ----------------------------------------------------------------------------
 * Contexto React que expone la identidad institucional (nombre, logo, color)
 * a toda la aplicación. Reacciona a cambios en localStorage y al tema activo
 * (`data-theme`) para propagar los tokens CSS derivados de la marca.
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
import { deriveBrandTokens, normalizeHexColor } from '../utils/brandColor';

interface BrandContextValue {
  brand: BrandSettings;
  /** Guarda cambios parciales de la marca (nombre, logo, color). */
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

function syncSurfaceTokens(next: BrandSettings): void {
  try {
    const root = document.documentElement.style;
    const bg = next.backgroundColor ? normalizeHexColor(next.backgroundColor) : null;
    if (bg) {
      root.setProperty('--bg-main', bg);
    } else {
      root.removeProperty('--bg-main');
    }

    const surface = next.surfaceColor ? normalizeHexColor(next.surfaceColor) : null;
    if (surface) {
      root.setProperty('--bg-card', surface);
      root.setProperty('--bg-card-alt', surface);
      root.setProperty('--overlay-light', surface);
    } else {
      root.removeProperty('--bg-card');
      root.removeProperty('--bg-card-alt');
      root.removeProperty('--overlay-light');
    }
  } catch {
    // ignore
  }
}

function isSameBrand(a: BrandSettings, b: BrandSettings): boolean {
  return (
    a.name === b.name &&
    a.logoUrl === b.logoUrl &&
    a.primaryColor === b.primaryColor &&
    a.isConfigured === b.isConfigured &&
    a.category === b.category &&
    (a.backgroundColor ?? null) === (b.backgroundColor ?? null) &&
    (a.surfaceColor ?? null) === (b.surfaceColor ?? null)
  );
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
