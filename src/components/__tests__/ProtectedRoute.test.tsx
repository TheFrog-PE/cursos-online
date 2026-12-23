import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../../contexts/AuthContext';
import { BrandProvider } from '../../contexts/BrandContext';
import { ProtectedRoute } from '../ProtectedRoute';
import { brandingService } from '../../services/brandingService';

function renderGuarded(initialPath: string) {
  return render(
    <AuthProvider>
      <BrandProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <Routes>
            <Route path="/login" element={<div>Login Page</div>} />
            <Route
              path="/bienvenida"
              element={
                <ProtectedRoute>
                  <div>Welcome Page</div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <div>Dashboard Page</div>
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['ADMIN', 'EDITOR']}>
                  <div>Admin Page</div>
                </ProtectedRoute>
              }
            />
          </Routes>
        </MemoryRouter>
      </BrandProvider>
    </AuthProvider>,
  );
}

describe('ProtectedRoute', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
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

  it('redirects unauthenticated users to /login', async () => {
    renderGuarded('/bienvenida');
    await waitFor(() => {
      expect(screen.getByText('Login Page')).toBeInTheDocument();
    });
  });

  it('gates unconfigured enabled-domain users from /admin and /dashboard to /bienvenida', async () => {
    localStorage.setItem(
      'user_session',
      JSON.stringify({
        id: 'ipc-admin',
        name: 'Admin IPC',
        email: 'admin@ipc.edu.pe',
        role: 'ADMIN',
      }),
    );

    renderGuarded('/admin');
    await waitFor(() => {
      expect(screen.getByText('Welcome Page')).toBeInTheDocument();
    });
  });

  it('does NOT gate non-enabled-domain unconfigured users away from /admin', async () => {
    localStorage.setItem(
      'user_session',
      JSON.stringify({
        id: 'custom-admin',
        name: 'Custom Admin',
        email: 'admin@customorg.org',
        role: 'ADMIN',
      }),
    );

    renderGuarded('/admin');
    await waitFor(() => {
      expect(screen.getByText('Admin Page')).toBeInTheDocument();
    });
  });

  it('redirects already-configured users away from /bienvenida to their role home', async () => {
    brandingService.applyPreset('empresas');
    localStorage.setItem(
      'user_session',
      JSON.stringify({
        id: 'ipc-admin',
        name: 'Admin IPC',
        email: 'admin@ipc.edu.pe',
        role: 'ADMIN',
      }),
    );

    renderGuarded('/bienvenida');
    await waitFor(() => {
      expect(screen.getByText('Admin Page')).toBeInTheDocument();
    });
  });
});
