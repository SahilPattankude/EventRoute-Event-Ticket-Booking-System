/**
 * Custom Peacock Teal & Saffron Gold SVG emblem and Fraunces wordmark for EventRoute.
 */
export function BrandMark({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const iconBox =
    size === 'lg'
      ? 'h-11 w-11'
      : size === 'sm'
      ? 'h-8 w-8'
      : 'h-9 w-9';

  const textSize =
    size === 'lg'
      ? 'text-2xl'
      : size === 'sm'
      ? 'text-lg'
      : 'text-xl';

  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`flex ${iconBox} shrink-0 items-center justify-center rounded-lg bg-[#103B47] shadow-xs ring-1 ring-[#D89A3E]/30`}
      >
        <svg
          viewBox="0 0 32 32"
          fill="none"
          aria-hidden="true"
          className="h-5 w-5"
        >
          {/* Stylized ticket frame in Peacock Light / Ivory */}
          <path
            d="M5 9.5C5 8.12 6.12 7 7.5 7H24.5C25.88 7 27 8.12 27 9.5V12.75C25.62 12.75 24.5 13.87 24.5 15.25C24.5 16.63 25.62 17.75 27 17.75V22.5C27 23.88 25.88 25 24.5 25H7.5C6.12 25 5 23.88 5 22.5V17.75C6.38 17.75 7.5 16.63 7.5 15.25C7.5 13.87 6.38 12.75 5 12.75V9.5Z"
            stroke="#F5EFE0"
            strokeWidth="1.75"
          />
          {/* Compass-star north needle accent in Saffron Gold (#D89A3E) */}
          <path
            d="M16 10.25L17.65 14.35L21.75 16L17.65 17.65L16 21.75L14.35 17.65L10.25 16L14.35 14.35L16 10.25Z"
            fill="#D89A3E"
          />
        </svg>
      </span>
      <span
        className={`font-display ${textSize} font-medium tracking-tight text-[#103B47]`}
      >
        Event<em className="italic font-semibold text-[#D89A3E]">Route</em>
      </span>
    </span>
  );
}
