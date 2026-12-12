import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import { AdminDashboardPage } from '../pages/AdminDashboardPage';
import { EventItem } from '../types/api';

describe('AdminDashboardPage', () => {
  const sampleEvent: EventItem = {
    id: 'e1',
    code: 'MUM-CON-1',
    name: 'Mumbai Jazz Night',
    venue: 'NCPA Mumbai',
    category: 'concert',
    startsAt: '2099-12-25T19:00:00.000Z',
    ticketPrice: 120000,
    seatsAvailable: 40,
    createdAt: '2026-12-12T10:00:00.000Z',
    updatedAt: '2026-12-12T10:00:00.000Z',
  };

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('auth_token', 'jwt-admin');
    localStorage.setItem(
      'auth_user',
      JSON.stringify({ id: 'a1', name: 'Admin User', email: 'admin@example.com', role: 'admin' })
    );
    vi.restoreAllMocks();
  });

  function renderAdminDashboard() {
    return render(
      <AuthProvider>
        <MemoryRouter>
          <AdminDashboardPage />
        </MemoryRouter>
      </AuthProvider>
    );
  }

  it('validates create event form, converts rupees to paise, and shows duplicate event code error inline', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([sampleEvent]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: { code: 'EVENT_CODE_TAKEN', message: 'Event code is already in use' },
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        )
      );

    renderAdminDashboard();

    expect(await screen.findByText('Mumbai Jazz Night')).toBeInTheDocument();
    expect(screen.getByText('₹1,200.00')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /create event/i }));
    expect(screen.getByText(/event code is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/event code/i), 'MUM-CON-1');
    await user.type(screen.getByLabelText(/event name/i), 'Duplicate Show');
    await user.type(screen.getByLabelText(/^venue$/i), 'Dome Arena');
    await user.selectOptions(screen.getByLabelText(/category/i), 'concert');
    await user.type(screen.getByLabelText(/start date/i), '2099-12-30T18:30');
    await user.type(screen.getByLabelText(/ticket price \(inr\)/i), '1250');
    await user.type(screen.getByLabelText(/initial seats/i), '100');

    await user.click(screen.getByRole('button', { name: /create event/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/events',
        expect.objectContaining({
          method: 'POST',
          body: expect.stringContaining('"ticketPrice":125000'),
        })
      );
    });

    expect(await screen.findByText(/event code is already in use/i)).toBeInTheDocument();
  });

  it('supports editing an event, adding seats with validation, and deleting with confirmation', async () => {
    const user = userEvent.setup();
    const updatedEvent: EventItem = {
      ...sampleEvent,
      name: 'Mumbai Jazz Gala',
      seatsAvailable: 65,
    };

    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([sampleEvent]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...sampleEvent, name: 'Mumbai Jazz Gala' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([updatedEvent]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(updatedEvent), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([updatedEvent]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: 'EVENT_HAS_BOOKINGS',
              message: 'Cannot delete an event with existing bookings',
            },
          }),
          { status: 409, headers: { 'Content-Type': 'application/json' } }
        )
      );

    renderAdminDashboard();
    expect(await screen.findByText('Mumbai Jazz Night')).toBeInTheDocument();

    // Edit event flow
    await user.click(screen.getByRole('button', { name: /edit/i }));
    const nameInput = screen.getByLabelText(/event name/i);
    expect(nameInput).toHaveValue('Mumbai Jazz Night');
    expect(screen.getByLabelText(/ticket price \(inr\)/i)).toHaveValue('1200');
    await user.clear(nameInput);
    await user.type(nameInput, 'Mumbai Jazz Gala');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/events/e1',
        expect.objectContaining({ method: 'PUT' })
      );
    });
    expect(await screen.findByText('Mumbai Jazz Gala')).toBeInTheDocument();

    // Add seats validation & submit
    const seatsInput = screen.getByLabelText(/seats to add for mum-con-1/i);
    await user.type(seatsInput, '0');
    await user.click(screen.getByRole('button', { name: /add seats/i }));
    expect(screen.getByText(/at least 1 seat/i)).toBeInTheDocument();

    await user.clear(seatsInput);
    await user.type(seatsInput, '25');
    await user.click(screen.getByRole('button', { name: /add seats/i }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        '/api/events/e1/add-seats',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ seats: 25 }),
        })
      );
    });

    // Delete confirmation flow & 409 handling
    await user.click(screen.getByRole('button', { name: /delete/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm delete/i }));

    expect(
      await screen.findByText(/cannot delete an event with existing bookings/i)
    ).toBeInTheDocument();
  });

  it('omits unchanged seatsAvailable when editing other event fields to avoid clobbering bookings', async () => {
    const user = userEvent.setup({ delay: null });
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(JSON.stringify([sampleEvent]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ...sampleEvent, name: 'Updated Show Name' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify([{ ...sampleEvent, name: 'Updated Show Name' }]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );

    renderAdminDashboard();
    expect(await screen.findByText('Mumbai Jazz Night')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /edit/i }));
    const nameInput = screen.getByLabelText(/event name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'Updated Show Name');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      const putCall = fetchSpy.mock.calls.find(
        ([url, init]) => url === '/api/events/e1' && init?.method === 'PUT'
      );
      expect(putCall).toBeDefined();
      const body = JSON.parse(String(putCall![1]?.body));
      expect(body.name).toBe('Updated Show Name');
      expect(body).not.toHaveProperty('seatsAvailable');
    });
  });
});
