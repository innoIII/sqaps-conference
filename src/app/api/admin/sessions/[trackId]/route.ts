import { NextResponse } from "next/server";
import { getTrackSession, isValidTrackId } from "@/lib/track-session-server";
import { isAdminAuthorized, adminChallenge } from "@/lib/admin-auth";
import type { ApiErrorPayload, TrackSessionApiResponse } from "@/types";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/**
 * GET /api/admin/sessions/[trackId] — the session as the admin edits it,
 * including the speakers' phone numbers (left out of the public
 * /api/sessions/[trackId]). Basic Auth (src/proxy.ts and here).
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ trackId: string }> },
) {
  if (!isAdminAuthorized(request.headers.get("authorization"))) {
    return adminChallenge();
  }
  const { trackId } = await params;
  const numericId = Number(trackId);
  if (!Number.isInteger(numericId) || !isValidTrackId(numericId)) {
    const body: ApiErrorPayload = { error: "معرّف المحور غير صالح" };
    return NextResponse.json(body, { status: 400 });
  }
  const { session, papers } = await getTrackSession(numericId);
  const body: TrackSessionApiResponse = { session, papers };
  return NextResponse.json(body, { headers: { "Cache-Control": "private, no-store" } });
}
