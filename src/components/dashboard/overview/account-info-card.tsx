import * as React from "react";
import { useSelector } from "@/hooks/redux";
import { RootState } from "@/state/store";
import { boarderRadius } from "@/utils";
import { getLocalStorage } from "@/utils/auth";
import {
  Box,
  Card,
  CardContent,
  Divider,
  Skeleton,
  Typography,
} from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";

export interface AccountInfoCardProps {
  sx?: SxProps<Theme>;
}

const cardStyles = {
  borderRadius: boarderRadius.card,
  backgroundColor: "#fff",
  border: "1px solid #EAEAEA",
  boxShadow: "0px 2px 10px rgba(0, 0, 0, 0.08)",
};

export const AccountInfoSkeleton = (): React.JSX.Element => (
  <Card elevation={0} sx={cardStyles}>
    <CardContent
      sx={{
        px: { xs: 2, sm: 2.5 },
        py: { xs: 1.5, sm: 1.75 },
        "&:last-child": { pb: { xs: 1.5, sm: 1.75 } },
      }}
    >
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            sm: "minmax(0, 1fr) auto minmax(0, 1fr)",
          },
          alignItems: "start",
          columnGap: { sm: 2, md: 3 },
          rowGap: { xs: 1.5, sm: 0 },
        }}
      >
        {[0, 1].map((idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && (
              <Divider
                orientation="vertical"
                flexItem
                sx={{
                  borderColor: "#EAEAEA",
                  display: { xs: "none", sm: "block" },
                }}
              />
            )}
            <Box sx={{ minWidth: 0 }}>
              <Skeleton variant="text" width="45%" height={16} sx={{ mb: 0.4 }} />
              <Skeleton variant="text" width="80%" height={22} />
            </Box>
          </React.Fragment>
        ))}
      </Box>
    </CardContent>
  </Card>
);

export function AccountInfoCard({ sx }: AccountInfoCardProps): React.JSX.Element {
  const { dashBoardInfo } = useSelector((state: RootState) => state?.DashBoard);
  const localCustomer = getLocalStorage("intuity-customerInfo") as Record<string, unknown> | null;

  const customer = (dashBoardInfo?.body?.customer ||
    dashBoardInfo?.customer ||
    localCustomer ||
    {}) as Record<string, unknown>;

  const customerName = String(
    customer?.customer_name || customer?.name || customer?.user_name || "-"
  );
  const accountNumber = String(
    customer?.acctnum || customer?.account_number || customer?.account_no || "-"
  );
  const serviceAddress = String(
    customer?.service_address || customer?.serviceAddress || customer?.customer_address || "-"
  );

  const accountCustomerValue =
    accountNumber !== "-" && customerName !== "-"
      ? `${accountNumber} - ${customerName}`
      : accountNumber !== "-"
        ? accountNumber
        : customerName;

  const items = [
    {
      key: "account-number-customer-name",
      label: "Account Number / Customer Name",
      value: accountCustomerValue,
    },
    { key: "service-address", label: "Service Address", value: serviceAddress },
  ];

  return (
    <Card
      elevation={0}
      aria-label="Account Information"
      sx={{
        ...cardStyles,
        ...sx,
      }}
    >
      <CardContent
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: { xs: 1.5, sm: 1.75 },
          "&:last-child": { pb: { xs: 1.5, sm: 1.75 } },
        }}
      >
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              sm: "minmax(0, 1fr) auto minmax(0, 1fr)",
            },
            alignItems: "start",
            columnGap: { sm: 2, md: 3 },
            rowGap: { xs: 1.5, sm: 0 },
          }}
        >
          {items.map(({ key, label, value }, index) => (
            <React.Fragment key={key}>
              {index > 0 && (
                <Divider
                  orientation="vertical"
                  flexItem
                  sx={{
                    borderColor: "#EAEAEA",
                    display: { xs: "none", sm: "block" },
                  }}
                />
              )}
              <Box sx={{ minWidth: 0 }}>
                <Typography
                  variant="caption"
                  sx={{
                    display: "block",
                    color: "text.secondary",
                    fontSize: "0.75rem",
                    fontWeight: 500,
                    lineHeight: 1.35,
                    mb: 0.35,
                  }}
                >
                  {label}
                </Typography>
                <Typography
                  variant="body1"
                  sx={{
                    color: "text.primary",
                    fontSize: { xs: "0.9375rem", sm: "1rem" },
                    fontWeight: 600,
                    lineHeight: 1.35,
                    whiteSpace: "normal",
                    wordBreak: "break-word",
                    overflowWrap: "break-word",
                  }}
                >
                  {value}
                </Typography>
              </Box>
            </React.Fragment>
          ))}
        </Box>
      </CardContent>
    </Card>
  );
}
