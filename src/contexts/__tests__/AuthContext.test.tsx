import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import { AuthProvider, useAuth } from '../AuthContext';
import { hashPasswordSha256 } from '../../utils/security';

function AuthHarness({
  onResult,
  onError,
}: {
  onResult?: (msg: string) => void;
  onError?: (err: string) => void;
}) {
  const { user, isLoading, login, logout } = useAuth();
  return (
    <div>
      <span data-testid="loading">{String(isLoading)}</span>
      <span data-testid="user-email">{user?.email ?? 'none'}</span>
      <span data-testid="user-role">{user?.role ?? 'none'}</span>
      <button
        type="button"
        onClick={async () => {
          try {
            const u = await login('usuario@ipc.edu.pe', '123456');
            onResult?.(u.email);
          } catch (e: unknown) {
            onError?.((e as Error).message);
          }
        }}
      >
        Login IPC
      </button>
      <button
        type="button"
        onClick={async () => {
          try {
            await login('usuario@ipc.edu.pe', 'wrongpass');
          } catch (e: unknown) {
            onError?.((e as Error).message);
          }
        }}
      >
        Login IPC Wrong
      </button>
      <button
        type="button"
        onClick={async () => {
          try {
            await login('user@gmail.com', '123456');
          } catch (e: unknown) {
            onError?.((e as Error).message);
          }
        }}
      >
        Login Gmail
      </button>
      <button
        type="button"
        onClick={async () => {
          try {
            const u = await login('  USER@IPC.EDU.PE  ', 'secret99');
            onResult?.(u.email);
          } catch (e: unknown) {
            onError?.((e as Error).message);
          }
        }}
      >
        Login Local Case
      </button>
      <button
        type="button"
        onClick={async () => {
          try {
            await login('@ipc.edu.pe', '123456');
          } catch (e: unknown) {
            onError?.((e as Error).message);
          }
        }}
      >
        Login Malformed
      </button>
      <button type="button" onClick={() => logout()}>
        Logout
      </button>
    </div>
  );
}

describe('AuthContext', () => {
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

  it('authenticates @ipc.edu.pe demo user and rejects wrong password, non-enabled email, and malformed email', async () => {
    const errors: string[] = [];
    render(
      <AuthProvider>
        <AuthHarness onError={(msg) => errors.push(msg)} />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    await act(async () => {
      screen.getByText('Login IPC').click();
    });
    expect(screen.getByTestId('user-email')).toHaveTextContent('usuario@ipc.edu.pe');
    expect(screen.getByTestId('user-role')).toHaveTextContent('STUDENT');

    await act(async () => {
      screen.getByText('Logout').click();
    });
    expect(screen.getByTestId('user-email')).toHaveTextContent('none');

    await act(async () => {
      screen.getByText('Login IPC Wrong').click();
    });
    await act(async () => {
      screen.getByText('Login Gmail').click();
    });
    await act(async () => {
      screen.getByText('Login Malformed').click();
    });

    expect(errors).toHaveLength(3);
    expect(errors.every((e) => /correo o contraseña incorrectos/i.test(e))).toBe(true);
    expect(localStorage.getItem('user_session')).toBeNull();
  });

  it('normalizes whitespace and uppercase for locally registered @ipc.edu.pe accounts', async () => {
    const passwordHash = await hashPasswordSha256('secret99');
    localStorage.setItem(
      'ipc_local_users',
      JSON.stringify([
        {
          id: 'local-1',
          name: 'Usuario Local IPC',
          email: 'user@ipc.edu.pe',
          role: 'STUDENT',
          passwordHash,
        },
      ]),
    );

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    await act(async () => {
      screen.getByText('Login Local Case').click();
    });

    expect(screen.getByTestId('user-email')).toHaveTextContent('user@ipc.edu.pe');
  });

  it('purges forged localStorage user_session and blocks demo accounts when VITE_DEMO_MODE is false', async () => {
    vi.stubEnv('VITE_DEMO_MODE', 'false');
    localStorage.setItem(
      'user_session',
      JSON.stringify({
        id: 'forged-admin',
        name: 'Forged Admin',
        email: 'hacker@ipc.edu.pe',
        role: 'ADMIN',
      }),
    );

    const errors: string[] = [];
    render(
      <AuthProvider>
        <AuthHarness onError={(msg) => errors.push(msg)} />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading')).toHaveTextContent('false');
    });

    expect(screen.getByTestId('user-email')).toHaveTextContent('none');
    expect(localStorage.getItem('user_session')).toBeNull();

    await act(async () => {
      screen.getByText('Login IPC').click();
    });
    expect(errors.length).toBeGreaterThan(0);
    expect(screen.getByTestId('user-email')).toHaveTextContent('none');
    vi.unstubAllEnvs();
  });

  it('authenticates official hashed credentials in production mode and rejects tampered role in localStorage', async () => {
    const strongPass = 'Tf#8Jw3X$';
    const passHash = await hashPasswordSha256(strongPass);
    vi.stubEnv('VITE_DEMO_MODE', 'false');
    vi.stubEnv(
      'VITE_OFFICIAL_AUTH_HASHES',
      JSON.stringify([
        {
          id: 'official-alumno-thefrog',
          name: 'Estudiante Oficial',
          email: 'alumno@thefrog.pe',
          role: 'STUDENT',
          passwordHash: passHash,
        },
      ]),
    );

    function OfficialHarness() {
      const { user, isLoading, login } = useAuth();
      return (
        <div>
          <span data-testid="off-loading">{String(isLoading)}</span>
          <span data-testid="off-email">{user?.email ?? 'none'}</span>
          <span data-testid="off-role">{user?.role ?? 'none'}</span>
          <button
            type="button"
            onClick={() => {
              void login('alumno@thefrog.pe', strongPass);
            }}
          >
            Login Official
          </button>
        </div>
      );
    }

    const { unmount } = render(
      <AuthProvider>
        <OfficialHarness />
      </AuthProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('off-loading')).toHaveTextContent('false'));
    await act(async () => {
      screen.getByText('Login Official').click();
    });
    await waitFor(() => {
      expect(screen.getByTestId('off-email')).toHaveTextContent('alumno@thefrog.pe');
      expect(screen.getByTestId('off-role')).toHaveTextContent('STUDENT');
    });

    // Remount preserves cryptographically proven session
    unmount();
    const remounted = render(
      <AuthProvider>
        <OfficialHarness />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('off-loading')).toHaveTextContent('false'));
    expect(screen.getByTestId('off-email')).toHaveTextContent('alumno@thefrog.pe');
    remounted.unmount();

    // Tampering role STUDENT -> ADMIN in DevTools invalidates authProof and purges session
    const stored = JSON.parse(localStorage.getItem('user_session')!);
    stored.role = 'ADMIN';
    localStorage.setItem('user_session', JSON.stringify(stored));

    render(
      <AuthProvider>
        <OfficialHarness />
      </AuthProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('off-loading')).toHaveTextContent('false'));
    expect(screen.getByTestId('off-email')).toHaveTextContent('none');
    expect(localStorage.getItem('user_session')).toBeNull();
    vi.unstubAllEnvs();
  });
});
