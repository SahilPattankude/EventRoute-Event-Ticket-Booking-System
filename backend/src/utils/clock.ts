import { Clock } from '../types/domain';

/**
 * Production clock returning the current system UTC timestamp.
 */
export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
