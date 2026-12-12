import { EventItem } from '../types/api';

export interface EventCardProps {
  event: EventItem;
  now?: Date;
  onBook: (event: EventItem) => void;
}

export function EventCard(_props: EventCardProps) {
  return <li />;
}
