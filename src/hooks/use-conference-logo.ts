"use client";

import { useSiteContentValue } from "@/components/conference/SiteContentProvider";
import { CONFERENCE_LOGO_ENDPOINT, SETTINGS, conferenceLogoUrl } from "@/lib/site-settings";

/**
 * Image URL of the conference logo (the left one) for the public pages.
 *
 * Site content loads in the browser, so the first render (and the server HTML)
 * does not know the logo choice yet: it uses the unversioned endpoint, which
 * redirects to the current logo, so no visitor sees a wrong logo flash. Once
 * the content has loaded the direct URL takes over. (Keyed on `loading`, not on
 * the value being present: the first client render must match the server HTML,
 * even when the admin page left content in sessionStorage.)
 */
export function useConferenceLogo(): string {
  const { content, loading } = useSiteContentValue();
  if (loading) return CONFERENCE_LOGO_ENDPOINT;
  return conferenceLogoUrl(content[SETTINGS.logoVersion.key] ?? SETTINGS.logoVersion.fallback);
}
