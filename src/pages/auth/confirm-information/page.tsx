import * as React from "react";
import { getConfirmInfo } from "@/state/features/accountSlice";
import { getLocalStorage, IntuityUser } from "@/utils/auth";
import { Box, Typography } from "@mui/material";
import { useDispatch, useSelector } from "@/hooks/redux";
import { useUser } from "@/hooks/use-user";
import { RootState } from "@/state/store";
import { Navigate, useParams } from "react-router-dom";
import { setPendingLoginRedirect } from "@/utils/navigation";

import { ConfirmInfoDetails } from "@/components/auth/confirm-info";
import { useLoading } from "@/components/core/skeleton-context";
import { ConfirmInfoSkeleton } from "@/components/dashboard/skeletons";

export default function ConfirmInformation() {
  const { company } = useParams();
  const { user, isLoading, isServiceUnavailable, retrySession } = useUser();
  const userInfo = useSelector((state: RootState) => state?.Account?.userInfo);

  const { contextLoading, setContextLoading } = useLoading();
  const dispatch = useDispatch();

  // The post-login redirect has arrived; stop steering the login page here.
  React.useEffect(() => {
    setPendingLoginRedirect(null);
  }, []);

  React.useLayoutEffect(() => {
    document.title = "Confirm Info";
    setContextLoading(true);
  }, [setContextLoading]);

  const raw =
    (user as IntuityUser | null)?.body
      ? user
      : (userInfo as IntuityUser | null)?.body
        ? userInfo
        : getLocalStorage("intuity-user");
  const stored: IntuityUser | null =
    typeof raw === "object" && raw !== null ? (raw as IntuityUser) : null;

  const aclRoleId = stored?.body?.acl_role_id;
  const customerId = stored?.body?.customer_id;
  const userAlias = stored?.body?.alias;

  const hasUser = Boolean(user);
  const lastFetchKeyRef = React.useRef<string | null>(null);

  React.useEffect(() => {
    if (isLoading || isServiceUnavailable || !hasUser) {
      return;
    }

    const routeCompany = company && company !== "intuityfe" ? company : undefined;
    const sessionAlias =
      typeof userAlias === "string" && userAlias !== "intuityfe"
        ? userAlias
        : undefined;
    const effectiveCompanyAlias = (routeCompany || sessionAlias || "").trim();
    const fetchKey = `${aclRoleId ?? ""}|${customerId ?? ""}|${effectiveCompanyAlias}`;

    if (lastFetchKeyRef.current === fetchKey) {
      return;
    }
    lastFetchKeyRef.current = fetchKey;

    const formData = new FormData();
    if (aclRoleId) formData.append("acl_role_id", String(aclRoleId));
    if (customerId) formData.append("customer_id", String(customerId));

    if (effectiveCompanyAlias) {
      formData.append("company_alias", effectiveCompanyAlias);
    }

    dispatch(getConfirmInfo(formData, undefined, setContextLoading));
  }, [
    isLoading,
    isServiceUnavailable,
    hasUser,
    aclRoleId,
    customerId,
    company,
    userAlias,
    dispatch,
    setContextLoading,
  ]);

  if (isLoading) {
    return (
      <Box
        p={4}
        sx={{
          px: { xs: 2, sm: 4, md: 8, lg: 20 },
        }}
      >
        <ConfirmInfoSkeleton />
      </Box>
    );
  }

  if (isServiceUnavailable) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "60vh",
          p: 3,
          textAlign: "center",
        }}
      >
        <Typography variant="h5" fontWeight={600} mb={1}>
          Service Temporarily Unavailable
        </Typography>
        <Typography variant="body2" color="text.secondary" mb={3}>
          We are temporarily unable to validate your session. Please retry.
        </Typography>
        <button
          onClick={() => retrySession?.()}
          style={{
            padding: "8px 20px",
            backgroundColor: "#1976d2",
            color: "#fff",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer",
          }}
        >
          Retry
        </button>
      </Box>
    );
  }

  if (!user) {
    const aliasUser = getLocalStorage("alias-details") as { alias?: string } | null;
    const loginAlias =
      aliasUser?.alias || (company && company !== "intuityfe" ? company : "");
    return (
      <Navigate to={loginAlias ? `/login-${loginAlias}` : "/login"} replace />
    );
  }

  return (
    <Box
      p={4}
      sx={{
        px: { xs: 2, sm: 4, md: 8, lg: 20 },
      }}
    >
      {contextLoading ? <ConfirmInfoSkeleton /> : <ConfirmInfoDetails />}
    </Box>
  );
}
