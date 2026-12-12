import { FormEvent, useCallback, useEffect, useState } from 'react';
import { FilterX, Search } from 'lucide-react';
import { BookingDialog } from '../components/BookingDialog';
import { EventCard } from '../components/EventCard';
import { Navbar } from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { ApiRequestError } from '../services/apiClient';
import { EventCategory, EventItem, EventSearchParams } from '../types/api';
import { rupeesToPaise } from '../utils/currency';

export interface EventsDashboardPageProps {
  onSelectEventToBook?: (event: EventItem) => void;
}

export function EventsDashboardPage({
  onSelectEventToBook,
}: EventsDashboardPageProps = {}) {
  const { api } = useAuth();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterError, setFilterError] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [venue, setVenue] = useState('');
  const [category, setCategory] = useState<EventCategory | ''>('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [minRupees, setMinRupees] = useState('');
  const [maxRupees, setMaxRupees] = useState('');

  const loadUpcoming = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await api.listUpcomingEvents();
      setEvents(data);
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : 'Failed to load upcoming events.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [api]);

  useEffect(() => {
    void loadUpcoming();
  }, [loadUpcoming]);

  const handleSearch = async (e: FormEvent) => {
    e.preventDefault();
    setFilterError(null);

    let minPrice: number | undefined;
    if (minRupees.trim()) {
      const parsed = rupeesToPaise(minRupees);
      if (parsed === null) {
        setFilterError('Min price must be a valid non-negative INR amount.');
        return;
      }
      minPrice = parsed;
    }

    let maxPrice: number | undefined;
    if (maxRupees.trim()) {
      const parsed = rupeesToPaise(maxRupees);
      if (parsed === null) {
        setFilterError('Max price must be a valid non-negative INR amount.');
        return;
      }
      maxPrice = parsed;
    }

    if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
      setFilterError('Min price cannot exceed max price.');
      return;
    }

    const fromIso = from ? new Date(from).toISOString() : undefined;
    const toIso = to ? new Date(to).toISOString() : undefined;
    if (fromIso && toIso && new Date(fromIso).getTime() > new Date(toIso).getTime()) {
      setFilterError('"From" date cannot be later than "To" date.');
      return;
    }

    const params: EventSearchParams = {
      q: q.trim() || undefined,
      venue: venue.trim() || undefined,
      category: category || undefined,
      from: fromIso,
      to: toIso,
      minPrice,
      maxPrice,
    };

    const hasFilters = Object.values(params).some((v) => v !== undefined);
    if (!hasFilters) {
      await loadUpcoming();
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const filtered = await api.searchEvents(params);
      setEvents(filtered);
    } catch (err) {
      setError(
        err instanceof ApiRequestError ? err.message : 'Failed to search events.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleClearFilters = async () => {
    setQ('');
    setVenue('');
    setCategory('');
    setFrom('');
    setTo('');
    setMinRupees('');
    setMaxRupees('');
    setFilterError(null);
    await loadUpcoming();
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
            Upcoming Events
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Browse live concerts, conferences, sports fixtures, and theatre shows.
          </p>
        </div>

        <section
          role="search"
          aria-label="Filter upcoming events"
          className="mb-8 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs"
        >
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="filter-q"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Search events
                </label>
                <input
                  id="filter-q"
                  name="q"
                  type="search"
                  spellCheck={false}
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Event name..."
                  className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-venue"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Venue
                </label>
                <input
                  id="filter-venue"
                  name="venue"
                  type="text"
                  value={venue}
                  onChange={(e) => setVenue(e.target.value)}
                  placeholder="City or venue..."
                  className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-category"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  Category
                </label>
                <select
                  id="filter-category"
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EventCategory | '')}
                  className="w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  <option value="">All categories</option>
                  <option value="concert">Concert</option>
                  <option value="conference">Conference</option>
                  <option value="sports">Sports</option>
                  <option value="theatre">Theatre</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label
                    htmlFor="filter-min-price"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Min price (₹)
                  </label>
                  <input
                    id="filter-min-price"
                    name="minPrice"
                    type="text"
                    inputMode="decimal"
                    value={minRupees}
                    onChange={(e) => setMinRupees(e.target.value)}
                    placeholder="0"
                    className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  />
                </div>
                <div>
                  <label
                    htmlFor="filter-max-price"
                    className="block text-sm font-medium text-slate-700 mb-1"
                  >
                    Max price (₹)
                  </label>
                  <input
                    id="filter-max-price"
                    name="maxPrice"
                    type="text"
                    inputMode="decimal"
                    value={maxRupees}
                    onChange={(e) => setMaxRupees(e.target.value)}
                    placeholder="5000"
                    className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
              <div>
                <label
                  htmlFor="filter-from"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  From date
                </label>
                <input
                  id="filter-from"
                  name="from"
                  type="datetime-local"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-to"
                  className="block text-sm font-medium text-slate-700 mb-1"
                >
                  To date
                </label>
                <input
                  id="filter-to"
                  name="to"
                  type="datetime-local"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="w-full min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                />
              </div>

              <div className="flex flex-wrap gap-2 lg:col-span-2 lg:justify-end">
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  <FilterX className="h-4 w-4" aria-hidden="true" />
                  Clear filters
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  Apply filters
                </button>
              </div>
            </div>

            {filterError && (
              <p role="alert" className="text-sm font-medium text-rose-700">
                {filterError}
              </p>
            )}
          </form>
        </section>

        {error && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={loadUpcoming}
              className="rounded-lg bg-rose-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-800"
            >
              Retry
            </button>
          </div>
        )}

        {isLoading ? (
          <div
            aria-busy="true"
            aria-label="Loading events"
            className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
          >
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div className="h-5 w-24 rounded bg-slate-200 mb-4" />
                <div className="h-6 w-3/4 rounded bg-slate-200 mb-3" />
                <div className="h-4 w-1/2 rounded bg-slate-100 mb-2" />
                <div className="h-4 w-1/3 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <h2 className="text-base font-semibold text-slate-900">
              No upcoming events match your criteria
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Try adjusting your search query, dates, or rupee price range.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                onBook={(selected) => {
                  setSelectedEvent(selected);
                  onSelectEventToBook?.(selected);
                }}
              />
            ))}
          </ul>
        )}
      </main>

      <BookingDialog
        event={selectedEvent}
        onClose={() => setSelectedEvent(null)}
        onBooked={loadUpcoming}
        onRefreshEvents={loadUpcoming}
      />
    </div>
  );
}
