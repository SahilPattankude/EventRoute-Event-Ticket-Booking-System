import { render, screen } from '@testing-library/react';
import indexHtml from '../../index.html?raw';
import App from '../App';

describe('App routing and authentication guards', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    window.history.pushState({}, '', '/');
  });

  it('redirects unauthenticated users to login page', () => {
    render(<App />);
    expect(
      screen.getByRole('heading', { name: /sign in to eventroute/i })
    ).toBeInTheDocument();
  });

  it('hides admin route from normal users and allows admin users on /admin', async () => {
    localStorage.setItem('auth_token', 'jwt-user');
    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 'u1', name: 'Normal User', email: 'u@example.com', role: 'user' })
    );
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );

    window.history.pushState({}, '', '/admin');
    const { unmount } = render(<App />);

    // Normal user redirected away from /admin to Events Dashboard
    expect(await screen.findByRole('heading', { name: /upcoming events/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^admin$/i })).not.toBeInTheDocument();
    unmount();

    // Admin user reaches Admin Dashboard
    localStorage.setItem('auth_token', 'jwt-admin');
    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 'a1', name: 'Admin User', email: 'a@example.com', role: 'admin' })
    );
    window.history.pushState({}, '', '/admin');
    render(<App />);
    expect(await screen.findByRole('heading', { name: /admin dashboard/i })).toBeInTheDocument();
  });

  it('includes EventRoute SVG favicon link in index.html', () => {
    expect(indexHtml).toMatch(/<link[^>]*rel=["']icon["'][^>]*href=["']\/favicon\.svg["']/i);
  });
});
