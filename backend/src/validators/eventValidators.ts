import { z } from 'zod';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

const isoDatetimeSchema = z
  .string()
  .datetime({ offset: true, message: 'startsAt must be a valid ISO datetime' })
  .or(
    z.string().refine((val) => {
      if (!val.includes('T')) return false;
      const parsed = new Date(val);
      return !Number.isNaN(parsed.getTime());
    }, 'startsAt must be a valid ISO datetime')
  )
  .transform((val) => new Date(val));

export const createEventSchema = z.object({
  code: z.string().trim().min(1, 'Event code is required'),
  name: z.string().trim().min(1, 'Event name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z.enum(EVENT_CATEGORIES, {
    errorMap: () => ({
      message: 'Category must be one of: concert, conference, sports, theatre',
    }),
  }),
  startsAt: isoDatetimeSchema,
  ticketPrice: z
    .number()
    .int('Ticket price must be a whole number in paise')
    .min(1, 'Ticket price must be greater than 0'),
  seatsAvailable: z
    .number()
    .int('Seats available must be a whole number')
    .min(0, 'Seats available cannot be negative'),
});

export const updateEventSchema = createEventSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
