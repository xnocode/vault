/** Minimal Black Notes geometric X mark. */
export function VaultMark({ className = "h-[22px] w-[22px]" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 128 128"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <rect width="128" height="128" rx="28" fill="#000000" />
      <rect x="2" y="2" width="124" height="124" rx="26" fill="none" stroke="#262626" strokeWidth="4" />
      <path d="M32 32 L96 96" stroke="#fafafa" strokeWidth="13" strokeLinecap="square" />
      <path d="M96 32 L32 96" stroke="#52525b" strokeWidth="13" strokeLinecap="square" />
    </svg>
  );
}
