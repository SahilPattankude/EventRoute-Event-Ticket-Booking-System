import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookingDialog } from '../components/BookingDialog';
import { AuthProvider } from '../context/AuthContext';
import { EventItem } from '../types/api';

describe('BookingDialog', () => {
  const sampleEvent: EventItem = {
    id: 'e1',
    code: 'MUM-CON-1',
    name: 'Indie Rock Night',
    venue: 'Mumbai Dome',
    category: 'concert',
    startsAt: '2026-12-25T19:00:00.000Z',
    ticketPrice: 120000,
    seatsAvailable: 5,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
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

  it('calculates live INR total and validates min, max seats, and integer ticket counts', async () => {
    const user = userEvent.setup();
    const fetchSpy = vi.spyOn(globalThis, 'fetch');

    render(
      <AuthProvider>
        <BookingDialog
          event={sampleEvent}
          onClose={vi.fn()}
          onBooked={vi.fn()}
        />
      </AuthProvider>
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Indie Rock Night')).toBeInTheDocument();
    expect(screen.getByTestId('booking-total')).toHaveTextContent('₹1,200.00');

    const input = screen.getByLabelText(/number of tickets/i);
    await user.clear(input);
    await user.type(input, '3');
    expect(screen.getByTestId('booking-total')).toHaveTextContent('₹3,600.00');

    // Below minimum
    await user.clear(input);
    await user.type(input, '0');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByText(/at least 1/i)).toBeInTheDocument();

    // Non-integer
    await user.clear(input);
    await user.type(input, '1.5');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByText(/whole number/i)).toBeInTheDocument();

    // Above available seats
    await user.clear(input);
    await user.type(input, '6');
    await user.click(screen.getByRole('button', { name: /confirm booking/i }));
    expect(await screen.findByText(/only 5 seat/i)).toBeInTheDocument();

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('submits booking once, displays success feedback, and refreshes availability', async () => {
    const user = userEvent.setup();
    const onBooked = vi.fn();
    let resolveFetch!: (res: Response) => void;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve;
        })
    );

    render(
      <AuthProvider>
        <BookingDialog event={sampleEvent} onClose={vi.fn()} onBooked={onBooked} />
      </AuthProvider>
    );

    const input = screen.getByLabelText(/number of tickets/i);
    await user.clear(input);
    await user.type(input, '2');

    const submitBtn = screen.getByRole('button', { name: /confirm booking/i });
    await user.click(submitBtn);
    expect(submitBtn).toBeDisabled();
    await user.click(submitBtn);
    expect(fetchSpy).toHaveBeenCalledTimes(1);

    resolveFetch(
      new Response(
        JSON.stringify({
          id: 'b1',
          userId: 'u1',
          eventId: 'e1',
          tickets: 2,
          totalPrice: 240000,
          bookedAt: '2026-12-12T10:00:00.000Z',
          status: 'confirmed',
          cancelledAt: null,
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } }
      )
    );

    expect(await screen.findByRole('status')).toHaveTextContent(/booking confirmed/i);
    expect(onBooked).toHaveBeenCalledTimes(1);
  });

  it('displays API error when seats change concurrently and triggers refresh', async () => {
    const user = userEvent.setup();
    const onRefreshEvents = vi.fn();
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: 'INSUFFICIENT_SEATS',
            message: 'Requested tickets exceed available seats',
          },
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      )
    );

    render(
      <AuthProvider>
        <BookingDialog
          event={sampleEvent}
          onClose={vi.fn()}
          onBooked={vi.fn()}
          onRefreshEvents={onRefreshEvents}
        />
      </AuthProvider>
    );

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /requested tickets exceed available seats/i
    );
    await waitFor(() => {
      expect(onRefreshEvents).toHaveBeenCalledTimes(1);
    });
  });
});
