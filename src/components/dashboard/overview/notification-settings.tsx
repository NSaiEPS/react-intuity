import React, { useEffect, useMemo, useState } from "react";
import { updateAccountInfo, updateVoicePreference } from "@/state/features/accountSlice";
import { getDashboardInfo } from "@/state/features/dashBoardSlice";
import { RootState } from "@/state/store";
import { colors, CustomerInfo, getFirstEmail } from "@/utils";
import { getLocalStorage, updateLocalStorageValue, IntuityUser } from "@/utils/auth";
import {
  Box,
  Divider,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Stack,
  Switch,
  type SwitchProps,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { useDispatch, useSelector } from "@/hooks/redux";
import { useLoading } from "@/components/core/skeleton-context";
import PhoneModal from "@/components/auth/confirm-phone-modal";
import { ConfirmDialog } from "@/styles/theme/components/ConfirmDialog";
import Header from '@/components/CommonComponents/header-common';

import EmailDialog from "@/components/auth/confirm-email-modal";
import { ContactMethodsSection, type ContactMethod } from "./contact-methods-section";
import { NotificationPreferenceRow, type NotificationPreferenceOption } from "./notification-preference-row";
import { FileText, CreditCard, Calendar, Megaphone } from "@phosphor-icons/react";
import { Button } from 'nsaicomponents';

const TEXT_TO_VALUE_FORMAT: Record<string, string> = {
  Text: "2",
  Email: "1",
  Both: "3",
  None: "4",
};

const BILLER_TEXT_TO_VALUE_FORMAT: Record<string, string> = {
  Text: "1",
  Email: "0",
  Both: "2",
  None: "3",
};

const IOSSwitch = styled((props: SwitchProps) => (
  <Switch focusVisibleClassName=".Mui-focusVisible" disableRipple {...props} />
))(({ theme }) => ({
  width: 70,
  height: 30,
  padding: 0,
  display: "flex",
  "& .MuiSwitch-switchBase": {
    padding: 0,
    margin: 3,
    transitionDuration: "300ms",
    "&.Mui-checked": {
      transform: "translateX(40px)",
      color: "#fff",
      "& .MuiSwitch-thumb": { backgroundColor: "#fff" },
      "& + .MuiSwitch-track": {
        backgroundColor: "#00C853",
        opacity: 1,
        border: 0,
        "&::before": { opacity: 1, color: "white" },
        "&::after": { opacity: 0, color: "white" },
      },
    },
  },
  "& .MuiSwitch-thumb": {
    boxSizing: "border-box",
    width: 24,
    height: 24,
    backgroundColor: "#bdbdbd",
  },
  "& .MuiSwitch-track": {
    borderRadius: 30 / 2,
    backgroundColor: "#bdbdbd50",
    opacity: 1,
    transition: theme.transitions.create(["background-color"], { duration: 500 }),
    position: "relative",
    "&::before, &::after": {
      position: "absolute",
      top: "50%",
      transform: "translateY(-50%)",
      fontSize: 10,
      fontWeight: 600,
      fontFamily: "Inter",
      color: "#fff",
      width: 20,
      textAlign: "center",
    },
    "&::before": { content: '"ON"', left: 8, opacity: 1 },
    "&::after": { content: '"OFF"', right: 8, opacity: 1, color: "#555" },
  },
  "& .Mui-checked + .MuiSwitch-track": {
    "&::before": { color: "#fff", opacity: 1 },
    "&::after": { color: "#fff", opacity: 0 },
  },
}));

const phoneGatedOptions = (textValue: string, bothValue: string): NotificationPreferenceOption[] => [
  { label: "Text", value: textValue, requiresVerifiedPhone: true },
  { label: "Email", value: "1" },
  { label: "Both", value: bothValue, requiresVerifiedPhone: true },
];

function NotificationsSettings() {
  const { setContextLoading } = useLoading();
  const dispatch = useDispatch();
  const [openConfirm, setOpenConfirm] = useState(false);
  const [openVoiceConfirm, setOpenVoiceConfirm] = useState(false);
  const [pendingVoiceState, setPendingVoiceState] = useState<boolean | null>(null);
  const [clickedState, setClickedState] = useState<boolean>(() => {
    const rawLocal = getLocalStorage("intuity-customerInfo") as CustomerInfo | null;
    if (rawLocal && (Number(rawLocal.is_voice_optout) === 1 || String(rawLocal.is_voice_optout) === "1")) {
      return false;
    }
    return true;
  });

  const dashBoardInfo = useSelector((state: RootState) => state?.DashBoard?.dashBoardInfo);
  const hasOptionalInstructions = useMemo(() => {
    const companyDetails = (dashBoardInfo?.body?.company ?? dashBoardInfo?.company ?? getLocalStorage("intuity-company")) as any;
    const cureentProcessor = dashBoardInfo?.body?.cureentProcessor ?? dashBoardInfo?.cureentProcessor ?? dashBoardInfo?.body?.currentProcessor ?? dashBoardInfo?.currentProcessor ?? companyDetails?.cureentProcessor ?? companyDetails?.currentProcessor;
    const cureentProcessorAch = dashBoardInfo?.body?.cureentProcessorAch ?? dashBoardInfo?.cureentProcessorAch ?? dashBoardInfo?.body?.currentProcessorAch ?? dashBoardInfo?.currentProcessorAch ?? companyDetails?.cureentProcessorAch ?? companyDetails?.currentProcessorAch;

    const allowPayments = companyDetails?.allow_payments;
    const optionalInstructions = companyDetails?.optional_instructions;

    const hasCardProcessor = Boolean(cureentProcessor?.[0]?.config_value);
    const hasAchProcessor = Boolean(cureentProcessorAch?.[0]?.config_value);
    const hasNoProcessors = (cureentProcessor !== undefined || cureentProcessorAch !== undefined)
      ? (!hasCardProcessor && !hasAchProcessor)
      : false;

    const isPaymentDisabled = hasNoProcessors || allowPayments == 0;
    const hasInstructionsText = Boolean(optionalInstructions && String(optionalInstructions).trim() !== "");

    return Boolean(isPaymentDisabled && hasInstructionsText);
  }, [dashBoardInfo]);
  const userInfo: CustomerInfo = useMemo(
    () =>
      dashBoardInfo?.body?.customer ??
      dashBoardInfo?.customer ??
      (getLocalStorage("intuity-customerInfo") as CustomerInfo),
    [dashBoardInfo]
  );

  React.useLayoutEffect(() => {
    setContextLoading(true);
  }, []);

  const { accountLoading, notificationPreferenceDetails } = useSelector(
    (state: RootState) => state?.Account
  );

  const [phoneModalOpen, setPhoneModalOpen] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);

  const defaultPreferences = {
    new_bill: "1",
    payment_confirmation: "1",
    reminders: "1",
    biller_announcements: "1",
    email: "",
    email_updated_date: "",
    is_phone_verified: 0,
    phone_no: "",
    updated_email: "",
  };

  const [preferences, setPreferences] = useState<any>(defaultPreferences);
  const [savedPreferences, setSavedPreferences] = useState<any>(defaultPreferences);

  const [contacts, setContacts] = useState<ContactMethod[]>([
    {
      type: "email",
      value: getFirstEmail(preferences?.email),
      verified: preferences?.email_updated_date == 1,
    }, {
      type: "phone",
      value: preferences?.phone_no,
      verified: preferences?.is_phone_verified == 1,
    },
  ]);

  useEffect(() => {
    if (notificationPreferenceDetails) {
      setContacts([
        {
          type: "email",
          value: getFirstEmail(notificationPreferenceDetails?.email),
          verified: notificationPreferenceDetails?.email_updated_date == 1,
        },
        {
          type: "phone",
          value:
            notificationPreferenceDetails?.phone_no && notificationPreferenceDetails?.phone_no != 0
              ? notificationPreferenceDetails?.phone_no
              : "",
          verified: notificationPreferenceDetails?.is_phone_verified == 1,
        },
      ]);

      const nextPrefs = {
        new_bill: TEXT_TO_VALUE_FORMAT[notificationPreferenceDetails?.new_bill?.selected] || "1",
        payment_confirmation:
          TEXT_TO_VALUE_FORMAT[notificationPreferenceDetails?.payment_confirmation?.selected] || "1",
        reminders: TEXT_TO_VALUE_FORMAT[notificationPreferenceDetails?.reminders?.selected] || "1",
        biller_announcements:
          BILLER_TEXT_TO_VALUE_FORMAT[notificationPreferenceDetails?.biller_announcements?.selected] || "1",
        email: notificationPreferenceDetails?.email || "",
        email_updated_date: notificationPreferenceDetails?.email_updated_date,
        is_phone_verified: notificationPreferenceDetails?.is_phone_verified,
        phone_no:
          notificationPreferenceDetails?.phone_no && notificationPreferenceDetails?.phone_no != 0
            ? notificationPreferenceDetails?.phone_no
            : "",
        updated_email: notificationPreferenceDetails.updated_email,
      };
      setPreferences(nextPrefs);
      setSavedPreferences(nextPrefs);
    }
  }, [notificationPreferenceDetails]);

  useEffect(() => {
    if (userInfo && userInfo.is_voice_optout !== undefined && userInfo.is_voice_optout !== null) {
      if (Number(userInfo.is_voice_optout) === 1 || String(userInfo.is_voice_optout) === "1") {
        setClickedState(false);
      } else {
        setClickedState(true);
      }
    }
  }, [userInfo]);

  const handleVoiceChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextState = event.target.checked;
    setPendingVoiceState(nextState);
    setOpenVoiceConfirm(true);
  };

  const handleVoiceCancel = () => {
    setOpenVoiceConfirm(false);
    setPendingVoiceState(null);
  };

  const handleVoiceConfirm = () => {
    const nextState = pendingVoiceState !== null ? pendingVoiceState : !clickedState;
    const optoutValue = nextState ? 0 : 1;

    setClickedState(nextState);
    setOpenVoiceConfirm(false);
    setPendingVoiceState(null);

    const formData = new FormData();
    formData.append("acl_role_id", roleId);
    formData.append("customer_id", userId);
    formData.append("is_voice_optout", String(optoutValue));
    dispatch(
      updateVoicePreference(formData, () => {
        updateLocalStorageValue("intuity-customerInfo", "is_voice_optout", optoutValue);
        if (roleId && userId) {
          dispatch(getDashboardInfo(roleId, userId));
        }
      })
    );
  };

  const handleChange = (field: string, value: string) => {
    setPreferences((prev) => ({ ...prev, [field]: value }));
  };

  const raw = getLocalStorage("intuity-user");
  const stored: IntuityUser | null = typeof raw === "object" && raw !== null ? (raw as IntuityUser) : null;
  const roleId = stored?.body?.acl_role_id;
  const userId = stored?.body?.customer_id;

  const getPrefDetails = () => {
    const formData = new FormData();
    formData.append("acl_role_id", roleId);
    formData.append("customer_id", userId);
    formData.append("id", userId);
    formData.append("model_open", "15");

    dispatch(updateAccountInfo(formData, true, successCallBack, undefined, true, setContextLoading, true));
  };

  useEffect(() => {
    if (userId) {
      getPrefDetails();
    }

  }, [userId]);

  const successCallBack = (res) => {
    const nextPrefs = {
      new_bill: TEXT_TO_VALUE_FORMAT[res?.new_bill?.selected] || "1",
      payment_confirmation: TEXT_TO_VALUE_FORMAT[res?.payment_confirmation?.selected] || "1",
      reminders: TEXT_TO_VALUE_FORMAT[res?.reminders?.selected] || "1",
      biller_announcements: BILLER_TEXT_TO_VALUE_FORMAT[res?.biller_announcements?.selected] || "1",
      email: res?.email || "",
      email_updated_date: res?.email_updated_date,
      is_phone_verified: res?.is_phone_verified,
      phone_no: res?.phone_no && res?.phone_no != 0 ? res?.phone_no : "",
      updated_email: res?.updated_email || "",
    };
    setPreferences(nextPrefs);
    setSavedPreferences(nextPrefs);
    setContacts([
      {
        type: "phone",
        value: res?.phone_no && res?.phone_no != 0 ? res?.phone_no : "",
        verified: res?.is_phone_verified == 1,
      },
      {
        type: "email",
        value: getFirstEmail(res?.email),
        verified: res?.email_updated_date == 1,
      },
    ]);
  };

  const handleConfirm = () => {
    const formData = new FormData();
    formData.append("acl_role_id", roleId);
    formData.append("customer_id", userId);
    formData.append("id", userId);
    formData.append("model_open", "5");
    formData.append("notification", "1");
    formData.append("remove_phone", "1");

    dispatch(
      updateAccountInfo(formData, true, () => {
        getPrefDetails();
        setOpenConfirm(false);
      })
    );
  };

  const handleResendVerification = (value: string) => {
    const formData = new FormData();
    formData.append("acl_role_id", roleId);
    formData.append("customer_id", userId);
    formData.append("notification_email", value);

    dispatch(updateAccountInfo(formData, true, null));
  };

  const handleCancel = () => {
    setPreferences({
      new_bill: TEXT_TO_VALUE_FORMAT[notificationPreferenceDetails?.new_bill?.selected] || "1",
      payment_confirmation:
        TEXT_TO_VALUE_FORMAT[notificationPreferenceDetails?.payment_confirmation?.selected] || "1",
      reminders: TEXT_TO_VALUE_FORMAT[notificationPreferenceDetails?.reminders?.selected] || "1",
      biller_announcements:
        BILLER_TEXT_TO_VALUE_FORMAT[notificationPreferenceDetails?.biller_announcements?.selected] || "1",
      email: notificationPreferenceDetails?.updated_email ?? notificationPreferenceDetails.email,
      email_updated_date: notificationPreferenceDetails?.email_updated_date,
      is_phone_verified: notificationPreferenceDetails?.is_phone_verified,
      phone_no:
        notificationPreferenceDetails?.phone_no && notificationPreferenceDetails?.phone_no != 0
          ? notificationPreferenceDetails?.phone_no
          : "",
      updated_email: notificationPreferenceDetails.updated_email,
    })
  }

  const handleSave = () => {
    const formData = new FormData();
    formData.append("acl_role_id", roleId);
    formData.append("customer_id", userId);
    formData.append("id", userId);
    formData.append("model_open", "3");
    formData.append("notification_new_bill", preferences.new_bill);
    formData.append("notification_payment", preferences.payment_confirmation);
    formData.append("notification_reminder", preferences.reminders);
    formData.append("notification_biller", preferences.biller_announcements);

    dispatch(updateAccountInfo(formData, true, getPrefDetails));
  };

  const phoneVerified =
    preferences?.is_phone_verified === 1 && !!preferences?.phone_no && preferences?.phone_no !== "0";

  const hasChanges =
    preferences.new_bill !== savedPreferences.new_bill ||
    preferences.payment_confirmation !== savedPreferences.payment_confirmation ||
    preferences.reminders !== savedPreferences.reminders ||
    preferences.biller_announcements !== savedPreferences.biller_announcements;

  return (
    <>
      <Box sx={{ pt: 0 }}>
        <Header title="Notification Settings" description="Choose how you'd like to hear from us. Your contact details are shown below." />

        <Divider />

        <ContactMethodsSection
          contacts={contacts}
          hasUpdatedEmail={!!preferences.updated_email}
          onAddContact={(type) => (type === "phone" ? setPhoneModalOpen(true) : setEmailModalOpen(true))}
          onResendVerification={handleResendVerification}
          onRemovePhone={() => setOpenConfirm(true)}
        />

        {/* <Divider /> */}

        <Stack
          direction="row"
          spacing={2}
          alignItems="center"
          justifyContent="space-between"
          sx={{ mx: 2, my: 2, px: 2, py: 1.5, border: "1px solid #DCDFE4", borderRadius: 1 }}
        >
          <Typography variant="h6" fontWeight={500} fontSize={16} >
            {/* Enable Emergency Calls to My Phone */}
            Receive voice calls from your utility provider regarding utility services
          </Typography>
          <Stack
            component="button"
            onClick={(e: React.MouseEvent<HTMLButtonElement>) => e.stopPropagation()}
            sx={{ all: "unset", display: "flex", flexShrink: 0 }}
          >
            <IOSSwitch
              checked={clickedState}
              onChange={handleVoiceChange}
              onClick={(e: React.MouseEvent<HTMLButtonElement>) => e.stopPropagation()}
            />
          </Stack>
        </Stack>

        <Box
          sx={{
            border: "1px solid #E2E8F0",
            borderRadius: "12px",
            mt: 2,
            mx: 2,
            overflow: "hidden",
          }}
        >
          {/* Header row - hidden on mobile since label sits above each dropdown */}
          <Box
            sx={{
              display: { xs: "none", sm: "flex" },
              justifyContent: "space-between",
              alignItems: "center",
              backgroundColor: "#F8FAFC",
              px: { xs: 2, sm: 3 },
              py: 2,
              borderBottom: "1px solid #E2E8F0",
            }}
          >
            <Typography sx={{ fontWeight: 600, color: "#475569", fontSize: "14px" }}>
              Notification Type
            </Typography>
            <Typography sx={{ fontWeight: 600, color: "#475569", fontSize: "14px", width: 220, textAlign: "left" }}>
              Notify Me Via
            </Typography>
          </Box>

          <NotificationPreferenceRow
            label="New Bill"
            icon={<FileText size={20} />}
            iconBgColor="#EBF3FF"
            iconColor="#1A73E8"
            badge="Required"
            description="Sent when your bill is ready to view & pay."
            value={preferences.new_bill}
            options={phoneGatedOptions("2", "3")}
            onChange={(value) => handleChange("new_bill", value)}
            phoneVerified={phoneVerified}
          />
          {!hasOptionalInstructions && (
            <NotificationPreferenceRow
              label="Payment Confirmation"
              icon={<CreditCard size={20} />}
              iconBgColor="#E6F4EA"
              iconColor="#1E8E3E"
              badge="Required"
              description="Receipt sent after each payment is processed."
              value={preferences.payment_confirmation}
              options={phoneGatedOptions("2", "3")}
              onChange={(value) => handleChange("payment_confirmation", value)}
              phoneVerified={phoneVerified}
            />
          )}
          <NotificationPreferenceRow
            label="Due Date Reminder"
            icon={<Calendar size={20} />}
            iconBgColor="#F3E8FF"
            iconColor="#9333EA"
            badge="Optional"
            description="Bill due date, upcoming autopay, etc. reminders."
            value={preferences.reminders}
            options={[...phoneGatedOptions("2", "3"), { label: "None", value: "4" }]}
            onChange={(value) => handleChange("reminders", value)}
            phoneVerified={phoneVerified}
            tooltip="Bill due reminders are sent 5 days prior to the due date. Scheduled and autopayment reminders are sent the day before they are scheduled."
          />
          <NotificationPreferenceRow
            label="Biller Announcements"
            icon={<Megaphone size={20} />}
            iconBgColor="#FFF4E5"
            iconColor="#F2994A"
            badge="Required"
            description="Service alerts, outages, emergencies, etc."
            value={preferences.biller_announcements}
            options={[
              { label: "Text", value: "1", requiresVerifiedPhone: true },
              { label: "Email", value: "0" },
              { label: "Both", value: "2", requiresVerifiedPhone: true },
            ]}
            onChange={(value) => handleChange("biller_announcements", value)}
            phoneVerified={phoneVerified}
            tooltip="Biller announcements are typically service outages, emergency notices, conservation notices or general broadcast messages."
            isLast
          />
        </Box>

        <Box p={2} display="flex" justifyContent="flex-end" gap={2} >
          <Button
            color="inherit"
            variant="outlined"
            textTransform="capitalize"
            disabled={!hasChanges}
            sx={{
              color: hasChanges ? colors.blue : undefined,
              borderColor: hasChanges ? colors.blue : undefined,

            }}
            // bgColor="white"
            style={{
              color: colors.blue,
              borderColor: colors.blue,
              backgroundColor: "white",
              borderRadius: '12px',
              height: '41px',
            }}
            onClick={handleCancel}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={!hasChanges}
            sx={{ backgroundColor: colors.blue, "&:hover": { backgroundColor: colors["blue.3"] } }}
            color="primary"
            textTransform="capitalize"
            onClick={handleSave}
            style={{
              borderRadius: '12px',
              height: '41px',
            }}
          >
            Save Preferences
          </Button>
        </Box>
      </Box >

      {openVoiceConfirm && (
        <ConfirmDialog
          open={openVoiceConfirm}
          title="Voice Call"
          message={
            (pendingVoiceState !== null ? !pendingVoiceState : clickedState)
              ? "Are you sure that you do not want to receive voice calls from your utility provider regarding utility services?"
              : "Are you sure that you want to receive voice calls from your utility provider regarding utility services?"
          }
          confirmLabel="Yes, Confirm"
          cancelLabel="Cancel"
          onConfirm={handleVoiceConfirm}
          onCancel={handleVoiceCancel}
        />
      )}
      <ConfirmDialog
        open={openConfirm}
        title="Remove Phone Number"
        message={`Are you sure want to Remove this ${preferences?.phone_no} Phone Number?`}
        confirmLabel="Yes, Confirm"
        cancelLabel="Cancel"
        onConfirm={handleConfirm}
        onCancel={() => setOpenConfirm(false)}
        loader={accountLoading}
      />
      <PhoneModal
        open={phoneModalOpen}
        onClose={() => setPhoneModalOpen(false)}
        notificationPage={true}
        onSuccess={getPrefDetails}
      />
      <EmailDialog
        open={emailModalOpen}
        onClose={() => setEmailModalOpen(false)}
        clickedDetails={{ id: userId }}
        onSuccess={getPrefDetails}
      />
    </>
  );
}

export default NotificationsSettings;
