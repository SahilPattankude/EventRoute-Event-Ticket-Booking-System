import { Calendar, Clock, MapPin, Ticket } from 'lucide-react';
import { EventItem } from '../types/api';
import { CATEGORY_META } from '../utils/categories';
import { formatEventDateTime, formatInrFromPaise } from '../utils/currency';

export interface EventCardProps {
  event: EventItem;
  now?: Date;
  onBook: (event: EventItem) => void;
}

export function EventCard({ event, now = new Date(), onBook }: EventCardProps) {
  const meta = CATEGORY_META[event.category];
  const { date, time } = formatEventDateTime(event.startsAt);
  const hasStarted = new Date(event.startsAt).getTime() <= now.getTime();
  const isSoldOut = event.seatsAvailable <= 0;
  const isDisabled = hasStarted || isSoldOut;

  let disabledReason: string | null = null;
  if (hasStarted) {
    disabledReason = 'Event started';
  } else if (isSoldOut) {
    disabledReason = 'Sold out';
  }

  return (
    <li className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
          >
            {meta.label}
          </span>
          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
            {event.code}
          </span>
        </div>

        <h2 className="text-lg font-semibold text-slate-900 mb-2">{event.name}</h2>

        <dl className="space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <dt className="sr-only">Venue</dt>
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Date</dt>
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <dd>{date}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Time</dt>
            <Clock className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
            <dd>{time}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 pt-4 border-t border-slate-100 flex items-end justify-between gap-3">
        <div>
          <p className="text-lg font-bold text-slate-900">
            {formatInrFromPaise(event.ticketPrice)}
          </p>
          <p
            className={`text-xs font-medium ${
              isSoldOut ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {isSoldOut ? '0 seats left' : `${event.seatsAvailable} seats left`}
          </p>
        </div>

        <div className="flex flex-col items-end gap-1">
          <button
            type="button"
            disabled={isDisabled}
            onClick={() => onBook(event)}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            Book
          </button>
          {disabledReason && (
            <span className="text-xs font-medium text-rose-700">{disabledReason}</span>
          )}
        </div>
      </div>
    </li>
  );
}
