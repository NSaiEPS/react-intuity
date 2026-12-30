import React from 'react';
import { getLocalStorage } from '@/utils/auth';
import { ConfirmGuard } from './confirm-guard';
import { Box, Paper, Skeleton, Stack, Typography } from '@mui/material';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';

import { usePreloadDashboardRoutes } from '@/hooks/usePreloadDashboardRoutes';
import { useDispatch } from '@/hooks/redux';
import { check2FAStatus } from '@/state/features/accountSlice';
import { useUser } from '@/hooks/use-user';
import { getPendingLoginRedirect } from '@/utils/navigation';

// DashboardLayout is eager — it's the persistent shell (sidebar + topnav) every
// logged-in user sees immediately. Lazy-loading it only added a skeleton flash.
import DashboardLayout from '@/pages/dashboard/layout';

interface ProtectedRouteProps {
  children: React.ReactNode;
  title?: string;
}

const ProtectedRoute = ({ children, title }: ProtectedRouteProps) => {
  const { user, auth, isLoading, isServiceUnavailable, retrySession } = useUser();

  interface AliasUser {
    alias: string;
  }
  const aliasUser: AliasUser | null = getLocalStorage('alias-details') as AliasUser | null;
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { company } = useParams();

  const storedCompanyId =
    (getLocalStorage('intuity-companyId') as string | null) ||
    user?.body?.alias ||
    undefined;
  const routeCompany = company && company !== 'intuityfe' ? company : undefined;
  const targetCompany =
    (storedCompanyId && storedCompanyId !== 'intuityfe' ? storedCompanyId : undefined) ||
    routeCompany ||
    company ||
    storedCompanyId ||
    aliasUser?.alias ||
    'intuityfe';

  const hasUser = Boolean(user);
  const userId = user?.body?.customer_id;

  React.useEffect(() => {
    document.title = title || 'Intuity';
  }, [title, location.pathname]);

  React.useEffect(() => {
    if (
      isLoading ||
      isServiceUnavailable ||
      !hasUser ||
      auth?.must_complete_two_fa
    ) {
      return;
    }
    dispatch(check2FAStatus(targetCompany, navigate));
  }, [
    isLoading,
    isServiceUnavailable,
    hasUser,
    userId,
    auth?.must_complete_two_fa,
    targetCompany,
    dispatch,
    navigate,
  ]);

  if (isLoading) {
    return <LoginSkeleton />;
  }

  if (isServiceUnavailable) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', p: 3, textAlign: 'center' }}>
        <Typography variant="h5" fontWeight={600} mb={1}>
          Service Temporarily Unavailable
        </Typography>
        <Typography variant="body2" color="text.secondary" mb={3}>
          We are temporarily unable to validate your session. Please retry.
        </Typography>
        <button
          onClick={() => retrySession?.()}
          style={{ padding: '8px 20px', backgroundColor: '#1976d2', color: '#fff', border: 'none', borderRadius: '6px', cursor: 'pointer' }}
        >
          Retry
        </button>
      </Box>
    );
  }

  if (!user) {
    return <Navigate to={aliasUser ? `/login-${aliasUser?.alias}` : `/login`} replace />;
  }

  return (
    <ConfirmGuard
      auth={auth}
      to={`/${targetCompany}/confirm-information`}
    >
      <div style={{ marginTop: '17px' }}>
        {children}
      </div>
    </ConfirmGuard>
  );
};

export default ProtectedRoute;

export const Authorization = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useUser();

  if (isLoading) {
    return <LoginSkeleton />;
  }

  if (user) {
    // Mid-login on the confirm-information path: follow the sign-in form.
    const pendingRedirect = getPendingLoginRedirect();
    if (pendingRedirect) {
      return <Navigate to={pendingRedirect} replace />;
    }
    // Go straight to the user's own dashboard instead of "/" (hardcoded to
    // intuityfe), which forced a second redirect through CompanyRouteGuard.
    const alias =
      (getLocalStorage('intuity-companyId') as string | null) || user?.body?.alias || 'intuityfe';
    return <Navigate to={`/${alias}/dashboard`} replace />;
  }

  return <>{children}</>;
};

export function LoaderFallback() {
  return null;
}

export const DashboardLayoutWithSuspense = () => {
  usePreloadDashboardRoutes();
  return <DashboardLayout />;
};

export const LoginSkeleton = () => {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        minHeight: '100vh',
        justifyContent: 'center',
        bgcolor: '#fff',
        p: 2,
      }}
    >
      {/* Logo Row */}
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 4 }}>
        <Skeleton animation="pulse" variant="rectangular" width={40} height={40} sx={{ borderRadius: 1 }} />
        <Skeleton animation="pulse" variant="text" width={100} height={30} />
      </Stack>

      {/* Login Box */}
      <Paper sx={{ width: 420, p: 0, overflow: 'hidden' }}>
        {/* Header */}
        <Box sx={{ bgcolor: '#e0e0e0', p: 2 }}>
          <Skeleton animation="pulse" variant="text" width={80} height={24} />
        </Box>

        <Box sx={{ p: 3 }}>
          {/* Login ID Field */}
          <Skeleton animation="pulse" variant="rectangular" width="100%" height={50} sx={{ borderRadius: 1, mb: 2 }} />

          {/* Password Field */}
          <Skeleton animation="pulse" variant="rectangular" width="100%" height={50} sx={{ borderRadius: 1, mb: 3 }} />

          {/* Icon Buttons Row */}
          <Stack direction="row" justifyContent="space-between" spacing={1} sx={{ mb: 3 }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton
                animation="pulse"
                key={i}
                variant="rectangular"
                width="24%"
                height={40}
                sx={{ borderRadius: 1 }}
              />
            ))}
          </Stack>

          {/* Sign In and Forgot Password */}
          <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
            <Skeleton animation="pulse" variant="rectangular" width={100} height={40} sx={{ borderRadius: 2 }} />
            <Skeleton animation="pulse" variant="text" width={140} height={20} />
          </Stack>

          {/* Register Link */}
          <Skeleton animation="pulse" variant="text" width="100%" height={20} />
        </Box>
      </Paper>
    </Box>
  );
};

export const LoginSuspense = (element: React.ReactNode) => {
  return <React.Suspense fallback={<LoginSkeleton />}>{<>{element}</>}</React.Suspense>;
};
