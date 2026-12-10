"use client";

import { SessionCheckLoader } from "@/components/AuthShell";
import { DashboardShell } from "@/components/dashboard/DashboardShell";
import { OptionChainUploadPanel } from "@/components/option-chain/OptionChainUploadPanel";
import { useRequireAuth } from "@/hooks/useSession";

export default function OptionChainUploadPage() {
  const { user, loading } = useRequireAuth();

  if (loading || !user) {
    return <SessionCheckLoader label="Verifying your session..." />;
  }

  return (
    <DashboardShell user={user}>
      <OptionChainUploadPanel />
    </DashboardShell>
  );
}
