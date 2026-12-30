export function AkiraMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id="akira-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#3b82f6" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="18" fill="#12121c" stroke="rgba(255,255,255,0.1)" />
      <path
        d="M32 12 L48 50 H40.5 L37.2 42 H26.8 L23.5 50 H16 Z M32 25 L29 35 H35 Z"
        fill="url(#akira-g)"
        fillRule="evenodd"
      />
    </svg>
  );
}

export function AkiraWordmark({ size = 32 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <AkiraMark size={size} />
      <span className="accent-text text-lg font-semibold tracking-[0.32em]">AKIRA</span>
    </span>
  );
}
