/**
 * moduleConfigService.ts
 * Multi-Edu module toggles (On/Off per institution: Benefits, Events, Typing, Payments, Engagement).
 */
import { syncRowToSupabase } from './supabaseSyncService';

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
