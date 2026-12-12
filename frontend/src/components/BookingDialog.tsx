import { EventItem } from '../types/api';

export interface BookingDialogProps {
  event: EventItem | null;
  onClose: () => void;
  onBooked: () => Promise<void> | void;
  onRefreshEvents?: () => Promise<void> | void;
}

export function BookingDialog(_props: BookingDialogProps) {
  return null;
}
