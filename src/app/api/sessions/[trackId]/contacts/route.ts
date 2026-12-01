import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { isValidTrackId } from "@/lib/tracks";
import { isAdminAuthorized } from "@/lib/admin-auth";
import { checkReportAccess } from "@/lib/report-pin";
import type { ApiErrorPayload } from "@/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Never stored by the CDN or a shared cache: the answer depends on the PIN. */
const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * GET /api/sessions/[trackId]/contacts
 *
 * The speakers' phone numbers of a session, for its chair: needs the session's
 * report PIN (header `x-report-pin`, same throttle as the reports) or the admin.
 * A session without a PIN gives them to the admin only.
 *
 * Answer: { phones: { slot, phone }[] } — `phone` is one number per line, in
 * the same order as the paper's researcher names.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ trackId: string }> },
) {
  const { trackId } = await params;
  const numericId = Number(trackId);
  if (!Number.isInteger(numericId) || !isValidTrackId(numericId)) {
    const body: ApiErrorPayload = { error: "معرّف المحور غير صالح" };
    return NextResponse.json(body, { status: 400, headers: NO_STORE });
  }

  if (!isAdminAuthorized(request.headers.get("authorization"))) {
    const row = await db.trackSession.findUnique({
      where: { trackId: numericId },
      select: { reportPinHash: true },
    });
    // No PIN on this session: the numbers stay private (admin only).
    if (!row?.reportPinHash) {
      const body: ApiErrorPayload = { error: "أرقام المتحدثين متاحة لرئيس الجلسة برمزها فقط" };
      return NextResponse.json(body, { status: 403, headers: NO_STORE });
    }
    const denied = await checkReportAccess(request, numericId);
    if (denied) {
      denied.headers.set("Cache-Control", "private, no-store");
      return denied;
    }
  }

  const rows = await db.researchPaper.findMany({
    where: { trackId: numericId },
    select: { slot: true, phone: true },
    orderBy: { slot: "asc" },
  });
  const phones = rows
    .filter((r) => r.phone?.trim())
    .map((r) => ({ slot: r.slot, phone: r.phone as string }));
  return NextResponse.json({ phones }, { headers: NO_STORE });
}
