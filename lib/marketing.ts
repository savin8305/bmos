/**
 * Single source of truth for the PUBLIC marketing site routes.
 * Used by both the app chrome (to render these bare) and the edge middleware
 * (to keep them publicly accessible without a session).
 */
export const MARKETING_PATHS = [
  "/",
  "/about",
  "/services",
  "/solutions",
  "/pricing",
  "/partners",
  "/contact",
  "/security",
  "/resources",
  "/careers",
] as const;

export function isMarketingPath(path: string): boolean {
  if (path === "/") return true;
  return MARKETING_PATHS.some((p) => p !== "/" && (path === p || path.startsWith(`${p}/`)));
}
