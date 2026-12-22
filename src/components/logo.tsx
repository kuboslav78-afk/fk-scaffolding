/** Monogram FK z lešenárskych rúrok. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="shrink-0">
      <rect width="64" height="64" fill="#ff5a1f" />
      <g stroke="#0d0d0c" strokeWidth="6" fill="none">
        <path d="M13 8V56M13 13H29M13 31H27M37 8V56" />
        <path d="M38 33L53 10M41 29L54 55" />
      </g>
      <g fill="#0d0d0c">
        <rect x="8" y="51" width="10" height="5" />
        <rect x="32" y="51" width="10" height="5" />
        <rect x="32" y="27" width="10" height="9" />
      </g>
    </svg>
  );
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <span className="flex items-center gap-3">
      <LogoMark size={size} />
      <span className="display text-xl text-ink-950">
        FK
        <br />
        Scaffolding
      </span>
    </span>
  );
}
