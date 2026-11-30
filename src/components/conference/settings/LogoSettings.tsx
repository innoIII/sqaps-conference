"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, ImageUp, Loader2, Save } from "lucide-react";
import { SettingsCard } from "./SettingsCard";
import { useSiteContentValue } from "../SiteContentProvider";
import { fresh } from "@/lib/cache";
import {
  DEFAULT_CONFERENCE_LOGO,
  FIRST_CONFERENCE_LOGO,
  FIRST_CONFERENCE_LOGO_VERSION,
  SETTINGS,
  conferenceLogoUrl,
} from "@/lib/site-settings";

const KEY = SETTINGS.logoVersion.key;
const MAX_BYTES = 1024 * 1024;
const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

type Choice = "nizwa" | "first" | "upload";

interface UploadInfo {
  hasUpload: boolean;
  updatedAt?: string;
}

const choiceOf = (version: string): Choice =>
  !version ? "nizwa" : version === FIRST_CONFERENCE_LOGO_VERSION ? "first" : "upload";

const kb = (bytes: number) => `${Math.ceil(bytes / 1024).toLocaleString("ar-EG")} ك.ب`;

/** Tells other open tabs (the public site) to reload the site content. */
function broadcast() {
  try {
    window.localStorage.setItem("sqaps-data-updated", `${Date.now()}`);
  } catch {
    // ignore
  }
}

/**
 * Conference logo (the left one; the academy logo on the right never changes).
 * Three choices: the University of Nizwa logo (default), the first conference's
 * logo, or a logo uploaded here. Switching never deletes anything: the upload
 * stays stored and can be chosen again.
 */
export function LogoSettings() {
  const { content, loading, setMany } = useSiteContentValue();
  const version = content[KEY] ?? SETTINGS.logoVersion.fallback;
  const active = choiceOf(version);

  const [upload, setUpload] = useState<UploadInfo | null>(null);
  const [file, setFile] = useState<{ name: string; size: number; dataUrl: string } | null>(null);
  const [busy, setBusy] = useState<Choice | "save" | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const loadUpload = useCallback(() => {
    fetch(`/api/admin/brand/conference-logo${fresh()}`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<UploadInfo>) : { hasUpload: false }))
      .then(setUpload)
      .catch(() => setUpload({ hasUpload: false }));
  }, []);

  useEffect(() => {
    loadUpload();
  }, [loadUpload]);

  /** Writes the logo choice (content key brand.conferenceLogo.v). */
  const choose = useCallback(
    async (choice: Choice) => {
      const next = choice === "nizwa" ? "" : choice === "first" ? FIRST_CONFERENCE_LOGO_VERSION : String(Date.now());
      setBusy(choice);
      setMessage(null);
      try {
        const res = await fetch("/api/site-content", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ [KEY]: next }),
        });
        if (!res.ok) throw new Error("save failed");
        setMany({ [KEY]: next });
        broadcast();
        setMessage({ ok: true, text: "تم تغيير شعار المؤتمر في جميع صفحات الموقع" });
      } catch {
        setMessage({ ok: false, text: "تعذر الحفظ — تأكد من اتصال قاعدة البيانات" });
      } finally {
        setBusy(null);
      }
    },
    [setMany],
  );

  const pickFile = (picked: File | undefined) => {
    setMessage(null);
    setFile(null);
    if (!picked) return;
    if (!ALLOWED.includes(picked.type)) {
      setMessage({ ok: false, text: "نوع الملف غير مدعوم — المسموح PNG أو JPEG أو WebP فقط (لا يُقبل SVG)" });
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    if (picked.size > MAX_BYTES) {
      setMessage({ ok: false, text: `حجم الصورة ${kb(picked.size)} يتجاوز الحد المسموح (١ ميجابايت)` });
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setFile({ name: picked.name, size: picked.size, dataUrl: String(reader.result) });
    reader.onerror = () => setMessage({ ok: false, text: "تعذرت قراءة الملف" });
    reader.readAsDataURL(picked);
  };

  const saveUpload = async () => {
    if (!file) return;
    setBusy("save");
    setMessage(null);
    try {
      const res = await fetch("/api/admin/brand/conference-logo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data: file.dataUrl }),
      });
      const data = (await res.json().catch(() => ({}))) as { version?: string; error?: string };
      if (!res.ok || !data.version) throw new Error(data.error || "تعذر حفظ الشعار");
      setMany({ [KEY]: data.version });
      broadcast();
      setFile(null);
      if (inputRef.current) inputRef.current.value = "";
      loadUpload();
      setMessage({ ok: true, text: "تم حفظ الشعار الجديد وظهر في جميع صفحات الموقع" });
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "تعذر حفظ الشعار" });
    } finally {
      setBusy(null);
    }
  };

  const options: { id: Choice; title: string; note: string; src: string | null }[] = [
    { id: "nizwa", title: "شعار جامعة نزوى", note: "الافتراضي", src: DEFAULT_CONFERENCE_LOGO },
    { id: "first", title: "شعار المؤتمر الأول", note: "المؤتمر العلمي الدولي الثالث", src: FIRST_CONFERENCE_LOGO },
    {
      id: "upload",
      title: "الشعار المرفوع",
      note: upload?.hasUpload ? "آخر شعار رُفع من هنا" : "لم يُرفع شعار بعد",
      src: upload?.hasUpload
        ? `/api/admin/brand/conference-logo?image=1&t=${encodeURIComponent(upload.updatedAt ?? "")}`
        : null,
    },
  ];

  return (
    <SettingsCard
      title="شعار المؤتمر"
      description="الشعار الأيسر في رأس الموقع، ويظهر كذلك في صفحة الأسئلة ودليل القاعات ولوحات QR وترويسة التقارير. شعار الأكاديمية لا يتغير."
    >
      <div className="space-y-5" dir="rtl">
        {/* Current logo, as it appears in the header */}
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-[#0B1B3D] to-[#040A1F] px-5 py-3 shadow-sm">
            <img src="/logo/academy-logo.webp" alt="شعار الأكاديمية" className="h-14 w-14 object-contain" />
            <span className="h-10 w-px bg-gradient-to-b from-transparent via-[#D4AF37] to-transparent" aria-hidden />
            {loading && content[KEY] === undefined ? (
              <span className="flex h-14 w-14 items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#D4AF37]" aria-hidden />
              </span>
            ) : (
              <img src={conferenceLogoUrl(version)} alt="شعار المؤتمر الحالي" className="h-14 w-14 object-contain" />
            )}
          </div>
          <div>
            <p className="text-xs text-[#6B7280]">الشعار المستخدم الآن</p>
            <p className="text-sm font-bold text-[#0B1B3D]">{options.find((o) => o.id === active)?.title}</p>
          </div>
        </div>

        {/* The three choices */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3" role="radiogroup" aria-label="اختيار شعار المؤتمر">
          {options.map((o) => {
            const isActive = o.id === active;
            const disabled = busy !== null || isActive || !o.src;
            return (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                disabled={disabled}
                onClick={() => choose(o.id)}
                className={[
                  "flex items-center gap-3 rounded-xl border-2 p-3 text-right transition",
                  isActive
                    ? "border-[#D4AF37] bg-[#FBF7EA]"
                    : "border-[#E2E5EC] bg-white hover:border-[#D4AF37]/50 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:border-[#E2E5EC]",
                ].join(" ")}
              >
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-[#0B1B3D] p-1.5">
                  {o.src ? (
                    <img src={o.src} alt="" className="h-full w-full object-contain" />
                  ) : (
                    <ImageUp className="h-5 w-5 text-[#D4AF37]/60" aria-hidden />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-[#0B1B3D]">{o.title}</span>
                  <span className="block text-[11px] text-[#6B7280]">{o.note}</span>
                  <span className={`mt-1 block text-[11px] font-bold ${isActive ? "text-[#8A6D1A]" : "text-[#0B1B3D]/70"}`}>
                    {busy === o.id ? "جاري التطبيق…" : isActive ? "مستخدم حالياً" : o.src ? "استخدام هذا الشعار" : "ارفع شعاراً أدناه"}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Upload a new logo */}
        <div className="rounded-xl border border-dashed border-[#D4AF37]/60 bg-[#FAFBFC] p-4">
          <label htmlFor="conference-logo-file" className="block text-sm font-bold text-[#0B1B3D]">
            رفع شعار جديد
          </label>
          <p className="mt-0.5 text-[11px] text-[#6B7280]">
            PNG أو JPEG أو WebP، بحد أقصى ١ ميجابايت. يُفضّل خلفية شفافة وأبعاد متقاربة (مربعة تقريباً).
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <input
              ref={inputRef}
              id="conference-logo-file"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => pickFile(e.target.files?.[0])}
              className="block max-w-full text-xs text-[#374151] file:me-3 file:h-9 file:rounded-lg file:border-0 file:bg-[#F4ECD0] file:px-3 file:text-xs file:font-bold file:text-[#0B1B3D] hover:file:bg-[#D4AF37]"
            />
            {file && (
              <div className="flex items-center gap-3">
                <span className="flex h-16 w-16 items-center justify-center rounded-lg bg-[#0B1B3D] p-1.5">
                  <img src={file.dataUrl} alt="معاينة الشعار الجديد" className="h-full w-full object-contain" />
                </span>
                <span className="text-[11px] text-[#6B7280]">
                  <span className="block max-w-[180px] truncate font-bold text-[#0B1B3D]" dir="ltr">
                    {file.name}
                  </span>
                  {kb(file.size)} — معاينة قبل الحفظ
                </span>
              </div>
            )}
          </div>
          <div className="mt-4 flex justify-end">
            <button
              type="button"
              onClick={saveUpload}
              disabled={!file || busy !== null}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0B1B3D] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#07152F] disabled:opacity-50"
            >
              {busy === "save" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
              حفظ الشعار
            </button>
          </div>
        </div>

        {message && (
          <p
            role={message.ok ? "status" : "alert"}
            className={`flex items-center gap-1.5 text-sm font-bold ${message.ok ? "text-green-700" : "text-[#B91C1C]"}`}
          >
            {message.ok ? <Check className="h-4 w-4" aria-hidden /> : <AlertCircle className="h-4 w-4" aria-hidden />}
            {message.text}
          </p>
        )}
      </div>
    </SettingsCard>
  );
}
