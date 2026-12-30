import React from "react";
import { Navigate } from "react-router-dom";
import type { UserAuthDetails } from "@/lib/auth/client";

interface ConfirmGuardProps {
  auth: UserAuthDetails | null | undefined;
  to: string;
  children: React.ReactNode;
}

/**
 * Enforces mandatory 2FA before rendering protected routes.
 */
export function ConfirmGuard({
  auth,
  to,
  children,
}: ConfirmGuardProps): React.JSX.Element {
  if (auth?.must_complete_two_fa) {
    return <Navigate to={to} replace state={{ two_fa_status: false }} />;
  }

  return <>{children}</>;
}
