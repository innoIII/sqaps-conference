"use client";

import { useState } from "react";
import {
  AlertCircle,
  BarChart3,
  CalendarRange,
  Check,
  FileBadge,
  FileText,
  Hourglass,
  Layers3,
  LayoutList,
  Loader2,
  MessageSquareText,
  Save,
  UserPlus,
} from "lucide-react";
import { SettingsCard } from "./SettingsCard";
import { useSiteContentValue } from "../SiteContentProvider";
import { SETTINGS, setting } from "@/lib/site-settings";

interface Draft {
  paperShow: boolean;
  paperLabel: string;
  cvShow: boolean;
  cvLabel: string;
  questionsEnabled: boolean;
  tracksShow: boolean;
  programShow: boolean;
  countdownShow: boolean;
  statsShow: boolean;
  registerShow: boolean;
  infoTimeShow: boolean;
  infoVenueShow: boolean;
  infoChairShow: boolean;
  infoSecretaryShow: boolean;
  secretaryReportShow: boolean;
  chairReportShow: boolean;
}

/** The info boxes above each session's papers, in the order they appear. */
const INFO_CELLS = [
  { name: "infoTimeShow", title: "التوقيت" },
  { name: "infoVenueShow", title: "المكان" },
  { name: "infoChairShow", title: "إدارة الجلسة (رئيس الجلسة)" },
  { name: "infoSecretaryShow", title: "مقرر الجلسة" },
  { name: "chairReportShow", title: "قسم «تقرير رئيس الجلسة» والمفكّر" },
  { name: "secretaryReportShow", title: "قسم «تقرير مقرر الجلسة»" },
] as const;

const MAX_LABEL = 40;

/**
 * The file columns of the sessions' papers table (paper, CV: shown or not, and
 * their names — e.g. «العرض التقديمي»), the home-page sections («المحاور»,
 * program, countdown, numbers strip), the session info boxes, and audience
 * questions on/off (the floating button, the
 * /qn form and the questions API). One «حفظ» writes all.
 */
export function DisplaySettings() {
  const { get, loading, setMany } = useSiteContentValue();
  // Edits start from the saved values and stay local until «حفظ».
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const saved: Draft = {
    paperShow: setting(get, "paperShow") !== "0",
    paperLabel: setting(get, "paperLabel"),
    cvShow: setting(get, "cvShow") !== "0",
    cvLabel: setting(get, "cvLabel"),
    questionsEnabled: setting(get, "questionsEnabled") !== "0",
    tracksShow: setting(get, "tracksShow") !== "0",
    programShow: setting(get, "programShow") !== "0",
    countdownShow: setting(get, "countdownShow") !== "0",
    statsShow: setting(get, "statsShow") !== "0",
    registerShow: setting(get, "registerShow") !== "0",
    infoTimeShow: setting(get, "infoTimeShow") !== "0",
    infoVenueShow: setting(get, "infoVenueShow") !== "0",
    infoChairShow: setting(get, "infoChairShow") !== "0",
    infoSecretaryShow: setting(get, "infoSecretaryShow") !== "0",
    secretaryReportShow: setting(get, "secretaryReportShow") !== "0",
    chairReportShow: setting(get, "chairReportShow") !== "0",
  };
  const form = draft ?? saved;
  const edit = (patch: Partial<Draft>) => {
    setMessage(null);
    setDraft({ ...form, ...patch });
  };

  const paperLabel = form.paperLabel.trim();
  const cvLabel = form.cvLabel.trim();
  const invalid =
    (form.paperShow && !paperLabel) || (form.cvShow && !cvLabel)
      ? "اكتب اسماً لكل عمود ظاهر"
      : null;

  const save = async () => {
    if (invalid) {
      setMessage({ ok: false, text: invalid });
      return;
    }
    const entries: Record<string, string> = {
      [SETTINGS.paperShow.key]: form.paperShow ? "1" : "0",
      // A hidden column keeps its saved name when its box was left empty.
      [SETTINGS.paperLabel.key]: paperLabel || saved.paperLabel.trim() || SETTINGS.paperLabel.fallback,
      [SETTINGS.cvShow.key]: form.cvShow ? "1" : "0",
      [SETTINGS.cvLabel.key]: cvLabel || saved.cvLabel.trim() || SETTINGS.cvLabel.fallback,
      [SETTINGS.questionsEnabled.key]: form.questionsEnabled ? "1" : "0",
      [SETTINGS.tracksShow.key]: form.tracksShow ? "1" : "0",
      [SETTINGS.programShow.key]: form.programShow ? "1" : "0",
      [SETTINGS.countdownShow.key]: form.countdownShow ? "1" : "0",
      [SETTINGS.statsShow.key]: form.statsShow ? "1" : "0",
      [SETTINGS.registerShow.key]: form.registerShow ? "1" : "0",
      ...Object.fromEntries(INFO_CELLS.map((c) => [SETTINGS[c.name].key, form[c.name] ? "1" : "0"])),
    };
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/site-content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entries),
      });
      if (!res.ok) throw new Error("save failed");
      setMany(entries);
      setDraft(null);
      try {
        window.localStorage.setItem("sqaps-data-updated", `${Date.now()}`);
      } catch {
        // ignore
      }
      setMessage({ ok: true, text: "تم الحفظ، والتغييرات ظاهرة الآن على الموقع" });
    } catch {
      setMessage({ ok: false, text: "تعذر الحفظ — تأكد من اتصال قاعدة البيانات" });
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      id: "paper",
      icon: FileText,
      title: "عمود ملف الورقة",
      show: form.paperShow,
      label: form.paperLabel,
      fallback: SETTINGS.paperLabel.fallback,
      setShow: (v: boolean) => edit({ paperShow: v }),
      setLabel: (v: string) => edit({ paperLabel: v }),
    },
    {
      id: "cv",
      icon: FileBadge,
      title: "عمود ملف السيرة الذاتية",
      show: form.cvShow,
      label: form.cvLabel,
      fallback: SETTINGS.cvLabel.fallback,
      setShow: (v: boolean) => edit({ cvShow: v }),
      setLabel: (v: string) => edit({ cvLabel: v }),
    },
  ];

  return (
    <SettingsCard
      title="ما يظهر في الموقع"
      description="أعمدة الملفات في جدول الأوراق البحثية وأسماؤها، وأقسام الصفحة الرئيسية، واستقبال أسئلة الجمهور."
    >
      <div className="space-y-5" dir="rtl">
        {/* File columns */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {columns.map((c) => (
            <div key={c.id} className="rounded-xl border border-[#E2E5EC] bg-[#FAFBFC] p-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-[#0B1B3D]">
                <input
                  type="checkbox"
                  checked={c.show}
                  onChange={(e) => c.setShow(e.target.checked)}
                  disabled={loading}
                  className="h-4 w-4 accent-[#0B1B3D]"
                />
                <c.icon className="h-4 w-4 text-[#D4AF37]" aria-hidden />
                إظهار {c.title}
              </label>
              <label htmlFor={`file-label-${c.id}`} className="mt-3 block text-xs font-bold text-[#6B7280]">
                اسم العمود
              </label>
              <input
                id={`file-label-${c.id}`}
                type="text"
                value={c.label}
                onChange={(e) => c.setLabel(e.target.value)}
                maxLength={MAX_LABEL}
                disabled={loading || !c.show}
                placeholder={c.fallback}
                className="mt-1 h-10 w-full rounded-lg border border-[#E2E5EC] bg-white px-3 text-sm text-[#0B1B3D] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20 disabled:bg-[#F5F6F8] disabled:text-[#9CA3AF]"
              />
              <p className="mt-1 text-[11px] text-[#9CA3AF]">مثال: «العرض التقديمي». يظهر عنواناً للعمود وعلى أزراره.</p>
            </div>
          ))}
        </div>

        {/* Home-page sections */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {[
            {
              id: "tracks",
              icon: Layers3,
              title: "قسم «محاور المؤتمر»",
              checked: form.tracksShow,
              set: (v: boolean) => edit({ tracksShow: v }),
              note: "المحاور وجلساتها وأوراقها في الصفحة الرئيسية، ورابط «المحاور» في الشريط العلوي والتذييل.",
            },
            {
              id: "program",
              icon: CalendarRange,
              title: "قسم «برنامج المؤتمر»",
              checked: form.programShow,
              set: (v: boolean) => edit({ programShow: v }),
              note: "البرنامج في الصفحة الرئيسية، ورابط «البرنامج». محتوى البرنامج يبقى محفوظاً.",
            },
            {
              id: "countdown",
              icon: Hourglass,
              title: "العدّاد",
              checked: form.countdownShow,
              set: (v: boolean) => edit({ countdownShow: v }),
              note: "بطاقة العد التنازلي («منعقد الآن» و«انتهى المؤتمر») في الصفحة الرئيسية.",
            },
            {
              id: "stats",
              icon: BarChart3,
              title: "شريط الأرقام",
              checked: form.statsShow,
              set: (v: boolean) => edit({ statsShow: v }),
              note: "الأرقام أعلى الصفحة الرئيسية: الأوراق البحثية، الدول المشاركة، المشاركون، الأيام.",
            },
            {
              id: "register",
              icon: UserPlus,
              title: "زر «التسجيل»",
              checked: form.registerShow,
              set: (v: boolean) => edit({ registerShow: v }),
              note: "زر التسجيل أعلى الصفحة الرئيسية. رابطه ونصه يبقيان محفوظين في «النصوص» ويعودان عند إظهاره.",
            },
          ].map((s) => (
            <div key={s.id} className="rounded-xl border border-[#E2E5EC] bg-[#FAFBFC] p-4">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-[#0B1B3D]">
                <input
                  type="checkbox"
                  checked={s.checked}
                  onChange={(e) => s.set(e.target.checked)}
                  disabled={loading}
                  className="h-4 w-4 accent-[#0B1B3D]"
                />
                <s.icon className="h-4 w-4 text-[#D4AF37]" aria-hidden />
                إظهار {s.title}
              </label>
              <p className="mt-1 text-[11px] text-[#6B7280]">{s.note}</p>
            </div>
          ))}
        </div>

        {/* Session info boxes */}
        <div className="rounded-xl border border-[#E2E5EC] bg-[#FAFBFC] p-4">
          <p className="flex items-center gap-2 text-sm font-bold text-[#0B1B3D]">
            <LayoutList className="h-4 w-4 text-[#D4AF37]" aria-hidden />
            بيانات الجلسة أعلى جدول الأوراق
          </p>
          <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
            {INFO_CELLS.map((c) => (
              <label key={c.name} className="flex cursor-pointer items-center gap-2 text-sm text-[#0B1B3D]">
                <input
                  type="checkbox"
                  checked={form[c.name]}
                  onChange={(e) => edit({ [c.name]: e.target.checked })}
                  disabled={loading}
                  className="h-4 w-4 accent-[#0B1B3D]"
                />
                {c.title}
              </label>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-[#6B7280]">البيانات نفسها تبقى محفوظة في «بيانات الجلسة»، وتظهر في التقارير كالمعتاد.</p>
        </div>

        {/* Audience questions */}
        <div className="rounded-xl border border-[#E2E5EC] bg-[#FAFBFC] p-4">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-[#0B1B3D]">
            <input
              type="checkbox"
              checked={form.questionsEnabled}
              onChange={(e) => edit({ questionsEnabled: e.target.checked })}
              disabled={loading}
              className="h-4 w-4 accent-[#0B1B3D]"
            />
            <MessageSquareText className="h-4 w-4 text-[#D4AF37]" aria-hidden />
            استقبال أسئلة الجمهور
          </label>
          <p className="mt-1 text-[11px] text-[#6B7280]">
            {form.questionsEnabled
              ? "مفعّل: يظهر زر «أسئلة الجمهور» في الموقع، وتستقبل صفحة الأسئلة ما يرسله الحضور."
              : "متوقف: يختفي زر «أسئلة الجمهور»، وتعرض صفحة الأسئلة رسالة «استقبال الأسئلة متوقف حالياً». الأسئلة المحفوظة تبقى في تبويب الأسئلة."}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E5EC] pt-4">
          {message ? (
            <p
              role={message.ok ? "status" : "alert"}
              className={`flex items-center gap-1.5 text-sm font-bold ${message.ok ? "text-green-700" : "text-[#B91C1C]"}`}
            >
              {message.ok ? <Check className="h-4 w-4" aria-hidden /> : <AlertCircle className="h-4 w-4" aria-hidden />}
              {message.text}
            </p>
          ) : (
            <p className="text-xs text-[#9CA3AF]">{draft ? "لديك تغييرات لم تُحفظ" : "التغييرات تنعكس على الموقع فور الحفظ"}</p>
          )}
          <button
            type="button"
            onClick={save}
            disabled={saving || loading || !draft}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0B1B3D] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#07152F] disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
            حفظ
          </button>
        </div>
      </div>
    </SettingsCard>
  );
}
