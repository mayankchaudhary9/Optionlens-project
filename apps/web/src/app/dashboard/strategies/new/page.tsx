"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { SessionCheckLoader } from "@/components/AuthShell";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { StrategyBuilderForm } from "@/components/strategy/StrategyBuilderForm";
import { useRequireAuth } from "@/hooks/useSession";

function NewStrategyContent() {
  const searchParams = useSearchParams();
  const snapshotId = searchParams.get("snapshotId") ?? undefined;
  const strategyId = searchParams.get("strategyId") ?? undefined;
  const { user, loading } = useRequireAuth();

  if (loading || !user) {
    return <SessionCheckLoader label="Verifying your session..." />;
  }

  return (
    <DashboardShell user={user}>
      <StrategyBuilderForm
        initialSnapshotId={snapshotId}
        editingStrategyId={strategyId}
      />
    </DashboardShell>
  );
}

export default function NewStrategyPage() {
  return (
    <Suspense fallback={<SessionCheckLoader label="Loading Strategy Builder..." />}>
      <NewStrategyContent />
    </Suspense>
  );
}
