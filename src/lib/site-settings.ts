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
  /** Conference logo: "" Nizwa (default), "original" first conference, else upload version. */
  logoVersion: { key: "brand.conferenceLogo.v", fallback: "" },
  /** Home-page sections: «محاور المؤتمر», the conference program and the countdown. */
  tracksShow: { key: "site.tracks.show", fallback: "1" },
  programShow: { key: "site.program.show", fallback: "1" },
  countdownShow: { key: "site.countdown.show", fallback: "1" },
  /** The numbers strip under the hero (papers, countries, participants, days). */
  statsShow: { key: "site.stats.show", fallback: "1" },
  /** The info boxes above each session's papers. */
  infoTimeShow: { key: "session.info.time.show", fallback: "1" },
  infoVenueShow: { key: "session.info.venue.show", fallback: "1" },
  infoChairShow: { key: "session.info.chair.show", fallback: "1" },
  infoSecretaryShow: { key: "session.info.secretary.show", fallback: "1" },
  /** The chair's report section (with the thinker) under each session ("0" hides it, e.g. a workshop). */
  chairReportShow: { key: "session.report.chair.show", fallback: "1" },
  /** Name of the session's chair box, e.g. «إدارة الجلسة» or «مقدم الجلسة». */
  chairLabel: { key: "session.info.chair.label", fallback: "إدارة الجلسة" },
  /** The rapporteur's report section (محضر الجلسة) under each session. */
  secretaryReportShow: { key: "session.report.secretary.show", fallback: "0" },
  /** The system's name: the badge at the top of the home page and the tab title. */
  systemName: { key: "site.system.name", fallback: "نظام إدارة الجلسات" },
  /** What the event is called in fixed headings: «عن المؤتمر», «محاور المؤتمر»… */
  eventNoun: { key: "site.event.noun", fallback: "المؤتمر" },
  /** Registration button in the hero; shown only when the URL is an https link. */
  registerUrl: { key: "site.register.url", fallback: "" },
  /** Show the registration button ("0" hides it; the link and label stay saved). */
  registerShow: { key: "site.register.show", fallback: "1" },
  registerLabel: { key: "site.register.label", fallback: "التسجيل" },
  /** Headings of each session's papers table (e.g. «المتحدثون», «المحور»). */
  papersTitle: { key: "papers.table.title", fallback: "الأوراق البحثية" },
  papersItemTitle: { key: "papers.table.itemTitle", fallback: "عنوان الورقة" },
  papersItemPerson: { key: "papers.table.itemPerson", fallback: "الباحثون" },
  papersCountOne: { key: "papers.table.countOne", fallback: "ورقة" },
  papersCountMany: { key: "papers.table.countMany", fallback: "أوراق" },
} as const;

export type SettingName = keyof typeof SETTINGS;

/** Keys the admin may write through PUT /api/site-content. */
export const SETTING_KEYS: string[] = Object.values(SETTINGS).map((s) => s.key);

/** Read a setting through a site-content getter. */
export function setting(get: (key: string, fallback: string) => string, name: SettingName): string {
  const s = SETTINGS[name];
  return get(s.key, s.fallback);
}

/** A text setting, falling back to its default when left empty. */
export function label(get: (key: string, fallback: string) => string, name: SettingName): string {
  return setting(get, name).trim() || SETTINGS[name].fallback;
}

/** The event's name in fixed headings: «المؤتمر» by default, e.g. «الملتقى». */
export function eventNoun(get: (key: string, fallback: string) => string): string {
  return label(get, "eventNoun");
}

/**
 * The registration link, only when the button is switched on and the link is a
 * plain https URL (never javascript: and the like).
 */
export function registerUrl(get: (key: string, fallback: string) => string): string | null {
  if (setting(get, "registerShow") === "0") return null;
  const url = setting(get, "registerUrl").trim();
  return /^https:\/\/[^\s"'<>]+$/i.test(url) ? url : null;
}

/** Settings row holding the uploaded conference logo: JSON { mime, data (base64), updatedAt }. */
export const CONFERENCE_LOGO_SETTING = "brand.conferenceLogo";

/** Default conference logo (University of Nizwa), shipped with the site. */
export const DEFAULT_CONFERENCE_LOGO = "/logo/nizwa-logo.png";

/** The first conference's logo (also shipped as .png for Word letterheads). */
export const FIRST_CONFERENCE_LOGO = "/logo/conference-logo.webp";
export const FIRST_CONFERENCE_LOGO_PNG = "/logo/conference-logo.png";

/** Value of brand.conferenceLogo.v that selects the first conference's logo. */
export const FIRST_CONFERENCE_LOGO_VERSION = "original";

/**
 * Public endpoint of the conference logo. Without a current `?v=` it redirects
 * to the logo in use, so it is right even before the site content has loaded.
 */
export const CONFERENCE_LOGO_ENDPOINT = "/api/brand/conference-logo";

/**
 * URL of the conference logo (the left one) for a brand.conferenceLogo.v value:
 *   ""          → the University of Nizwa logo (default)
 *   "original"  → the first conference's logo
 *   anything else → the uploaded logo (that value is its version)
 * `png` asks for a PNG file where there is a choice (Word cannot show WebP).
 */
export function conferenceLogoUrl(version: string, png = false): string {
  if (!version) return DEFAULT_CONFERENCE_LOGO;
  if (version === FIRST_CONFERENCE_LOGO_VERSION) return png ? FIRST_CONFERENCE_LOGO_PNG : FIRST_CONFERENCE_LOGO;
  return `${CONFERENCE_LOGO_ENDPOINT}?v=${encodeURIComponent(version)}`;
}
