import Link from "next/link";

interface OptionLensLogoProps {
  href?: string;
}

export function OptionLensLogo({ href = "/" }: OptionLensLogoProps) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 text-slate-100 transition-opacity hover:opacity-90"
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/15 ring-1 ring-emerald-400/30">
        <svg
          className="h-5 w-5 text-emerald-400"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 17l6-6 4 4 8-8" />
          <path d="M17 7h4v4" />
        </svg>
      </span>
      <span className="text-lg font-semibold tracking-tight">
        Option<span className="text-emerald-400">Lens</span>
      </span>
    </Link>
  );
}
