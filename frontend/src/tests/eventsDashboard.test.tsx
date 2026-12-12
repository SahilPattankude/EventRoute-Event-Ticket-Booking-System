import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { Navbar } from '../components/Navbar';
import { AuthProvider } from '../context/AuthContext';
import { EventsDashboardPage } from '../pages/EventsDashboardPage';
import { EventItem } from '../types/api';

describe('Events Dashboard, Filters & Navbar', () => {
  const upcomingEvent: EventItem = {
    id: 'e1',
    code: 'MUM-CON-1',
    name: 'Indie Rock Night',
    venue: 'Mumbai Dome',
    category: 'concert',
    startsAt: '2026-12-25T19:00:00.000Z',
    ticketPrice: 120000,
    seatsAvailable: 42,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  };

  const soldOutEvent: EventItem = {
    ...upcomingEvent,
    id: 'e2',
    code: 'BLR-CONF-2',
    name: 'Sold Out Conf',
    venue: 'Bengaluru Hub',
    category: 'conference',
    seatsAvailable: 0,
  };

  const startedEvent: EventItem = {
    ...upcomingEvent,
    id: 'e3',
    code: 'DEL-PAST-3',
    name: 'Started Match',
    venue: 'Delhi Stadium',
    category: 'sports',
    startsAt: '2020-01-01T10:00:00.000Z',
    seatsAvailable: 15,
  };

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('auth_token', 'jwt-user');
    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 'u1', name: 'Aarav', email: 'a@example.com', role: 'user' })
    );
    vi.restoreAllMocks();
  });

  it('renders event cards with INR prices and disables Book with reasons for sold-out or started events', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify([upcomingEvent, soldOutEvent, startedEvent]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    render(
      <AuthProvider>
        <MemoryRouter>
          <EventsDashboardPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.getByText('MUM-CON-1')).toBeInTheDocument();
    expect(screen.getByText('Mumbai Dome')).toBeInTheDocument();
    expect(screen.getAllByText('₹1,200.00').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/42 seats left/i)).toBeInTheDocument();

    const bookButtons = screen.getAllByRole('button', { name: /book/i });
    expect(bookButtons[0]).toBeEnabled();
    expect(bookButtons[1]).toBeDisabled();
    expect(screen.getByText(/^sold out$/i)).toBeInTheDocument();
    expect(bookButtons[2]).toBeDisabled();
    expect(screen.getByText(/^event started$/i)).toBeInTheDocument();
  });

  it('converts rupee filters to paise when searching and clears filters to show all upcoming events', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([upcomingEvent]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([upcomingEvent]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    render(
      <AuthProvider>
        <MemoryRouter>
          <EventsDashboardPage />
        </MemoryRouter>
      </AuthProvider>
    );

    await screen.findByText('Indie Rock Night');

    await user.type(screen.getByLabelText(/search events/i), 'rock');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/min price/i), '500');
    await user.type(screen.getByLabelText(/max price/i), '1500');
    await user.click(screen.getByRole('button', { name: /apply filters/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(2);
    });
    const searchUrl = String(fetchSpy.mock.calls[1][0]);
    expect(searchUrl).toContain('/api/events/search?');
    expect(searchUrl).toContain('q=rock');
    expect(searchUrl).toContain('category=concert');
    expect(searchUrl).toContain('minPrice=50000');
    expect(searchUrl).toContain('maxPrice=150000');

    expect(await screen.findByText(/no upcoming events match/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(await screen.findByText('Indie Rock Night')).toBeInTheDocument();
  });

  it('hides admin navigation link from normal users and shows it for admins', () => {
    const { rerender } = render(
      <AuthProvider>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(screen.queryByRole('link', { name: /admin/i })).not.toBeInTheDocument();

    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 'a1', name: 'Admin', email: 'admin@example.com', role: 'admin' })
    );

    rerender(
      <AuthProvider>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </AuthProvider>
    );
    // Re-mounting AuthProvider reads updated localStorage
    render(
      <AuthProvider>
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </AuthProvider>
    );
    expect(screen.getByRole('link', { name: /admin/i })).toBeInTheDocument();
  });
});
