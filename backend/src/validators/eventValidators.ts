import { z } from 'zod';

export const EVENT_CATEGORIES = ['concert', 'conference', 'sports', 'theatre'] as const;

const isoDatetimeSchema = z
  .string()
  .datetime({ offset: true, message: 'Must be a valid ISO datetime' })
  .or(
    z.string().refine((val) => {
      if (!val.includes('T')) return false;
      const parsed = new Date(val);
      return !Number.isNaN(parsed.getTime());
    }, 'Must be a valid ISO datetime')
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

const optionalTrimmedString = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z.string().trim().min(1).optional()
);

const optionalQueryDate = z.preprocess(
  (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
  z
    .string()
    .refine((val) => !Number.isNaN(Date.parse(val)), 'Must be a valid ISO date/time')
    .transform((val) => new Date(val))
    .optional()
);

const optionalNonNegativeInt = z.preprocess(
  (val) => {
    if (val === undefined || val === null || val === '') return undefined;
    if (typeof val === 'string') {
      const parsed = Number(val);
      return Number.isNaN(parsed) ? val : parsed;
    }
    return val;
  },
  z
    .number({ invalid_type_error: 'Price filter must be an integer in paise' })
    .int('Price filter must be a whole number in paise')
    .min(0, 'Price filter cannot be negative')
    .optional()
);

export const searchEventsQuerySchema = z
  .object({
    q: optionalTrimmedString,
    venue: optionalTrimmedString,
    category: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
      z
        .enum(EVENT_CATEGORIES, {
          errorMap: () => ({
            message: 'Category must be one of: concert, conference, sports, theatre',
          }),
        })
        .optional()
    ),
    from: optionalQueryDate,
    to: optionalQueryDate,
    minPrice: optionalNonNegativeInt,
    maxPrice: optionalNonNegativeInt,
  })
  .refine(
    (data) => !(data.from && data.to && data.from.getTime() > data.to.getTime()),
    {
      message: '"from" date must not be later than "to" date',
    }
  )
  .refine(
    (data) =>
      !(
        data.minPrice !== undefined &&
        data.maxPrice !== undefined &&
        data.minPrice > data.maxPrice
      ),
    {
      message: 'minPrice must not exceed maxPrice',
    }
  );
