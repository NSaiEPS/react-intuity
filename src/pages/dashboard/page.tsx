import * as React from 'react';
import { RootState } from '@/state/store';
import { getLocalStorage, IntuityUser } from '@/utils/auth';
import { Box, Card, CardContent, Skeleton, Stack, useMediaQuery, useTheme } from '@mui/material';
import Grid from '@mui/material/Grid';
import { useSelector } from 'react-redux';
import { useDispatch } from '@/hooks/redux';
import { getDashboardInfo } from '@/state/features/dashBoardSlice';

// ✅ eager — above fold, user sees these first
import { Budget } from '@/components/dashboard/overview/budget';
import { TotalProfit } from '@/components/dashboard/overview/total-profit';
import { AccountInfoCard, AccountInfoSkeleton } from '@/components/dashboard/overview/account-info-card';
import { useLocation } from 'react-router-dom';

// ✅ lazy — below fold or heavy
const Sales = React.lazy(() =>
  import('@/components/dashboard/overview/sales').then((m) => ({ default: m.Sales }))
);
const DashboardInfo = React.lazy(() =>
  import('@/components/dashboard/overview/dashboard-info').then((m) => ({ default: m.DashboardInfo }))
);
const ScheduleRecurringBox = React.lazy(() =>
  import('@/components/dashboard/overview/schedule-recurring-box').then((m) => ({ default: m.ScheduleRecurringBox }))
);

const cardBase = {
  borderRadius: 2,
  backgroundColor: '#fff',
  border: '1px solid #EAEAEA',
  boxShadow: '0px 2px 10px rgba(0,0,0,0.08)',
};

// Skeleton for Budget card (Balance Due + PAY NOW)
const BudgetSkeleton = () => (
  <Card elevation={0} sx={{ ...cardBase, height: '100%' }}>
    <CardContent>
      <Stack spacing={1.5}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
          <Stack spacing={1} flex={1}>
            <Skeleton variant="text" width="55%" height={28} />
            <Skeleton variant="text" width="40%" height={40} />
          </Stack>
          <Skeleton variant="circular" width={56} height={56} />
        </Stack>
        <Skeleton variant="rectangular" height={42} sx={{ borderRadius: 1 }} />
      </Stack>
    </CardContent>
  </Card>
);

// Skeleton for BillDue card
const BillDueSkeleton = () => (
  <Card elevation={0} sx={{ ...cardBase, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
    <CardContent sx={{ width: '100%' }}>
      <Stack spacing={2} alignItems="center" justifyContent="center">
        <Skeleton variant="text" width={140} height={32} />
        <Skeleton variant="text" width={120} height={52} />
      </Stack>
    </CardContent>
  </Card>
);

// Skeleton for DashboardInfo toggle cards (paperless / autopay / notification)
const InfoCardSkeleton = () => (
  <Card elevation={0} sx={{ ...cardBase, height: '100%' }}>
    <CardContent>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
        <Stack spacing={1} flex={1}>
          <Skeleton variant="text" width="60%" height={24} />
          <Skeleton variant="text" width="80%" height={18} />
        </Stack>
        <Skeleton variant="rectangular" width={70} height={30} sx={{ borderRadius: 2 }} />
      </Stack>
    </CardContent>
  </Card>
);

// Skeleton for CustomerService card
const CustomerServiceSkeleton = () => (
  <Card elevation={0} sx={{ ...cardBase, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
    <CardContent sx={{ width: '100%' }}>
      <Stack spacing={2} alignItems="center">
        <Skeleton variant="text" width={140} height={28} />
        <Stack direction="row" spacing={2}>
          <Skeleton variant="rectangular" width={80} height={36} sx={{ borderRadius: 1 }} />
          <Skeleton variant="rectangular" width={80} height={36} sx={{ borderRadius: 1 }} />
        </Stack>
        <Skeleton variant="rectangular" width={100} height={36} sx={{ borderRadius: 1 }} />
      </Stack>
    </CardContent>
  </Card>
);

// Skeleton for ScheduleRecurring box
const ScheduleSkeleton = () => (
  <Card elevation={0} sx={{ ...cardBase, mb: 2 }}>
    <CardContent>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Stack spacing={1} flex={1}>
          <Skeleton variant="text" width="40%" height={24} />
          <Skeleton variant="text" width="60%" height={18} />
        </Stack>
        <Skeleton variant="rectangular" width={120} height={36} sx={{ borderRadius: 1 }} />
      </Stack>
    </CardContent>
  </Card>
);

// Skeleton for Sales chart
const ChartSkeleton = () => (
  <Box sx={{
    width: '100%', minHeight: 300, borderRadius: 2, backgroundColor: '#f0f4f8', flexGrow: 1,
    animation: 'pulse 1.5s ease-in-out infinite',
    '@keyframes pulse': { '0%': { opacity: 1 }, '50%': { opacity: 0.5 }, '100%': { opacity: 1 } }
  }} />
);

// Full dashboard skeleton that matches the real layout exactly
const DashboardSkeleton = () => {
  const theme = useTheme();
  const isLargeUp = useMediaQuery(theme.breakpoints.up('lg'));

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 3fr) minmax(0, 1fr)' },
        gridTemplateRows: { lg: 'auto auto 1fr' },
        gap: 2,
        alignItems: 'start',
        maxWidth: '1600px',
        width: '100%',
      }}
    >
      {/* Top two cards */}
      <Box sx={{ gridColumn: { lg: '1' }, gridRow: { lg: '1' }, order: { xs: 1, lg: 'unset' }, alignSelf: { lg: 'stretch' }, minWidth: 0 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            gap: 2,
            height: { lg: '100%' },
          }}
        >
          <BudgetSkeleton />
          <BillDueSkeleton />
        </Box>
      </Box>

      {/* Autopay card placeholder aligned with top row on lg */}
      {isLargeUp && (
        <Box sx={{ gridColumn: '2', gridRow: '1', alignSelf: 'stretch', minWidth: 0 }}>
          <InfoCardSkeleton />
        </Box>
      )}

      {/* Account Info placeholder above Billing History */}
      <Box sx={{ gridColumn: { lg: '1' }, gridRow: { lg: '2' }, order: { xs: 2, lg: 'unset' }, minWidth: 0 }}>
        <AccountInfoSkeleton />
      </Box>

      {/* Right column */}
      <Box sx={{ gridColumn: { lg: '2' }, gridRow: { lg: '2 / span 2' }, order: { xs: 3, lg: 'unset' }, minWidth: 0 }}>
        <Grid container spacing={2}>
          {!isLargeUp && (
            <Grid item xs={12} sm={6} lg={12}>
              <InfoCardSkeleton />
            </Grid>
          )}
          <Grid item xs={12} sm={6} lg={12}>
            <InfoCardSkeleton />
          </Grid>
          <Grid item xs={12} sm={6} lg={12}>
            <InfoCardSkeleton />
          </Grid>
          <Grid item xs={12} sm={6} lg={12}>
            <CustomerServiceSkeleton />
          </Grid>
        </Grid>
      </Box>

      {/* Chart area */}
      <Box
        display="flex"
        flexDirection="column"
        height="100%"
        sx={{ gridColumn: { lg: '1' }, gridRow: { lg: '3' }, order: { xs: 4, lg: 'unset' }, minWidth: 0 }}
      >
        {isLargeUp && <ScheduleSkeleton />}
        <ChartSkeleton />
      </Box>
    </Box>
  );
};

export default function DashBoardPage(): React.JSX.Element {
  const theme = useTheme();
  const isLargeUp = useMediaQuery(theme.breakpoints.up('lg'));
  const dispatch = useDispatch();
  const { dashBoardInfo, dashboardLoading } = useSelector((state: RootState) => state?.DashBoard);
  const refreshRef=React.useRef(false)

  // React.useEffect(() => {
   
  //   const raw = getLocalStorage('intuity-user');
  //   const stored: IntuityUser | null = typeof raw === 'object' && raw !== null ? (raw as IntuityUser) : null;
  //   dispatch(getDashboardInfo(stored?.body?.acl_role_id, stored?.body?.customer_id));
  // }, []);

  const location = useLocation();

  React.useEffect(() => {
    // On initial login, DashboardLayout fetches dashBoardInfo while dashBoardInfo?.body is empty.
    // Whenever returning to Overview with existing data, refresh from the backend so Balance Due is never stale.
    if (!dashBoardInfo?.body) {
      return;
    }

    const raw = getLocalStorage("intuity-user");
    const stored =
      typeof raw === "object" && raw !== null
        ? (raw as IntuityUser)
        : null;

    if (stored?.body?.acl_role_id && stored?.body?.customer_id) {
      dispatch(
        getDashboardInfo(
          stored.body.acl_role_id,
          stored.body.customer_id
        )
      );
    }
    // Intentionally triggered only on Overview mount / route entry
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // Start downloading lazy chunks immediately after first paint
  React.useEffect(() => {
    const t = requestAnimationFrame(() => {
      import('@/components/dashboard/overview/sales');
      import('@/components/dashboard/overview/dashboard-info');
      import('@/components/dashboard/overview/schedule-recurring-box');
    });
    return () => cancelAnimationFrame(t);
  }, []);

  interface CompanyDetails { allow_auto_payment?: number | string; }
  const companyDetails: CompanyDetails = getLocalStorage('intuity-company') as CompanyDetails | null;
  const { allow_auto_payment } = dashBoardInfo?.body?.company || companyDetails || {};
  const { recurring_payment_msg1, schedule_payment_msg } = dashBoardInfo?.body || {};

  // Only show the full-page skeleton on first load (before any data has arrived).
  // dashboardLoading also flips for getUsageGraph, getNotificationList, etc. —
  // gating on that alone causes those components to unmount/remount infinitely.
  const hasData = !!dashBoardInfo?.body;
  if (!hasData) {
    return <DashboardSkeleton />;
  }

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 3fr) minmax(0, 1fr)' },
        gridTemplateRows: { lg: 'auto auto 1fr' },
        gap: 2,
        alignItems: 'start',
        maxWidth: '1600px',
        width: '100%',
      }}
    >
      {/* ✅ Top Summary Row — eager, above fold, loads instantly */}
      <Box sx={{ gridColumn: { lg: '1' }, gridRow: { lg: '1' }, order: { xs: 1, lg: 'unset' }, alignSelf: { lg: 'stretch' }, minWidth: 0 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))' },
            gap: 2,
            height: { lg: '100%' },
          }}
        >
          <Budget diff={12} trend="up" sx={{ height: '100%' }} />
          <TotalProfit value="BillDue" sx={{ height: '100%' }} />
        </Box>
      </Box>

      {/* ✅ AutoPay — aligned with top summary row on desktop */}
      {isLargeUp && allow_auto_payment === 1 && (
        <Box sx={{ gridColumn: '2', gridRow: '1', alignSelf: 'stretch', minWidth: 0 }}>
          <React.Suspense fallback={<InfoCardSkeleton />}>
            <DashboardInfo sx={{ height: '100%' }} type="autoPay" typeofUser="customer" value="autopay" isActive />
          </React.Suspense>
        </Box>
      )}

      {/* ✅ Account Information — horizontal card above Billing History */}
      <Box sx={{ gridColumn: { lg: '1' }, gridRow: { lg: '2' }, order: { xs: 2, lg: 'unset' }, minWidth: 0 }}>
        <AccountInfoCard />
      </Box>

      {/* ✅ Right column — action & service cards */}
      <Box
        sx={{
          gridColumn: { lg: '2' },
          gridRow: { lg: allow_auto_payment === 1 ? '2 / span 2' : '1 / span 3' },
          order: { xs: 3, lg: 'unset' },
          minWidth: 0,
        }}
      >
        <Grid container spacing={2}>
          {!isLargeUp && allow_auto_payment === 1 && (
            <Grid item xs={12} sm={6} md={6} lg={12}>
              <React.Suspense fallback={<InfoCardSkeleton />}>
                <DashboardInfo sx={{ height: '100%' }} type="autoPay" typeofUser="customer" value="autopay" isActive />
              </React.Suspense>
            </Grid>
          )}

          <Grid item xs={12} sm={6} md={6} lg={12}>
            <React.Suspense fallback={<InfoCardSkeleton />}>
              <DashboardInfo sx={{ height: '100%' }} value="paperless" typeofUser="customer" type="paperLess" />
            </React.Suspense>
          </Grid>

          <Grid item xs={12} sm={6} md={6} lg={12}>
            <React.Suspense fallback={<InfoCardSkeleton />}>
              <DashboardInfo sx={{ height: '100%' }} typeofUser="customer" value="notification_reminder" type="notification" apiCall />
            </React.Suspense>
          </Grid>

          <Grid item xs={12} sm={!schedule_payment_msg && !recurring_payment_msg1 && !allow_auto_payment ? 12 : 6} md={!schedule_payment_msg && !recurring_payment_msg1 && !allow_auto_payment ? 12 : 6} lg={12}>
            <TotalProfit value="CustomerService" sx={{ height: '100%' }} />
          </Grid>

          {!isLargeUp && allow_auto_payment !== 1 && (
            <Grid item xs={12} sm={6} md={6} lg={12}>
              <React.Suspense fallback={<ScheduleSkeleton />}>
                <ScheduleRecurringBox isSmallScreen={true} />
              </React.Suspense>
            </Grid>
          )}
        </Grid>
      </Box>

      {/* ✅ Sales chart — heaviest component, lazy */}
      <Box
        display="flex"
        flexDirection="column"
        height="100%"
        sx={{ gridColumn: { lg: '1' }, gridRow: { lg: '3' }, order: { xs: 4, lg: 'unset' }, minWidth: 0 }}
      >
        {(isLargeUp || allow_auto_payment == 1) && (
          <React.Suspense fallback={<ScheduleSkeleton />}>
            <ScheduleRecurringBox />
          </React.Suspense>
        )}
        <React.Suspense fallback={<ChartSkeleton />}>
          <Sales
            sx={{ flexGrow: 1 }}
            title="Billing History"
          />
        </React.Suspense>
      </Box>
    </Box>
  );
}
