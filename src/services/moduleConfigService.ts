/**
 * moduleConfigService.ts
 * Multi-Edu module toggles (On/Off per institution: Benefits, Events, Typing, Payments, Engagement).
 * Bidirectional sync with Supabase `public.brand_settings.modules_config`.
 */
import { fetchSingleFromSupabase, syncRowToSupabase } from './supabaseSyncService';

export interface PlatformModulesConfig {
  benefits: boolean;
  events: boolean;
  typing: boolean;
  payments: boolean;
  engagement: boolean;
}

export const DEFAULT_MODULES_CONFIG: PlatformModulesConfig = {
  benefits: true,
  events: true,
  typing: true,
  payments: true,
  engagement: true,
};

const MODULES_STORAGE_KEY = 'ipc_platform_modules';

export const moduleConfigService = {
  getModules(): PlatformModulesConfig {
    try {
      const raw = localStorage.getItem(MODULES_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_MODULES_CONFIG };
      return { ...DEFAULT_MODULES_CONFIG, ...(JSON.parse(raw) as Partial<PlatformModulesConfig>) };
    } catch {
      return { ...DEFAULT_MODULES_CONFIG };
    }
  },

  async syncFromSupabase(): Promise<PlatformModulesConfig> {
    const row = await fetchSingleFromSupabase<{ modules_config?: Partial<PlatformModulesConfig> }>(
      'brand_settings',
      'id',
      'default'
    );
    if (row?.modules_config && typeof row.modules_config === 'object') {
      const merged: PlatformModulesConfig = { ...DEFAULT_MODULES_CONFIG, ...row.modules_config };
      try {
        localStorage.setItem(MODULES_STORAGE_KEY, JSON.stringify(merged));
        window.dispatchEvent(new Event('storage'));
      } catch {
        // ignore
      }
      return merged;
    }
    return this.getModules();
  },

  setModules(partial: Partial<PlatformModulesConfig>): PlatformModulesConfig {
    const next: PlatformModulesConfig = { ...this.getModules(), ...partial };
    try {
      localStorage.setItem(MODULES_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new Event('storage'));
    } catch {
      // ignore
    }

    void syncRowToSupabase('brand_settings', {
      id: 'default',
      modules_config: next,
      updated_at: new Date().toISOString(),
    });

    return next;
  },

  resetModules(): PlatformModulesConfig {
    return this.setModules(DEFAULT_MODULES_CONFIG);
  },
};
