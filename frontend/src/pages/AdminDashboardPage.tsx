import { FormEvent, useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { ApiRequestError, EventMutationPayload } from '../services/apiClient';
import { EventCategory, EventItem } from '../types/api';
import { CATEGORY_META } from '../utils/categories';
import {
  formatEventDateTime,
  formatInrFromPaise,
  paiseToRupeesInput,
  rupeesToPaise,
} from '../utils/currency';

const CATEGORY_OPTIONS: EventCategory[] = ['concert', 'conference', 'sports', 'theatre'];

function toDateTimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

interface FormFieldErrors {
  code?: string;
  name?: string;
  venue?: string;
  startsAt?: string;
  price?: string;
  seats?: string;
}

export function AdminDashboardPage() {
  const { api } = useAuth();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<EventCategory>('concert');
  const [startsAt, setStartsAt] = useState('');
  const [priceRupees, setPriceRupees] = useState('');
  const [seatsInput, setSeatsInput] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});
  const [formApiError, setFormApiError] = useState<string | null>(null);
  const [isSubmittingForm, setIsSubmittingForm] = useState(false);

  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});
  const [seatErrors, setSeatErrors] = useState<Record<string, string>>({});
  const [addingSeatsId, setAddingSeatsId] = useState<string | null>(null);

  const [eventToDelete, setEventToDelete] = useState<EventItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);
  const deleteTitleId = useId();

  const loadEvents = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await api.listAdminEvents();
      setEvents(Array.isArray(data) ? data : []);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load events.');
    } finally {
      setIsLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (eventToDelete) {
      setDeleteError(null);
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [eventToDelete]);

  const resetForm = () => {
    setEditingEventId(null);
    setCode('');
    setName('');
    setVenue('');
    setCategory('concert');
    setStartsAt('');
    setPriceRupees('');
    setSeatsInput('');
    setFieldErrors({});
    setFormApiError(null);
  };

  const startEdit = (event: EventItem) => {
    setEditingEventId(event.id);
    setCode(event.code);
    setName(event.name);
    setVenue(event.venue);
    setCategory(event.category);
    setStartsAt(toDateTimeLocalValue(event.startsAt));
    setPriceRupees(paiseToRupeesInput(event.ticketPrice));
    setSeatsInput(String(event.seatsAvailable));
    setFieldErrors({});
    setFormApiError(null);
  };

  const validateEventForm = (): EventMutationPayload | null => {
    const errors: FormFieldErrors = {};

    const trimmedCode = code.trim();
    const trimmedName = name.trim();
    const trimmedVenue = venue.trim();

    if (!trimmedCode) errors.code = 'Event code is required.';
    if (!trimmedName) errors.name = 'Event name is required.';
    if (!trimmedVenue) errors.venue = 'Venue is required.';

    const parsedDate = startsAt ? new Date(startsAt) : null;
    if (!parsedDate || Number.isNaN(parsedDate.getTime())) {
      errors.startsAt = 'Valid start date and time are required.';
    }

    const paise = rupeesToPaise(priceRupees);
    if (paise === null || paise <= 0) {
      errors.price = 'Ticket price must be greater than ₹0.';
    }

    const trimmedSeats = seatsInput.trim();
    if (!/^\d+$/.test(trimmedSeats)) {
      errors.seats = 'Seats must be a non-negative whole number.';
    }

    setFieldErrors(errors);
    if (Object.keys(errors).length > 0 || !parsedDate || paise === null) {
      return null;
    }

    return {
      code: trimmedCode,
      name: trimmedName,
      venue: trimmedVenue,
      category,
      startsAt: parsedDate.toISOString(),
      ticketPrice: paise,
      seatsAvailable: Number(trimmedSeats),
    };
  };

  const handleEventSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmittingForm) return;
    setFormApiError(null);
    setFeedbackMessage(null);

    const payload = validateEventForm();
    if (!payload) return;

    setIsSubmittingForm(true);
    try {
      if (editingEventId) {
        const originalEvent = events.find((item) => item.id === editingEventId);
        const updatePayload: Partial<EventMutationPayload> = {
          code: payload.code,
          name: payload.name,
          venue: payload.venue,
          category: payload.category,
          startsAt: payload.startsAt,
          ticketPrice: payload.ticketPrice,
          ...(originalEvent && payload.seatsAvailable === originalEvent.seatsAvailable
            ? {}
            : { seatsAvailable: payload.seatsAvailable }),
        };
        await api.updateEvent(editingEventId, updatePayload);
        setFeedbackMessage(`Updated "${payload.name}" (${payload.code}).`);
      } else {
        await api.createEvent(payload);
        setFeedbackMessage(`Created "${payload.name}" (${payload.code}).`);
      }
      resetForm();
      await loadEvents();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setFormApiError(err.message);
      } else {
        setFormApiError('Unable to save event. Please try again.');
      }
    } finally {
      setIsSubmittingForm(false);
    }
  };

  const handleAddSeatsSubmit = async (e: FormEvent, event: EventItem) => {
    e.preventDefault();
    if (addingSeatsId) return;

    const raw = (seatInputs[event.id] ?? '').trim();
    if (!/^\d+$/.test(raw) || Number(raw) < 1) {
      setSeatErrors((prev) => ({
        ...prev,
        [event.id]: 'Enter at least 1 seat (whole number).',
      }));
      return;
    }

    setSeatErrors((prev) => {
      const next = { ...prev };
      delete next[event.id];
      return next;
    });
    setAddingSeatsId(event.id);
    try {
      const count = Number(raw);
      await api.addSeats(event.id, count);
      setSeatInputs((prev) => ({ ...prev, [event.id]: '' }));
      setFeedbackMessage(`Added ${count} seat${count === 1 ? '' : 's'} to ${event.code}.`);
      await loadEvents();
    } catch (err) {
      const msg =
        err instanceof ApiRequestError ? err.message : 'Failed to add seats.';
      setSeatErrors((prev) => ({ ...prev, [event.id]: msg }));
    } finally {
      setAddingSeatsId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!eventToDelete || isDeleting) return;
    setDeleteError(null);
    setIsDeleting(true);
    try {
      const deletedName = eventToDelete.name;
      await api.deleteEvent(eventToDelete.id);
      if (editingEventId === eventToDelete.id) {
        resetForm();
      }
      setEventToDelete(null);
      setFeedbackMessage(`Deleted "${deletedName}".`);
      await loadEvents();
    } catch (err) {
      if (err instanceof ApiRequestError) {
        setDeleteError(err.message);
      } else {
        setDeleteError('Unable to delete event.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const nowMs = Date.now();

  return (
    <div className="min-h-screen bg-[#FDFCF7] text-[#1A1A1A]">
      <Navbar />

      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#D89A3E]">
              Operations Console
            </p>
            <h1 className="mt-1 font-display text-2xl font-medium tracking-tight text-[#103B47] sm:text-3xl">
              Admin Dashboard
            </h1>
            <p className="mt-1 font-serif-accent italic text-base text-[#3A3A3A]">
              Create, update, and manage event schedules, INR pricing, and seat inventory.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadEvents()}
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

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className="lg:col-span-5">
            <div className="rounded-2xl border border-[#E8DFC8] bg-white p-6 shadow-[0_1px_2px_rgba(16,59,71,0.04),0_8px_24px_rgba(16,59,71,0.06)]">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-lg font-medium text-[#103B47]">
                  {editingEventId ? 'Edit Event' : 'Create New Event'}
                </h2>
                {editingEventId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="rounded px-1.5 py-0.5 text-xs font-semibold text-[#1D5A6C] hover:text-[#103B47] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              {formApiError && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-[#B8593E]/40 bg-[#B8593E]/10 px-3.5 py-2.5 text-sm text-[#8B3A24]"
                >
                  {formApiError}
                </div>
              )}

              <form noValidate onSubmit={(e) => void handleEventSubmit(e)} className="space-y-4">
                <div>
                  <label htmlFor="admin-code" className="mb-1 block text-sm font-medium text-[#103B47]">
                    Event Code
                  </label>
                  <input
                    id="admin-code"
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.code)}
                    placeholder="e.g. MUM-CON-1"
                    className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 font-mono text-sm text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                  />
                  {fieldErrors.code && (
                    <p className="mt-1 text-xs text-[#B8593E]">{fieldErrors.code}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="admin-name" className="mb-1 block text-sm font-medium text-[#103B47]">
                    Event Name
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.name)}
                    placeholder="e.g. Mumbai Indie Fest"
                    className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-[#B8593E]">{fieldErrors.name}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="admin-venue" className="mb-1 block text-sm font-medium text-[#103B47]">
                      Venue
                    </label>
                    <input
                      id="admin-venue"
                      type="text"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.venue)}
                      placeholder="City arena"
                      className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                    />
                    {fieldErrors.venue && (
                      <p className="mt-1 text-xs text-[#B8593E]">{fieldErrors.venue}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="admin-category"
                      className="mb-1 block text-sm font-medium text-[#103B47]"
                    >
                      Category
                    </label>
                    <select
                      id="admin-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as EventCategory)}
                      className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                    >
                      {CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>
                          {CATEGORY_META[cat].label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="admin-starts-at"
                    className="mb-1 block text-sm font-medium text-[#103B47]"
                  >
                    Start Date & Time
                  </label>
                  <input
                    id="admin-starts-at"
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.startsAt)}
                    className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                  />
                  {fieldErrors.startsAt && (
                    <p className="mt-1 text-xs text-[#B8593E]">{fieldErrors.startsAt}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="admin-price"
                      className="mb-1 block text-sm font-medium text-[#103B47]"
                    >
                      Ticket Price (INR)
                    </label>
                    <input
                      id="admin-price"
                      type="text"
                      inputMode="decimal"
                      value={priceRupees}
                      onChange={(e) => setPriceRupees(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.price)}
                      placeholder="1200"
                      className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                    />
                    {fieldErrors.price && (
                      <p className="mt-1 text-xs text-[#B8593E]">{fieldErrors.price}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="admin-seats"
                      className="mb-1 block text-sm font-medium text-[#103B47]"
                    >
                      {editingEventId ? 'Seats Available' : 'Initial Seats'}
                    </label>
                    <input
                      id="admin-seats"
                      type="text"
                      inputMode="numeric"
                      value={seatsInput}
                      onChange={(e) => setSeatsInput(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.seats)}
                      placeholder="100"
                      className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                    />
                    {fieldErrors.seats && (
                      <p className="mt-1 text-xs text-[#B8593E]">{fieldErrors.seats}</p>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingForm}
                  className="inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-lg bg-[#1D5A6C] px-4 py-2.5 text-sm font-semibold text-[#FDFCF7] hover:bg-[#103B47] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                >
                  <Plus className="h-4 w-4 text-[#EBC783]" aria-hidden="true" />
                  {isSubmittingForm
                    ? 'Saving...'
                    : editingEventId
                    ? 'Save Changes'
                    : 'Create Event'}
                </button>
              </form>
            </div>
          </section>

          <section className="lg:col-span-7" aria-label="Managed events">
            {loadError && (
              <div
                role="alert"
                className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B8593E]/40 bg-[#B8593E]/10 px-4 py-3 text-sm text-[#8B3A24]"
              >
                <span className="inline-flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {loadError}
                </span>
                <button
                  type="button"
                  onClick={() => void loadEvents()}
                  className="rounded-lg bg-[#B8593E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#97462F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8593E]"
                >
                  Retry
                </button>
              </div>
            )}

            {isLoading ? (
              <div className="space-y-4" aria-busy="true">
                {Array.from({ length: 3 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-36 animate-pulse rounded-2xl border border-[#E8DFC8] bg-white p-5"
                  >
                    <div className="h-5 w-48 rounded bg-[#F2ECD9]" />
                    <div className="mt-3 h-4 w-64 rounded bg-[#F5EFE0]" />
                  </div>
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#D9CFB8] bg-white p-10 text-center">
                <h2 className="font-display text-base font-medium text-[#103B47]">No events configured</h2>
                <p className="mt-1 text-sm text-[#3A3A3A]">
                  Use the form to publish your first event.
                </p>
              </div>
            ) : (
              <ul className="space-y-4">
                {events.map((event) => {
                  const categoryMeta = CATEGORY_META[event.category];
                  const dateMeta = formatEventDateTime(event.startsAt);
                  const isPast = new Date(event.startsAt).getTime() <= nowMs;
                  const addError = seatErrors[event.id];

                  return (
                    <li
                      key={event.id}
                      className="rounded-2xl border border-[#E8DFC8] bg-white p-5 shadow-[0_1px_2px_rgba(16,59,71,0.04),0_8px_20px_rgba(16,59,71,0.05)]"
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${categoryMeta.badgeClass}`}
                            >
                              {categoryMeta.label}
                            </span>
                            <span className="rounded bg-[#F2ECD9] px-2 py-0.5 font-mono text-xs text-[#103B47]">{event.code}</span>
                            {isPast && (
                              <span className="rounded-full border border-[#D9CFB8] bg-[#F5EFE0] px-2 py-0.5 text-xs font-medium text-[#3A3A3A]">
                                Started / Past
                              </span>
                            )}
                          </div>

                          <h3 className="font-display text-lg font-semibold text-[#103B47]">{event.name}</h3>

                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#3A3A3A]">
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="h-4 w-4 text-[#7BAAB8]" aria-hidden="true" />
                              {event.venue}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="h-4 w-4 text-[#7BAAB8]" aria-hidden="true" />
                              {dateMeta.full}
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0 sm:text-right">
                          <p className="font-display text-lg font-semibold text-[#103B47]">
                            {formatInrFromPaise(event.ticketPrice)}
                          </p>
                          <p className="text-sm font-medium text-[#1D5A6C]">
                            {event.seatsAvailable} seats available
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E8DFC8] pt-4">
                        <form
                          noValidate
                          onSubmit={(e) => void handleAddSeatsSubmit(e, event)}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <label htmlFor={`add-seats-${event.id}`} className="sr-only">
                            Seats to add for {event.code}
                          </label>
                          <input
                            id={`add-seats-${event.id}`}
                            type="text"
                            inputMode="numeric"
                            placeholder="Add seats"
                            value={seatInputs[event.id] ?? ''}
                            onChange={(e) =>
                              setSeatInputs((prev) => ({
                                ...prev,
                                [event.id]: e.target.value,
                              }))
                            }
                            className="w-28 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-1.5 text-sm text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                          />
                          <button
                            type="submit"
                            disabled={addingSeatsId === event.id}
                            className="rounded-lg border border-[#D9CFB8] bg-white px-3 py-1.5 text-sm font-medium text-[#103B47] hover:bg-[#F5EFE0] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                          >
                            Add Seats
                          </button>
                          {addError && (
                            <span role="alert" className="text-xs text-[#B8593E]">
                              {addError}
                            </span>
                          )}
                        </form>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(event)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D9CFB8] bg-white px-3 py-1.5 text-sm font-medium text-[#103B47] hover:bg-[#F5EFE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setEventToDelete(event)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#B8593E]/50 bg-white px-3 py-1.5 text-sm font-medium text-[#B8593E] hover:bg-[#B8593E]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8593E]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </main>

      <dialog
        ref={deleteDialogRef}
        aria-labelledby={deleteTitleId}
        onCancel={(e) => {
          e.preventDefault();
          if (!isDeleting) setEventToDelete(null);
        }}
        className="m-auto w-full max-w-md rounded-2xl border border-[#D9CFB8] bg-[#FDFCF7] p-0 text-[#1A1A1A] shadow-[0_20px_50px_rgba(16,59,71,0.22)]"
      >
        {eventToDelete && (
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 id={deleteTitleId} className="font-display text-lg font-semibold text-[#103B47]">
                  Delete Event
                </h1>
                <p className="mt-1 text-sm text-[#3A3A3A]">
                  Permanently delete{' '}
                  <span className="font-semibold text-[#103B47]">{eventToDelete.name}</span> (
                  {eventToDelete.code})? Events with existing bookings cannot be deleted.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isDeleting && setEventToDelete(null)}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-[#6B6B6B] hover:bg-[#F2ECD9] hover:text-[#103B47] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {deleteError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-[#B8593E]/40 bg-[#B8593E]/10 px-3 py-2 text-sm text-[#8B3A24]"
              >
                {deleteError}
              </div>
            )}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                autoFocus
                onClick={() => !isDeleting && setEventToDelete(null)}
                disabled={isDeleting}
                className="rounded-lg border border-[#D9CFB8] bg-white px-4 py-2 text-sm font-medium text-[#103B47] hover:bg-[#F5EFE0] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="rounded-lg bg-[#B8593E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#97462F] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8593E]"
              >
                {isDeleting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        )}
      </dialog>
    </div>
  );
}
