import { getContent } from "@/lib/site-content-server";
import {
  CONFERENCE_LOGO_ENDPOINT,
  DEFAULT_CONFERENCE_LOGO,
  FIRST_CONFERENCE_LOGO_VERSION,
  SETTINGS,
  conferenceLogoUrl,
} from "@/lib/site-settings";
import { readStoredLogo } from "@/lib/conference-logo-server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Short cache for answers that change when the admin picks another logo. */
const SHORT_CACHE = "public, max-age=60, s-maxage=300";

const redirect = (location: string) =>
  new Response(null, { status: 302, headers: { Location: location, "Cache-Control": SHORT_CACHE } });

/**
 * GET /api/brand/conference-logo — public.
 *
 *   ?v=<current upload version> → the uploaded image, cached for a year
 *                                 (immutable): each upload gets a new version.
 *   anything else               → redirects (short cache) to the logo in use:
 *                                 the upload's versioned URL, the University of
 *                                 Nizwa logo (default) or the first conference's
 *                                 logo. Used where the choice is not known yet
 *                                 (the static /map page, report letterheads,
 *                                 first paint). ?fallback=png → a PNG file for
 *                                 the first conference's logo (Word letterheads).
 */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const png = params.get("fallback") === "png";

  const version = await getContent(SETTINGS.logoVersion.key);
  if (!version || version === FIRST_CONFERENCE_LOGO_VERSION) {
    return redirect(conferenceLogoUrl(version, png));
  }
  const logo = await readStoredLogo();
  // A version without a readable upload: show the default rather than nothing.
  if (!logo) return redirect(DEFAULT_CONFERENCE_LOGO);

  if (params.get("v") !== version) {
    return redirect(`${CONFERENCE_LOGO_ENDPOINT}?v=${encodeURIComponent(version)}`);
  }

  const bytes = Buffer.from(logo.data, "base64");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": logo.mime,
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
