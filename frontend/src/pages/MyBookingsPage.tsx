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
    <div className="min-h-screen bg-[#FDFCF7] text-[#1A1A1A]">
      <Navbar />

      <main id="main-content" className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#D89A3E]">
              Reservation Ledger
            </p>
            <h1 className="mt-1 font-display text-2xl font-medium tracking-tight text-[#103B47] sm:text-3xl">
              My Bookings
            </h1>
            <p className="mt-1 font-serif-accent italic text-base text-[#3A3A3A]">
              Review your reservations and manage upcoming bookings before the event starts.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadBookings()}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9CFB8] bg-white px-3 py-2 text-sm font-medium text-[#103B47] hover:bg-[#F5EFE0] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            Refresh
          </button>
        </div>

        {feedbackMessage && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-[#6FA090]/50 bg-[#A8CDBD]/25 px-4 py-3 text-sm text-[#103B47]"
          >
            {feedbackMessage}
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B8593E]/40 bg-[#B8593E]/10 px-4 py-3 text-sm text-[#8B3A24]"
          >
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {loadError}
            </span>
            <button
              type="button"
              onClick={() => void loadBookings()}
              className="rounded-lg bg-[#B8593E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#97462F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8593E]"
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
                className="h-36 animate-pulse rounded-2xl border border-[#E8DFC8] bg-white p-5"
              >
                <div className="h-5 w-48 rounded bg-[#F2ECD9]" />
                <div className="mt-3 h-4 w-72 rounded bg-[#F5EFE0]" />
                <div className="mt-6 h-4 w-36 rounded bg-[#F5EFE0]" />
              </div>
            ))}
          </div>
        ) : bookings.length === 0 ? (
          <section className="rounded-2xl border border-dashed border-[#D9CFB8] bg-white p-12 text-center">
            <TicketCheck className="mx-auto h-10 w-10 text-[#7BAAB8]" aria-hidden="true" />
            <h2 className="mt-3 font-display text-lg font-medium text-[#103B47]">No bookings yet</h2>
            <p className="mt-1 text-sm text-[#3A3A3A]">
              Explore upcoming concerts, conferences, sports matches, and theatre shows to reserve tickets.
            </p>
            <Link
              to="/"
              className="mt-5 inline-flex items-center rounded-lg bg-[#1D5A6C] px-4 py-2 text-sm font-semibold text-[#FDFCF7] hover:bg-[#103B47] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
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
                  className="rounded-2xl border border-[#E8DFC8] bg-white p-5 shadow-[0_1px_2px_rgba(16,59,71,0.04),0_8px_20px_rgba(16,59,71,0.05)] transition-shadow hover:shadow-[0_4px_12px_rgba(16,59,71,0.09)]"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${categoryMeta.badgeClass}`}
                        >
                          {categoryMeta.label}
                        </span>
                        <span className="rounded bg-[#F2ECD9] px-2 py-0.5 font-mono text-xs text-[#103B47]">
                          {booking.event.code}
                        </span>
                        {isConfirmed ? (
                          <span className="inline-flex items-center rounded-full border border-[#6FA090]/45 bg-[#A8CDBD]/30 px-2.5 py-0.5 text-xs font-semibold text-[#103B47]">
                            Confirmed
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full border border-[#B8593E]/35 bg-[#B8593E]/10 px-2.5 py-0.5 text-xs font-semibold text-[#8B3A24]">
                            Cancelled
                          </span>
                        )}
                      </div>

                      <h2 className="font-display text-lg font-semibold text-[#103B47]">
                        {booking.event.name}
                      </h2>

                      <dl className="grid grid-cols-1 gap-x-6 gap-y-1.5 text-sm text-[#3A3A3A] sm:grid-cols-2">
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 shrink-0 text-[#7BAAB8]" aria-hidden="true" />
                          <span>{booking.event.venue}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 shrink-0 text-[#7BAAB8]" aria-hidden="true" />
                          <span>{eventTime.full}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Ticket className="h-4 w-4 shrink-0 text-[#7BAAB8]" aria-hidden="true" />
                          <span>
                            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
                          </span>
                        </div>
                        <div className="text-xs text-[#6B6B6B]">
                          Booked on {bookedTime.full}
                        </div>
                      </dl>

                      {booking.cancelledAt && (
                        <p className="text-xs text-[#6B6B6B]">
                          Voided on {formatEventDateTime(booking.cancelledAt).full}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-row items-center justify-between gap-4 border-t border-[#E8DFC8] pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                      <div className="sm:text-right">
                        <p className="text-xs text-[#6B6B6B]">Total paid</p>
                        <p className="font-display text-lg font-semibold text-[#103B47]">
                          {formatInrFromPaise(booking.totalPrice)}
                        </p>
                      </div>

                      {canCancel && (
                        <button
                          type="button"
                          onClick={() => setBookingToCancel(booking)}
                          className="rounded-lg border border-[#B8593E]/50 bg-white px-3.5 py-2 text-sm font-semibold text-[#B8593E] hover:bg-[#B8593E]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8593E]"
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
        className="m-auto w-full max-w-md rounded-2xl border border-[#D9CFB8] bg-[#FDFCF7] p-0 text-[#1A1A1A] shadow-[0_20px_50px_rgba(16,59,71,0.22)]"
      >
        {bookingToCancel && (
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 id={dialogTitleId} className="font-display text-lg font-semibold text-[#103B47]">
                  Cancel Reservation
                </h1>
                <p className="mt-1 text-sm text-[#3A3A3A]">
                  Are you sure you want to give up {bookingToCancel.tickets}{' '}
                  {bookingToCancel.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
                  <span className="font-semibold text-[#103B47]">
                    {bookingToCancel.event.name}
                  </span>
                  ?
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseDialog}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-[#6B6B6B] hover:bg-[#F2ECD9] hover:text-[#103B47] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-[#E8DFC8] bg-[#F5EFE0]/70 p-3.5 text-sm text-[#3A3A3A]">
              <div className="flex items-center justify-between">
                <span>Reservation amount</span>
                <span className="font-display font-semibold text-[#103B47]">
                  {formatInrFromPaise(bookingToCancel.totalPrice)}
                </span>
              </div>
            </div>

            {cancelError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-[#B8593E]/40 bg-[#B8593E]/10 px-3 py-2 text-sm text-[#8B3A24]"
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
                className="rounded-lg border border-[#D9CFB8] bg-white px-4 py-2 text-sm font-medium text-[#103B47] hover:bg-[#F5EFE0] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
              >
                Keep Booking
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCancel()}
                disabled={isCancelling}
                className="rounded-lg bg-[#B8593E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#97462F] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8593E]"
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
