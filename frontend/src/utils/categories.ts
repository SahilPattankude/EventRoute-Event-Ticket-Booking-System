import { EventCategory } from '../types/api';

export const CATEGORY_META: Record<
  EventCategory,
  { label: string; badgeClass: string }
> = {
  concert: {
    label: 'Concert',
    badgeClass: 'bg-violet-100 text-violet-800 border-violet-200',
  },
  conference: {
    label: 'Conference',
    badgeClass: 'bg-sky-100 text-sky-800 border-sky-200',
  },
  sports: {
    label: 'Sports',
    badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  },
  theatre: {
    label: 'Theatre',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
  },
};
