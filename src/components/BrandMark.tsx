import React, { useId } from 'react';

/** Fresumey logo: a sheet with a folded corner and an "F" drawn as resume lines. */
export function BrandMark({ size = 32, className }: { size?: number; className?: string }) {
  const gid = useId().replace(/:/g, '');
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="1" stopColor="#2563eb" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${gid})`} />
      <path d="M19 12h19l9 9v31a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3V15a3 3 0 0 1 3-3z" fill="#fff" />
      <path d="M38 12v6a3 3 0 0 0 3 3h6z" fill="#bfdbfe" />
      <path
        d="M24 25h14M24 33h10M24 25v19"
        stroke="#1d4ed8"
        strokeWidth="4.5"
        strokeLinecap="round"
        fill="none"
      />
      <circle cx="38" cy="44" r="3" fill="#38bdf8" />
    </svg>
  );
}
