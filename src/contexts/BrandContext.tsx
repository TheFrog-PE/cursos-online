/**
 * BrandContext.tsx
 * ----------------------------------------------------------------------------
 * Contexto React que expone la identidad institucional (nombre, logo, color)
 * a toda la aplicación. Reacciona a cambios en localStorage para mantener
 * sincronizadas las pestañas abiertas.
 * ----------------------------------------------------------------------------
 */
import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { brandingService, type BrandSettings } from '../services/brandingService';

interface BrandContextValue {
  brand: BrandSettings;
  /** Guarda cambios parciales de la marca (nombre, logo, color). */
  setBrand: (partial: Partial<BrandSettings>) => void;
  /** Restaura los valores por defecto del producto. */
  resetBrand: () => void;
  /** Aplica el color primario como variable CSS en <html>. */
  applyPrimaryColor: (color: string) => void;
}

const BrandContext = createContext<BrandContextValue | null>(null);

export const BrandProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [brand, setBrandState] = useState<BrandSettings>(brandingService.getBrand());

  const applyPrimaryColor = useCallback((color: string) => {
    try {
      document.documentElement.style.setProperty('--brand-primary', color);
      document.documentElement.style.setProperty('--primary', color);
    } catch {
      // ignore
    }
  }, []);

  const setBrand = useCallback(
    (partial: Partial<BrandSettings>) => {
      const next = brandingService.setBrand(partial);
      setBrandState(next);
      if (partial.primaryColor) {
        applyPrimaryColor(next.primaryColor);
      }
    },
    [applyPrimaryColor],
  );

  const resetBrand = useCallback(() => {
    const next = brandingService.resetBrand();
    setBrandState(next);
    applyPrimaryColor(next.primaryColor);
  }, [applyPrimaryColor]);

  useEffect(() => {
    applyPrimaryColor(brand.primaryColor);
    if (brand.name) {
      document.title = brand.name;
    }
    const handleStorage = () => setBrandState(brandingService.getBrand());
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [applyPrimaryColor, brand.primaryColor, brand.name]);

  return (
    <BrandContext.Provider value={{ brand, setBrand, resetBrand, applyPrimaryColor }}>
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
