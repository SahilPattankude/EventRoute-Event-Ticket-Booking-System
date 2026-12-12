import {
  ApiErrorPayload,
  AuthResponse,
  BookingItem,
  BookingWithEventItem,
  EventCategory,
  EventItem,
  EventSearchParams,
} from '../types/api';

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

export interface ApiClientConfig {
  getToken: () => string | null;
  onUnauthorized?: () => void;
  baseUrl?: string;
}

export interface EventMutationPayload {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
}

export function createApiClient(config: ApiClientConfig) {
  const baseUrl = (config.baseUrl ?? '').trim().replace(/\/+$/, '');

  async function request<T>(
    path: string,
    options: RequestInit = {},
    requiresAuth = true
  ): Promise<T> {
    const headers = new Headers(options.headers);
    if (options.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }

    const token = config.getToken();
    if (requiresAuth && token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const url = baseUrl ? `${baseUrl}${path}` : path;
    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 204) {
      return undefined as T;
    }

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      const apiErr = (payload as ApiErrorPayload | null)?.error;
      if (response.status === 401 && requiresAuth && token) {
        config.onUnauthorized?.();
      }
      throw new ApiRequestError(
        response.status,
        apiErr?.code ?? 'REQUEST_FAILED',
        apiErr?.message ?? `Request failed with status ${response.status}`
      );
    }

    return payload as T;
  }

  return {
    login(email: string, password: string): Promise<AuthResponse> {
      return request<AuthResponse>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        },
        false
      );
    },

    register(name: string, email: string, password: string): Promise<AuthResponse> {
      return request<AuthResponse>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({ name, email, password }),
        },
        false
      );
    },

    listUpcomingEvents(): Promise<EventItem[]> {
      return request<EventItem[]>('/api/events');
    },

    searchEvents(params: EventSearchParams): Promise<EventItem[]> {
      const search = new URLSearchParams();
      if (params.q) search.set('q', params.q);
      if (params.venue) search.set('venue', params.venue);
      if (params.category) search.set('category', params.category);
      if (params.from) search.set('from', params.from);
      if (params.to) search.set('to', params.to);
      if (params.minPrice !== undefined) search.set('minPrice', String(params.minPrice));
      if (params.maxPrice !== undefined) search.set('maxPrice', String(params.maxPrice));

      const queryString = search.toString();
      return request<EventItem[]>(
        queryString ? `/api/events/search?${queryString}` : '/api/events/search'
      );
    },

    listAdminEvents(): Promise<EventItem[]> {
      return request<EventItem[]>('/api/admin/events');
    },

    createEvent(data: EventMutationPayload): Promise<EventItem> {
      return request<EventItem>('/api/events', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },

    updateEvent(
      eventId: string,
      data: Partial<EventMutationPayload>
    ): Promise<EventItem> {
      return request<EventItem>(`/api/events/${eventId}`, {
        method: 'PUT',
        body: JSON.stringify(data),
      });
    },

    deleteEvent(eventId: string): Promise<void> {
      return request<void>(`/api/events/${eventId}`, {
        method: 'DELETE',
      });
    },

    addSeats(eventId: string, seats: number): Promise<EventItem> {
      return request<EventItem>(`/api/events/${eventId}/add-seats`, {
        method: 'POST',
        body: JSON.stringify({ seats }),
      });
    },

    bookTickets(eventId: string, tickets: number): Promise<BookingItem> {
      return request<BookingItem>(`/api/events/${eventId}/book`, {
        method: 'POST',
        body: JSON.stringify({ tickets }),
      });
    },

    getMyBookings(): Promise<BookingWithEventItem[]> {
      return request<BookingWithEventItem[]>('/api/bookings/me');
    },

    cancelBooking(bookingId: string): Promise<BookingItem> {
      return request<BookingItem>(`/api/bookings/${bookingId}/cancel`, {
        method: 'POST',
      });
    },
  };
}
