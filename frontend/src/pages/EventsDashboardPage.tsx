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
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const selectedEvent = events.find((item) => item.id === selectedEventId) ?? null;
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
    <div className="min-h-screen bg-[#FDFCF7] text-[#1A1A1A]">
      <Navbar />

      <main id="main-content" className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#D89A3E]">
            Live Curated Schedule
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-medium tracking-tight text-[#103B47]">
            Upcoming Events
          </h1>
          <p className="mt-1 font-serif-accent italic text-base text-[#3A3A3A]">
            Browse live concerts, conferences, sports fixtures, and theatre shows.
          </p>
        </div>

        <section
          role="search"
          aria-label="Filter upcoming events"
          className="mb-8 rounded-2xl border border-[#E8DFC8] bg-white p-4 sm:p-6 shadow-[0_1px_2px_rgba(16,59,71,0.04),0_8px_24px_rgba(16,59,71,0.06)]"
        >
          <form onSubmit={handleSearch} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="filter-q"
                  className="mb-1 block text-sm font-medium text-[#103B47]"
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
                  className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-venue"
                  className="mb-1 block text-sm font-medium text-[#103B47]"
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
                  className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-category"
                  className="mb-1 block text-sm font-medium text-[#103B47]"
                >
                  Category
                </label>
                <select
                  id="filter-category"
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as EventCategory | '')}
                  className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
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
                    className="mb-1 block text-sm font-medium text-[#103B47]"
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
                    className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="filter-max-price"
                    className="mb-1 block text-sm font-medium text-[#103B47]"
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
                    className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] placeholder:text-[#6B6B6B] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="filter-from"
                  className="mb-1 block text-sm font-medium text-[#103B47]"
                >
                  From date
                </label>
                <input
                  id="filter-from"
                  name="from"
                  type="datetime-local"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                />
              </div>

              <div>
                <label
                  htmlFor="filter-to"
                  className="mb-1 block text-sm font-medium text-[#103B47]"
                >
                  To date
                </label>
                <input
                  id="filter-to"
                  name="to"
                  type="datetime-local"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="w-full min-h-11 rounded-lg border border-[#D9CFB8] bg-[#FDFCF7] px-3 py-2 text-sm text-[#1A1A1A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                />
              </div>

              <div className="flex flex-wrap gap-2 lg:col-span-2 lg:justify-end">
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-[#D9CFB8] bg-white px-4 py-2 text-sm font-medium text-[#103B47] hover:bg-[#F5EFE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                >
                  <FilterX className="h-4 w-4" aria-hidden="true" />
                  Clear filters
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1D5A6C] px-5 py-2 text-sm font-semibold text-[#FDFCF7] hover:bg-[#103B47] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
                >
                  <Search className="h-4 w-4 text-[#EBC783]" aria-hidden="true" />
                  Apply filters
                </button>
              </div>
            </div>

            {filterError && (
              <p role="alert" className="text-sm font-medium text-[#B8593E]">
                {filterError}
              </p>
            )}
          </form>
        </section>

        {error && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#B8593E]/40 bg-[#B8593E]/10 px-4 py-3 text-sm text-[#8B3A24]"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={loadUpcoming}
              className="rounded-lg bg-[#B8593E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#97462F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B8593E]"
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
                className="h-56 animate-pulse rounded-2xl border border-[#E8DFC8] bg-white p-5"
              >
                <div className="mb-4 h-5 w-24 rounded bg-[#F2ECD9]" />
                <div className="mb-3 h-6 w-3/4 rounded bg-[#F2ECD9]" />
                <div className="mb-2 h-4 w-1/2 rounded bg-[#F5EFE0]" />
                <div className="h-4 w-1/3 rounded bg-[#F5EFE0]" />
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D9CFB8] bg-white p-12 text-center">
            <h2 className="font-display text-lg font-medium text-[#103B47]">
              No upcoming events match your criteria
            </h2>
            <p className="mt-1 text-sm text-[#3A3A3A]">
              Try adjusting your search query, dates, or rupee price range.
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-[#D9CFB8] bg-white px-4 py-2 text-sm font-medium text-[#103B47] hover:bg-[#F5EFE0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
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
                  setSelectedEventId(selected.id);
                  onSelectEventToBook?.(selected);
                }}
              />
            ))}
          </ul>
        )}
      </main>

      <BookingDialog
        event={selectedEvent}
        onClose={() => setSelectedEventId(null)}
        onBooked={loadUpcoming}
        onRefreshEvents={loadUpcoming}
      />
    </div>
  );
}
