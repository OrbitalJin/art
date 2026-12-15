export const PB_URL = "https://pb.art.x1c.dev";

/**
 * Re-attach the current domain to a stored reference. Absolute URLs (written
 * before references became root-relative) pass through untouched, so existing
 * sessions keep resolving without a migration.
 */
export const resolveAttachmentUrl = (url: string): string =>
  /^(https?:\/\/|data:|blob:)/.test(url) ? url : `${PB_URL}${url}`;
