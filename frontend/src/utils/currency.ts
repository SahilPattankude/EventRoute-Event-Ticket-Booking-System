/**
 * Formats integer INR paise into localized Indian Rupee display string.
 */
export function formatInrFromPaise(_paise: number): string {
  throw new Error('Not implemented');
}

/**
 * Converts a rupee input string (e.g. "499.50") to integer paise, or null if invalid.
 */
export function rupeesToPaise(_rupeesInput: string): number | null {
  throw new Error('Not implemented');
}

/**
 * Converts integer paise to a clean rupee string suitable for form inputs.
 */
export function paiseToRupeesInput(_paise: number): string {
  throw new Error('Not implemented');
}

/**
 * Formats an ISO timestamp into readable local date and time parts.
 */
export function formatEventDateTime(iso: string): {
  date: string;
  time: string;
  full: string;
} {
  const parsed = new Date(iso);
  const date = parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const time = parsed.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return { date, time, full: `${date} at ${time}` };
}
