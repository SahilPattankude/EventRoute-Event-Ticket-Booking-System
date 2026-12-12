import { EventCategory } from '../types/api';

export const CATEGORY_META: Record<
  EventCategory,
  { label: string; badgeClass: string }
> = {
  concert: {
    label: 'Concert',
    badgeClass: 'bg-[#7C6BAE]/12 text-[#544482] border-[#7C6BAE]/30',
  },
  conference: {
    label: 'Conference',
    badgeClass: 'bg-[#1D5A6C]/10 text-[#103B47] border-[#1D5A6C]/25',
  },
  sports: {
    label: 'Sports',
    badgeClass: 'bg-[#A8CDBD]/35 text-[#103B47] border-[#6FA090]/45',
  },
  theatre: {
    label: 'Theatre',
    badgeClass: 'bg-[#EBC783]/35 text-[#6F4E14] border-[#D89A3E]/45',
  },
};
