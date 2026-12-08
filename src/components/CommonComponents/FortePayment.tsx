import {
  ChangeEvent,
  FC,
  FormEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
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
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Grid,
  TextField,
  Typography,
} from "@mui/material";

interface FortePaymentSuccessPayload {
  token?: string;
  forte_token?: string;
  forte_response: ForteTokenResponse;
  cardNumber?: string;
  credit_card_number?: string;
  cardType?: string;
  card_type?: string;
  expiration: string;
  cardExpDate: string;
}

interface FortePaymentProps {
  onSuccess: (data: FortePaymentSuccessPayload) => void;
  apiLoginId?: string;
  jsUrl?: string;
  environment?: string;
  submitButtonLabel?: string;
}

interface CardFormErrors {
  cardNumber?: string;
  expireMonth?: string;
  expireYear?: string;
  cvv?: string;
}

interface ProcessorConfigItem {
  config_value?: string;
  api_login_id?: string;
  js_url?: string;
  environment?: string;
}

const MAX_CARD_DIGITS = 19;
const MIN_CARD_DIGITS = 13;

function extractDigits(value: string, maxLength?: number): string {
  const digits = value.replace(/\D/g, "");
  return typeof maxLength === "number" ? digits.slice(0, maxLength) : digits;
}

function formatCardNumber(digits: string): string {
  return extractDigits(digits, MAX_CARD_DIGITS).replace(/(\d{4})(?=\d)/g, "$1 ");
}

function getCursorIndexAfterDigits(formatted: string, digitCount: number): number {
  if (digitCount <= 0) {
    return 0;
  }
  let seen = 0;
  for (let i = 0; i < formatted.length; i += 1) {
    if (/\d/.test(formatted[i])) {
      seen += 1;
      if (seen === digitCount) {
        return i + 1;
      }
    }
  }
  return formatted.length;
}

const FortePayment: FC<FortePaymentProps> = ({
  onSuccess,
  apiLoginId: propApiLoginId,
  jsUrl: propJsUrl,
  environment: propEnvironment,
  submitButtonLabel = "Submit Payment",
}) => {
  const [cardNumber, setCardNumber] = useState("");
  const [expireMonth, setExpireMonth] = useState("");
  const [expireYear, setExpireYear] = useState("");
  const [cvv, setCvv] = useState("");
  const [errors, setErrors] = useState<CardFormErrors>({});
  const [submitting, setSubmitting] = useState(false);

  const cardInputRef = useRef<HTMLInputElement | null>(null);
  const pendingCursorRef = useRef<number | null>(null);
  const onSuccessRef = useRef(onSuccess);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);

  const paymentProcessorDetails = useSelector(
    (state: RootState) => state?.Account?.paymentProcessorDetails
  );

  const forteConfig = (
    paymentProcessorDetails?.forte_115?.[0] ||
    paymentProcessorDetails?.current_processor?.find(
      (p: ProcessorConfigItem) => p?.config_value?.includes("forte")
    ) ||
    paymentProcessorDetails?.forte?.[0] ||
    paymentProcessorDetails?.forte_ach_115?.[0]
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

  const handleTokenCreated = useCallback((response: ForteTokenResponse) => {
    setSubmitting(false);
    const expMonth = String(response.expire_month ?? "").padStart(2, "0");
    const fullYear = String(response.expire_year ?? "");
    const expYearFull = fullYear.length === 2 ? `20${fullYear}` : fullYear;
    const expYearShort = expYearFull.slice(-2);
    const formattedExpiration = `${expMonth}/${expYearFull}`;

    onSuccessRef.current({
      token: response.onetime_token,
      forte_token: response.onetime_token,
      forte_response: response,
      cardNumber: response.last_4,
      credit_card_number: response.last_4,
      cardType: response.card_type,
      card_type: response.card_type,
      expiration: formattedExpiration,
      cardExpDate: `${expMonth}${expYearShort}`,
    });
  }, []);

  const handleTokenFailed = useCallback((error: ForteErrorResponse) => {
    setSubmitting(false);
    console.error("Forte error:", error);
    alert(error?.response_description || "Payment failed");
  }, []);

  useEffect(() => {
    window.onTokenCreated = handleTokenCreated;
    window.onTokenFailed = handleTokenFailed;
  }, [handleTokenCreated, handleTokenFailed]);

  useLayoutEffect(() => {
    if (
      pendingCursorRef.current !== null &&
      cardInputRef.current &&
      document.activeElement === cardInputRef.current
    ) {
      const pos = pendingCursorRef.current;
      cardInputRef.current.setSelectionRange(pos, pos);
    }
    pendingCursorRef.current = null;
  }, [cardNumber]);

  const handleCardNumberChange = (e: ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const selectionStart = input.selectionStart ?? input.value.length;
    const digitsBeforeCursor = extractDigits(
      input.value.slice(0, selectionStart)
    ).length;

    const nextDigits = extractDigits(input.value, MAX_CARD_DIGITS);
    const nextFormatted = formatCardNumber(nextDigits);
    pendingCursorRef.current = getCursorIndexAfterDigits(
      nextFormatted,
      digitsBeforeCursor
    );

    setCardNumber(nextDigits);
    if (errors.cardNumber) {
      setErrors((prev) => ({ ...prev, cardNumber: undefined }));
    }
  };

  const handleExpireMonthChange = (e: ChangeEvent<HTMLInputElement>) => {
    const nextMonth = e.target.value;
    setExpireMonth(nextMonth);
    setErrors((prev) => ({
      ...prev,
      expireMonth: undefined,
      expireYear:
        prev.expireYear === "Card has expired" ? undefined : prev.expireYear,
    }));
  };

  const handleExpireYearChange = (e: ChangeEvent<HTMLInputElement>) => {
    const nextYear = e.target.value;
    setExpireYear(nextYear);
    setErrors((prev) => ({
      ...prev,
      expireYear: undefined,
      expireMonth:
        prev.expireMonth === "Card has expired" ? undefined : prev.expireMonth,
    }));
  };

  const handleCvvChange = (e: ChangeEvent<HTMLInputElement>) => {
    const nextCvv = extractDigits(e.target.value, 4);
    setCvv(nextCvv);
    if (errors.cvv) {
      setErrors((prev) => ({ ...prev, cvv: undefined }));
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: CardFormErrors = {};
    const cleanCardNumber = extractDigits(cardNumber);
    const cleanCvv = extractDigits(cvv);

    if (!cleanCardNumber) {
      nextErrors.cardNumber = "Card number is required";
    } else if (
      cleanCardNumber.length < MIN_CARD_DIGITS ||
      cleanCardNumber.length > MAX_CARD_DIGITS
    ) {
      nextErrors.cardNumber = "Enter a valid card number";
    }

    if (!expireMonth) {
      nextErrors.expireMonth = "Expiration month is required";
    }

    if (!expireYear) {
      nextErrors.expireYear = "Expiration year is required";
    }

    if (expireMonth && expireYear) {
      const now = new Date();
      const currentYr = now.getFullYear();
      const currentMo = now.getMonth() + 1;
      const selectedYr = Number(expireYear);
      const selectedMo = Number(expireMonth);

      if (
        selectedYr < currentYr ||
        (selectedYr === currentYr && selectedMo < currentMo)
      ) {
        nextErrors.expireMonth = "Card has expired";
      }
    }

    if (!cleanCvv) {
      nextErrors.cvv = "CVV is required";
    } else if (cleanCvv.length < 3 || cleanCvv.length > 4) {
      nextErrors.cvv = "CVV must be 3 or 4 digits";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e?: FormEvent<HTMLFormElement>) => {
    e?.preventDefault();

    if (!resolvedApiLoginId) {
      alert("Payment processor configuration is missing.");
      return;
    }

    if (!window.forte) {
      alert("Forte not loaded yet");
      return;
    }

    if (!validateForm()) {
      return;
    }

    const cleanCardNumber = extractDigits(cardNumber);
    const cleanCvv = extractDigits(cvv);

    setSubmitting(true);
    try {
      window.forte
        .createToken({
          api_login_id: resolvedApiLoginId,
          card_number: cleanCardNumber,
          expire_month: expireMonth,
          expire_year: expireYear,
          cvv: cleanCvv,
        })
        .success(handleTokenCreated)
        .error(handleTokenFailed);
    } catch (err) {
      setSubmitting(false);
      console.error("Forte createToken failed:", err);
      alert("Unable to process card details. Please try again.");
    }
  };

  const currentYear = new Date().getFullYear();
  const formattedCardNumber = formatCardNumber(cardNumber);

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
          maxWidth: 500,
          borderRadius: 3,
          boxShadow: 4,
        }}
      >
        <CardContent sx={{ p: { xs: 2, sm: 3 } }}>
          <Typography
            variant="h6"
            fontWeight={600}
            mb={2.5}
            textAlign="center"
          >
            Credit Card
          </Typography>

          <form id="forte-payment-form" onSubmit={handleSubmit} noValidate>
            <Grid container spacing={2}>
              {/* Card Number */}
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="Card Number"
                  variant="outlined"
                  type="text"
                  value={formattedCardNumber}
                  onChange={handleCardNumberChange}
                  error={Boolean(errors.cardNumber)}
                  helperText={errors.cardNumber}
                  inputRef={cardInputRef}
                  inputProps={{
                    "forte-data": "card_number",
                    inputMode: "numeric",
                    pattern: "[0-9 ]*",
                    autoComplete: "cc-number",
                    maxLength: 23,
                    style: { fontSize: "16px" },
                  }}
                />
              </Grid>

              {/* Exp Month */}
              <Grid item xs={6}>
                <TextField
                  select
                  fullWidth
                  label="Exp Month"
                  variant="outlined"
                  value={expireMonth}
                  onChange={handleExpireMonthChange}
                  error={Boolean(errors.expireMonth)}
                  helperText={errors.expireMonth}
                  InputLabelProps={{ shrink: true }}
                  SelectProps={{ native: true }}
                  inputProps={{
                    "forte-data": "expire_month",
                    "aria-label": "Expiration Month",
                    autoComplete: "cc-exp-month",
                  }}
                  sx={{
                    "& .MuiNativeSelect-select": {
                      fontSize: "16px",
                    },
                  }}
                >
                  <option value="">Month</option>
                  {Array.from({ length: 12 }, (_, i) => {
                    const monthValue = String(i + 1);
                    const monthLabel = String(i + 1).padStart(2, "0");
                    return (
                      <option key={monthValue} value={monthValue}>
                        {monthLabel}
                      </option>
                    );
                  })}
                </TextField>
              </Grid>

              {/* Exp Year */}
              <Grid item xs={6}>
                <TextField
                  select
                  fullWidth
                  label="Exp Year"
                  variant="outlined"
                  value={expireYear}
                  onChange={handleExpireYearChange}
                  error={Boolean(errors.expireYear)}
                  helperText={errors.expireYear}
                  InputLabelProps={{ shrink: true }}
                  SelectProps={{ native: true }}
                  inputProps={{
                    "forte-data": "expire_year",
                    "aria-label": "Expiration Year",
                    autoComplete: "cc-exp-year",
                  }}
                  sx={{
                    "& .MuiNativeSelect-select": {
                      fontSize: "16px",
                    },
                  }}
                >
                  <option value="">Year</option>
                  {Array.from({ length: 12 }, (_, i) => {
                    const year = String(currentYear + i);
                    return (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    );
                  })}
                </TextField>
              </Grid>

              {/* CVV */}
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  label="CVV"
                  variant="outlined"
                  type="text"
                  value={cvv}
                  onChange={handleCvvChange}
                  error={Boolean(errors.cvv)}
                  helperText={errors.cvv}
                  inputProps={{
                    "forte-data": "cvv",
                    inputMode: "numeric",
                    pattern: "[0-9]*",
                    autoComplete: "cc-csc",
                    maxLength: 4,
                    style: { fontSize: "16px" },
                  }}
                />
              </Grid>

              {/* Submit */}
              <Grid item xs={12}>
                <Button
                  type="submit"
                  fullWidth
                  variant="contained"
                  size="large"
                  disabled={!ready || submitting}
                  sx={{
                    mt: 1,
                    py: 1.5,
                    fontWeight: 600,
                    borderRadius: 2,
                  }}
                >
                  {submitting
                    ? "Processing..."
                    : ready
                      ? submitButtonLabel
                      : "Loading..."}
                </Button>
              </Grid>
            </Grid>
          </form>
        </CardContent>
      </Card>
    </Box>
  );
};

export default FortePayment;
