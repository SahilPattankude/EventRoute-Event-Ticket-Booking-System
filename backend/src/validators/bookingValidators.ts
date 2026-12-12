import { z } from 'zod';

export const ticketsCountSchema = z
  .number({ invalid_type_error: 'Tickets must be a whole number of at least 1' })
  .int('Tickets must be a whole number of at least 1')
  .min(1, 'Tickets must be a whole number of at least 1');
