import React from 'react';

export function HandArrow({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 92 48"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M4 38C22 14 54 10 82 22M82 22L69 10M82 22L68 33"
        stroke="currentColor"
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function HandUnderline({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 260 22"
      fill="none"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M3 15C58 6 124 4 196 10C221 12 242 11 257 8"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StarburstSeal({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`kb-starburst flex items-center justify-center text-center font-display font-black leading-none select-none ${className}`}
    >
      {children}
    </div>
  );
}

export function JaggedDivider({ colorClass = 'text-ink' }: { colorClass?: string }) {
  return (
    <div className={`w-full overflow-hidden leading-none ${colorClass}`} aria-hidden="true">
      <svg viewBox="0 0 1200 28" preserveAspectRatio="none" className="w-full h-5 block">
        <path
          d="M0 14 L30 2 L60 24 L90 4 L120 22 L150 3 L180 25 L210 5 L240 21 L270 2 L300 24 L330 4 L360 22 L390 3 L420 25 L450 5 L480 22 L510 2 L540 24 L570 4 L600 21 L630 3 L660 24 L690 5 L720 22 L750 2 L780 24 L810 4 L840 22 L870 3 L900 25 L930 5 L960 21 L990 2 L1020 24 L1050 4 L1080 22 L1110 3 L1140 24 L1170 6 L1200 18"
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
