import { db } from "@/lib/db";

/**
 * Saved copies of the site content (admin → الإعدادات العامة → أرشفة محتوى
 * المؤتمر), so the same site can be re-dressed for another conference and the
 * previous text brought back later.
 *
 * Each copy is one row of the `settings` table: key `content.archive.<ms>`,
 * value JSON `{ name, createdAt, content }` where `content` is every
 * site_content row (key → value). Copies are never deleted from the admin.
 */
export const ARCHIVE_PREFIX = "content.archive.";

export interface ContentArchive {
  name: string;
  createdAt: string;
  content: Record<string, string>;
}

export interface ContentArchiveSummary {
  id: string;
  name: string;
  createdAt: string;
  keys: number;
}

/** Date + time as shown to the admin (Oman time). */
export function archiveDate(d: Date): string {
  return new Intl.DateTimeFormat("ar-OM", {
    dateStyle: "long",
    timeStyle: "short",
    timeZone: "Asia/Muscat",
  }).format(d);
}

/** Save the current site content as a new copy; returns its summary. */
export async function saveContentArchive(name: string): Promise<ContentArchiveSummary> {
  const rows = await db.siteContent.findMany({ orderBy: { key: "asc" } });
  const now = new Date();
  const archive: ContentArchive = {
    name: name.trim().slice(0, 120) || `نسخة ${archiveDate(now)}`,
    createdAt: now.toISOString(),
    content: Object.fromEntries(rows.map((r) => [r.key, r.value])),
  };
  // Millisecond id; bump it in the (unlikely) case two copies share one.
  let ms = now.getTime();
  while (await db.setting.findUnique({ where: { key: `${ARCHIVE_PREFIX}${ms}` }, select: { key: true } })) ms++;
  await db.setting.create({ data: { key: `${ARCHIVE_PREFIX}${ms}`, value: JSON.stringify(archive) } });
  return { id: String(ms), name: archive.name, createdAt: archive.createdAt, keys: rows.length };
}

function parse(value: string): ContentArchive | null {
  try {
    const a = JSON.parse(value) as ContentArchive;
    return a && typeof a.content === "object" && a.content ? a : null;
  } catch {
    return null;
  }
}

/** Every saved copy, newest first. */
export async function listContentArchives(): Promise<ContentArchiveSummary[]> {
  const rows = await db.setting.findMany({ where: { key: { startsWith: ARCHIVE_PREFIX } } });
  return rows
    .map((r) => {
      const a = parse(r.value);
      const id = r.key.slice(ARCHIVE_PREFIX.length);
      return a ? { id, name: a.name, createdAt: a.createdAt, keys: Object.keys(a.content).length } : null;
    })
    .filter((a): a is ContentArchiveSummary => a !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/** One copy by id (the part of the key after the prefix), or null. */
export async function getContentArchive(id: string): Promise<ContentArchive | null> {
  if (!/^\d{1,16}$/.test(id)) return null;
  const row = await db.setting.findUnique({ where: { key: `${ARCHIVE_PREFIX}${id}` } });
  return row ? parse(row.value) : null;
}

/** Write a copy's values back (upsert, in one transaction). Returns the key count. */
export async function writeArchivedContent(archive: ContentArchive): Promise<number> {
  const entries = Object.entries(archive.content).filter(
    ([k, v]) => typeof k === "string" && k.length <= 200 && typeof v === "string",
  );
  await db.$transaction(
    entries.map(([key, value]) =>
      db.siteContent.upsert({ where: { key }, create: { key, value }, update: { value } }),
    ),
  );
  return entries.length;
}
