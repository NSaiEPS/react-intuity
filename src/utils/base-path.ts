/**
 * Path prefix the app is served under, from Vite's `base` (VITE_BASE_PATH at
 * build time). "/" when served at the domain root, "/us/" on test.
 */
export const BASE_URL: string = import.meta.env.BASE_URL || "/";

/** Router basename: BASE_URL without the trailing slash ("" at the root). */
export const ROUTER_BASENAME: string = BASE_URL.replace(/\/+$/, "");

/** URL of a file in /public, e.g. publicAsset("/assets/logo.png"). */
export const publicAsset = (path: string): string =>
  `${BASE_URL}${path.replace(/^\/+/, "")}`;

/** window.location.pathname with the base path removed (always starts with "/"). */
export const stripBasePath = (pathname: string): string => {
  if (ROUTER_BASENAME && (pathname === ROUTER_BASENAME || pathname.startsWith(`${ROUTER_BASENAME}/`))) {
    return pathname.slice(ROUTER_BASENAME.length) || "/";
  }
  return pathname;
};
