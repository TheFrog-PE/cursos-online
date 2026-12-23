import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  brandingService,
  BLANK_BRAND,
  DEFAULT_BRAND,
  IPC_PRESET,
  EDUCATIONAL_PRESET,
  PERSONAL_PRESET,
} from '../brandingService';

describe('brandingService', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('returns BLANK_BRAND with isConfigured=false and category=null when storage is empty', () => {
    const brand = brandingService.getBrand();
    expect(DEFAULT_BRAND).toEqual(BLANK_BRAND);
    expect(brand).toEqual(BLANK_BRAND);
    expect(brand.name).toBe('The Frog');
    expect(brand.primaryColor).toBe('#52525B');
    expect(brand.isConfigured).toBe(false);
    expect(brand.category).toBeNull();
  });

  it('ignores stale institutional keys when ipc_brand_configured is false or missing', () => {
    localStorage.setItem('ipc_brand_name', JSON.stringify('Instituto Peruano de Compliance'));
    localStorage.setItem('ipc_brand_primary_color', JSON.stringify('#004EBB'));
    localStorage.setItem('ipc_brand_configured', 'false');

    const brand = brandingService.getBrand();
    expect(brand).toEqual(BLANK_BRAND);
  });

  it('sanitizes corrupt stored primaryColor back to BLANK_BRAND when configured', () => {
    localStorage.setItem('ipc_brand_configured', 'true');
    localStorage.setItem('ipc_brand_primary_color', JSON.stringify('not-a-hex'));
    const brand = brandingService.getBrand();
    expect(brand.primaryColor).toBe(BLANK_BRAND.primaryColor);
  });

  it('normalizes valid 3-char and 6-char hex colors and marks brand as configured', () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
    const saved = brandingService.setBrand({
      name: '  Academia Apex  ',
      primaryColor: '0a0',
    });

    expect(saved.name).toBe('Academia Apex');
    expect(saved.primaryColor).toBe('#00AA00');
    expect(saved.isConfigured).toBe(true);
    expect(localStorage.getItem('ipc_brand_configured')).toBe('true');
    expect(dispatchSpy).toHaveBeenCalledTimes(1);

    const reloaded = brandingService.getBrand();
    expect(reloaded).toEqual(saved);
  });

  it('rejects invalid primaryColor without corrupting storage or flipping isConfigured', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = brandingService.setBrand({ primaryColor: '#ZZZZZZ' });

    expect(result.primaryColor).toBe(BLANK_BRAND.primaryColor);
    expect(result.isConfigured).toBe(false);
    expect(localStorage.getItem('ipc_brand_primary_color')).toBeNull();
    expect(localStorage.getItem('ipc_brand_configured')).toBeNull();
    expect(warnSpy).toHaveBeenCalled();
  });

  it('preserves existing valid color when saving another valid field alongside an invalid color', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    brandingService.setBrand({ primaryColor: '#059669' });
    const updated = brandingService.setBrand({
      name: 'Corporación Delta',
      primaryColor: 'invalid',
    });

    expect(updated.name).toBe('Corporación Delta');
    expect(updated.primaryColor).toBe('#059669');
  });

  it('applyPreset loads and persists empresas (IPC), educativas, and personal presets', () => {
    const emp = brandingService.applyPreset('empresas');
    expect(emp).toEqual(IPC_PRESET);
    expect(brandingService.getBrand()).toEqual(IPC_PRESET);

    const edu = brandingService.applyPreset('educativas');
    expect(edu).toEqual(EDUCATIONAL_PRESET);
    expect(brandingService.getBrand()).toEqual(EDUCATIONAL_PRESET);

    const per = brandingService.applyPreset('personal');
    expect(per).toEqual(PERSONAL_PRESET);
    expect(brandingService.getBrand()).toEqual(PERSONAL_PRESET);
  });

  it('resetToBlank and resetBrand restore BLANK_BRAND with isConfigured=false and category=null', () => {
    brandingService.applyPreset('empresas');

    const reset = brandingService.resetToBlank();
    expect(reset).toEqual(BLANK_BRAND);
    expect(localStorage.getItem('ipc_brand_configured')).toBe('false');
    expect(brandingService.getBrand()).toEqual(BLANK_BRAND);

    brandingService.setBrand({ name: 'Empresa X', primaryColor: '#4F46E5' });
    const resetViaAlias = brandingService.resetBrand();
    expect(resetViaAlias).toEqual(BLANK_BRAND);
  });
});
