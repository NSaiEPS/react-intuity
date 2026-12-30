type AuthLike = {
  issued_at?: string | number | null;
  [key: string]: unknown;
};

type UserBodyLike = {
  id?: string | number | null;
  customer_id?: string | number | null;
  auth?: AuthLike | null;
  [key: string]: unknown;
};

export type ConfirmSkipUser =
  | {
      id?: string | number | null;
      customer_id?: string | number | null;
      auth?: AuthLike | null;
      body?: UserBodyLike | null;
      [key: string]: unknown;
    }
  | null
  | undefined;

const SKIP_KEY_PREFIX = "confirm-skipped:";

const resolveUserId = (user: ConfirmSkipUser): string | null => {
  const id =
    user?.id ?? user?.body?.id ?? user?.customer_id ?? user?.body?.customer_id;
  if (id === undefined || id === null || String(id).trim() === "") return null;
  return String(id).trim();
};

const resolveIssuedAt = (
  user: ConfirmSkipUser,
  auth?: AuthLike | null
): string | null => {
  const issuedAt =
    auth?.issued_at ?? user?.auth?.issued_at ?? user?.body?.auth?.issued_at;
  if (
    issuedAt === undefined ||
    issuedAt === null ||
    String(issuedAt).trim() === ""
  ) {
    return null;
  }
  return String(issuedAt).trim();
};

const skipKey = (userId: string, issuedAt: string): string =>
  `${SKIP_KEY_PREFIX}${userId}:${issuedAt}`;

export const markConfirmSkipped = (
  user: ConfirmSkipUser,
  auth?: AuthLike | null
): void => {
  const userId = resolveUserId(user);
  const issuedAt = resolveIssuedAt(user, auth);
  if (!userId || !issuedAt) return;
  try {
    sessionStorage.setItem(skipKey(userId, issuedAt), "1");
  } catch {
    // Ignore sessionStorage errors (e.g., restricted browsing mode)
  }
};

export const isConfirmSkipped = (
  user: ConfirmSkipUser,
  auth?: AuthLike | null
): boolean => {
  const userId = resolveUserId(user);
  const issuedAt = resolveIssuedAt(user, auth);
  if (!userId || !issuedAt) return false;
  try {
    return sessionStorage.getItem(skipKey(userId, issuedAt)) === "1";
  } catch {
    return false;
  }
};

export const clearConfirmSkipped = (): void => {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(SKIP_KEY_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((key) => sessionStorage.removeItem(key));
  } catch {
    // Ignore sessionStorage errors
  }
};
