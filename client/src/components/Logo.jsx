// Original logo: an eye that "blinks open" in our own colours. Pure SVG + text.
export default function Logo({ className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 font-extrabold tracking-tight ${className}`}>
      <svg viewBox="0 0 64 64" className="h-8 w-8" role="img" aria-label="BlinkOpen logo">
        <rect width="64" height="64" rx="16" fill="#147b7d" />
        <path d="M10 32c7-11 16-16 22-16s15 5 22 16c-7 11-16 16-22 16S17 43 10 32z" fill="#fff" />
        <circle cx="32" cy="32" r="9" fill="#f4623a" />
        <circle cx="35" cy="29" r="3" fill="#fff" />
      </svg>
      <span className="text-xl text-brand-700">
        Blink<span className="text-accent-500">Open</span>
      </span>
    </span>
  );
}
