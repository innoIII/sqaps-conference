/**
 * Site-wide display settings, stored as ordinary site content (key → value)
 * and edited in /admin → «الإعدادات العامة». Values are strings; "1" = on.
 *
 * Per-session visibility uses `track.N.hidden` (see isTrackHidden in tracks.ts).
 */
export const SETTINGS = {
  /** Audience questions (button, /qn page, QR codes): "1" shown, "0" hidden. */
  questionsEnabled: { key: "site.questions.enabled", fallback: "1" },
  /** Paper file column in the sessions table. */
  paperShow: { key: "papers.paper.show", fallback: "1" },
  paperLabel: { key: "papers.paper.label", fallback: "الورقة البحثية" },
  /** CV file column in the sessions table. */
  cvShow: { key: "papers.cv.show", fallback: "1" },
  cvLabel: { key: "papers.cv.label", fallback: "السيرة الذاتية" },
  /** Changes on every conference-logo upload; empty = the original logo file. */
  logoVersion: { key: "brand.conferenceLogo.v", fallback: "" },
} as const;

export type SettingName = keyof typeof SETTINGS;

/** Keys the admin may write through PUT /api/site-content. */
export const SETTING_KEYS: string[] = Object.values(SETTINGS).map((s) => s.key);

/** Read a setting through a site-content getter. */
export function setting(get: (key: string, fallback: string) => string, name: SettingName): string {
  const s = SETTINGS[name];
  return get(s.key, s.fallback);
}

/** URL of the conference logo (the left one): the uploaded logo when there is one. */
export function conferenceLogoUrl(version: string): string {
  return version ? `/api/brand/conference-logo?v=${encodeURIComponent(version)}` : "/logo/conference-logo.webp";
}
