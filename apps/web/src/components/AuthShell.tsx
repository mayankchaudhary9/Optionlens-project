import type { ReactNode } from "react";
import { OptionLensLogo } from "@/components/OptionLensLogo";

interface AuthShellProps {
  heading: string;
  subheading: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthShell({
  heading,
  subheading,
  children,
  footer,
}: AuthShellProps) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/2 h-96 w-96 -translate-x-1/2 rounded-full bg-emerald-500/10 blur-3xl" />
      </div>

      <div className="relative w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center">
          <OptionLensLogo />
          <h1 className="mt-6 text-2xl font-semibold tracking-tight text-white">
            {heading}
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">{subheading}</p>
        </div>

        <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-6 shadow-2xl shadow-black/40 backdrop-blur sm:p-8">
          {children}
        </div>

        <div className="text-center text-sm text-slate-400">{footer}</div>
      </div>
    </div>
  );
}

export function SessionCheckLoader({ label = "Checking session..." }: { label?: string }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-950 text-slate-300">
      <span className="h-7 w-7 animate-spin rounded-full border-2 border-slate-700 border-t-emerald-400" />
      <p className="text-sm">{label}</p>
    </div>
  );
}
