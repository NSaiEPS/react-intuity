import { useEffect, useState } from "react";

export interface ForteTokenResponse {
  onetime_token?: string;
  last_4?: string;
  card_type?: string;
  expire_month?: string | number;
  expire_year?: string | number;
  routing_number?: string;
  account_type?: string;
  [key: string]: unknown;
}

export interface ForteErrorResponse {
  response_description?: string;
  response_code?: string;
  [key: string]: unknown;
}

export interface ForteTokenPromise {
  success: (cb: (res: ForteTokenResponse) => void) => ForteTokenPromise;
  error: (cb: (err: ForteErrorResponse) => void) => ForteTokenPromise;
}

export interface ForteSdk {
  createToken: (params: Record<string, string | undefined>) => ForteTokenPromise;
}

declare global {
  interface Window {
    forte?: ForteSdk;
    Forte?: ForteSdk;
    onTokenCreated?: (res: ForteTokenResponse) => void;
    onTokenFailed?: (err: ForteErrorResponse) => void;
    onACHTokenCreated?: (res: ForteTokenResponse) => void;
    onACHTokenFailed?: (err: ForteErrorResponse) => void;
  }
}

/**
 * Loads the Forte tokenization SDK script for the given API login ID and URL,
 * reusing an existing matching script tag (even if still in flight) so multiple
 * modal openings or concurrent mounts do not cancel each other.
 */
export function useForteSdk(apiLoginId?: string, jsUrl?: string): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!apiLoginId || !jsUrl) {
      setReady(false);
      return;
    }

    const existingScript = document.getElementById(
      "forte-js"
    ) as HTMLScriptElement | null;

    if (
      existingScript &&
      existingScript.getAttribute("forte-api-login-id") === apiLoginId &&
      existingScript.getAttribute("src") === jsUrl
    ) {
      if (window.forte) {
        setReady(true);
        return;
      }

      const handleExistingLoad = () => setReady(true);
      const handleExistingError = () => {
        console.error("Failed to load Forte SDK script");
        setReady(false);
      };

      existingScript.addEventListener("load", handleExistingLoad);
      existingScript.addEventListener("error", handleExistingError);

      return () => {
        existingScript.removeEventListener("load", handleExistingLoad);
        existingScript.removeEventListener("error", handleExistingError);
      };
    }

    if (existingScript) {
      existingScript.remove();
    }

    setReady(false);
    const script = document.createElement("script");
    script.id = "forte-js";
    script.src = jsUrl;
    script.defer = true;
    script.setAttribute("forte-api-login-id", apiLoginId);

    const handleLoad = () => setReady(true);
    const handleError = () => {
      console.error("Failed to load Forte SDK script");
      setReady(false);
    };

    script.addEventListener("load", handleLoad);
    script.addEventListener("error", handleError);
    document.head.appendChild(script);

    return () => {
      script.removeEventListener("load", handleLoad);
      script.removeEventListener("error", handleError);
    };
  }, [apiLoginId, jsUrl]);

  return ready;
}
