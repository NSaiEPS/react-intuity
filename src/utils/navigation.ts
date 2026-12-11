import { clearLocalStorage } from "./auth";
import { clearCsrfToken } from "@/lib/auth/csrf";

/** Minimal interface matching the router object returned by createBrowserRouter. */
interface RouterInstance {
  navigate: (
    to: string | number,
    options?: { replace?: boolean; state?: unknown }
  ) => void | Promise<void>;
}

let routerInstance: RouterInstance | null = null;

export const setRouter = (router: RouterInstance) => {
  routerInstance = router;
};

/**
 * Where the sign-in form is sending the user right after login (only used for
 * the confirm-information path). Once checkSession() fills the user, the
 * <Authorization> wrapper on the login page re-renders before the form's own
 * navigate() commits (router updates run as React transitions), so it must
 * redirect to the same place instead of the dashboard. Cleared when the
 * confirm-information page mounts. In memory only: a reload resets it.
 */
let pendingLoginRedirect: string | null = null;

export const setPendingLoginRedirect = (path: string | null) => {
  pendingLoginRedirect = path;
};

export const getPendingLoginRedirect = (): string | null => pendingLoginRedirect;

export const isUnauthorizedMessage = (message?: string): boolean => {
  if (!message) return false;
  const lower = message.toLowerCase().trim();
  return (
    lower === "you are not authorized." ||
    lower === "you are not authorized" ||
    lower === "you are not authorised." ||
    lower === "you are not authorised" ||
    lower === "you are not authorised to use this api" ||
    lower === "you are not authorized to use this api"
  );
};

export const navigateTo = (
  path: string | number,
  options?: { replace?: boolean; state?: unknown },
  message?: string
) => {
  if (
    typeof path === "string" &&
    path.startsWith("/login") &&
    isUnauthorizedMessage(message)
  ) {
    clearLocalStorage();
    clearCsrfToken();
  }
  if (routerInstance) {
    routerInstance.navigate(path, options);
  } else {
    console.warn("Router not set yet");
  }
};
