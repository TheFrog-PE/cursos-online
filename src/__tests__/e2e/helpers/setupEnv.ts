import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest';

configure({ asyncUtilTimeout: 5000 });
vi.setConfig({ testTimeout: 15000 });

const ROOT_CSS_VARS = [
  '--brand-primary',
  '--primary',
  '--primary-rgb',
  '--primary-hover',
  '--primary-light',
  '--primary-text',
  '--primary-tint',
  '--primary-border',
  '--primary-foreground',
  '--primary-glow',
  '--accent',
  '--accent-hover',
  '--accent-tint',
  '--accent-border',
  '--bg-main',
  '--bg-card',
  '--bg-card-alt',
  '--border-color',
  '--overlay-light',
  '--overlay-medium',
  '--overlay-strong',
  '--text-main',
  '--text-muted',
  '--text-dim',
] as const;

let originalFetch: typeof globalThis.fetch | undefined;

function installBrowserPolyfills(): void {
  if (typeof window === 'undefined') return;

  if (typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: vi.fn((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }

  if (typeof globalThis.ResizeObserver === 'undefined') {
    class MockResizeObserver {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    }
    Object.defineProperty(globalThis, 'ResizeObserver', {
      writable: true,
      configurable: true,
      value: MockResizeObserver,
    });
  }

  if (typeof window.scrollTo !== 'function') {
    Object.defineProperty(window, 'scrollTo', {
      writable: true,
      configurable: true,
      value: vi.fn(),
    });
  }

  if (typeof Element !== 'undefined' && typeof Element.prototype.scrollIntoView !== 'function') {
    Object.defineProperty(Element.prototype, 'scrollIntoView', {
      writable: true,
      configurable: true,
      value: vi.fn(),
    });
  }

  if (typeof URL.createObjectURL !== 'function') {
    Object.defineProperty(URL, 'createObjectURL', {
      writable: true,
      configurable: true,
      value: vi.fn(() => 'blob:mock-url'),
    });
  }

  if (typeof URL.revokeObjectURL !== 'function') {
    Object.defineProperty(URL, 'revokeObjectURL', {
      writable: true,
      configurable: true,
      value: vi.fn(),
    });
  }

  Object.defineProperty(window, 'alert', {
    writable: true,
    configurable: true,
    value: vi.fn(),
  });

  Object.defineProperty(window, 'confirm', {
    writable: true,
    configurable: true,
    value: vi.fn(() => true),
  });

  if (typeof navigator !== 'undefined' && !navigator.clipboard) {
    Object.defineProperty(navigator, 'clipboard', {
      writable: true,
      configurable: true,
      value: {
        writeText: vi.fn(() => Promise.resolve()),
        readText: vi.fn(() => Promise.resolve('')),
      },
    });
  }
}

function installSupabaseFetchStub(): void {
  if (!originalFetch) {
    originalFetch = globalThis.fetch;
  }

  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    if (url.includes('.supabase.co')) {
      return new Response(JSON.stringify({ error: 'Offline test stub', message: 'Offline test stub' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    if (originalFetch) {
      return originalFetch(input, init);
    }

    return new Response(JSON.stringify({ error: 'No fetch available' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof globalThis.fetch;
}

export function resetDomAndStorage(): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.clear();
  }
  if (typeof sessionStorage !== 'undefined') {
    sessionStorage.clear();
  }
  if (typeof document !== 'undefined') {
    document.title = 'The Frog';
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-brand-configured');
    for (const cssVar of ROOT_CSS_VARS) {
      document.documentElement.style.removeProperty(cssVar);
    }
  }
}

installBrowserPolyfills();
installSupabaseFetchStub();

beforeAll(() => {
  configure({ asyncUtilTimeout: 5000 });
  installBrowserPolyfills();
  installSupabaseFetchStub();
});

beforeEach(() => {
  installBrowserPolyfills();
  installSupabaseFetchStub();
  resetDomAndStorage();
});

afterEach(() => {
  cleanup();
});

afterAll(() => {
  if (originalFetch) {
    globalThis.fetch = originalFetch;
  }
});
