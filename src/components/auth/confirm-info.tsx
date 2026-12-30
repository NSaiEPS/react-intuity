import React, { useEffect, useReducer } from "react";
import { getConfirmInfo } from "@/state/features/accountSlice";
import { isUnauthorizedMessage } from "@/utils/navigation";
import { RootState } from "@/state/store";
import { boarderRadius, colors, getFirstEmail } from "@/utils";
import { getLocalStorage, IntuityUser } from "@/utils/auth";
import type { CustomerAccount } from "@/types/domain";
import {
  Box,
  Card,
  CardContent,
  Grid,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import { Button } from "nsaicomponents";

import { useLocation, useParams } from "react-router-dom";

import { useDispatch, useSelector } from "@/hooks/redux";
import { useUser } from "@/hooks/use-user";
import EmailDialog from "./confirm-email-modal";
import PhoneModal from "./confirm-phone-modal";
import { paths } from "@/utils/paths";
import { useNavigate } from "react-router";
import TwoFAModal from "./2fa-login";
import secureLocalStorage from "react-secure-storage";

type State = {
  phoneModalOpen: boolean;
  emailModalOpen: boolean;
  clickedDetails: any;
  twoFAModalVisible: boolean;
};

type Action =
  | { type: "PHONE_MODAL"; payload: boolean }
  | { type: "EMAIL_MODAL"; payload: boolean }
  | { type: "TWO_FA_MODAL"; payload: boolean }
  | { type: "CLICKED_DETAILS"; payload: any };

// -------------------- Reducer --------------------
const initialState: State = {
  phoneModalOpen: false,
  emailModalOpen: false,
  clickedDetails: {},
  twoFAModalVisible: false,
};

const reducer = (state: State, action: Action) => {
  switch (action.type) {
    case "PHONE_MODAL":
      return { ...state, phoneModalOpen: action.payload };
    case "EMAIL_MODAL":
      return { ...state, emailModalOpen: action.payload };
    case "TWO_FA_MODAL":
      return { ...state, twoFAModalVisible: action.payload };

    case "CLICKED_DETAILS":
      return { ...state, clickedDetails: action.payload };
    default:
      return state;
  }
};

// -------------------- Component --------------------
export function ConfirmInfoDetails(): React.JSX.Element {
  const [
    { phoneModalOpen, emailModalOpen, clickedDetails, twoFAModalVisible },
    localDispatch,
  ] = useReducer(reducer, initialState);
  const location = useLocation();



  const two_fa_status = location.state?.two_fa_status ?? false;
  const [is2FACompleted, setIs2FACompleted] = React.useState<boolean>(false);
  const [saving, setSaving] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string>("");
  const { confirmInfo } = useSelector(
    (state: RootState) => state?.Account
  );

  const navigate = useNavigate();
  const { company } = useParams();
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const dispatch = useDispatch();

  const { user, auth, checkSession } = useUser();
  const userInfo = useSelector((state: RootState) => state?.Account?.userInfo);
  const raw =
    (user as IntuityUser | null)?.body
      ? user
      : (userInfo as IntuityUser | null)?.body
        ? userInfo
        : getLocalStorage("intuity-user");
  const stored: IntuityUser | null =
    typeof raw === "object" && raw !== null ? (raw as IntuityUser) : null;

  const user_id = stored?.body?.customer_id;

  const reqCustomer = (): CustomerAccount | undefined => {
    if (Array.isArray(confirmInfo?.customers) && confirmInfo.customers.length > 0) {
      const customer = confirmInfo.customers.find(
        (item: any) =>
          user_id && (String(item?.id) === String(user_id) || String(item?.customer_id) === String(user_id))
      );
      return customer || confirmInfo.customers[0];
    }
    if (confirmInfo?.customer && typeof confirmInfo.customer === "object") {
      return confirmInfo.customer;
    }
    return undefined;
  };

  const resolveCompanyAlias = (): string => {
    const routeCompany = company && company !== "intuityfe" ? company : undefined;
    const storedCompany = secureLocalStorage.getItem("intuity-companyId") as string | null;
    const sessionAlias =
      typeof stored?.body?.alias === "string" && stored.body.alias !== "intuityfe"
        ? stored.body.alias
        : undefined;
    const validStoredCompany =
      storedCompany && storedCompany !== "intuityfe" ? storedCompany : undefined;
    return (routeCompany || validStoredCompany || sessionAlias || "").trim();
  };

  const resolveDashboardCompany = (
    latestUser?: IntuityUser | null,
    latestCompanyId?: string | null
  ): string | undefined => {
    const aliasFromUser =
      typeof latestUser?.body?.alias === "string" && latestUser.body.alias.trim() !== ""
        ? latestUser.body.alias.trim()
        : undefined;
    const companyFromStorage =
      latestCompanyId && latestCompanyId.trim() !== "" ? latestCompanyId.trim() : undefined;
    return (
      (aliasFromUser && aliasFromUser !== "intuityfe" ? aliasFromUser : undefined) ||
      (companyFromStorage && companyFromStorage !== "intuityfe" ? companyFromStorage : undefined) ||
      resolveCompanyAlias() ||
      aliasFromUser ||
      companyFromStorage ||
      company ||
      undefined
    );
  };

  const goToDashboard = () => {
    const dashboardCompany = resolveDashboardCompany(
      stored,
      secureLocalStorage.getItem("intuity-companyId") as string | null
    );
    navigate(paths.dashboard.overview(dashboardCompany), { replace: true });
  };

  const handleConfirm = async () => {
    if (saving) return; // blocks double clicks
    setSaving(true);
    setError("");

    try {
      const role_id = stored?.body?.acl_role_id;
      const formData = new FormData();

      if (role_id !== undefined && role_id !== null && String(role_id).trim() !== "") {
        formData.append("acl_role_id", String(role_id));
      }
      if (user_id !== undefined && user_id !== null && String(user_id).trim() !== "") {
        formData.append("customer_id", String(user_id));
      }
      formData.append("is_post", "1");

      const effectiveCompanyAlias = resolveCompanyAlias();
      if (effectiveCompanyAlias) {
        formData.append("company_login", effectiveCompanyAlias);
        formData.append("company_alias", effectiveCompanyAlias);
      }

      const res = await dispatch(
        getConfirmInfo(formData, undefined, undefined, {
          suppressErrorToast: true,
          rethrowOnError: true,
        })
      );
      if (!res?.status) {
        if (isUnauthorizedMessage(res?.message)) {
          return;
        }
        throw new Error(res?.message || "Could not confirm");
      }

      goToDashboard();
    } catch (e: unknown) {
      const err = e as {
        response?: { data?: { message?: string } };
        message?: string;
      };
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setSaving(false); // the button always becomes usable again
    }
  };

  const refreshData = () => {
    const role_id = stored?.body?.acl_role_id;
    const formData = new FormData();

    if (role_id !== undefined && role_id !== null && String(role_id).trim() !== "") {
      formData.append("acl_role_id", String(role_id));
    }
    if (user_id !== undefined && user_id !== null && String(user_id).trim() !== "") {
      formData.append("customer_id", String(user_id));
    }

    const effectiveCompanyAlias = resolveCompanyAlias();
    if (effectiveCompanyAlias) {
      formData.append("company_login", effectiveCompanyAlias);
      formData.append("company_alias", effectiveCompanyAlias);
    }

    dispatch(getConfirmInfo(formData));
  };

  const handleSkip = () => {
    if (saving) return;
    goToDashboard();
  };

  const is2FARequired = Boolean(
    confirmInfo?.company?.require_2fa == 1 ||
    confirmInfo?.require_2fa == 1 ||
    confirmInfo?.is_two_fa_required ||
    auth?.must_complete_two_fa
  );
  const isAlreadyVerified = Boolean(
    two_fa_status ||
    confirmInfo?.two_fa_status ||
    is2FACompleted ||
    (!auth?.must_complete_two_fa && auth?.two_fa_completed)
  );

  useEffect(() => {
    if (!confirmInfo || Object.keys(confirmInfo).length === 0) return;

    if (is2FARequired && !isAlreadyVerified) {
      localDispatch({ type: "TWO_FA_MODAL", payload: true });
    }
  }, [confirmInfo, two_fa_status, is2FARequired, isAlreadyVerified]);

  const isSingleCard = confirmInfo?.customers?.length === 1;

  return (
    <Box>
      {/* <Typography variant="subtitle1" mb={3}>
        Hi, {confirmInfo?.user?.name}
      </Typography>

      <Typography variant="body2" color="text.secondary" mb={4}>
        For <strong>additional security</strong> on your{" "}
        {confirmInfo?.company?.company_name} utility account profile, please
        review and confirm your contact information.
      </Typography> */}

      <Typography variant="h5" fontWeight={700} mb={3}>
        Please confirm your account information

      </Typography>

      <Grid container spacing={3}>
        {confirmInfo?.customers?.map((account, idx) => (
          <Grid item xs={12} md={6} key={idx}>
            <Card
              sx={{
                borderRadius: boarderRadius.card,
                height: "100%",
              }}
              variant="outlined"
            >
              <CardContent>
                <Typography
                  variant={isMobile ? "subtitle1" : "h6"}
                  mb={2}
                  fontWeight="bold"
                  textAlign={isMobile ? "center" : "left"}
                >
                  Account No. {account.acctnum}
                </Typography>

                <Stack spacing={3}>
                  {/* Mobile Number Info */}
                  <Stack spacing={1}>
                    <Box
                      bgcolor="grey.300"
                      p={1}
                      fontWeight="bold"
                      borderRadius={1}
                    >
                      Mobile No. Information
                    </Box>
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                    >
                      <Typography variant="body1">
                        {account?.country_code?.toString()
                          ? `+${account?.country_code}`
                          : ""}
                        {account.phone_no}
                      </Typography>
                      <Typography
                        onClick={() => {
                          localDispatch({
                            type: "CLICKED_DETAILS",
                            payload: account,
                          });
                          localDispatch({ type: "PHONE_MODAL", payload: true });
                        }}
                        sx={{
                          fontSize: "0.875rem",
                          color: colors.blue,
                          cursor: "pointer",
                          whiteSpace: "nowrap",
                        }}
                      >
                        Edit
                      </Typography>
                    </Stack>
                  </Stack>

                  <Stack spacing={1}>
                    <Box
                      bgcolor="grey.300"
                      p={1}
                      fontWeight="bold"
                      borderRadius={1}
                    >
                      Notification Email Address
                    </Box>
                    <Typography variant="body2">
                      This is the email address you will use to receive
                      notifications
                    </Typography>
                    <Stack
                      direction="row"
                      alignItems="center"
                      justifyContent="space-between"
                      flexWrap="wrap"
                    >
                      <Typography
                        variant="body1"
                        sx={{ fontWeight: "bold", mt: 1 }}
                      >
                        {getFirstEmail(account.email)}
                      </Typography>
                      <Typography
                        onClick={() => {
                          localDispatch({
                            type: "CLICKED_DETAILS",
                            payload: account,
                          });
                          localDispatch({ type: "EMAIL_MODAL", payload: true });
                        }}
                        sx={{
                          fontSize: "0.875rem",
                          color: colors.blue,
                          cursor: "pointer",
                          ml: { xs: 0, sm: 1 },
                          mt: { xs: 1, sm: 0 },
                          whiteSpace: "nowrap",
                        }}
                      >
                        Edit
                      </Typography>
                    </Stack>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={2} mt={2} alignItems="center"
        sx={
          isSingleCard
            ? { maxWidth: { md: "50%" } }
            : {}
        }
      >
        <Grid item xs={6}>
          {/* <MUILink
            to={paths.dashboard.overview()}
            component={RouterLink}
            onClick={successCallBack}
            underline="none"
            fontWeight="bold"
            sx={{
              display: "inline-block",
              color: colors.blue,
              fontSize: { xs: "0.9rem", sm: "1rem" },
            }}
          >
            SKIP
          </MUILink> */}
          <Button
            variant="outlined"
            textTransform="none"
            disabled={saving}
            onClick={handleSkip}
            style={{
              borderRadius: "12px",
              height: "44px",
              paddingLeft: "24px",
              paddingRight: "24px",
              fontWeight: 600,
              color: colors.blue,
              borderColor: colors.blue,
              backgroundColor: "#fff",
              width: isMobile ? "100%" : "auto",
            }}
          >
            Skip
          </Button>
        </Grid>
        <Grid item xs={6} textAlign="right">
          <Button
            type="button"
            disabled={saving}
            loading={saving}
            variant="contained"
            textTransform="none"
            bgColor={colors.blue}
            hoverBackgroundColor={colors["blue.3"]}
            hoverColor="white"
            style={{
              borderRadius: "12px",
              height: "44px",
              paddingLeft: "24px",
              paddingRight: "24px",
              fontWeight: 600,
              width: isMobile ? "100%" : "auto",
            }}
            onClick={handleConfirm}
          >
            {saving ? "Saving..." : "Confirm"}
          </Button>
          {error && (
            <Typography
              role="alert"
              variant="body2"
              color="error"
              sx={{ mt: 1 }}
            >
              {error}
            </Typography>
          )}
        </Grid>
      </Grid>

      {/* Modals */}
      <PhoneModal
        open={phoneModalOpen}
        clickedDetails={clickedDetails}
        onClose={() => localDispatch({ type: "PHONE_MODAL", payload: false })}
        onSuccess={refreshData}
      />
      <EmailDialog
        open={emailModalOpen}
        clickedDetails={clickedDetails}
        onClose={() => localDispatch({ type: "EMAIL_MODAL", payload: false })}
        onSuccess={refreshData}
      />
      <TwoFAModal
        open={twoFAModalVisible}
        onClose={() => {
          localDispatch({ type: "TWO_FA_MODAL", payload: false });
        }}
        onSuccess={() => {
          setIs2FACompleted(true);
          localDispatch({ type: "TWO_FA_MODAL", payload: false });
          void checkSession?.();
        }}
        customerData={reqCustomer() as any}
      />

    </Box>
  );
}
