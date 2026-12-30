// CompanyRouteGuard.tsx
import React, { useEffect } from "react";
import { fetchSideNavPermissions } from "@/state/features/sideNavSlice";
import { getLocalStorage } from "@/utils/auth";
import { ConfirmGuard } from "./confirm-guard";
import { useDispatch } from "@/hooks/redux";
import { Navigate, Outlet, useLocation, useParams } from "react-router-dom";
import secureLocalStorage from "react-secure-storage";
import { useUser } from "@/hooks/use-user";
import { LoginSkeleton } from "./protectedRoute";
import { Box, Typography } from "@mui/material";

export default function CompanyRouteGuard() {
  const { user, auth, isLoading, isServiceUnavailable, retrySession } = useUser();

  // Fall back to the alias from /me: if localStorage was cleared while the cookie
  // session is still valid, "/" -> "/intuityfe/dashboard" -> "/" would loop forever.
  const storedCompanyId =
    (secureLocalStorage.getItem("intuity-companyId") as string | null) ||
    user?.body?.alias ||
    null;
  interface AliasUser {
    alias: string;
  }
  const aliasUser: AliasUser | null = getLocalStorage("alias-details") as AliasUser | null;
  const dispatch = useDispatch();

  const { company } = useParams();
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    dispatch(fetchSideNavPermissions());
  }, [pathname, dispatch]);

  if (isLoading) {
    return <LoginSkeleton />;
  }

  if (isServiceUnavailable) {
    return (
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "100vh", p: 3, textAlign: "center" }}>
        <Typography variant="h5" fontWeight={600} mb={1}>
          Service Temporarily Unavailable
        </Typography>
        <Typography variant="body2" color="text.secondary" mb={3}>
          We are temporarily unable to validate your session. Please retry.
        </Typography>
        <button
          onClick={() => retrySession?.()}
          style={{ padding: "8px 20px", backgroundColor: "#1976d2", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}
        >
          Retry
        </button>
      </Box>
    );
  }

  if (!user) {
    return (
      <Navigate
        to={aliasUser ? `/login-${aliasUser?.alias}` : `/login`}
        replace
      />
    );
  }

  const routeCompany = company && company !== "intuityfe" ? company : undefined;
  const targetCompany =
    (storedCompanyId && storedCompanyId !== "intuityfe" ? storedCompanyId : undefined) ||
    routeCompany ||
    company ||
    storedCompanyId ||
    aliasUser?.alias ||
    "intuityfe";

  return (
    <ConfirmGuard
      auth={auth}
      to={`/${targetCompany}/confirm-information`}
    >
      {storedCompanyId &&
      company?.toLowerCase() !== storedCompanyId.toLowerCase() ? (
        <Navigate to={`/${storedCompanyId}/dashboard`} replace />
      ) : (
        <Outlet />
      )}
    </ConfirmGuard>
  );
}
