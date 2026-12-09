import {
  ChangeEvent,
  FC,
  FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useSelector } from "@/hooks/redux";
import {
  ForteErrorResponse,
  ForteTokenResponse,
  useForteSdk,
} from "@/hooks/use-forte-sdk";
import { RootState } from "@/state/store";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  CircularProgress,
  FormControlLabel,
  Grid,
  TextField,
  Typography,
} from "@mui/material";

interface ForteACHSuccessPayload {
  token?: string;
  forte_token?: string;
  forte_response: ForteTokenResponse;
  accountNumber?: string;
  routingNumber?: string;
  accountType: string;
}

interface ForteACHProps {
  onSuccess: (data: ForteACHSuccessPayload) => void;
  invoiceId?: string | null;
  amount: string;
  convenience_fee: string;
  apiLoginId?: string;
  jsUrl?: string;
  environment?: string;
  submitButtonLabel?: string;
}

interface BankFormErrors {
  routingNumber?: string;
  accountNumber?: string;
  accountOwnership?: string;
  accountType?: string;
  authorized?: string;
}

interface ProcessorConfigItem {
  config_value?: string;
  api_login_id?: string;
  js_url?: string;
  environment?: string;
}

const DEFAULT_ACCOUNT_OWNERSHIP = "personal";
const DEFAULT_ACCOUNT_TYPE = "c";

function extractDigits(value: string, maxLength?: number): string {
  const digits = value.replace(/\D/g, "");
  return typeof maxLength === "number" ? digits.slice(0, maxLength) : digits;
}

const ForteACH: FC<ForteACHProps> = ({
  onSuccess,
  apiLoginId: propApiLoginId,
  jsUrl: propJsUrl,
  environment: propEnvironment,
  submitButtonLabel = "CONTINUE",
}) => {
  const [authorized, setAuthorized] = useState(false);
  const [routingNumber, setRoutingNumber] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  // Forte only accepts "c" / "s" for account_type, so ownership is captured separately
  const [accountOwnership, setAccountOwnership] = useState(
    DEFAULT_ACCOUNT_OWNERSHIP
  );
  const [accountType, setAccountType] = useState(DEFAULT_ACCOUNT_TYPE);
  const [errors, setErrors] = useState<BankFormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const onSuccessRef = useRef(onSuccess);
  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  const paymentProcessorDetails = useSelector(
    (state: RootState) => state?.Account?.paymentProcessorDetails
  );

  const forteConfig = (
    paymentProcessorDetails?.forte_ach_115?.[0] ||
    paymentProcessorDetails?.forte_115?.[0] ||
    paymentProcessorDetails?.current_processor_ach?.find(
      (p: ProcessorConfigItem) => p?.config_value?.includes("forte")
    ) ||
    paymentProcessorDetails?.forte_ach?.[0] ||
    paymentProcessorDetails?.forte?.[0]
  ) as ProcessorConfigItem | undefined;

  const resolvedApiLoginId = propApiLoginId || forteConfig?.api_login_id;
  const resolvedEnvironment =
    propEnvironment || forteConfig?.environment || "sandbox";
  const resolvedJsUrl =
    propJsUrl ||
    forteConfig?.js_url ||
    (resolvedEnvironment === "live" || resolvedEnvironment === "production"
      ? "https://api.forte.net/js/v1"
      : "https://sandbox.forte.net/api/js/v1");

  const ready = useForteSdk(resolvedApiLoginId, resolvedJsUrl);

  // our own API still expects the legacy PC / PS / BC / BS codes
  const legacyAccountType =
    (accountOwnership === "business" ? "B" : "P") +
    (accountType === "s" ? "S" : "C");

  const routingRef = useRef(routingNumber);
  const legacyAccountTypeRef = useRef(legacyAccountType);
  useEffect(() => {
    routingRef.current = routingNumber;
  }, [routingNumber]);
  useEffect(() => {
    legacyAccountTypeRef.current = legacyAccountType;
  }, [legacyAccountType]);

  const handleTokenCreated = useCallback((response: ForteTokenResponse) => {
    setSubmitting(false);
    onSuccessRef.current({
      token: response.onetime_token,
      forte_token: response.onetime_token,
      forte_response: response,
      accountNumber: response.last_4,
      routingNumber: response.routing_number ?? routingRef.current,
      accountType: legacyAccountTypeRef.current,
    });
  }, []);

  const handleTokenFailed = useCallback((error: ForteErrorResponse) => {
    setSubmitting(false);
    console.error("Forte ACH error:", error);
    alert(error?.response_description || "ACH Payment failed");
  }, []);

  useEffect(() => {
    window.onACHTokenCreated = handleTokenCreated;
    window.onACHTokenFailed = handleTokenFailed;
  }, [handleTokenCreated, handleTokenFailed]);

  const validateRoutingNumber = (val: string): string | undefined => {
    const digits = extractDigits(val);
    if (!digits) return "Routing number is required.";
    if (digits.length !== 9) return "Routing number must be 9 digits.";
    return undefined;
  };

  const validateAccountNumber = (val: string): string | undefined => {
    const digits = extractDigits(val);
    if (!digits) return "Account number is required.";
    if (digits.length < 4 || digits.length > 17) {
      return "Account number must be 4–17 digits long.";
    }
    return undefined;
  };

  const isRequiredFieldsValid =
    !validateRoutingNumber(routingNumber) &&
    !validateAccountNumber(accountNumber) &&
    Boolean(accountOwnership) &&
    Boolean(accountType);

  const validateForm = (): boolean => {
    const nextErrors: BankFormErrors = {
      routingNumber: validateRoutingNumber(routingNumber),
      accountNumber: validateAccountNumber(accountNumber),
      accountOwnership: accountOwnership
        ? undefined
        : "Please select account ownership.",
      accountType: accountType ? undefined : "Please select an account type.",
      authorized: authorized ? undefined : "Please authorize before continuing.",
    };

    const filteredErrors: BankFormErrors = {};
    (Object.keys(nextErrors) as Array<keyof BankFormErrors>).forEach((key) => {
      if (nextErrors[key]) {
        filteredErrors[key] = nextErrors[key];
      }
    });

    setErrors(filteredErrors);
    return Object.keys(filteredErrors).length === 0;
  };

  const handleRoutingChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digits = extractDigits(e.target.value, 9);
    setRoutingNumber(digits);
    if (errors.routingNumber) {
      setErrors((prev) => ({ ...prev, routingNumber: undefined }));
    }
  };

  const handleAccountChange = (e: ChangeEvent<HTMLInputElement>) => {
    const digits = extractDigits(e.target.value, 17);
    setAccountNumber(digits);
    if (errors.accountNumber) {
      setErrors((prev) => ({ ...prev, accountNumber: undefined }));
    }
  };

  const handleSubmit = (e?: FormEvent<HTMLFormElement>) => {
    e?.preventDefault();

    if (!resolvedApiLoginId) {
      alert("Payment processor configuration is missing.");
      return;
    }

    if (!window.forte) {
      alert("Forte not loaded");
      return;
    }

    if (!validateForm()) {
      return;
    }

    const account_number = extractDigits(accountNumber);
    const routing_number = extractDigits(routingNumber);

    setSubmitting(true);
    try {
      window.forte
        .createToken({
          api_login_id: resolvedApiLoginId,
          account_number,
          routing_number,
          account_type: accountType,
        })
        .success(handleTokenCreated)
        .error(handleTokenFailed);
    } catch (err) {
      setSubmitting(false);
      console.error("Forte ACH createToken failed:", err);
      alert("Unable to process bank account details. Please try again.");
    }
  };

  const handleReset = () => {
    setRoutingNumber("");
    setAccountNumber("");
    setAccountOwnership(DEFAULT_ACCOUNT_OWNERSHIP);
    setAccountType(DEFAULT_ACCOUNT_TYPE);
    setAuthorized(false);
    setErrors({});
  };

  if (!resolvedApiLoginId) {
    return (
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          py: 8,
          px: 2,
        }}
      >
        <CircularProgress size={32} sx={{ mb: 2 }} />
        <Typography variant="body2" color="text.secondary">
          Loading payment processor configuration...
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        display: "flex",
        justifyContent: "center",
        width: "100%",
        px: { xs: 0.5, sm: 2 },
        py: { xs: 1, sm: 3 },
      }}
    >
      <Card
        sx={{
          width: "100%",
          maxWidth: 600,
          borderRadius: 3,
          boxShadow: 3,
        }}
      >
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          {/* Warning */}
          <Alert
            severity="warning"
            icon={false}
            sx={{
              mb: 2.5,
              px: 1,
              fontWeight: 600,
              justifyContent: "center",
              backgroundColor: "transparent",
              color: "red",
              textAlign: "center",
            }}
          >
            ⚠️ WARNING! Only click this button ONCE!
          </Alert>

          <form id="forte-ach-form" onSubmit={handleSubmit} noValidate>
            <Grid container spacing={2.5}>
              {/* Routing Number */}
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Routing Number"
                  variant="standard"
                  type="text"
                  value={routingNumber}
                  onChange={handleRoutingChange}
                  onBlur={() => {
                    if (routingNumber) {
                      const err = validateRoutingNumber(routingNumber);
                      setErrors((prev) => ({ ...prev, routingNumber: err }));
                    }
                  }}
                  error={Boolean(errors.routingNumber)}
                  helperText={errors.routingNumber}
                  inputProps={{
                    "forte-data": "routing_number",
                    inputMode: "numeric",
                    pattern: "[0-9]*",
                    maxLength: 9,
                    style: { fontSize: "16px" },
                  }}
                />
              </Grid>

              {/* Account Number */}
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Account Number"
                  variant="standard"
                  type="text"
                  value={accountNumber}
                  onChange={handleAccountChange}
                  onBlur={() => {
                    if (accountNumber) {
                      const err = validateAccountNumber(accountNumber);
                      setErrors((prev) => ({ ...prev, accountNumber: err }));
                    }
                  }}
                  error={Boolean(errors.accountNumber)}
                  helperText={errors.accountNumber}
                  inputProps={{
                    "forte-data": "account_number",
                    inputMode: "numeric",
                    pattern: "[0-9]*",
                    maxLength: 17,
                    style: { fontSize: "16px" },
                  }}
                />
              </Grid>

              {/* Account Ownership */}
              <Grid item xs={12}>
                <TextField
                  select
                  fullWidth
                  label="Account Ownership"
                  variant="standard"
                  value={accountOwnership}
                  onChange={(e) => {
                    setAccountOwnership(e.target.value);
                    if (errors.accountOwnership) {
                      setErrors((prev) => ({
                        ...prev,
                        accountOwnership: undefined,
                      }));
                    }
                  }}
                  error={Boolean(errors.accountOwnership)}
                  helperText={errors.accountOwnership}
                  InputLabelProps={{ shrink: true }}
                  SelectProps={{ native: true }}
                  inputProps={{
                    "aria-label": "Account Ownership",
                  }}
                  sx={{
                    "& .MuiNativeSelect-select": {
                      fontSize: "16px",
                    },
                  }}
                >
                  <option value="personal">Personal Bank Account</option>
                  <option value="business">Business Bank Account</option>
                </TextField>
              </Grid>

              {/* Account Type */}
              <Grid item xs={12}>
                <TextField
                  select
                  fullWidth
                  label="Account Type"
                  variant="standard"
                  value={accountType}
                  onChange={(e) => {
                    setAccountType(e.target.value);
                    if (errors.accountType) {
                      setErrors((prev) => ({
                        ...prev,
                        accountType: undefined,
                      }));
                    }
                  }}
                  error={Boolean(errors.accountType)}
                  helperText={errors.accountType}
                  InputLabelProps={{ shrink: true }}
                  SelectProps={{ native: true }}
                  inputProps={{
                    "forte-data": "account_type",
                    "aria-label": "Account Type",
                  }}
                  sx={{
                    "& .MuiNativeSelect-select": {
                      fontSize: "16px",
                    },
                  }}
                >
                  <option value="c">Checking</option>
                  <option value="s">Savings</option>
                </TextField>
              </Grid>

              {/* Authorization */}
              <Grid item xs={12}>
                <FormControlLabel
                  sx={{
                    alignItems: "flex-start",
                    mx: 0,
                    width: "100%",
                    cursor: "pointer",
                    userSelect: "none",
                  }}
                  control={
                    <Checkbox
                      checked={authorized}
                      onChange={(e) => {
                        setAuthorized(e.target.checked);
                        if (errors.authorized) {
                          setErrors((prev) => ({
                            ...prev,
                            authorized: undefined,
                          }));
                        }
                      }}
                      inputProps={{
                        "aria-label": "Authorize bank account enrollment",
                      }}
                      sx={{
                        p: 1,
                        mt: -0.5,
                        mr: 0.5,
                        minWidth: 40,
                        minHeight: 40,
                      }}
                    />
                  }
                  label={
                    <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                      SANDBOX - I authorize Creative Technologies - Eldorado to
                      store and enroll the bank account indicated in this form
                      for payment of one-time and/or auto recurring transactions
                      for amounts due on my utility account on or before the due
                      date. I understand that the authorization will remain in
                      effect until I cancel it and that payments may be withdrawn
                      from my account on the same or next banking business day
                      after it is originated.
                    </Typography>
                  }
                />
                {errors.authorized && (
                  <Typography
                    variant="caption"
                    color="error"
                    sx={{ display: "block", mt: 0.5 }}
                  >
                    {errors.authorized}
                  </Typography>
                )}
              </Grid>

              {/* Continue Button */}
              <Grid item xs={12}>
                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  size="large"
                  disabled={
                    !ready || !authorized || !isRequiredFieldsValid || submitting
                  }
                  sx={{
                    mt: 1,
                    py: 1.6,
                    borderRadius: 3,
                    fontWeight: 600,
                    fontSize: "1rem",
                    textTransform: "uppercase",
                  }}
                >
                  {submitting
                    ? "Processing..."
                    : ready
                      ? submitButtonLabel
                      : "Loading..."}
                </Button>
              </Grid>
              <Grid item xs={12}>
                <Button
                  type="button"
                  fullWidth
                  variant="outlined"
                  size="large"
                  onClick={handleReset}
                  disabled={submitting}
                  sx={{
                    py: 1.6,
                    borderRadius: 3,
                    fontWeight: 600,
                    fontSize: "1rem",
                    textTransform: "uppercase",
                  }}
                >
                  RESET
                </Button>
              </Grid>
            </Grid>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
};

export default ForteACH;
