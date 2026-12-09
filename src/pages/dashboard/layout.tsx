import * as React from "react";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";
import GlobalStyles from "@mui/material/GlobalStyles";

import { AuthGuard } from "@/components/auth/auth-guard";
import { MainNav } from "@/components/dashboard/layout/main-nav";
import { SideNav } from "@/components/dashboard/layout/side-nav";
import { useDispatch, useSelector } from "@/hooks/redux";
import { getDashboardInfo } from "@/state/features/dashBoardSlice";
import { RootState } from "@/state/store";
import { getLocalStorage, IntuityUser } from "@/utils/auth";
import { Outlet } from "react-router";

export default function DashboardLayout(): React.JSX.Element {
  const dispatch = useDispatch();
  const userInfo = useSelector((state: RootState) => state?.Account?.userInfo);
  const raw = (userInfo as IntuityUser | null)?.body ? userInfo : getLocalStorage("intuity-user");
  const stored: IntuityUser | null = typeof raw === "object" && raw !== null ? (raw as IntuityUser) : null;
  const aclRoleId = stored?.body?.acl_role_id;
  const customerId = stored?.body?.customer_id;

  React.useEffect(() => {
    if (aclRoleId && customerId) {
      dispatch(getDashboardInfo(String(aclRoleId), String(customerId)));
    }
  }, [dispatch, aclRoleId, customerId]);

  return (
    <AuthGuard>
      <GlobalStyles
        styles={{
          body: {
            "--MainNav-height": "64px",
            "--MainNav-zIndex": 1000,
            "--SideNav-width": "280px",
            "--SideNav-zIndex": 1100,
            "--MobileNav-width": "320px",
            "--MobileNav-zIndex": 1100,
          },
        }}
      />
      <Box
        sx={{
          bgcolor: "var(--mui-palette-background-default)",
          display: "flex",
          flexDirection: "column",
          position: "relative",
          minHeight: "100%",
        }}
      >
        <SideNav />
        <MainNav />

        <Box
          sx={{
            display: "flex",
            flex: "1 1 auto",
            flexDirection: "column",
            pl: { lg: "var(--SideNav-width)" },
          }}
        >
          <main>
            <Container maxWidth="xl" sx={{ py: "64px", pt: "8px" }}>
              {/* {children} */}
              <Outlet />
            </Container>
          </main>
        </Box>
      </Box>
    </AuthGuard>
  );
}
