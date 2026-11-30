"use client";

import { useState } from "react";
import { AlertCircle, Check, Eye, EyeOff, Loader2, Save } from "lucide-react";
import { getTrackById, isTrackHidden, trackNumber } from "@/lib/tracks";
import { useSiteContentValue } from "../SiteContentProvider";
import { SettingsCard } from "./SettingsCard";

/**
 * Show / hide sessions (several at once). A hidden session (`track.N.hidden` =
 * "1") disappears from the public site — home, program, /qn, map — while all
 * its data stays, so it can be shown again later.
 */
export function SessionVisibilitySettings() {
  const { get, setMany } = useSiteContentValue();
  // Unsaved changes on top of the saved state: id → hidden.
  const [edits, setEdits] = useState<Record<number, boolean>>({});
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const count = Math.max(0, parseInt(get("tracks.count", "0"), 10) || 0);
  const ids = Array.from({ length: count }, (_, i) => i + 1);
  const hidden = (id: number) => edits[id] ?? isTrackHidden(get, id);
  const hiddenCount = ids.filter(hidden).length;
  const dirty = ids.some((id) => id in edits && edits[id] !== isTrackHidden(get, id));

  const setAll = (value: boolean) => {
    setEdits(Object.fromEntries(ids.map((id) => [id, value])));
    setStatus("idle");
  };

  const save = async () => {
    setStatus("saving");
    // Every session in one request, so the site never shows a half-applied state.
    const entries = Object.fromEntries(ids.map((id) => [`track.${id}.hidden`, hidden(id) ? "1" : ""]));
    try {
      const res = await fetch("/api/site-content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entries),
      });
      if (!res.ok) throw new Error();
      setMany(entries);
      setEdits({});
      setStatus("saved");
      // Other open tabs (the public site) re-read the content.
      try {
        window.localStorage.setItem("sqaps-data-updated", `${Date.now()}`);
      } catch {
        // ignore
      }
    } catch {
      setStatus("error");
    }
  };

  const btn =
    "inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E5EC] bg-white px-3 text-xs font-bold text-[#0B1B3D] transition-colors hover:border-[#D4AF37]/50 disabled:opacity-50";

  return (
    <SettingsCard
      title="إظهار وإخفاء الجلسات"
      description="الجلسة المخفية لا تظهر للزوار في الصفحة الرئيسية وبرنامج المؤتمر وصفحة الأسئلة ودليل القاعات، وتبقى بياناتها كاملة دون حذف ويمكن إظهارها في أي وقت."
    >
      {count === 0 ? (
        <p className="text-sm text-[#6B7280]">لا توجد جلسات.</p>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-[#0B1B3D]">
              عدد الجلسات: {count} · الظاهرة: {count - hiddenCount} · المخفية: {hiddenCount}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setAll(false)} className={btn}>
                <Eye className="h-3.5 w-3.5" aria-hidden />
                إظهار الكل
              </button>
              <button type="button" onClick={() => setAll(true)} className={btn}>
                <EyeOff className="h-3.5 w-3.5" aria-hidden />
                إخفاء الكل
              </button>
            </div>
          </div>

          <ul className="divide-y divide-[#E2E5EC] overflow-hidden rounded-xl border border-[#E2E5EC]">
            {ids.map((id) => {
              const num = trackNumber(get, id);
              const title = get(`track.${id}.title`, getTrackById(id)?.title ?? `الجلسة ${id}`) || `الجلسة ${id}`;
              const isHidden = hidden(id);
              return (
                <li key={id} className={isHidden ? "bg-[#F5F6F8]" : "bg-white"}>
                  <label className="flex cursor-pointer items-center gap-3 px-4 py-2.5">
                    <input
                      type="checkbox"
                      checked={!isHidden}
                      onChange={(e) => {
                        setEdits((prev) => ({ ...prev, [id]: !e.target.checked }));
                        setStatus("idle");
                      }}
                      className="h-4 w-4 shrink-0 accent-[#D4AF37]"
                    />
                    <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg bg-[#0B1B3D] px-1.5 text-[11px] font-extrabold text-[#D4AF37]">
                      {num || "—"}
                    </span>
                    <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${isHidden ? "text-[#9CA3AF]" : "text-[#0B1B3D]"}`}>
                      {title}
                    </span>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        isHidden ? "bg-[#FEF3C7] text-[#92400E]" : "bg-green-50 text-green-700"
                      }`}
                    >
                      {isHidden ? "مخفية" : "ظاهرة"}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={save}
              disabled={status === "saving" || !dirty}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0B1B3D] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#07152F] disabled:opacity-50"
            >
              {status === "saving" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
              حفظ
            </button>
            {status === "saved" && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-green-700">
                <Check className="h-4 w-4" aria-hidden />
                تم حفظ ظهور الجلسات
              </span>
            )}
            {status === "error" && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B91C1C]">
                <AlertCircle className="h-4 w-4" aria-hidden />
                تعذر الحفظ، حاول مرة أخرى
              </span>
            )}
            {dirty && status !== "saving" && (
              <span className="text-xs text-[#8A6D1A]">توجد تغييرات لم تُحفظ</span>
            )}
          </div>
        </div>
      )}
    </SettingsCard>
  );
}
