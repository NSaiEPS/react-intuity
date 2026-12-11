import React, { useReducer, useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  RadioGroup,
  Radio,
  FormControlLabel,
  Typography,
  Box,
  Stack,
} from "@mui/material";
import { Button } from "nsaicomponents";
import { colors, getFirstEmail } from "@/utils";
// import { X } from "@phosphor-icons/react";
import VerifyModal from "../CommonComponents/verify-modal";
import { useDispatch, useSelector } from "@/hooks/redux";
import { RootState } from "@/state/store";
import { getLocalStorage, IntuityUser } from "@/utils/auth";
import { updateAccountInfo } from "@/state/features/accountSlice";
import { toast } from "@/lib/custom-toast";

// -------------------- Types --------------------
interface CustomerData {
  acctnum: number;
  phone_no?: string;
  phone?: string;
  is_phone_verified?: number;
  email?: string;
  customer_name: string;
}

interface TwoFAModalProps {
  open: boolean;
  onClose: () => void;
  customerData: CustomerData;
  onSuccess?: () => void;
}

interface State {
  method: string;
  isVerifyModalOpen: boolean;
}

type Action =
  | { type: "SET_METHOD"; payload: string }
  | { type: "OPEN_VERIFY_MODAL" }
  | { type: "CLOSE_VERIFY_MODAL" };

const maskPhone = (phone?: string) =>
  phone ? `xxx-xxx-${phone.slice(-4)}` : "xx-xxx-";

const maskEmail = (email?: string) =>
  email ? `Email (xxxxxxx${email.slice(-6)})` : "Email (xxxxxxx";

/** Returns true if the value contains exactly 10 digits (ignoring formatting). */
const isValidPhone = (phone?: string) =>
  /^\d{10}$/.test((phone ?? "").replace(/\D/g, ""));

const initialState: State = {
  method: "",
  isVerifyModalOpen: false,
};

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "SET_METHOD":
      return { ...state, method: action.payload };
    case "OPEN_VERIFY_MODAL":
      return { ...state, isVerifyModalOpen: true };
    case "CLOSE_VERIFY_MODAL":
      return { ...state, isVerifyModalOpen: false };
    default:
      return state;
  }
}

export default function TwoFAModal({
  open,
  onClose,
  customerData,
  onSuccess,
}: TwoFAModalProps) {
  const [state, dispatchLocal] = useReducer(reducer, initialState);

  const confirmInfo = useSelector((s: RootState) => s?.Account?.confirmInfo);
  const { twoFactorLoading } = useSelector(
    (s: RootState) => s?.Account
  );

  const [otpMessage, setOtpMessage] = useState<string>("")

  const raw = getLocalStorage("intuity-user");
  const stored: IntuityUser | null =
    typeof raw === "object" && raw !== null ? (raw as IntuityUser) : null;

  const roleId = stored?.body?.acl_role_id ?? "";
  const userId = stored?.body?.customer_id ?? "";

  const dispatch = useDispatch();

  // phone_no takes priority; fall back to phone
  const effectivePhone = customerData?.phone_no || customerData?.phone;
  const effectiveEmail = customerData?.email || stored?.body?.email || (stored as any)?.email;

  const handleSendCode = () => {
    if (!state.method) {
      toast.warning("Please select the method");
      return;
    }

    const formData = new FormData();
    formData.append("id", userId);
    formData.append("2fa", "1");
    formData.append("model_open", "13");
    formData.append("acl_role_id", roleId);
    formData.append("customer_id", userId);
    formData.append("selected_value", state.method);

    if (state.method === "text_message") {
      formData.append("phone_no", effectivePhone ?? "");
      formData.append("country_code", "1");
    } else if (state.method === "email") {
      formData.append("email", effectiveEmail ?? "");
    }

    dispatch(
      updateAccountInfo(formData, true, (data) => {
        setOtpMessage(data?.message)
        dispatchLocal({ type: "OPEN_VERIFY_MODAL" })
      }, "2fa"
      )
    );
  };

  const onVerifyText = () => { };

  // Text message: valid 10-digit phone AND is_phone_verified === 1
  // Phone call:   valid 10-digit phone (no verification required)
  // Email:        always shown
  const methods = [
    ...(customerData?.phone_no && customerData?.is_phone_verified === 1
      ? [{ value: "text_message", label: `Text message (${maskPhone(effectivePhone)})` }]
      : []),
    ...(isValidPhone(effectivePhone)
      ? [{ value: "phone_call", label: `Phone call (${maskPhone(effectivePhone)})` }]
      : []),
    { value: "email", label: maskEmail(getFirstEmail(effectiveEmail)) },
  ];

  return (
    <Dialog
      open={open}
      maxWidth="sm"
      fullWidth
    //  onClose={onClose}
    >
      <DialogTitle>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
        >
          <Typography variant="h5" fontWeight={600}>
            Two Step Verification Login <br />(Account No. {customerData?.acctnum ?? ""})
          </Typography>
          {/* <IconButton aria-label="close" onClick={onClose}>
            <X size={24} color={colors.blue} />
          </IconButton> */}
        </Stack>
      </DialogTitle>

      <DialogContent dividers>
        <Typography gutterBottom>
          To verify your identity, we need to send an authorization code to you.
        </Typography>

        <Typography fontWeight={500} mb={2}>
          {customerData?.phone_no ? maskPhone(customerData?.phone_no) : ""}
        </Typography>

        <Typography gutterBottom>How would you like to receive it?</Typography>

        <RadioGroup
          value={state.method}
          onChange={(e) =>
            dispatchLocal({ type: "SET_METHOD", payload: e.target.value })
          }
          sx={{ mb: 2 }}
        >
          {methods.map((m) => (
            <FormControlLabel
              key={m.value}
              value={m.value}
              control={<Radio />}
              label={m.label}
            />
          ))}
        </RadioGroup>

        {confirmInfo?.["2fa_expire_code_text"] && (
          <Typography variant="body2" mb={2}>
            {confirmInfo?.["2fa_expire_code_text"]}
          </Typography>
        )}

        {confirmInfo?.["2fa_consent_message"] && (
          <Typography variant="caption" color="text.secondary">
            {confirmInfo?.["2fa_consent_message"]}
          </Typography>
        )}
      </DialogContent>

      <DialogActions>
        <Box sx={{ flexGrow: 1 }} />
        <Button
          loading={twoFactorLoading}
          disabled={!state.method || twoFactorLoading}
          onClick={handleSendCode}
          type="button"
          variant="contained"
          textTransform="none"
          bgColor={colors.blue}
          hoverBackgroundColor={colors["blue.3"]}
          hoverColor="white"
          style={{ borderRadius: 12, height: 41 }}
        >
          SEND CODE
        </Button>
      </DialogActions>

      <VerifyModal
        open={state.isVerifyModalOpen}
        onClose={() => dispatchLocal({ type: "CLOSE_VERIFY_MODAL" })}
        onVerify={onVerifyText}
        verificationMessage={otpMessage}
        customerData={customerData}
        selectedVal={state.method}
        onClose2Fa={onClose}
        onSuccess={onSuccess}
      />
    </Dialog>
  );
}
