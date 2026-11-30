import { NextResponse } from "next/server";
import { isAdminAuthorized, adminChallenge } from "@/lib/admin-auth";
import {
  archiveDate,
  getContentArchive,
  saveContentArchive,
  writeArchivedContent,
} from "@/lib/content-archive";
import type { ApiErrorPayload } from "@/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 30;

/**
 * POST /api/admin/content-archive/restore — admin only. Body: { id }.
 *
 * First saves the current content as a new copy «قبل الاستعادة – <date>» (so a
 * restore can itself be undone), then writes the chosen copy's values back.
 * Keys added after that copy was made are left as they are.
 */
export async function POST(request: Request) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) return adminChallenge();
  let id = "";
  try {
    const body = (await request.json()) as { id?: unknown };
    id = String(body?.id ?? "");
  } catch {
    // handled below
  }
  const archive = await getContentArchive(id).catch(() => null);
  if (!archive) {
    const body: ApiErrorPayload = { error: "النسخة المطلوبة غير موجودة" };
    return NextResponse.json(body, { status: 404 });
  }

  let backup;
  try {
    backup = await saveContentArchive(`قبل الاستعادة – ${archiveDate(new Date())}`);
  } catch {
    // Without the safety copy, nothing is overwritten.
    const body: ApiErrorPayload = { error: "تعذر حفظ نسخة من المحتوى الحالي، فلم تتم الاستعادة" };
    return NextResponse.json(body, { status: 500 });
  }

  try {
    const restored = await writeArchivedContent(archive);
    return NextResponse.json({ success: true, restored, backup });
  } catch {
    const body: ApiErrorPayload = { error: "تعذرت الاستعادة، والمحتوى الحالي محفوظ في نسخة «قبل الاستعادة»" };
    return NextResponse.json(body, { status: 500 });
  }
}
