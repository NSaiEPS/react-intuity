import { FC, useCallback, useEffect, useRef } from "react";
import { getPaymentDetails } from "@/state/features/accountSlice";
import { RootState } from "@/state/store";

import { getLocalStorage } from "@/utils/auth";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { X } from "@phosphor-icons/react";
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
import { colors } from "@/utils";
import PaymentIframe from "@/components/CommonComponents/PaymentIframeModal";

import { PaymentCard, PaymentDetailsBody } from "@/types/domain";

interface CardCallbackData {
  error?: string;
  ssl_token?: string;
  ssl_card_number?: string;
  ssl_card_short_description?: string;
  ssl_exp_date?: string;
  ssl_approval_code?: string;
  token?: string;
  cardNumber?: string;
  cardType?: string;
  cardExpDate?: string;
}

type ModalPaymentMethod = PaymentCard & { id: string | number };

interface ModalReturnPayload extends Omit<PaymentDetailsBody, "mycards" | "selected_card"> {
  mycards?: ModalPaymentMethod[];
  selected_card?: ModalPaymentMethod;
}

interface AddCardModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: (card?: ModalPaymentMethod) => void;
  onReturnCard?: (data: ModalReturnPayload) => void;
}

const AddCardModal: FC<AddCardModalProps> = ({
  open,
  onClose,
  onSuccess,
  onReturnCard,
}) => {
  const dialogContentRef = useRef<HTMLDivElement | null>(null);

  useLockBodyScroll(open);
  const viewport = useVisualViewport(open);

  type IntuityUser = {
    body?: {
      acl_role_id?: string;
      customer_id?: string;
      token?: string;
    };
  };
  const userInfo = useSelector((state: RootState) => state?.Account?.userInfo);
  const raw = userInfo?.body ? userInfo : getLocalStorage("intuity-user");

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

  const dispatch = useDispatch();

  const handleSaveDetails = useCallback(
    (rawData: unknown) => {
      const data =
        typeof rawData === "object" && rawData !== null
          ? (rawData as CardCallbackData)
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
      if (data?.ssl_token) {
        formdata.append("token", data?.ssl_token);
        formdata.append("credit_card_number", data?.ssl_card_number ?? "");
        formdata.append(
          "card_type",
          data?.ssl_card_short_description ?? ""
        );
        formdata.append("expiration", data?.ssl_exp_date ?? "");
        formdata.append("approval_code", data?.ssl_approval_code ?? "");
      } else {
        formdata.append("token", data?.token ?? "");
        formdata.append("credit_card_number", data?.cardNumber ?? "");
        formdata.append("card_type", data?.cardType ?? "");
        formdata.append("expiration", data?.cardExpDate ?? "");
      }
      dispatch(
        getPaymentDetails(
          formdata,
          true,
          () => {
            const refreshForm = new FormData();
            refreshForm.append("acl_role_id", aclRoleId ?? "");
            refreshForm.append("customer_id", customerId ?? "");

            dispatch(getPaymentDetails(refreshForm));
            onSuccessRef.current?.();
            onCloseRef.current();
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
        Add New Card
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
        {open && (
          <PaymentIframe
            type="card"
            onSuccess={handleSaveDetails}
            submitButtonLabel="Add Card"
          />
        )}
      </DialogContent>
    </Dialog>
  );
};

export default AddCardModal;
