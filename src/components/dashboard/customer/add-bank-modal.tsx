import { FC, useCallback, useEffect, useRef, useState } from "react";
import { getPaymentDetails } from "@/state/features/accountSlice";
import { RootState } from "@/state/store";
import { colors } from "@/utils";
import { getLocalStorage } from "@/utils/auth";
import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { Question, X } from "@phosphor-icons/react";
import { CustomBackdrop, Loader } from "nsaicomponents";
import { useDispatch, useSelector } from "@/hooks/redux";
import {
  getResponsiveDialogSx,
  MODAL_BACKDROP_SX,
  MODAL_DIALOG_CONTENT_SX,
  scrollModalFieldIntoView,
  useLockBodyScroll,
  useVisualViewport,
} from "@/hooks/use-modal-viewport-lock";
import { toast } from "@/lib/custom-toast";

import PaymentIframe from "@/components/CommonComponents/PaymentIframeModal";
import { BASE_URL } from "@/api/axios";

import { PaymentCard, PaymentDetailsBody } from "@/types/domain";

interface BankCallbackData {
  error?: string;
  token?: string;
  accountNumber?: string;
  routingNumber?: string;
  accountType?: string;
}

type ModalPaymentMethod = PaymentCard & { id: string | number };

interface ModalReturnPayload extends Omit<PaymentDetailsBody, "mycards" | "selected_card"> {
  mycards?: ModalPaymentMethod[];
  selected_card?: ModalPaymentMethod;
}

interface AddBankAccountModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (bank?: ModalPaymentMethod) => void;
  onReturnCard?: (data: ModalReturnPayload) => void;
}

const AddBankAccountModal: FC<AddBankAccountModalProps> = ({
  open,
  onClose,
  onSuccess,
  onReturnCard,
}) => {
  const { accountLoading } = useSelector((state: RootState) => state?.Account);
  const [hovered, setHovered] = useState(false);
  const dialogContentRef = useRef<HTMLDivElement | null>(null);

  useLockBodyScroll(open);
  const viewport = useVisualViewport(open);

  useEffect(() => {
    // Dynamically load the external iCG script
    const script = document.createElement("script");
    script.src = "https://cdn.icheckgateway.com/Scripts/iefixes.min.js";
    script.async = true;
    document.body.appendChild(script);

    return () => {
      // Clean up when component unmounts
      script.remove();
    };
  }, []);

  type IntuityUser = {
    body?: {
      acl_role_id?: string;
      customer_id?: string;
      token?: string;
    };
  };
  const userInfo = useSelector((state: RootState) => state?.Account?.userInfo);
  const raw = userInfo?.body ? userInfo : getLocalStorage("intuity-user");
  const dispatch = useDispatch();

  const stored: IntuityUser | null =
    typeof raw === "object" && raw !== null ? (raw as IntuityUser) : null;

  const aclRoleId = stored?.body?.acl_role_id;
  const customerId = stored?.body?.customer_id;

  const onSuccessRef = useRef(onSuccess);
  const onCloseRef = useRef(onClose);
  const onReturnCardRef = useRef(onReturnCard);

  useEffect(() => {
    onSuccessRef.current = onSuccess;
  }, [onSuccess]);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    onReturnCardRef.current = onReturnCard;
  }, [onReturnCard]);

  const handleSaveDetails = useCallback(
    (rawData: unknown) => {
      const data =
        typeof rawData === "object" && rawData !== null
          ? (rawData as BankCallbackData)
          : {};
      if (data?.error) {
        toast.error(
          data?.error ? data?.error : "Try again something went wrong!"
        );
        return;
      }
      const formdata = new FormData();
      formdata.append("acl_role_id", aclRoleId ?? "");
      formdata.append("customer_id", customerId ?? "");
      formdata.append("model_open", "1");
      formdata.append("token", data?.token ?? "");
      formdata.append("bank_account_number", data?.accountNumber ?? "");
      formdata.append("routing_number", data?.routingNumber ?? "");

      formdata.append(
        "account_type",
        data?.accountType === "PC"
          ? "Personal Checking"
          : data?.accountType === "PS"
            ? "Personal Savings"
            : data?.accountType === "BC"
              ? "Business Checking"
              : data?.accountType === "BS"
                ? "Business Savings"
                : data?.accountType === "GL"
                  ? "General Ledger"
                  : " Other"
      );

      dispatch(
        getPaymentDetails(
          formdata,
          true,
          () => {
            const refreshForm = new FormData();
            refreshForm.append("acl_role_id", aclRoleId ?? "");
            refreshForm.append("customer_id", customerId ?? "");

            dispatch(getPaymentDetails(refreshForm, false, onCloseRef.current));
            onSuccessRef.current?.();
          },
          null,
          onReturnCardRef.current
        )
      );
    },
    [aclRoleId, customerId, dispatch]
  );

  return (
    <Dialog
      open={open}
      scroll="paper"
      maxWidth="sm"
      fullWidth
      BackdropProps={{ sx: MODAL_BACKDROP_SX }}
      sx={getResponsiveDialogSx(viewport.height, viewport.offsetTop)}
    >
      <DialogTitle
        sx={{
          m: 0,
          p: 2,
          pl: 3,
          pr: 6,
          flexShrink: 0,
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        Add Bank Account
        <Box
          onMouseEnter={() => setHovered(true)}
          onMouseLeave={() => setHovered(false)}
          onClick={() => setHovered((prev) => !prev)}
          sx={{
            position: "relative",
            display: "inline-block",
            top: 4,
            left: 4,
            cursor: "pointer",
          }}
        >
          {/* Question Icon */}
          <Question size={20} color="#5dade2" weight="fill" />

          {/* Image popup on hover/tap */}
          {hovered && (
            <Box
              component="img"
              src={`${BASE_URL}/resources/front/images/bankaccount-help.png`}
              alt="Help"
              sx={{
                position: "absolute",
                top: "36px",
                left: { xs: "-120px", sm: "50%" },
                transform: { xs: "none", sm: "translateX(-50%)" },
                width: { xs: 220, sm: 250 },
                height: { xs: 220, sm: 250 },
                maxWidth: "calc(100vw - 48px)",
                borderRadius: 2,
                boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                bgcolor: "#fff",
                zIndex: 1400,
              }}
            />
          )}
        </Box>
        <IconButton
          aria-label="close"
          onClick={onClose}
          sx={{
            position: "absolute",
            right: 10,
            top: 8,
            pr: 1.5,
            color: (theme) => theme.palette.grey[500],
          }}
        >
          <X size={24} color={colors.blue} />
        </IconButton>
      </DialogTitle>

      <DialogContent
        ref={dialogContentRef}
        onFocusCapture={(e) =>
          scrollModalFieldIntoView(dialogContentRef.current, e.target)
        }
        sx={MODAL_DIALOG_CONTENT_SX}
      >
        {open && <PaymentIframe type="account" onSuccess={handleSaveDetails} />}
      </DialogContent>
      <CustomBackdrop
        open={accountLoading}
        style={{ zIndex: 1300, color: "#fff" }}
      >
        <Loader />
      </CustomBackdrop>
    </Dialog>
  );
};

export default AddBankAccountModal;
