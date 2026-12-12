import { z } from 'zod';

function createPositiveWholeIntSchema(fieldLabel: string) {
  const message = `${fieldLabel} must be a whole number of at least 1`;
  return z
    .number({ invalid_type_error: message })
    .int(message)
    .min(1, message);
}

export const ticketsCountSchema = createPositiveWholeIntSchema('Tickets');

export const seatsCountSchema = createPositiveWholeIntSchema('Seats');
