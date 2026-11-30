import { db } from "@/lib/db";
import { CONFERENCE_LOGO_SETTING } from "@/lib/site-settings";

/**
 * Server side of the replaceable conference logo (/admin → «الإعدادات العامة»).
 *
 * The uploaded image lives in the `settings` table (key brand.conferenceLogo,
 * JSON { mime, data (base64), updatedAt }); the site-content key
 * brand.conferenceLogo.v says which logo the site shows (empty = the original
 * file). Restoring the original only clears the version: the upload stays.
 */

/** Largest accepted logo (decoded bytes). */
export const MAX_LOGO_BYTES = 1024 * 1024;

export type LogoMime = "image/png" | "image/jpeg" | "image/webp";

export interface StoredLogo {
  mime: LogoMime;
  data: string;
  updatedAt: string;
}

/** Image type from the file's first bytes (PNG, JPEG, WebP only — never SVG). */
export function sniffLogoMime(bytes: Uint8Array): LogoMime | null {
  const at = (i: number, ...expected: number[]) => expected.every((b, k) => bytes[i + k] === b);
  if (bytes.length >= 8 && at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (bytes.length >= 3 && at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  // "RIFF" <size> "WEBP"
  if (bytes.length >= 12 && at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return null;
}

export function logoDbAvailable(): boolean {
  const url = process.env.DATABASE_URL ?? "";
  return url.startsWith("postgresql://") || url.startsWith("postgres://");
}

/** The stored upload, or null when there is none (or it is unreadable). */
export async function readStoredLogo(): Promise<StoredLogo | null> {
  if (!logoDbAvailable()) return null;
  try {
    const row = await db.setting.findUnique({ where: { key: CONFERENCE_LOGO_SETTING } });
    if (!row) return null;
    const parsed = JSON.parse(row.value) as Partial<StoredLogo>;
    if (
      (parsed.mime === "image/png" || parsed.mime === "image/jpeg" || parsed.mime === "image/webp") &&
      typeof parsed.data === "string" &&
      parsed.data
    ) {
      return { mime: parsed.mime, data: parsed.data, updatedAt: String(parsed.updatedAt ?? "") };
    }
  } catch {
    // unreadable → treated as no upload
  }
  return null;
}

/** Saves the upload (replacing any previous one). */
export async function saveStoredLogo(logo: StoredLogo): Promise<void> {
  const value = JSON.stringify(logo);
  await db.setting.upsert({
    where: { key: CONFERENCE_LOGO_SETTING },
    create: { key: CONFERENCE_LOGO_SETTING, value },
    update: { value },
  });
}
