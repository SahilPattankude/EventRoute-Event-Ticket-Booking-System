const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats integer INR paise into localized Indian Rupee display string.
 */
export function formatInrFromPaise(paise: number): string {
  return inrFormatter.format(paise / 100);
}

/**
 * Converts a rupee input string (e.g. "499.50") to integer paise, or null if invalid.
 */
export function rupeesToPaise(rupeesInput: string): number | null {
  const trimmed = rupeesInput.trim();
  if (!trimmed || !/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return Math.round(parsed * 100);
}

/**
 * Converts integer paise to a clean rupee string suitable for form inputs.
 */
export function paiseToRupeesInput(paise: number): string {
  if (paise % 100 === 0) {
    return String(paise / 100);
  }
  return (paise / 100).toFixed(2);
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
