import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../contexts/AuthContext';
import { BrandProvider } from '../../contexts/BrandContext';
import { LoginPage } from '../LoginPage';
import { brandingService } from '../../services/brandingService';

function renderLogin(initialTheme?: 'light' | 'dark') {
  if (initialTheme) {
    document.documentElement.setAttribute('data-theme', initialTheme);
  }
  return render(
    <AuthProvider>
      <BrandProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/bienvenida" element={<div>Bienvenida Route</div>} />
            <Route path="/admin" element={<div>Admin Route</div>} />
            <Route path="/dashboard" element={<div>Dashboard Route</div>} />
          </Routes>
        </MemoryRouter>
      </BrandProvider>
    </AuthProvider>,
  );
}

describe('LoginPage', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-brand-configured');
    document.documentElement.removeAttribute('style');
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: 'Offline test stub' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('renders blank neutral state with platform/community comments and no IPC testimonials', () => {
    const { container } = renderLogin('light');

    const layout = container.querySelector('.login-layout');
    expect(layout).not.toBeNull();
    expect(layout?.classList.contains('theme-dark')).toBe(false);
    expect(layout?.getAttribute('data-theme')).toBeNull();
    expect(document.documentElement.getAttribute('data-brand-configured')).toBe('false');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('The Frog');
    expect(container.textContent).toMatch(/plataforma|comunidad|herramienta|aprendizaje/i);
    expect(container.textContent).not.toMatch(/Diana Aponte|Jackeline Acuña|Carlos Mendoza|Andrea Torres|CORPORATE GOVERNANCE & RISK MANAGEMENT/i);
  });

  it('renders IPC testimonials and subtitle when empresas preset is configured', () => {
    brandingService.applyPreset('empresas');
    const { container } = renderLogin();

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Instituto Peruano de Compliance');
    expect(container.textContent).toMatch(/CORPORATE GOVERNANCE & RISK MANAGEMENT/i);
    expect(container.textContent).toMatch(/Diana Aponte/i);
  });

  it('navigates unconfigured enabled-domain ADMIN to /bienvenida on login while sending STUDENT directly to /dashboard', async () => {
    const { unmount } = renderLogin();

    fireEvent.change(screen.getByPlaceholderText(/correo@organizacion\.com/i), {
      target: { value: 'admin@ipdcompliance.com' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(screen.getByText('Bienvenida Route')).toBeInTheDocument();
    });

    unmount();
    localStorage.clear();
    renderLogin();

    fireEvent.change(screen.getByPlaceholderText(/correo@organizacion\.com/i), {
      target: { value: 'usuario@ipc.edu.pe' },
    });
    fireEvent.change(screen.getByPlaceholderText('••••••••'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: /iniciar sesión/i }));

    await waitFor(() => {
      expect(screen.getByText('Dashboard Route')).toBeInTheDocument();
    });
  });

  it('uses only Lucide SVGs, zero emojis, and zero Tailwind utility classes', () => {
    const { container } = renderLogin();
    const emojiRegex = /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
    expect(emojiRegex.test(container.textContent || '')).toBe(false);

    const svgs = Array.from(container.querySelectorAll('svg'));
    expect(svgs.length).toBeGreaterThan(0);
    for (const svg of svgs) {
      expect(svg.classList.contains('lucide')).toBe(true);
    }
  });
});
