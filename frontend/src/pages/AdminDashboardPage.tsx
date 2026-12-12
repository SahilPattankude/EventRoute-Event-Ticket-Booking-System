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
        await api.updateEvent(editingEventId, payload);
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
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />

      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Admin Dashboard
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Create, update, and manage event schedules, INR pricing, and seat inventory.
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadEvents()}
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

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <section className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">
                  {editingEventId ? 'Edit Event' : 'Create New Event'}
                </h2>
                {editingEventId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
                  >
                    Cancel edit
                  </button>
                )}
              </div>

              {formApiError && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
                >
                  {formApiError}
                </div>
              )}

              <form noValidate onSubmit={(e) => void handleEventSubmit(e)} className="space-y-4">
                <div>
                  <label htmlFor="admin-code" className="mb-1 block text-sm font-medium text-slate-700">
                    Event Code
                  </label>
                  <input
                    id="admin-code"
                    type="text"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.code)}
                    placeholder="e.g. MUM-CON-1"
                    className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  />
                  {fieldErrors.code && (
                    <p className="mt-1 text-xs text-rose-700">{fieldErrors.code}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="admin-name" className="mb-1 block text-sm font-medium text-slate-700">
                    Event Name
                  </label>
                  <input
                    id="admin-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.name)}
                    placeholder="e.g. Mumbai Indie Fest"
                    className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs text-rose-700">{fieldErrors.name}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="admin-venue" className="mb-1 block text-sm font-medium text-slate-700">
                      Venue
                    </label>
                    <input
                      id="admin-venue"
                      type="text"
                      value={venue}
                      onChange={(e) => setVenue(e.target.value)}
                      aria-invalid={Boolean(fieldErrors.venue)}
                      placeholder="City arena"
                      className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    />
                    {fieldErrors.venue && (
                      <p className="mt-1 text-xs text-rose-700">{fieldErrors.venue}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="admin-category"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Category
                    </label>
                    <select
                      id="admin-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as EventCategory)}
                      className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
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
                    className="mb-1 block text-sm font-medium text-slate-700"
                  >
                    Start Date & Time
                  </label>
                  <input
                    id="admin-starts-at"
                    type="datetime-local"
                    value={startsAt}
                    onChange={(e) => setStartsAt(e.target.value)}
                    aria-invalid={Boolean(fieldErrors.startsAt)}
                    className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  />
                  {fieldErrors.startsAt && (
                    <p className="mt-1 text-xs text-rose-700">{fieldErrors.startsAt}</p>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="admin-price"
                      className="mb-1 block text-sm font-medium text-slate-700"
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
                      className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    />
                    {fieldErrors.price && (
                      <p className="mt-1 text-xs text-rose-700">{fieldErrors.price}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="admin-seats"
                      className="mb-1 block text-sm font-medium text-slate-700"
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
                      className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                    />
                    {fieldErrors.seats && (
                      <p className="mt-1 text-xs text-rose-700">{fieldErrors.seats}</p>
                    )}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmittingForm}
                  className="inline-flex w-full min-h-11 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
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
                className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
              >
                <span className="inline-flex items-center gap-2">
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {loadError}
                </span>
                <button
                  type="button"
                  onClick={() => void loadEvents()}
                  className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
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
                    className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="h-5 w-48 rounded bg-slate-200" />
                    <div className="mt-3 h-4 w-64 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            ) : events.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <h2 className="text-base font-semibold text-slate-900">No events configured</h2>
                <p className="mt-1 text-sm text-slate-600">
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
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${categoryMeta.badgeClass}`}
                            >
                              {categoryMeta.label}
                            </span>
                            <span className="font-mono text-xs text-slate-500">{event.code}</span>
                            {isPast && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                                Started / Past
                              </span>
                            )}
                          </div>

                          <h3 className="text-lg font-semibold text-slate-900">{event.name}</h3>

                          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600">
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                              {event.venue}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                              {dateMeta.full}
                            </span>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className="text-lg font-bold text-slate-900">
                            {formatInrFromPaise(event.ticketPrice)}
                          </p>
                          <p className="text-sm font-medium text-slate-600">
                            {event.seatsAvailable} seats available
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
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
                            className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                          />
                          <button
                            type="submit"
                            disabled={addingSeatsId === event.id}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                          >
                            Add Seats
                          </button>
                          {addError && (
                            <span role="alert" className="text-xs text-rose-700">
                              {addError}
                            </span>
                          )}
                        </form>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => startEdit(event)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setEventToDelete(event)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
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
        className="m-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-950/60"
      >
        {eventToDelete && (
          <div className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 id={deleteTitleId} className="text-lg font-bold text-slate-900">
                  Delete Event
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Permanently delete{' '}
                  <span className="font-semibold text-slate-900">{eventToDelete.name}</span> (
                  {eventToDelete.code})? Events with existing bookings cannot be deleted.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isDeleting && setEventToDelete(null)}
                aria-label="Close dialog"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {deleteError && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800"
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
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={isDeleting}
                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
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
