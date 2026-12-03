import * as React from "react";
import { useNavigate } from "react-router-dom";

import { RootState } from "@/state/store";
import { boarderRadius, formatToMMDDYYYY } from "@/utils";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Stack from "@mui/material/Stack";
import type { SxProps } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import { useSelector } from "react-redux";
import { IconCards } from '@/components/dashboard/overview/IconCards';


import { paths } from "@/utils/paths";
import { Button } from "@mui/material";

import { getLocalStorage } from "@/utils/auth";

interface AliasUser {
  phone: string;
  email: string;
  company_website_URL: string;
}

export interface TotalProfitProps {
  sx?: SxProps;
  value?: string;
}

export function TotalProfit({
  value,
  sx,
}: TotalProfitProps): React.JSX.Element {
  const aliasUser: AliasUser | null = getLocalStorage("alias-details") as AliasUser | null;

  const navigate = useNavigate();
  const { dashBoardInfo } = useSelector(
    (state: RootState) => state?.DashBoard
  );

  const company = dashBoardInfo?.body?.company ?? dashBoardInfo?.company;



  const { due_date } = dashBoardInfo?.body?.customer?.last_bill || {};
  const { balance } = dashBoardInfo?.body?.dashboard || {};

  const companyDetails = {
    phone: company?.phone || aliasUser?.phone || "",
    email: company?.email || aliasUser?.email || "",
    website:
      company?.company_website_URL ||
      company?.company_website ||
      aliasUser?.company_website_URL ||
      "",
  };

  const isCustomerService = value === "CustomerService";

  const cardSx: SxProps = {
    borderRadius: boarderRadius.card,
    boxShadow: "0px 2px 10px rgba(0, 0, 0, 0.08)",
    backgroundColor: "#fff",
    border: "1px solid #EAEAEA",
    height: "100%",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    textAlign: "center",
    ...sx,
  };

  return (
    <Card
      onClick={() => {
        if (value === "history") {
          navigate(paths.dashboard.usageHistory());
        }
      }}
      elevation={0}
      sx={cardSx}
    >
      <CardContent
        sx={{
          width: "100%",
          p: isCustomerService ? 1.75 : 2,
          "&:last-child": { pb: isCustomerService ? 1.75 : 2 },
        }}
      >
        <Stack spacing={isCustomerService ? 1.25 : 2} justifyContent="center" alignItems="center">
          <Typography
            variant={isCustomerService ? "h6" : "h5"}
            fontWeight={600}
            sx={isCustomerService ? { fontSize: "1.05rem", lineHeight: 1.25 } : undefined}
          >
            {value === "BillDue"
              ? "Bill Due Date"
              : isCustomerService
                ? "Customer Service"
                : "Remaining days until late fees or penalties may be assessed"}
          </Typography>

          {isCustomerService ? (
            <Stack
              direction="row"
              flexWrap="wrap"
              justifyContent="center"
              alignItems="center"
              gap={0.75}
            >
              <Button
                size="small"
                startIcon={<IconCards type={"Headphones"} compact />}
                component="a"
                href={`tel:${companyDetails?.phone}`}
                sx={{ textTransform: "none", color: "black", px: 0.75, py: 0.25, minWidth: "auto" }}
              >
                Call
              </Button>

              <Button
                size="small"
                startIcon={<IconCards type={"Envelope"} compact />}
                component="a"
                href={`mailto:${companyDetails?.email}`}
                sx={{ textTransform: "none", color: "black", px: 0.75, py: 0.25, minWidth: "auto" }}
              >
                Email
              </Button>

              {companyDetails.website && (
                <Button
                  size="small"
                  startIcon={<IconCards type={"Website"} compact />}
                  component="a"
                  href={
                    companyDetails?.website.startsWith("http")
                      ? companyDetails?.website
                      : `https://${companyDetails?.website}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ textTransform: "none", color: "black", px: 0.75, py: 0.25, minWidth: "auto" }}
                >
                  Website
                </Button>
              )}
            </Stack>
          ) : (
            <Typography variant="h4" fontWeight={700} mt="auto">
              {balance > 0 ? formatToMMDDYYYY(due_date, false, true) ?? "-" : "-"}

            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
