"use client";

import { useRef, useState } from "react";
import { AlertCircle, Check, FileJson, Loader2, Upload, X } from "lucide-react";
import {
  IMPORT_MAX_BYTES,
  buildImportPlan,
  applyMapChanges,
  hallErrors,
  hallName,
  parseEventImport,
  previewNumber,
  type EventImport,
  type ImportHall,
  type ImportPlan,
  type RejectedKey,
} from "@/lib/event-import";
import { fresh } from "@/lib/cache";
import { useSiteContentValue } from "../SiteContentProvider";
import { SettingsCard } from "./SettingsCard";

interface Loaded {
  fileName: string;
  data: EventImport;
  rejected: RejectedKey[];
  warnings: string[];
  /** Sessions on the site when the file was read (re-read before applying). */
  currentCount: number;
  plan: ImportPlan | null;
  planError: string | null;
  /** The map's halls (id → Arabic name). */
  halls: ImportHall[];
  /** Whether the map has a saved configuration (its header can be updated). */
  mapConfigSaved: boolean;
}

/** The map's saved configuration (null = built-in defaults) and its halls, read fresh. */
async function fetchMapConfig(): Promise<{ config: Record<string, unknown> | null; halls: ImportHall[] }> {
  const r = await fetch(`/api/map-config${fresh()}`, { cache: "no-store" });
  if (!r.ok) throw new Error("تعذر قراءة إعدادات دليل القاعات");
  const d = (await r.json()) as { config?: Record<string, unknown> | null; halls?: ImportHall[] };
  return { config: d.config ?? null, halls: d.halls ?? [] };
}

/** Current number of sessions, read fresh from the server (not the CDN copy). */
async function fetchTrackCount(): Promise<number> {
  const r = await fetch(`/api/site-content${fresh()}`, { cache: "no-store" });
  if (!r.ok) throw new Error("تعذر قراءة محتوى الموقع الحالي");
  const content = (await r.json()) as Record<string, string>;
  return Math.max(0, parseInt(content["tracks.count"] ?? "0", 10) || 0);
}

/** Error text from an API response ({ error }) or a fallback. */
async function apiError(r: Response, fallback: string): Promise<string> {
  const d = (await r.json().catch(() => ({}))) as { error?: unknown };
  return typeof d.error === "string" && d.error ? d.error : `${fallback} (رمز ${r.status})`;
}

/**
 * Import a whole event (texts, new sessions with their papers, the program)
 * from a JSON file prepared for the admin (format in src/lib/event-import.ts).
 * Everything goes through the existing admin APIs; a copy of the current
 * content is saved first, and the old sessions are hidden, never deleted.
 */
export function ImportSettings() {
  const { get, reload, setMany } = useSiteContentValue();
  const inputRef = useRef<HTMLInputElement>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [reading, setReading] = useState(false);
  // Why the chosen file cannot be imported.
  const [fileErrors, setFileErrors] = useState<string[] | null>(null);
  const [applying, setApplying] = useState<string | null>(null);
  const [result, setResult] = useState<{ ok: boolean; lines: string[] } | null>(null);

  const reset = () => {
    setLoaded(null);
    setFileErrors(null);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onFile = async (file: File | undefined) => {
    setResult(null);
    setFileErrors(null);
    setLoaded(null);
    if (!file) return;
    if (file.size > IMPORT_MAX_BYTES) {
      setFileErrors(["حجم الملف أكبر من 1 ميجابايت"]);
      return;
    }
    setReading(true);
    try {
      const parsed = parseEventImport(await file.text());
      if (!parsed.ok) {
        setFileErrors(parsed.errors);
        return;
      }
      // The halls named in the file must exist on the map.
      let map: Awaited<ReturnType<typeof fetchMapConfig>> = { config: null, halls: [] };
      const usesMap =
        parsed.data.sessions.some((s) => s.mapHall !== undefined) ||
        parsed.data.mapEvent !== null ||
        parsed.data.mapHalls !== null;
      if (usesMap) {
        try {
          map = await fetchMapConfig();
        } catch (e) {
          setFileErrors([e instanceof Error ? e.message : "تعذر قراءة إعدادات دليل القاعات"]);
          return;
        }
        const bad = hallErrors(parsed.data, map.halls);
        if (bad.length) {
          setFileErrors(bad);
          return;
        }
      }
      // Ids of the new sessions follow the sessions on the site now.
      let currentCount: number;
      try {
        currentCount = await fetchTrackCount();
      } catch {
        currentCount = Math.max(0, parseInt(get("tracks.count", "0"), 10) || 0);
      }
      let plan: ImportPlan | null = null;
      let planError: string | null = null;
      try {
        plan = buildImportPlan(parsed.data, currentCount);
      } catch (e) {
        planError = e instanceof Error ? e.message : "تعذر تجهيز الاستيراد";
      }
      setLoaded({
        fileName: file.name,
        data: parsed.data,
        rejected: parsed.rejected,
        warnings: parsed.warnings,
        currentCount,
        plan,
        planError,
        halls: map.halls,
        mapConfigSaved: map.config !== null,
      });
    } catch {
      setFileErrors(["تعذرت قراءة الملف"]);
    } finally {
      setReading(false);
    }
  };

  const apply = async () => {
    if (!loaded?.plan) return;
    const { data } = loaded;
    const ok = window.confirm(
      `تطبيق استيراد «${data.name}»؟\n\n` +
        "ستُحفظ أولاً نسخة من محتوى الموقع الحالي في «أرشفة محتوى المؤتمر» ويمكن استعادتها في أي وقت.\n" +
        (data.hideExistingSessions ? "الجلسات الحالية تُخفى ولا تُحذف، وتبقى بياناتها كاملة.\n" : "") +
        (data.mapEvent || data.mapHalls
          ? "ترويسة دليل القاعات وأسماء القاعات ليست ضمن النسخة المحفوظة؛ تُذكر قيمها السابقة في ملخص الاستيراد.\n"
          : "") +
        "لن يُحذف أي شيء.",
    );
    if (!ok) return;

    setResult(null);
    const done: string[] = [];
    let archived = false;
    try {
      // The plan again from the count on the server now (it may have changed since the preview).
      setApplying("التحقق من عدد الجلسات الحالية...");
      const plan = buildImportPlan(data, await fetchTrackCount());

      // New ids that already hold data (left over from earlier) — imported over, reported at the end.
      const leftovers: string[] = [];
      for (const req of plan.sessionRequests) {
        const r = await fetch(`/api/sessions/${req.id}${fresh()}`, { cache: "no-store" });
        if (!r.ok) continue;
        const d = (await r.json()) as {
          session?: { chair?: string; secretary?: string };
          papers?: { slot: number; title?: string; researcher?: string }[];
        };
        const extra = (d.papers ?? []).filter((p) => p.slot > req.body.papers.length && (p.title || p.researcher));
        if (extra.length) leftovers.push(`الجلسة ${req.id} فيها أوراق سابقة بعد أوراق الملف (عددها: ${extra.length})`);
      }

      // a. A copy of the current content.
      setApplying("حفظ نسخة من المحتوى الحالي...");
      const date = new Date().toLocaleDateString("ar-OM", { dateStyle: "long" });
      const archiveRes = await fetch("/api/admin/content-archive", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: `قبل استيراد «${data.name}» – ${date}` }),
      });
      if (!archiveRes.ok) throw new Error(await apiError(archiveRes, "تعذر حفظ نسخة من المحتوى الحالي"));
      const archive = (await archiveRes.json()) as { archive?: { name?: string } };
      archived = true;
      done.push(`حُفظت نسخة من المحتوى السابق باسم «${archive.archive?.name ?? ""}».`);

      // b. All texts, sessions' names, visibility and the program in one request.
      setApplying("حفظ نصوص الموقع والجلسات والبرنامج...");
      const contentRes = await fetch("/api/site-content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(plan.entries),
      });
      if (!contentRes.ok) throw new Error(await apiError(contentRes, "تعذر حفظ نصوص الموقع"));
      setMany(plan.entries);
      if (plan.hiddenIds.length) done.push(`أُخفيت الجلسات السابقة (${plan.hiddenIds.length}) دون حذف بياناتها.`);
      if (plan.newIds.length) {
        done.push(`أُضيفت الجلسات الجديدة (عددها: ${plan.newIds.length}) بالمعرّفات الداخلية ${plan.newIds.join("، ")}.`);
      }
      if (data.schedule) done.push(`استُبدل البرنامج (عدد الأيام: ${data.schedule.length}، عدد الفقرات: ${plan.programItems}).`);
      const contentKeys = Object.keys(data.content).length;
      if (contentKeys) done.push(`حُدّثت نصوص الموقع وإعداداته (عدد العناصر: ${contentKeys}).`);

      // c. The /map page: header and hall names, in the saved map configuration.
      // Before the sessions, because saving the map re-syncs venues to hall names
      // and the new sessions' venue must be the new name.
      if (data.mapEvent || data.mapHalls) {
        setApplying("تحديث دليل القاعات...");
        const { config } = await fetchMapConfig();
        if (!config) {
          done.push(
            "لم تُحدَّث ترويسة دليل القاعات ولا أسماء القاعات: الخريطة تستخدم إعداداتها الافتراضية ولا توجد إعدادات محفوظة؛ احفظ الخريطة مرة من تبويب «الخريطة» ثم عدّلها من هناك.",
          );
        } else {
          const r = await fetch("/api/map-config", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(applyMapChanges(config, data.mapEvent, data.mapHalls)),
          });
          if (!r.ok) throw new Error(await apiError(r, "تعذر تحديث دليل القاعات"));
          // The map configuration is not part of the content copy: keep the old names in the summary.
          const oldEvent = (config.event ?? {}) as Record<string, string>;
          if (data.mapEvent) {
            done.push(`حُدّثت ترويسة دليل القاعات (كانت: «${oldEvent.ar || "—"}»).`);
          }
          for (const [id, rename] of Object.entries(data.mapHalls ?? {})) {
            const old = loaded.halls.find((h) => h.id === id)?.ar ?? id;
            done.push(`أُعيدت تسمية القاعة: ${old} ← ${rename.ar ?? old}${rename.en ? ` (${rename.en})` : ""}.`);
          }
        }
      }

      // d. Each new session's details, hall and papers.
      let papers = 0;
      for (const [i, req] of plan.sessionRequests.entries()) {
        setApplying(`حفظ بيانات الجلسة ${i + 1} من ${plan.sessionRequests.length}...`);
        const r = await fetch(`/api/sessions/${req.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(req.body),
        });
        if (!r.ok) {
          throw new Error(await apiError(r, `تعذر حفظ بيانات الجلسة «${data.sessions[i].title}»`));
        }
        papers += req.body.papers.length;
      }
      if (plan.sessionRequests.length) done.push(`حُفظت بيانات الجلسات الجديدة وأوراقها (عدد الأوراق: ${papers}).`);
      for (const l of leftovers) done.push(`تنبيه — ${l}؛ راجعها من تبويب الجلسات.`);

      setResult({ ok: true, lines: done });
      reset();
    } catch (e) {
      const why = e instanceof Error && e.message ? e.message : "تعذر إكمال الاستيراد";
      setResult({
        ok: false,
        lines: [
          `توقف الاستيراد: ${why}`,
          ...done,
          archived
            ? "النسخة المحفوظة من المحتوى السابق موجودة في «أرشفة محتوى المؤتمر» ويمكن استعادتها من هناك."
            : "لم يُغيَّر شيء في الموقع.",
        ],
      });
    } finally {
      setApplying(null);
      if (archived) {
        // The whole site (this page and open public tabs) re-reads the content.
        reload();
        try {
          window.localStorage.setItem("sqaps-data-updated", `${Date.now()}`);
        } catch {
          // ignore
        }
      }
    }
  };

  const plan = loaded?.plan ?? null;
  const contentKeys = loaded ? Object.keys(loaded.data.content).length : 0;

  return (
    <SettingsCard
      title="استيراد محتوى من ملف"
      description="إعداد الموقع لفعالية جديدة من ملف JSON مُعدّ مسبقاً: نصوص الموقع، والجلسات الجديدة وأوراقها، والبرنامج. تُحفظ نسخة من المحتوى الحالي أولاً، وتُخفى الجلسات السابقة ولا يُحذف شيء."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => onFile(e.target.files?.[0])}
            disabled={reading || applying !== null}
            className="hidden"
            id="event-import-file"
          />
          <label
            htmlFor="event-import-file"
            className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-[#D4AF37]/60 bg-white px-4 text-sm font-bold text-[#0B1B3D] transition-colors hover:bg-[#F4ECD0]/60 ${
              reading || applying !== null ? "pointer-events-none opacity-50" : ""
            }`}
          >
            {reading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FileJson className="h-4 w-4" aria-hidden />}
            اختيار ملف الاستيراد (JSON)
          </label>
          <span className="text-xs text-[#6B7280]">الحد الأعلى للحجم 1 ميجابايت</span>
        </div>

        {fileErrors && (
          <div className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
            <p className="mb-1 flex items-center gap-1.5 font-bold">
              <AlertCircle className="h-4 w-4" aria-hidden />
              لا يمكن استيراد هذا الملف، ولم يتغير شيء:
            </p>
            <ul className="list-disc space-y-0.5 pr-5">
              {fileErrors.slice(0, 20).map((e, i) => (
                <li key={i}>{e}</li>
              ))}
              {fileErrors.length > 20 && <li>و{fileErrors.length - 20} أخطاء أخرى.</li>}
            </ul>
          </div>
        )}

        {loaded && (
          <div className="space-y-3 rounded-xl border border-[#E2E5EC] bg-[#F5F6F8] p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] text-[#6B7280]">معاينة الملف: {loaded.fileName}</p>
                <p className="text-sm font-extrabold text-[#0B1B3D]">{loaded.data.name}</p>
              </div>
              <button
                type="button"
                onClick={reset}
                disabled={applying !== null}
                aria-label="إلغاء"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[#6B7280] transition-colors hover:bg-white hover:text-[#0B1B3D] disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>

            <dl className="grid gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2">
              <div>
                <dt className="inline font-bold text-[#0B1B3D]">العنوان: </dt>
                <dd className="inline text-[#374151]">{loaded.data.content["conference.title"] || "— (يبقى الحالي)"}</dd>
              </div>
              <div>
                <dt className="inline font-bold text-[#0B1B3D]">التاريخ: </dt>
                <dd className="inline text-[#374151]">{loaded.data.content["conference.dates"] || "— (يبقى الحالي)"}</dd>
              </div>
              <div>
                <dt className="inline font-bold text-[#0B1B3D]">الجلسات الحالية: </dt>
                <dd className="inline text-[#374151]">
                  {loaded.currentCount} —{" "}
                  {loaded.data.hideExistingSessions ? `ستُخفى كلها (${loaded.currentCount}) دون حذف` : "تبقى كما هي"}
                </dd>
              </div>
              <div>
                <dt className="inline font-bold text-[#0B1B3D]">البرنامج: </dt>
                <dd className="inline text-[#374151]">
                  {loaded.data.schedule
                    ? `يُستبدل (عدد الأيام: ${loaded.data.schedule.length}، عدد الفقرات: ${plan?.programItems ?? 0})`
                    : "لا يتغير"}
                </dd>
              </div>
              {loaded.data.mapEvent && (
                <div className="sm:col-span-2">
                  <dt className="inline font-bold text-[#0B1B3D]">تحديث ترويسة دليل القاعات: </dt>
                  <dd className="inline text-[#374151]">
                    {loaded.mapConfigSaved
                      ? loaded.data.mapEvent.ar || loaded.data.mapEvent.en || "نعم"
                      : "سيُتخطى، لأن الخريطة تستخدم إعداداتها الافتراضية ولا توجد إعدادات محفوظة"}
                  </dd>
                </div>
              )}
              {Object.entries(loaded.data.mapHalls ?? {}).map(([id, rename]) => (
                <div key={id} className="sm:col-span-2">
                  <dt className="inline font-bold text-[#0B1B3D]">إعادة تسمية القاعة: </dt>
                  <dd className="inline text-[#374151]">
                    {loaded.mapConfigSaved
                      ? `${loaded.halls.find((h) => h.id === id)?.ar ?? id} ← ${rename.ar ?? "(الاسم العربي لا يتغير)"}${rename.en ? ` (${rename.en})` : ""}`
                      : `${id}: سيُتخطى، لأن الخريطة تستخدم إعداداتها الافتراضية ولا توجد إعدادات محفوظة`}
                  </dd>
                </div>
              ))}
              <div className="sm:col-span-2">
                <dt className="inline font-bold text-[#0B1B3D]">نصوص الموقع وإعداداته: </dt>
                <dd className="inline text-[#374151]">عدد العناصر: {contentKeys}</dd>
              </div>
            </dl>

            {loaded.data.sessions.length > 0 && (
              <div className="overflow-hidden rounded-xl border border-[#E2E5EC] bg-white">
                <p className="bg-[#0B1B3D] px-3 py-1.5 text-xs font-bold text-white">
                  الجلسات الجديدة ({loaded.data.sessions.length})
                </p>
                <ul className="divide-y divide-[#E2E5EC]">
                  {loaded.data.sessions.map((s, i) => {
                    const id = plan?.newIds[i] ?? loaded.currentCount + i + 1;
                    const num = previewNumber(s, id);
                    return (
                      <li key={i} className="flex items-center gap-3 px-3 py-2">
                        <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-lg bg-[#0B1B3D] px-1.5 text-[11px] font-extrabold text-[#D4AF37]">
                          {num || "—"}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[#0B1B3D]">{s.title}</p>
                          <p className="text-[11px] text-[#6B7280]">
                            المعرّف الداخلي {id} · رئيس الجلسة: {s.chair || "—"} · عدد الأوراق: {s.papers.length}
                            {s.mapHall !== undefined &&
                              // The name after the import (renamed only when the map has a saved configuration).
                              ` · القاعة: ${
                                loaded.mapConfigSaved
                                  ? hallName(loaded.data, loaded.halls, s.mapHall)
                                  : (loaded.halls.find((h) => h.id === s.mapHall)?.ar ?? s.mapHall)
                              }`}
                          </p>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {loaded.rejected.length > 0 && (
              <div className="rounded-xl border border-[#FCD34D] bg-[#FFFBEB] p-3 text-xs text-[#92400E]">
                <p className="mb-1 font-bold">مفاتيح مرفوضة لن تُستورد ({loaded.rejected.length}):</p>
                <ul className="list-disc space-y-0.5 pr-5">
                  {loaded.rejected.map((r) => (
                    <li key={r.key}>
                      <span dir="ltr" className="font-mono">{r.key}</span> — {r.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {loaded.warnings.length > 0 && (
              <ul className="list-disc space-y-0.5 pr-5 text-xs text-[#8A6D1A]">
                {loaded.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}

            {loaded.planError && (
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#B91C1C]">
                <AlertCircle className="h-4 w-4" aria-hidden />
                {loaded.planError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={apply}
                disabled={!plan || applying !== null}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0B1B3D] px-5 text-sm font-bold text-white shadow-sm transition hover:bg-[#07152F] disabled:opacity-50"
              >
                {applying ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Upload className="h-4 w-4" aria-hidden />}
                تطبيق الاستيراد
              </button>
              {applying && <span className="text-xs text-[#6B7280]">{applying}</span>}
            </div>
          </div>
        )}

        {result && (
          <div
            className={`rounded-xl border p-3 text-xs ${
              result.ok ? "border-green-200 bg-green-50 text-green-800" : "border-[#FCA5A5] bg-[#FEF2F2] text-[#B91C1C]"
            }`}
          >
            <p className="mb-1 flex items-center gap-1.5 font-bold">
              {result.ok ? <Check className="h-4 w-4" aria-hidden /> : <AlertCircle className="h-4 w-4" aria-hidden />}
              {result.ok ? "تم الاستيراد بنجاح" : "لم يكتمل الاستيراد"}
            </p>
            <ul className="list-disc space-y-0.5 pr-5">
              {result.lines.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </SettingsCard>
  );
}
