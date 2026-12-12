import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { MyBookingsPage } from '../pages/MyBookingsPage';
import { BookingWithEventItem } from '../types/api';

describe('MyBookingsPage', () => {
  const confirmedUpcoming: BookingWithEventItem = {
    id: 'b1',
    userId: 'u1',
    eventId: 'e1',
    tickets: 2,
    totalPrice: 240000,
    bookedAt: '2026-12-12T10:00:00.000Z',
    status: 'confirmed',
    cancelledAt: null,
    event: {
      id: 'e1',
      code: 'MUM-CON-1',
      name: 'Upcoming Concert',
      venue: 'Mumbai Dome',
      category: 'concert',
      startsAt: '2099-12-25T19:00:00.000Z',
      ticketPrice: 120000,
    },
  };

  const cancelledBooking: BookingWithEventItem = {
    ...confirmedUpcoming,
    id: 'b2',
    tickets: 1,
    totalPrice: 80000,
    status: 'cancelled',
    cancelledAt: '2026-12-12T11:00:00.000Z',
    event: {
      id: 'e2',
      code: 'BLR-CONF-2',
      name: 'Cancelled Summit',
      venue: 'Bengaluru Hub',
      category: 'conference',
      startsAt: '2099-12-28T09:00:00.000Z',
      ticketPrice: 80000,
    },
  };

  const startedBooking: BookingWithEventItem = {
    ...confirmedUpcoming,
    id: 'b3',
    tickets: 1,
    totalPrice: 50000,
    status: 'confirmed',
    cancelledAt: null,
    event: {
      id: 'e3',
      code: 'DEL-PAST-3',
      name: 'Past Match',
      venue: 'Delhi Stadium',
      category: 'sports',
      startsAt: '2020-01-01T10:00:00.000Z',
      ticketPrice: 50000,
    },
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

  it('shows Cancel only for confirmed upcoming bookings and hides it for cancelled or started bookings', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify([confirmedUpcoming, cancelledBooking, startedBooking]),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(
      <AuthProvider>
        <MemoryRouter>
          <MyBookingsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText('Upcoming Concert')).toBeInTheDocument();
    expect(screen.getByText('Cancelled Summit')).toBeInTheDocument();
    expect(screen.getByText('Past Match')).toBeInTheDocument();
    expect(screen.getByText('₹2,400.00')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);
  });

  it('requires confirmation step to cancel and refreshes list after cancellation', async () => {
    const user = userEvent.setup();
    const updatedCancelled: BookingWithEventItem = {
      ...confirmedUpcoming,
      status: 'cancelled',
      cancelledAt: '2026-12-12T12:00:00.000Z',
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([confirmedUpcoming]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(updatedCancelled), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([updatedCancelled]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    render(
      <AuthProvider>
        <MemoryRouter>
          <MyBookingsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    const cancelBtn = await screen.findByRole('button', { name: /cancel booking/i });
    await user.click(cancelBtn);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm cancellation/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/bookings/b1/cancel',
        expect.objectContaining({ method: 'POST' })
      );
    });

    expect(await screen.findByText(/cancelled/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /cancel booking/i })
    ).not.toBeInTheDocument();
  });

  it('renders empty state when user has no bookings', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    render(
      <AuthProvider>
        <MemoryRouter>
          <MyBookingsPage />
        </MemoryRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument();
  });
});
