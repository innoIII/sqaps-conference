import { NextResponse } from "next/server";
import { isAdminAuthorized, adminChallenge } from "@/lib/admin-auth";
import { listContentArchives, saveContentArchive } from "@/lib/content-archive";
import type { ApiErrorPayload } from "@/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/admin/content-archive — admin only. The saved copies of the site
 * content: [{ id, name, createdAt, keys }], newest first.
 */
export async function GET(request: Request) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) return adminChallenge();
  try {
    return NextResponse.json(
      { archives: await listContentArchives() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    const body: ApiErrorPayload = { error: "تعذر قراءة النسخ المحفوظة" };
    return NextResponse.json(body, { status: 500 });
  }
}

/**
 * POST /api/admin/content-archive — admin only. Body: { name? }. Saves a copy
 * of all the current site content (src/lib/content-archive.ts).
 */
export async function POST(request: Request) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) return adminChallenge();
  let name = "";
  try {
    const body = (await request.json()) as { name?: unknown };
    name = typeof body?.name === "string" ? body.name : "";
  } catch {
    // No body: an unnamed copy.
  }
  try {
    return NextResponse.json({ success: true, archive: await saveContentArchive(name) });
  } catch {
    const body: ApiErrorPayload = { error: "تعذر حفظ النسخة" };
    return NextResponse.json(body, { status: 500 });
  }
}
