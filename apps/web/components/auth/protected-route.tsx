"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { getCurrentUser, type AuthUser } from "../../lib/auth-api";
import { ErrorState, Skeleton } from "../ui/primitives";

export function ProtectedRoute({
  children,
  requiredRole,
}: {
  children: ReactNode;
  requiredRole?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      setLoading(true);

      try {
        const currentUser = await getCurrentUser();

        if (cancelled) return;

        setUser(currentUser);
        setForbidden(
          Boolean(requiredRole && !currentUser.roles.includes(requiredRole)),
        );
      } catch {
        if (cancelled) return;

        setUser(null);
        setForbidden(false);

        const next = encodeURIComponent(pathname || "/");
        router.replace(`/login?next=${next}`);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void restoreSession();

    return () => {
      cancelled = true;
    };
  }, [pathname, requiredRole, router]);

  if (loading) {
    return (
      <div className="mx-auto grid max-w-3xl gap-4 py-10" role="status" aria-label="Restoring session">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (forbidden) {
    return (
      <ErrorState
        title="Access restricted"
        description="Your account does not have the required role to open this page."
      />
    );
  }

  return <>{children}</>;
}