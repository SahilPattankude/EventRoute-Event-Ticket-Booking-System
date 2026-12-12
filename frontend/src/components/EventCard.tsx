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
    <li className="flex flex-col justify-between rounded-2xl border border-[#E8DFC8] bg-white p-5 shadow-[0_1px_2px_rgba(16,59,71,0.05),0_8px_24px_rgba(16,59,71,0.06)] transition-shadow hover:shadow-[0_4px_12px_rgba(16,59,71,0.1),0_16px_32px_rgba(16,59,71,0.08)]">
      <div>
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${meta.badgeClass}`}
          >
            {meta.label}
          </span>
          <span className="rounded bg-[#F2ECD9] px-2 py-0.5 font-mono text-xs font-medium text-[#103B47]">
            {event.code}
          </span>
        </div>

        <h2 className="mb-2 font-display text-lg font-semibold text-[#103B47]">
          {event.name}
        </h2>

        <dl className="space-y-1.5 text-sm text-[#3A3A3A]">
          <div className="flex items-center gap-2">
            <dt className="sr-only">Venue</dt>
            <MapPin className="h-4 w-4 shrink-0 text-[#7BAAB8]" aria-hidden="true" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Date</dt>
            <Calendar className="h-4 w-4 shrink-0 text-[#7BAAB8]" aria-hidden="true" />
            <dd>{date}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="sr-only">Time</dt>
            <Clock className="h-4 w-4 shrink-0 text-[#7BAAB8]" aria-hidden="true" />
            <dd>{time}</dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-end justify-between gap-3 border-t border-[#E8DFC8] pt-4">
        <div>
          <p className="font-display text-lg font-semibold text-[#103B47]">
            {formatInrFromPaise(event.ticketPrice)}
          </p>
          <p
            className={`text-xs font-medium ${
              isSoldOut ? 'text-[#B8593E]' : 'text-[#1D5A6C]'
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
            className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#1D5A6C] px-4 py-2 text-sm font-semibold text-[#FDFCF7] hover:bg-[#103B47] disabled:cursor-not-allowed disabled:bg-[#E8DFC8] disabled:text-[#6B6B6B] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D5A6C]"
          >
            <Ticket className="h-4 w-4" aria-hidden="true" />
            Book
          </button>
          {disabledReason && (
            <span className="text-xs font-medium text-[#B8593E]">{disabledReason}</span>
          )}
        </div>
      </div>
    </li>
  );
}
