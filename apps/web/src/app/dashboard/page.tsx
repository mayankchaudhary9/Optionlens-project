"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { SessionCheckLoader } from "@/components/AuthShell";
import { OptionLensLogo } from "@/components/OptionLensLogo";
import { useRequireAuth } from "@/hooks/useSession";
import { authApi } from "@/services/api";

export default function DashboardPage() {
  const router = useRouter();
  const { user, loading } = useRequireAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  if (loading || !user) {
    return <SessionCheckLoader label="Verifying your session..." />;
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await authApi.logout();
    } finally {
      router.replace("/login");
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800/80 bg-slate-900/60 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <OptionLensLogo href="/dashboard" />
          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-slate-100">{user.name}</p>
              <p className="text-xs text-slate-400">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-6 py-10">
        <section className="rounded-2xl border border-slate-800/90 bg-slate-900/70 p-6 sm:p-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            Authenticated Session
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Welcome, {user.name}
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Signed in as <span className="font-mono text-slate-200">{user.email}</span>
          </p>
        </section>

        <section className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-10 text-center">
          <p className="text-base font-medium text-slate-200">
            Your options strategy workspace is coming soon.
          </p>
          <p className="mt-2 text-sm text-slate-500">
            Authentication and session protection are active. Strategy builder
            and analytics modules will appear here next.
          </p>
        </section>
      </main>
    </div>
  );
}
