import * as React from "react";

import type { User } from "@/types/user";
import { authClient, type GetUserResult, type UserAuthDetails } from "@/lib/auth/client";
import { logger } from "@/lib/default-logger";
import { getLocalStorage, SESSION_CLEARED_EVENT, type IntuityUser } from "@/utils/auth";
import { toast } from "@/lib/custom-toast";

const IDLE_TIMEOUT_MS = 900000; // 15 minutes 
const ACTIVITY_EVENTS: (keyof WindowEventMap)[] = [
  "mousemove",
  "mousedown",
  "keydown",
  "scroll",
  "touchstart",
  "pointerdown",
  "click",
];

export interface UserContextValue {
  user: any | null;
  auth: UserAuthDetails | null;
  error: string | null;
  isLoading: boolean;
  isServiceUnavailable?: boolean;
  checkSession?: (options?: { force?: boolean }) => Promise<GetUserResult>;
  retrySession?: () => Promise<void>;
}

export const UserContext = React.createContext<UserContextValue | undefined>(
  undefined
);

export interface UserProviderProps {
  children: React.ReactNode;
}

export function UserProvider({
  children,
}: UserProviderProps): React.JSX.Element {
  const [state, setState] = React.useState<{
    user: any | null;
    auth: UserAuthDetails | null;
    error: string | null;
    isLoading: boolean;
    isServiceUnavailable: boolean;
  }>({
    user: null,
    auth: null,
    error: null,
    isLoading: true,
    isServiceUnavailable: false,
  });

  const checkSession = React.useCallback(async (options?: { force?: boolean }): Promise<GetUserResult> => {
    try {
      const result = await authClient.getUser(options);
      const { data, auth, error, isServiceUnavailable } = result;

      if (isServiceUnavailable) {
        setState((prev) => ({
          ...prev,
          user: data ?? prev.user,
          auth: auth ?? null,
          error: error ?? "Session validation service is temporarily unavailable.",
          isLoading: false,
          isServiceUnavailable: true,
        }));
        return result;
      }

      if (error) {
        setState({
          user: null,
          auth: null,
          error,
          isLoading: false,
          isServiceUnavailable: false,
        });
        return result;
      }

      setState({
        user: data ?? null,
        auth: auth ?? null,
        error: null,
        isLoading: false,
        isServiceUnavailable: false,
      });
      return result;
    } catch (err: any) {
      logger.error("Session check error", err);
      setState({
        user: null,
        auth: null,
        error: "Something went wrong",
        isLoading: false,
        isServiceUnavailable: false,
      });
      return { data: null, auth: null, error: "Something went wrong" };
    }
  }, []);

  const retrySession = React.useCallback(async (): Promise<void> => {
    setState((prev) => ({ ...prev, isLoading: true, error: null, isServiceUnavailable: false }));
    await checkSession();
  }, [checkSession]);

  React.useEffect(() => {
    checkSession().catch((err: unknown) => {
      logger.error("Initial session check failed", err);
    });
  }, [checkSession]);

  // Any logout path (401 interceptor, signOut, "not authorized" responses)
  // clears localStorage via clearLocalStorage(); mirror that here.
  React.useEffect(() => {
    const onSessionCleared = () => {
      setState((prev) =>
        prev.user || prev.auth
          ? { ...prev, user: null, auth: null, isLoading: false, isServiceUnavailable: false }
          : prev
      );
    };
    window.addEventListener(SESSION_CLEARED_EVENT, onSessionCleared);
    return () => window.removeEventListener(SESSION_CLEARED_EVENT, onSessionCleared);
  }, []);

  const isAuthenticated = Boolean(state.user);

  const timerRef = React.useRef<NodeJS.Timeout | null>(null);
  const lastActivityRef = React.useRef<number>(0);
  const isLoggingOutRef = React.useRef<boolean>(false);

  const handleIdleLogout = React.useCallback(async () => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;

    try {
      const raw = getLocalStorage("intuity-user");
      const stored: IntuityUser | null =
        typeof raw === "object" && raw !== null ? (raw as IntuityUser) : null;

      const roleId = stored?.body?.acl_role_id;
      const loginUserEmail = stored?.body?.email;
      const userId = stored?.body?.customer_id;

      const formData = new FormData();
      if (loginUserEmail) formData.append("email", String(loginUserEmail));
      if (roleId) formData.append("acl_role_id", String(roleId));
      if (userId) formData.append("customer_id", String(userId));

      await authClient.signOut(formData);
      await checkSession();

      toast.warning(
        "You've been logged out",
        "For your security, you were logged out due to inactivity. Please log in again to continue.",
        undefined,
        true
      );
    } catch (err) {
      logger.error("Error during idle logout", err);
    } finally {
      isLoggingOutRef.current = false;
    }
  }, [checkSession]);

  React.useEffect(() => {
    if (!isAuthenticated) {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    const resetTimer = () => {
      const now = Date.now();
      if (now - lastActivityRef.current < 500) {
        return;
      }
      lastActivityRef.current = now;

      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
      timerRef.current = setTimeout(() => {
        handleIdleLogout();
      }, IDLE_TIMEOUT_MS);
    };

    lastActivityRef.current = Date.now();
    timerRef.current = setTimeout(() => {
      handleIdleLogout();
    }, IDLE_TIMEOUT_MS);

    ACTIVITY_EVENTS.forEach((event) => {
      window.addEventListener(event, resetTimer, { passive: true });
    });

    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      ACTIVITY_EVENTS.forEach((event) => {
        window.removeEventListener(event, resetTimer);
      });
    };
  }, [isAuthenticated, handleIdleLogout]);

  return (
    <UserContext.Provider value={{ ...state, checkSession, retrySession }}>
      {children}
    </UserContext.Provider>
  );
}

export const UserConsumer = UserContext.Consumer;
