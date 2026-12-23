import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../contexts/AuthContext';
import { BrandProvider } from '../../contexts/BrandContext';
import { WelcomeOnboardingPage } from '../WelcomeOnboardingPage';

function renderWelcome(role: 'ADMIN' | 'EDITOR' | 'STUDENT' = 'ADMIN') {
  localStorage.setItem(
    'user_session',
    JSON.stringify({
      id: `user-${role.toLowerCase()}`,
      name: `${role} IPC`,
      email: `${role.toLowerCase()}@ipc.edu.pe`,
      role,
    }),
  );

  return render(
    <AuthProvider>
      <BrandProvider>
        <MemoryRouter initialEntries={['/bienvenida']}>
          <Routes>
            <Route path="/bienvenida" element={<WelcomeOnboardingPage />} />
            <Route path="/admin" element={<div>Admin Landing</div>} />
            <Route path="/dashboard" element={<div>Dashboard Landing</div>} />
          </Routes>
        </MemoryRouter>
      </BrandProvider>
    </AuthProvider>,
  );
}

describe('WelcomeOnboardingPage', () => {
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

  it('renders the 3 exact category options with Lucide SVGs and zero emojis', async () => {
    const { container } = renderWelcome('ADMIN');

    const empresasBtn = await screen.findByRole('button', {
      name: /Empresas e Instituciones Privadas/i,
    });
    const educativasBtn = screen.getByRole('button', {
      name: /Instituciones Educativas/i,
    });
    const personalBtn = screen.getByRole('button', {
      name: /Uso Personal \/ Independiente/i,
    });

    for (const btn of [empresasBtn, educativasBtn, personalBtn]) {
      expect(btn.textContent?.trim().length).toBeGreaterThan(20);
      expect(btn.querySelector('svg.lucide')).not.toBeNull();
    }

    const emojiRegex = /[\u{1F1E6}-\u{1F1FF}\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]/u;
    expect(emojiRegex.test(container.textContent || '')).toBe(false);
  });

  it('selecting Empresas and confirming loads IPC preset and redirects ADMIN to /admin', async () => {
    renderWelcome('ADMIN');

    const empresasBtn = await screen.findByRole('button', {
      name: /Empresas e Instituciones Privadas/i,
    });
    fireEvent.click(empresasBtn);
    expect(empresasBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: /continuar/i }));

    await waitFor(() => {
      expect(screen.getByText('Admin Landing')).toBeInTheDocument();
    });

    expect(localStorage.getItem('ipc_brand_name')).toBe(
      JSON.stringify('Instituto Peruano de Compliance'),
    );
    expect(localStorage.getItem('ipc_brand_primary_color')).toBe(JSON.stringify('#004EBB'));
    expect(localStorage.getItem('ipc_brand_configured')).toBe('true');
    expect(localStorage.getItem('ipc_brand_category')).toBe(JSON.stringify('empresas'));
  });

  it('selecting Personal and confirming redirects STUDENT to /dashboard with personal preset persisted', async () => {
    renderWelcome('STUDENT');

    const personalBtn = await screen.findByRole('button', {
      name: /Uso Personal \/ Independiente/i,
    });
    fireEvent.click(personalBtn);
    fireEvent.click(screen.getByRole('button', { name: /continuar/i }));

    await waitFor(() => {
      expect(screen.getByText('Dashboard Landing')).toBeInTheDocument();
    });

    expect(localStorage.getItem('ipc_brand_configured')).toBe('true');
    expect(localStorage.getItem('ipc_brand_category')).toBe(JSON.stringify('personal'));
  });
});
