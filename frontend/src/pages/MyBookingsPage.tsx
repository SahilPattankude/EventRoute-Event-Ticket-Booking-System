import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Calendar,
  MapPin,
  RefreshCw,
  Ticket,
  TicketCheck,
  X,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { ApiRequestError } from '../services/apiClient';
import { BookingWithEventItem } from '../types/api';
import { CATEGORY_META } from '../utils/categories';
import { formatEventDateTime, formatInrFromPaise } from '../utils/currency';

export function MyBookingsPage() {
  const { api } = useAuth();
  const [bookings, setBookings] = useState<BookingWithEventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [bookingToCancel, setBookingToCancel] = useState<BookingWithEventItem | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const dialogTitleId = useId();

  const loadBookings = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.getMyBookings();
      setBookings(data);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load bookings.');
    } finally {
      setIsLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (bookingToCancel) {
      setCancelError(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [bookingToCancel]);

  const handleCloseDialog = () => {
    if (isCancelling) return;
    setBookingToCancel(null);
    setCancelError(null);
  };

  const handleConfirmCancel = async () => {
    if (!bookingToCancel || isCancelling) return;
    setCancelError(null);
    setIsCancelling(true);
    try {
      const eventName = bookingToCancel.event.name;
      await api.cancelBooking(bookingToCancel.id);
      setBookingToCancel(null);
      setFeedbackMessage(`Booking for "${eventName}" has been updated and seats were restored.`);
      await loadBookings();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setCancelError(err.message);
      } else {
        setCancelError('Unable to cancel booking. Please try again.');
      }
    } finally {
      setIsCancelling(false);
    }
  };

  const nowMs = Date.now();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />

      <main id="main-content" className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              My Bookings
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Review your reservations and manage upcoming bookings before the event starts.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadBookings()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {feedbackMessage && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          >
            {feedbackMessage}
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {loadError}
            </span>
            <button
              type="button"
              onClick={() => void loadBookings()}
              className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
            >
              Try Again
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading bookings">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="h-5 w-48 rounded bg-slate-200" />
                <div className="mt-3 h-4 w-72 rounded bg-slate-100" />
                <div className="mt-6 h-4 w-36 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <TicketCheck className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-semibold text-slate-900">No bookings yet</h2>
            <p className="mt-1 text-sm text-slate-600">
              Explore upcoming concerts, conferences, sports matches, and theatre shows to reserve tickets.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
            >
              Browse Events
            </Link>
          </section>
        ) : (
          <ul className="space-y-4">
            {bookings.map((booking) => {
              const categoryMeta = CATEGORY_META[booking.event.category];
              const eventTime = formatEventDateTime(booking.event.startsAt);
              const bookedTime = formatEventDateTime(booking.bookedAt);
              const isConfirmed = booking.status === 'confirmed';
              const hasNotStarted = new Date(booking.event.startsAt).getTime() > nowMs;
              const canCancel = isConfirmed && hasNotStarted;

              return (
                <li
                  key={booking.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${categoryMeta.badgeClass}`}
                        >
                          {categoryMeta.label}
                        </span>
                        <span className="font-mono text-xs text-slate-500">
                          {booking.event.code}
                        </span>
                        {isConfirmed ? (
                          <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                            Confirmed
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                            Cancelled
                          </span>
                        )}
                      </div>

                      <h2 className="text-lg font-semibold text-slate-900">
                        {booking.event.name}
                      </h2>

                      <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm text-slate-600 sm:grid-cols-2">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                          <span>{booking.event.venue}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                          <span>{eventTime.full}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Ticket className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                          <span>
                            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500">
                          Booked on {bookedTime.full}
                        </div>
                      </dl>

                      {booking.cancelledAt && (
                        <p className="text-xs text-slate-500">
                          Voided on {formatEventDateTime(booking.cancelledAt).full}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-row items-center justify-between gap-4 border-t border-slate-100 pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                      <div className="sm:text-right">
                        <p className="text-xs text-slate-500">Total paid</p>
                        <p className="text-lg font-bold text-slate-900">
                          {formatInrFromPaise(booking.totalPrice)}
                        </p>
                      </div>

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setBookingToCancel(booking)}
                          className="rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
                        >
                          Cancel Booking
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <dialog
        ref={dialogRef}
        aria-labelledby={dialogTitleId}
        onCancel={(e) => {
          e.preventDefault();
          handleCloseDialog();
        }}
        className="m-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/60"
      >
        {bookingToCancel && (
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 id={dialogTitleId} className="text-lg font-bold text-slate-900">
                  Cancel Reservation
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Are you sure you want to give up {bookingToCancel.tickets}{' '}
                  {bookingToCancel.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
                  <span className="font-semibold text-slate-900">
                    {bookingToCancel.event.name}
                  </span>
                  ?
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseDialog}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 rounded-xl bg-slate-50 p-3.5 text-sm text-slate-700">
              <div className="flex items-center justify-between">
                <span>Reservation amount</span>
                <span className="font-semibold text-slate-900">
                  {formatInrFromPaise(bookingToCancel.totalPrice)}
                </span>
              </div>
            </div>

            {cancelError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
              >
                {cancelError}
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                autoFocus
                onClick={handleCloseDialog}
                disabled={isCancelling}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCancel()}
                disabled={isCancelling}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
              >
                {isCancelling ? 'Processing...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
