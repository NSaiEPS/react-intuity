import * as React from "react";
import { User } from "@phosphor-icons/react/dist/ssr/User";
import { Lock } from "@phosphor-icons/react/dist/ssr/Lock";
import { setUserInfo } from "@/state/features/accountSlice";
import { resetDashboardStore } from "@/state/features/dashBoardSlice";
import { resetPaymentStore } from "@/state/features/paymentSlice";

import { colors } from "@/utils";

import { zodResolver } from "@hookform/resolvers/zod";
import { Box } from "@mui/material";

import Alert from "@mui/material/Alert";
import FormControl from "@mui/material/FormControl";
import FormHelperText from "@mui/material/FormHelperText";
import InputLabel from "@mui/material/InputLabel";

import OutlinedInput from "@mui/material/OutlinedInput";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

import { Eye as EyeIcon } from "@phosphor-icons/react/dist/ssr/Eye";
import { EyeSlash as EyeSlashIcon } from "@phosphor-icons/react/dist/ssr/EyeSlash";

import { Controller, SubmitHandler, useForm } from "react-hook-form";
import { useDispatch, useSelector } from "@/hooks/redux";
import { z as zod } from "zod";

import { authClient } from "@/lib/auth/client";
import { useUser } from "@/hooks/use-user";
import { toast } from "@/lib/custom-toast";
import { setCsrfToken } from "@/lib/auth/csrf";

import Button from '../CommonComponents/button-comp';


import { Link, useLocation, useNavigate } from "react-router";
import { paths } from "@/utils/paths";
import { getLocalStorage, setLocalStorage } from "@/utils/auth";
import { RootState } from "@/state/store";
import { CompanyInfoBody } from "@/types/domain";




const schema = zod.object({
  // email: zod.string().min(1, { message: 'Email is required' }).email(),
  email: zod.string().min(1, { message: "Username is required" }),
  password: zod.string().min(6, { message: "Enter a password with at least 6 characters " }),
});

type Values = zod.infer<typeof schema>;

const defaultValues = { email: "", password: "" } satisfies Values;

export function SignInForm({ user: _user }: { user?: boolean } = {}): React.JSX.Element {
  const navigate = useNavigate();

  const { checkSession } = useUser();
  const location = useLocation();
  const pathname = location.pathname;
  const { companyInfo } = useSelector((state: RootState) => state?.Account);
  const [showPassword, setShowPassword] = React.useState<boolean>();

  const [isPending, setIsPending] = React.useState<boolean>(false);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({ defaultValues, resolver: zodResolver(schema) });

  type Values = {
    email: string;
    password: string;
  }

  // const slug = pathname?.split("/")[1];

  const rawSlug = pathname?.split("/")[1];
  const params = new URLSearchParams(location.search);
  const queryAlias = params.get("company") || params.get("alias") || params.get("company_alias");
  const slugAlias = rawSlug?.startsWith("login-")
    ? rawSlug.replace("login-", "")
    : rawSlug?.startsWith("register-")
      ? rawSlug.replace("register-", "")
      : rawSlug?.startsWith("reset-password-")
        ? rawSlug.replace("reset-password-", "")
        : rawSlug?.startsWith("forgot-login-")
          ? rawSlug.replace("forgot-login-", "")
          : rawSlug?.startsWith("onetime-payment-")
            ? rawSlug.replace("onetime-payment-", "")
            : null;
  const storedAlias = (getLocalStorage("alias-details") as { alias?: string } | null)?.alias;

  const isCompanySpecificLogin = Boolean(
    (rawSlug?.startsWith("login-") && rawSlug !== "login") ||
    queryAlias ||
    (pathname !== "/login" && companyInfo?.company?.alias)
  );

  const effectiveCompanyAlias = isCompanySpecificLogin
    ? (companyInfo?.company?.alias || slugAlias || queryAlias || (rawSlug !== "login" ? storedAlias : undefined) || "").trim()
    : undefined;

  const effectiveAlias = effectiveCompanyAlias || (rawSlug !== "login" ? storedAlias : undefined);
  const alias = effectiveAlias || "";

  const hasShownActivationToastRef = React.useRef(false);

  React.useEffect(() => {
    if (hasShownActivationToastRef.current) return;

    const params = new URLSearchParams(location.search);
    const getNormParam = (key: string) => (params.get(key) || "").trim().toLowerCase();

    const failedStatuses = new Set(["0", "false", "failed", "fail", "error", "invalid", "expired"]);
    const hasActivationError =
      failedStatuses.has(getNormParam("activated")) ||
      failedStatuses.has(getNormParam("account_activated")) ||
      failedStatuses.has(getNormParam("activation")) ||
      failedStatuses.has(getNormParam("status")) ||
      failedStatuses.has(getNormParam("activate")) ||
      failedStatuses.has(getNormParam("accountActivated")) ||
      Boolean(params.get("activation_error")) ||
      Boolean(params.get("activationError")) ||
      Boolean(params.get("error"));

    const hasActivatedParam =
      !hasActivationError &&
      (getNormParam("activated") === "true" ||
        getNormParam("activated") === "1" ||
        getNormParam("account_activated") === "true" ||
        getNormParam("account_activated") === "1" ||
        getNormParam("activation") === "true" ||
        getNormParam("activation") === "1" ||
        getNormParam("activation") === "success" ||
        getNormParam("status") === "activated" ||
        getNormParam("activate") === "true" ||
        getNormParam("accountActivated") === "true");

    if (hasActivationError) {
      hasShownActivationToastRef.current = true;
      const rawErrorText =
        params.get("message") ||
        params.get("error_message") ||
        params.get("activation_error") ||
        params.get("activationError") ||
        params.get("error");
      const errorMessage =
        rawErrorText &&
        !["1", "0", "true", "false"].includes(rawErrorText.trim().toLowerCase())
          ? rawErrorText.trim()
          : "Your account activation link is invalid or has expired. Please request a new activation link or contact support.";

      toast.error(errorMessage);
      setError("root", { type: "server", message: errorMessage });

      [
        "activated",
        "account_activated",
        "activation",
        "status",
        "activate",
        "accountActivated",
        "activation_error",
        "activationError",
        "error",
        "error_message",
        "message",
      ].forEach((k) => params.delete(k));
      const newSearch = params.toString() ? `?${params.toString()}` : "";
      navigate(`${pathname}${newSearch}`, { replace: true });
      return;
    }

    if (hasActivatedParam) {
      hasShownActivationToastRef.current = true;
      toast.success("Thank you for activating your account. You may now log in.");

      [
        "activated",
        "account_activated",
        "activation",
        "status",
        "activate",
        "accountActivated",
      ].forEach((k) => params.delete(k));
      const newSearch = params.toString() ? `?${params.toString()}` : "";
      navigate(`${pathname}${newSearch}`, { replace: true });
    }
  }, [location.search, pathname, navigate, setError]);

  const handleRegisterClick = async () => {
    if (effectiveAlias) {
      navigate(paths.auth.registerWithAlias(effectiveAlias));
    } else {
      navigate("/sign-up");
    }
  };




  const onSubmit: SubmitHandler<Values> = React.useCallback(
    async (values): Promise<void> => {
      setIsPending(true);

      try {
        const loginPayload: { email: string; password: string; company_alias?: string } = {
          email: values.email,
          password: values.password,
        };
        if (isCompanySpecificLogin && effectiveCompanyAlias) {
          loginPayload.company_alias = effectiveCompanyAlias;
        }

        const { error } = await authClient.signInWithPassword(
          loginPayload,
          (res) => successCallBack(res, companyInfo)
        );

        if (error) {
          setError("root", { type: "server", message: error });
          setIsPending(false);
          return;
        }


      } catch (error: unknown) {
        const message =
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.";

        setError("root", { type: "server", message });
      } finally {
        setIsPending(false);
      }
    },
    [checkSession, setError, companyInfo, isCompanySpecificLogin, effectiveCompanyAlias]
  );

  const dispatch = useDispatch();

  type AuthResponse = {
    body?: {
      alias?: string;
      is_verified?: number;
      is_two_fa_required?: boolean;
      number_of_days_for_confirmation?: number;
      csrf_token?: string;
    };
  };

  const successCallBack = async (res: AuthResponse, companyInfo: CompanyInfoBody | null) => {
    if (res?.body?.csrf_token) {
      setCsrfToken(res.body.csrf_token);
    }
    dispatch(resetDashboardStore());
    dispatch(resetPaymentStore());
    dispatch(setUserInfo(res));
    if (pathname?.split("/")[1] !== "login" && pathname?.includes("login")) {

      setLocalStorage("alias-details", companyInfo?.company);

    } else {
      setLocalStorage("alias-details", null);

    }
    const companyAlias = res?.body?.alias || "intuityfe";
    if (res?.body?.is_verified == 1 && !res?.body?.is_two_fa_required && res?.body?.number_of_days_for_confirmation) {
      await checkSession?.();

      if (pathname?.split("/")[2] !== "auth") {
        navigate(paths.dashboard.overview(companyAlias));
      } else {
        navigate(`/${companyAlias}/dashboard`);
      }
    } else {

      navigate(paths.auth.confirmInfo(companyAlias));
    }
  };
  const [usernameFocused, setUsernameFocused] = React.useState(false);
  const [passwordFocused, setPasswordFocused] = React.useState(false);
  return (

    <Stack spacing={3}>
      {/* Header */}
      <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
        <Box
          sx={{
            width: 52,
            height: 52,
            borderRadius: "50%",
            backgroundColor: "#e8f0fb",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <User size={26} color={colors.blue} weight="regular" />
        </Box>
        <Box>
          <Typography variant="h5" fontWeight={700}>
            Welcome Back
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Login to access your account
          </Typography>
        </Box>
      </Box>

      <form onSubmit={handleSubmit(onSubmit)}>
        <Stack spacing={0}>
          {/* Username */}
          <Controller
            control={control}
            name="email"
            render={({ field }) => (
              <FormControl error={Boolean(errors.email)}>
                <InputLabel shrink={usernameFocused || Boolean(field.value)}
                  sx={{
                    "&:not(.MuiInputLabel-shrink)": {
                      left: "36px", // push placeholder right when not focused/filled
                    },
                  }}
                >
                  Username
                </InputLabel>
                <OutlinedInput
                  {...field}
                  notched={usernameFocused || Boolean(field.value)}
                  label="Username"
                  type="text"
                  onFocus={() => setUsernameFocused(true)}
                  onBlur={() => {
                    field.onBlur();
                    setUsernameFocused(false);
                  }}
                  startAdornment={
                    <User
                      size={18}
                      color="#9aa5b4"
                      weight="regular"
                      style={{ marginRight: 8 }}
                    />
                  }
                />
                <FormHelperText sx={{ minHeight: "20px" }}>
                  {errors?.email?.message ?? ""}
                </FormHelperText>
              </FormControl>
            )}
          />

          {/* Password */}
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <FormControl error={Boolean(errors.password)}>
                <InputLabel shrink={passwordFocused || Boolean(field.value)}
                  sx={{
                    "&:not(.MuiInputLabel-shrink)": {
                      left: "36px", // push placeholder right when not focused/filled
                    },
                  }}
                >
                  Password
                </InputLabel>
                <OutlinedInput
                  {...field}
                  notched={passwordFocused || Boolean(field.value)}
                  label="Password"
                  type={showPassword ? "text" : "password"}
                  onFocus={() => setPasswordFocused(true)}
                  onBlur={() => {
                    field.onBlur();
                    setPasswordFocused(false);
                  }}
                  startAdornment={
                    <Lock
                      size={18}
                      color="#9aa5b4"
                      weight="regular"
                      style={{ marginRight: 8 }}
                    />
                  }
                  endAdornment={
                    showPassword ? (
                      <EyeIcon
                        cursor="pointer"
                        fontSize="var(--icon-fontSize-md)"
                        onClick={() => setShowPassword(false)}
                      />
                    ) : (
                      <EyeSlashIcon
                        cursor="pointer"
                        fontSize="var(--icon-fontSize-md)"
                        onClick={() => setShowPassword(true)}
                      />
                    )
                  }
                />
                <FormHelperText sx={{ minHeight: "20px" }}>
                  {errors?.password?.message ?? ""}
                </FormHelperText>
              </FormControl>

            )}
          />

          {/* Important Notice Box */}
          {/* <Box
          sx={{
            display: "flex",
            alignItems: "flex-start",
            gap: 1.5,
            backgroundColor: "#eff6ff",
            border: "1px solid #dbeafe",
            borderRadius: "10px",
            px: 1.5,
            py: 1.5,
            mb: 2,
          }}
        >
          <Info
            size={20}
            color={colors.blue}
            weight="regular"
            style={{ flexShrink: 0, marginTop: 2 }}
          />
          <Typography variant="body2" color="text.primary">
            <strong>Important:</strong> A convenience or service fee may be
            charged by the payment processor for credit/debit card, e-check or
            ACH online payments. The fee amount will be displayed before you
            complete your transaction.
          </Typography>
        </Box> */}

          {/* Register Now */}
          {/* {alias?.[1] && ( */}
          {alias && alias !== 'login' && (
            <Typography variant="body2" sx={{ mb: 2 }}>
              Don't have an account?{" "}
              <span
                onClick={handleRegisterClick}
                style={{
                  color: colors.blue,
                  cursor: "pointer",
                  fontWeight: 700,
                  textDecoration: "none",
                }}
              >
                Register Now
              </span>{" "}
              to view your account details
            </Typography>
          )}

          {errors.root && (
            <Alert color="error" sx={{ mb: 1 }}>
              {errors.root.message}
            </Alert>
          )}

          {/* Divider + links */}
          {/* <Box
            sx={{
              display: "flex",
              alignItems: "center",
              // ml: { xs: 0, sm: 2 },
              mb: 3,
              gap: 1,
            }}
          > */}
          <Box
            sx={{
              display: { xs: "none", sm: "flex" },
              alignItems: "center",
              mb: 3,
              gap: 1,
            }}
          >
            <Link
              to={paths.auth.resetPassword(effectiveAlias || undefined)}
              style={{
                color: colors.blue,
                textDecoration: "none",
                fontSize: "0.875rem",
              }}
            >
              Forgot password?
            </Link>

            {alias && alias !== "login" && (
              <>
                <Typography variant="body2" color="text.secondary">
                  |
                </Typography>

                <Link
                  to={paths.auth.forgotLogin(effectiveAlias || undefined)}
                  style={{
                    color: colors.blue,
                    textDecoration: "none",
                    fontSize: "0.875rem",
                  }}
                >
                  Forgot login username?
                </Link>
              </>
            )}
          </Box>

          {/* Login button + links row */}
          {/* <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              alignItems: { xs: "flex-start", sm: "center" },
              gap: { xs: 1.5, sm: 0 },
            }}
          > */}
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "row", sm: "row" },
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
              width: "100%",
            }}
          >
            <Button
              disabled={isPending}
              loading={isPending}
              onClick={handleSubmit(onSubmit)}
              type="submit"
              variant="contained"
              textTransform="none"
              bgColor={colors.blue}
              hoverBackgroundColor={colors["blue.3"]}
              hoverColor="white"
              style={{
                borderRadius: "12px",
                height: "44px",
                minWidth: "120px",
                fontWeight: 600,
                fontSize: "1rem",
              }}

            >
              <Lock size={18} style={{ marginRight: 8 }} weight="regular" />
              Login
            </Button>

            <Box
              sx={{
                display: { xs: "flex", sm: "none" },
                flexDirection: "column",
                alignItems: "flex-start",
                gap: 0.5,
              }}
            >
              <Link
                to={paths.auth.resetPassword(effectiveAlias || undefined)}
                style={{
                  color: colors.blue,
                  textDecoration: "none",
                  fontSize: "0.875rem",
                }}
              >
                Forgot password?
              </Link>

              {alias && alias !== "login" && (
                <Link
                  to={paths.auth.forgotLogin(effectiveAlias || undefined)}
                  style={{
                    color: colors.blue,
                    textDecoration: "none",
                    fontSize: "0.875rem",
                  }}
                >
                  Forgot login username?
                </Link>
              )}
            </Box>


          </Box>
        </Stack>
      </form>

    </Stack>
  );

}
