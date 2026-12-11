import * as React from "react";
import {
  updateAccountInfo,
  updateVoicePreference,
} from "@/state/features/accountSlice";
import { getDashboardInfo } from "@/state/features/dashBoardSlice";
import { RootState } from "@/state/store";
import { boarderRadius, colors, CustomerInfo, getFirstEmail } from "@/utils";
import { getLocalStorage, updateLocalStorageValue, IntuityUser } from "@/utils/auth";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Box,
  // Button,
  Card,
  CardActions,
  CardContent,
  CardHeader,
  Divider,
  FormControl,
  InputLabel,
  OutlinedInput,
  Stack,
  Switch,
  SwitchProps,
  Typography,
} from "@mui/material";
import { styled } from "@mui/material/styles";
import { Button, CustomBackdrop, Loader } from "nsaicomponents";
import { Controller, useForm } from "react-hook-form";
import { useDispatch, useSelector } from "@/hooks/redux";
import * as z from "zod";

import { ConfirmDialog } from "@/styles/theme/components/ConfirmDialog";
import { toast } from "@/lib/custom-toast";
import PhoneModal from "@/components/auth/confirm-phone-modal";

const schema = z.object({
  email: z.string().email("Invalid email"),
  phone: z
    .string()
    .min(14, "Phone must be at least 10 digits")
  // .max(15, "Phone must be no more than 15 digits"),
  // .regex(/^[0-9]+$/, "Phone must contain only digits"),
});

type FormData = z.infer<typeof schema>;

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
      "& .MuiSwitch-thumb": {
        backgroundColor: "#fff", // 👈 white when ON
      },
      "& + .MuiSwitch-track": {
        backgroundColor: "#00C853", // green ON
        opacity: 1,
        border: 0,
        "&::before": {
          opacity: 1,
          color: "white",
        },
        "&::after": {
          opacity: 0,
          color: "white",
        },
      },
    },
  },
  "& .MuiSwitch-thumb": {
    boxSizing: "border-box",
    width: 24,
    height: 24,
    backgroundColor: "#bdbdbd", // 👈 black when OFF
  },
  "& .MuiSwitch-track": {
    borderRadius: 30 / 2,
    backgroundColor: "#bdbdbd50", // OFF track color
    opacity: 1,
    transition: theme.transitions.create(["background-color"], {
      duration: 500,
    }),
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
    "&::before": {
      content: '"ON"',
      left: 8,
      opacity: 1,
    },
    "&::after": {
      content: '"OFF"',
      right: 8,
      opacity: 1,
      color: "#555",
    },
  },

  "& .Mui-checked + .MuiSwitch-track": {
    "&::before": {
      color: "#fff",
      opacity: 1,
    },
    "&::after": {
      color: "#fff",
      opacity: 0,
    },
  },
}));

export function Notifications(): React.JSX.Element {
  const [emailUpdated, setEmailUpdated] = React.useState(false);
  const [phoneUpdated, setPhoneUpdated] = React.useState(false);
  const { accountLoading, notificationPreferenceDetails } = useSelector(
    (state: RootState) => state?.Account
  );
  const [userUpdating, setUserUpdating] = React.useState("");
  const {
    control,
    handleSubmit,
    trigger,
    getValues,
    reset,
    formState: { errors, isDirty },
    watch,
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      email: "",
      phone: "",
    },
  });
  const [phoneModalOpen, setPhoneModalOpen] = React.useState(false);

  const watchEmail = watch("email");
  const watchPhone = watch("phone");
  React.useEffect(() => {
    setEmailUpdated(true);
  }, [watchEmail]);

  React.useEffect(() => {
    setPhoneUpdated(true);
  }, [watchPhone]);
  const dispatch = useDispatch();
  const [pendingVoiceState, setPendingVoiceState] = React.useState<boolean | null>(null);
  const [clickedState, setClickedState] = React.useState<boolean>(() => {
    const rawLocal = getLocalStorage("intuity-customerInfo") as CustomerInfo | null;
    if (rawLocal && (Number(rawLocal.is_voice_optout) === 1 || String(rawLocal.is_voice_optout) === "1")) {
      return false;
    }
    return true;
  });

  // const userInfo = getLocalStorage("intuity-customerInfo");

  const dashBoardInfo = useSelector(
    (state: RootState) => state?.DashBoard?.dashBoardInfo
  );
  const userInfo: CustomerInfo = React.useMemo(
    () =>
      dashBoardInfo?.body?.customer ??
      dashBoardInfo?.customer ??
      (getLocalStorage("intuity-customerInfo") as CustomerInfo),
    [dashBoardInfo]
  );

  React.useEffect(() => {
    if (userInfo) {
      if (userInfo.is_voice_optout !== undefined && userInfo.is_voice_optout !== null) {
        if (Number(userInfo.is_voice_optout) === 1 || String(userInfo.is_voice_optout) === "1") {
          setClickedState(false);
        } else {
          setClickedState(true);
        }
      } else {
        setClickedState(true);
      }

      reset((prev) => ({
        ...prev,
        email: getFirstEmail(notificationPreferenceDetails?.email),
        // phone: notificationPreferenceDetails?.phone_no,
        phone:
          notificationPreferenceDetails?.phone_no &&
            notificationPreferenceDetails?.phone_no != 0
            ? notificationPreferenceDetails?.phone_no
            : "",
      }));
    }
  }, [reset, userInfo, notificationPreferenceDetails]);
  const raw = getLocalStorage("intuity-user");

  const stored: IntuityUser | null =
    typeof raw === "object" && raw !== null ? (raw as IntuityUser) : null;
  const roleId = stored?.body?.acl_role_id;
  const userId = stored?.body?.customer_id;

  const handleEmailUpdate = async () => {
    const valid = await trigger("email");
    if (valid) {
      setUserUpdating("email");

      const formData = new FormData();

      formData.append("acl_role_id", roleId);
      formData.append("customer_id", userId);
      formData.append("notification_email", getValues("email"));

      dispatch(
        updateAccountInfo(formData, true, (res) => {
          successCallBack(res);
          getPrefDetails();
        })
      );

      // setEmailUpdated(false);
    }
  };
  const successCallBack = (type) => {
    // getPrefDetails();
    if (type) {
      updateLocalStorageValue(
        "intuity-customerInfo",
        "is_voice_optout",
        clickedState ? 1 : 0
      );
    }
  };

  const getPrefDetails = () => {
    const formData = new FormData();

    formData.append("acl_role_id", roleId);
    formData.append("customer_id", userId);
    formData.append("id", userId);
    formData.append("model_open", "15");

    dispatch(updateAccountInfo(formData, true, null, undefined, true, null, true));
  };

  const handlePhoneUpdate = async () => {
    if (getValues("phone")?.length < 10) {
      toast.warn("Phone Number must be atleast of 10 digits");
      return;
    }

    setUserUpdating("phone");

    const formData = new FormData();

    formData.append("acl_role_id", roleId);
    formData.append("customer_id", userId);
    formData.append("id", userId);
    formData.append("country_code", "1");
    formData.append("model_open", "2");

    formData.append("phone_no", getValues("phone"));

    dispatch(
      updateAccountInfo(formData, true, (res) => {
        successCallBack(res);
        setPhoneModalOpen(true);
      })
    );

    // setEmailUpdated(false);
  };

  const onSubmit = (data: FormData) => {
    reset(data);
    setEmailUpdated(false);
    setPhoneUpdated(false);
  };

  const [openConfirm, setOpenConfirm] = React.useState(false);

  const handleConfirm = () => {
    let roleId = stored?.body?.acl_role_id;
    let userId = stored?.body?.customer_id;

    const nextState = pendingVoiceState !== null ? pendingVoiceState : !clickedState;
    const optoutValue = nextState ? 0 : 1;

    setClickedState(nextState);
    setOpenConfirm(false);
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
  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextState = event.target.checked;
    setPendingVoiceState(nextState);
    setOpenConfirm(true);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Card sx={{ borderRadius: boarderRadius.card }}>
        <CardHeader
          subheader="Manage Your Notifications"
          title="Notifications"
        />
        <Divider />
        <CardContent>
          <Stack spacing={3} sx={{ maxWidth: "sm" }}>
            <FormControl fullWidth error={!!errors.email}>
              <InputLabel htmlFor="email">Notification Email</InputLabel>
              <Controller
                name="email"
                control={control}
                render={({ field }) => (
                  <OutlinedInput
                    {...field}
                    label="Notification Email"
                    type="email"
                    id="email"
                  />
                )}
              />
              {errors.email && (
                <Box color="error.main" mt={0.5} fontSize={13}>
                  {errors.email.message}
                </Box>
              )}
            </FormControl>

            <Box textAlign="right">
              <Button
                disabled={
                  (accountLoading && userUpdating === "email") ||
                  watch("email") === getFirstEmail(notificationPreferenceDetails?.email)
                }
                loading={accountLoading && userUpdating === "email"}
                variant="contained"
                textTransform="none"
                bgColor={colors.blue}
                hoverBackgroundColor={colors["blue.3"]}
                hoverColor="white"
                style={{
                  borderRadius: "12px",
                  height: "41px",
                  // backgroundColor: 'red',
                }}
                onClick={handleEmailUpdate}
              >
                Update Email
              </Button>
            </Box>
          </Stack>
          <Stack
            direction="row"
            spacing={3}
            alignItems="center"
            justifyContent="space-between"
            sx={{ maxWidth: "sm", marginBottom: "25px" }}
            mt={7}
          >
            <Typography variant="h6" fontWeight={500}>
              Enable Emergency Calls to My Phone
            </Typography>

            <Stack
              component="button"
              onClick={(e: React.MouseEvent<HTMLButtonElement>) =>
                e.stopPropagation()
              }
              sx={{
                all: "unset",
                display: "flex",
              }}
            >
              <IOSSwitch
                checked={clickedState}
                onChange={handleChange}
                onClick={(e: React.MouseEvent<HTMLButtonElement>) =>
                  e.stopPropagation()
                }
              />
            </Stack>
          </Stack>
          <Stack spacing={3} sx={{ maxWidth: "sm" }} pt={3}>
            <FormControl fullWidth error={!!errors.phone}>
              <InputLabel htmlFor="phone">Notification Phone No.</InputLabel>
              {/* <Controller
                name="phone"
                control={control}
                render={({ field }) => (
                  <OutlinedInput
                    {...field}
                    label="Notification Phone No."
                    type="tel"
                    // inputProps={{
                    //   inputMode: "numeric",
                    //   pattern: "[0-9]*",
                    // }}
                    id="phone"
                  />
                )}
              /> */}
              <Controller
                name="phone"
                control={control}
                render={({ field }) => {
                  const formatUS = (value: string) => {
                    const digits = value.replace(/\D/g, "").slice(0, 10);
                    if (digits.length < 4) return digits;
                    if (digits.length < 7)
                      return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
                    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
                  };

                  return (
                    <OutlinedInput
                      {...field}
                      label="Notification Phone No."
                      type="tel"
                      id="phone"
                      placeholder="(555) 000-0000"
                      value={formatUS(field.value || "")}
                      onChange={(e) => {
                        field.onChange(formatUS(e.target.value));
                      }}
                      inputProps={{ maxLength: 14 }}
                    />
                  );
                }}
              />
              {errors.phone && (
                <Box color="error.main" mt={0.5} fontSize={13}>
                  {errors.phone.message}
                </Box>
              )}
            </FormControl>

            <Box textAlign="right">
              <Button
                disabled={
                  (accountLoading && userUpdating === "phone") ||
                  watch("phone") === notificationPreferenceDetails?.phone_no
                }
                loading={accountLoading && userUpdating === "phone"}
                variant="contained"
                textTransform="none"
                bgColor={colors.blue}
                hoverBackgroundColor={colors["blue.3"]}
                hoverColor="white"
                style={{
                  borderRadius: "12px",
                  height: "41px",
                  // backgroundColor: 'red',
                }}
                onClick={handlePhoneUpdate}
              >
                Update Phone
              </Button>
            </Box>
          </Stack>
        </CardContent>
        {/* <Divider />
        <CardActions sx={{ justifyContent: 'flex-end' }}>
          <Box p={2} display="flex" justifyContent="flex-end" gap={2} mt={3}>
            <Button
              color="inherit"
              variant="outlined"
              sx={{
                color: colors.blue,
                borderColor: colors.blue,
              }}
              onClick={() => reset()}
            >
              Cancel
            </Button>
            <Button
              variant="contained"
              sx={{
                backgroundColor: colors.blue,
                '&:hover': {
                  backgroundColor: colors['blue.3'],
                },
              }}
              color="primary"
              type="submit"
              disabled={!isDirty}
            >
              Save All
            </Button>
          </Box>
        </CardActions> */}
      </Card>
      {openConfirm && (
        <ConfirmDialog
          open={openConfirm}
          title={"Voice Call"}
          message={
            (pendingVoiceState !== null ? !pendingVoiceState : clickedState)
              ? "Are you sure that you do not want to receive voice calls from your utility provider regarding utility services?"
              : "Are you sure that you want to receive voice calls from your utility provider regarding utility services?"
          }
          confirmLabel="Yes, Confirm"
          cancelLabel="Cancel"
          onConfirm={handleConfirm}
          onCancel={() => {
            setOpenConfirm(false);
            setPendingVoiceState(null);
          }}
        />
      )}
      {phoneModalOpen && (
        <PhoneModal
          open={phoneModalOpen}
          // clickedDetails={clickedDetails}
          onClose={() => {
            setPhoneModalOpen(false);
            getPrefDetails();
          }}
          notificationPage={true}
          notificationNumber={
            getValues("phone")
              ? getValues("phone")
              : notificationPreferenceDetails?.phone_no &&
                notificationPreferenceDetails?.phone_no !== "0"
                ? notificationPreferenceDetails?.phone_no
                : getValues("phone")
          }
        />
      )}

      <CustomBackdrop
        open={accountLoading}
        style={{ zIndex: 1300, color: "#fff" }}
      >
        <Loader />
      </CustomBackdrop>
    </form>
  );
}
