export type UserRole = 'user' | 'admin';

export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface AuthResponse {
  token: string;
  user: PublicUser;
}

export interface EventItem {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPrice: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface BookingItem {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: BookingStatus;
  cancelledAt: string | null;
}

export interface BookingWithEventItem extends BookingItem {
  event: {
    id: string;
    code: string;
    name: string;
    venue: string;
    category: EventCategory;
    startsAt: string;
    ticketPrice: number;
  };
}

export interface EventSearchParams {
  q?: string;
  venue?: string;
  category?: EventCategory | '';
  from?: string;
  to?: string;
  minPrice?: number;
  maxPrice?: number;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
  };
}
