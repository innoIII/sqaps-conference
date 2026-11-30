import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isAdminAuthorized, adminChallenge } from "@/lib/admin-auth";
import { SETTINGS } from "@/lib/site-settings";
import {
  MAX_LOGO_BYTES,
  logoDbAvailable,
  readStoredLogo,
  saveStoredLogo,
  sniffLogoMime,
} from "@/lib/conference-logo-server";
import type { ApiErrorPayload, ApiSuccessResponse } from "@/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

const fail = (error: string, status = 400) =>
  NextResponse.json({ error } satisfies ApiErrorPayload, { status });

/**
 * GET /api/admin/brand/conference-logo — admin only.
 *
 * The stored upload, whether or not it is the logo in use (the settings card
 * offers it again after switching to another logo):
 *   (no query) → { hasUpload, mime?, size?, updatedAt? }
 *   ?image=1   → the image bytes (not cached), 404 when there is none.
 */
export async function GET(request: Request) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) {
    return adminChallenge();
  }
  const logo = await readStoredLogo();
  if (new URL(request.url).searchParams.get("image") === "1") {
    if (!logo) return fail("لا يوجد شعار مرفوع", 404);
    const bytes = Buffer.from(logo.data, "base64");
    return new Response(new Uint8Array(bytes), {
      headers: { "Content-Type": logo.mime, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
    });
  }
  return NextResponse.json(
    logo
      ? { hasUpload: true, mime: logo.mime, size: Math.floor((logo.data.length * 3) / 4), updatedAt: logo.updatedAt }
      : { hasUpload: false },
    { headers: { "Cache-Control": "no-store" } },
  );
}

/**
 * POST /api/admin/brand/conference-logo — admin only (src/proxy.ts guards
 * /api/admin/*; checked again here).
 *
 * Replaces the conference logo (the left one in the header). Body, like
 * /api/papers/upload: { data: base64 } (a "data:image/…;base64," prefix is
 * allowed). PNG, JPEG or WebP only — recognised by the file's own bytes, not
 * its name — up to 1 MB; SVG is refused (it can carry scripts).
 *
 * Saves the image and sets content key brand.conferenceLogo.v to a new
 * version, so every page switches to it. Returns { success, version }.
 * Choosing the Nizwa logo ("") or the first conference's ("original") is a
 * plain content write to that key; the upload is kept.
 */
export async function POST(request: Request) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) {
    return adminChallenge();
  }

  let data: string;
  try {
    const json = (await request.json()) as { data?: unknown };
    data = String(json.data ?? "")
      .replace(/^data:[^,]*;base64,/, "")
      .replace(/\s+/g, "");
  } catch {
    return fail("جسم الطلب غير صالح");
  }
  if (!data) return fail("لم تُرسل صورة الشعار");
  // Refuse oversized bodies before decoding them.
  if (data.length > Math.ceil(MAX_LOGO_BYTES / 3) * 4 + 4) {
    return fail("حجم الصورة يتجاوز ١ ميجابايت");
  }
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) return fail("بيانات الصورة غير صالحة");

  const bytes = Buffer.from(data, "base64");
  if (bytes.length > MAX_LOGO_BYTES) return fail("حجم الصورة يتجاوز ١ ميجابايت");
  const mime = sniffLogoMime(bytes);
  if (!mime) return fail("نوع الملف غير مدعوم — المسموح PNG أو JPEG أو WebP فقط");

  if (!logoDbAvailable()) {
    return fail("قاعدة البيانات غير متاحة — تأكد من اتصال PostgreSQL", 503);
  }

  const version = String(Date.now());
  try {
    await saveStoredLogo({ mime, data: bytes.toString("base64"), updatedAt: new Date().toISOString() });
    const key = SETTINGS.logoVersion.key;
    await db.siteContent.upsert({
      where: { key },
      create: { key, value: version },
      update: { value: version },
    });
  } catch {
    return fail("تعذر حفظ الشعار في قاعدة البيانات", 500);
  }

  const body: ApiSuccessResponse & { version: string } = { success: true, version };
  return NextResponse.json(body);
}
