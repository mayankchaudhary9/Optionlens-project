"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/services/api";
import type { AuthUser } from "@/types/auth.types";

/**
 * Redirects unauthenticated visitors to /login after checking /api/auth/me.
 */
export function useRequireAuth() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    authApi
      .me()
      .then((res) => {
        if (!active) return;
        setUser(res.user);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        router.replace("/login");
      });

    return () => {
      active = false;
    };
  }, [router]);

  return { user, loading };
}

/**
 * Redirects already-authenticated visitors from /login or /signup to /dashboard.
 */
export function useRedirectIfAuthenticated() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    authApi
      .me()
      .then(() => {
        if (!active) return;
        router.replace("/dashboard");
      })
      .catch(() => {
        if (!active) return;
        setChecking(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  return { checking };
}
