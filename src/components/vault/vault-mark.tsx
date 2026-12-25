/** Minimal Black Notes geometric mark — black ground, white block. */
export function VaultMark({ className = "h-[22px] w-[22px]" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      aria-hidden="true"
    >
      <rect width="32" height="32" fill="#000000" />
      <rect x="6" y="7" width="12" height="19" fill="#fafafa" />
    </svg>
  );
}
