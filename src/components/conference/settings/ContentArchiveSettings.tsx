"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Archive, Check, History, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { useSiteContentValue } from "../SiteContentProvider";
import { SettingsCard } from "./SettingsCard";

interface ArchiveRow {
  id: string;
  name: string;
  createdAt: string;
  keys: number;
}

const formatDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleString("ar-OM", { dateStyle: "long", timeStyle: "short" });
  } catch {
    return iso;
  }
};

/**
 * Save / restore a copy of all site content (/api/admin/content-archive):
 * before re-dressing the site for another conference, keep the current text,
 * and bring it back later. Restoring first saves what is there now.
 */
export function ContentArchiveSettings() {
  const { reload } = useSiteContentValue();
  const [archives, setArchives] = useState<ArchiveRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState("");
  // "save", or the id of the copy being restored.
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const fetchArchives = useCallback(() => {
    fetch("/api/admin/content-archive", { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const d = (await r.json()) as { archives?: ArchiveRow[] };
        setArchives(d.archives ?? []);
      })
      .catch(() => setMessage({ ok: false, text: "تعذر تحميل النسخ المحفوظة" }))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchArchives();
  }, [fetchArchives]);

  const load = () => {
    setLoading(true);
    fetchArchives();
  };

  const save = async () => {
    setBusy("save");
    setMessage(null);
    try {
      const r = await fetch("/api/admin/content-archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error);
      setName("");
      setMessage({ ok: true, text: `تم حفظ النسخة «${d.archive?.name ?? ""}»` });
      load();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error && e.message ? e.message : "تعذر حفظ النسخة" });
    } finally {
      setBusy(null);
    }
  };

  const restore = async (a: ArchiveRow) => {
    const ok = window.confirm(
      `استعادة النسخة «${a.name}» المحفوظة في ${formatDate(a.createdAt)}؟\n\n` +
        "سيُحفظ المحتوى الحالي أولاً تلقائياً في نسخة جديدة باسم «قبل الاستعادة»، ثم تُعاد نصوص الموقع إلى ما كانت عليه في النسخة المختارة.",
    );
    if (!ok) return;
    setBusy(a.id);
    setMessage(null);
    try {
      const r = await fetch("/api/admin/content-archive/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: a.id }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(d.error);
      setMessage({
        ok: true,
        text: `تمت استعادة «${a.name}»، وحُفظ المحتوى السابق في «${d.backup?.name ?? "قبل الاستعادة"}».`,
      });
      // The whole site (this page and open public tabs) re-reads the content.
      reload();
      try {
        window.localStorage.setItem("sqaps-data-updated", `${Date.now()}`);
      } catch {
        // ignore
      }
      load();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error && e.message ? e.message : "تعذرت الاستعادة" });
      load();
    } finally {
      setBusy(null);
    }
  };

  return (
    <SettingsCard
      title="أرشفة محتوى المؤتمر"
      description="احفظ نسخة من جميع نصوص الموقع (عنوان المؤتمر، المحاور، البرنامج، الإعدادات) قبل إعداده لمؤتمر آخر، واستعدها متى شئت. الاستعادة تحفظ المحتوى الحالي أولاً."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            placeholder="اسم النسخة (اختياري)، مثل: المؤتمر الثالث 2026"
            className="h-10 min-w-[220px] flex-1 rounded-xl border border-[#E2E5EC] bg-[#F5F6F8] px-3 text-sm text-[#0B1B3D] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20"
          />
          <button
            type="button"
            onClick={save}
            disabled={busy !== null}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0B1B3D] px-4 text-sm font-bold text-white shadow-sm transition hover:bg-[#07152F] disabled:opacity-50"
          >
            {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Archive className="h-4 w-4" aria-hidden />}
            حفظ نسخة من المحتوى الحالي
          </button>
        </div>

        {message && (
          <p
            className={`flex items-center gap-1.5 text-xs font-bold ${message.ok ? "text-green-700" : "text-[#B91C1C]"}`}
          >
            {message.ok ? <Check className="h-4 w-4" aria-hidden /> : <AlertCircle className="h-4 w-4" aria-hidden />}
            {message.text}
          </p>
        )}

        <div className="overflow-hidden rounded-xl border border-[#E2E5EC]">
          <div className="flex items-center justify-between gap-2 bg-[#F5F6F8] px-4 py-2">
            <p className="flex items-center gap-1.5 text-xs font-bold text-[#0B1B3D]">
              <History className="h-3.5 w-3.5 text-[#D4AF37]" aria-hidden />
              النسخ المحفوظة ({archives.length})
            </p>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              aria-label="تحديث القائمة"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-white hover:text-[#0B1B3D] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} aria-hidden />
            </button>
          </div>
          {loading && archives.length === 0 ? (
            <p className="flex items-center justify-center gap-2 py-6 text-xs text-[#6B7280]">
              <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" aria-hidden />
              جاري التحميل...
            </p>
          ) : archives.length === 0 ? (
            <p className="py-6 text-center text-xs text-[#6B7280]">لا توجد نسخ محفوظة بعد.</p>
          ) : (
            <ul className="divide-y divide-[#E2E5EC]">
              {archives.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#0B1B3D]">{a.name}</p>
                    <p className="text-[11px] text-[#6B7280]">
                      {formatDate(a.createdAt)} · {a.keys} عنصر محتوى
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => restore(a)}
                    disabled={busy !== null}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D4AF37]/60 bg-white px-3 text-xs font-bold text-[#0B1B3D] transition-colors hover:bg-[#F4ECD0]/60 disabled:opacity-50"
                  >
                    {busy === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <RotateCcw className="h-3.5 w-3.5" aria-hidden />}
                    استعادة
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </SettingsCard>
  );
}
