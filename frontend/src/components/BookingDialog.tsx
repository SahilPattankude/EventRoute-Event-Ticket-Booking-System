import { FormEvent, useEffect, useId, useRef, useState } from 'react';
import { Calendar, CheckCircle2, MapPin, Ticket, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiRequestError } from '../services/apiClient';
import { BookingItem, EventItem } from '../types/api';
import { formatEventDateTime, formatInrFromPaise } from '../utils/currency';

export interface BookingDialogProps {
  event: EventItem | null;
  onClose: () => void;
  onBooked: () => Promise<void> | void;
  onRefreshEvents?: () => Promise<void> | void;
}

function validateTicketsInput(
  raw: string,
  seatsAvailable: number
): { value: number | null; error: string | null } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { value: null, error: 'Please enter a whole number of tickets.' };
  }
  if (!/^-?\d+$/.test(trimmed)) {
    return { value: null, error: 'Tickets must be a whole number.' };
  }
  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return { value: null, error: 'You must book at least 1 ticket.' };
  }
  if (parsed > seatsAvailable) {
    return {
      value: null,
      error: `Only ${seatsAvailable} seat${seatsAvailable === 1 ? '' : 's'} available.`,
    };
  }
  return { value: parsed, error: null };
}

export function BookingDialog({
  event,
  onClose,
  onBooked,
  onRefreshEvents,
}: BookingDialogProps) {
  const { api } = useAuth();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const inputErrorId = useId();

  const [ticketsInput, setTicketsInput] = useState('1');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingItem | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (event) {
      setTicketsInput('1');
      setFieldError(null);
      setApiError(null);
      setConfirmedBooking(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [event]);

  if (!event) {
    return null;
  }

  const parsedTickets = /^\d+$/.test(ticketsInput.trim())
    ? Number(ticketsInput.trim())
    : null;
  const isPositiveCount = parsedTickets !== null && parsedTickets >= 1;
  const liveTotalPaise = isPositiveCount ? event.ticketPrice * parsedTickets : null;
  const { full: formattedDate } = formatEventDateTime(event.startsAt);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    setApiError(null);
    const validation = validateTicketsInput(ticketsInput, event.seatsAvailable);
    if (validation.error || validation.value === null) {
      setFieldError(validation.error);
      return;
    }

    setFieldError(null);
    setIsSubmitting(true);
    try {
      const created = await api.bookTickets(event.id, validation.value);
      setConfirmedBooking(created);
      await onBooked();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setApiError(err.message);
      } else {
        setApiError('Unable to complete booking. Please try again.');
      }
      await onRefreshEvents?.();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!isSubmitting) onClose();
      }}
      className="m-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-0 shadow-xl text-slate-900"
    >
      <div className="p-6">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="font-mono text-xs font-medium text-indigo-700">
              {event.code}
            </p>
            <h1 id={titleId} className="text-xl font-bold text-slate-900 mt-0.5">
              {event.name}
            </h1>
          </div>
          <button
            type="button"
            aria-label="Close booking dialog"
            disabled={isSubmitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-1.5 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>{event.venue}</span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
            <span>{formattedDate}</span>
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-200 mt-2">
            <span>Ticket price: {formatInrFromPaise(event.ticketPrice)}</span>
            <span className="font-medium text-emerald-700">
              {event.seatsAvailable} seats available
            </span>
          </div>
        </div>

        {confirmedBooking ? (
          <div className="mt-5 space-y-4">
            <div
              role="status"
              className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
            >
              <CheckCircle2
                className="h-5 w-5 shrink-0 text-emerald-600 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">Booking confirmed!</p>
                <p className="mt-0.5">
                  Reserved {confirmedBooking.tickets} ticket
                  {confirmedBooking.tickets === 1 ? '' : 's'} for{' '}
                  {formatInrFromPaise(confirmedBooking.totalPrice)}.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
            {apiError && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                {apiError}
              </div>
            )}

            <div>
              <label
                htmlFor="booking-tickets"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Number of tickets
              </label>
              <input
                id="booking-tickets"
                name="tickets"
                type="text"
                inputMode="numeric"
                autoFocus
                value={ticketsInput}
                onChange={(e) => {
                  setTicketsInput(e.target.value);
                  if (fieldError) setFieldError(null);
                }}
                aria-invalid={Boolean(fieldError)}
                aria-describedby={fieldError ? inputErrorId : undefined}
                className="w-full min-h-12 rounded-lg border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              />
              {fieldError && (
                <p id={inputErrorId} className="mt-1 text-sm text-rose-700">
                  {fieldError}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
              <span className="text-sm font-medium text-slate-700">Total price</span>
              <span
                data-testid="booking-total"
                className="text-lg font-bold text-slate-900"
              >
                {liveTotalPaise !== null ? formatInrFromPaise(liveTotalPaise) : '—'}
              </span>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <Ticket className="h-4 w-4" aria-hidden="true" />
                {isSubmitting ? 'Confirming...' : 'Confirm Booking'}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
