"use client";

import { useState } from "react";
import { AlertCircle, Check, Loader2, Save } from "lucide-react";
import { SettingsCard } from "./SettingsCard";
import { useSiteContentValue } from "../SiteContentProvider";
import { SETTINGS, setting, type SettingName } from "@/lib/site-settings";

/** The editable texts, grouped as they appear on the site. */
const GROUPS: { title: string; fields: { name: SettingName; title: string; hint?: string; ltr?: boolean }[] }[] = [
  {
    title: "اسم الفعالية في العناوين",
    fields: [
      {
        name: "eventNoun",
        title: "الاسم",
        hint: "مثل «المؤتمر» أو «الملتقى». يظهر في «عن …» و«محاور …» و«برنامج …» والعدّاد.",
      },
      {
        name: "systemName",
        title: "اسم النظام",
        hint: "مثل «نظام إدارة الجلسات» أو «نظام إدارة الورش». يظهر أعلى الصفحة الرئيسية وفي عنوان التبويب.",
      },
    ],
  },
  {
    title: "زر التسجيل أعلى الصفحة الرئيسية",
    fields: [
      { name: "registerLabel", title: "نص الزر" },
      {
        name: "registerUrl",
        title: "رابط التسجيل",
        hint: "يظهر الزر فقط إذا كان الرابط يبدأ بـ https://، واتركه فارغاً لإخفائه.",
        ltr: true,
      },
    ],
  },
  {
    title: "جدول كل جلسة",
    fields: [
      { name: "chairLabel", title: "اسم خانة رئيس الجلسة", hint: "مثل «إدارة الجلسة» أو «مقدم الجلسة»." },
      { name: "papersTitle", title: "عنوان الجدول", hint: "مثل «الأوراق البحثية» أو «المتحدثون ومحاور الجلسة»." },
      { name: "papersItemTitle", title: "اسم صف العنوان", hint: "مثل «عنوان الورقة» أو «المحور»." },
      { name: "papersItemPerson", title: "اسم صف الأشخاص", hint: "مثل «الباحثون» أو «المتحدث»." },
      { name: "papersCountOne", title: "العدّ (واحد)", hint: "مثل «ورقة» أو «متحدث»." },
      { name: "papersCountMany", title: "العدّ (أكثر)", hint: "مثل «أوراق» أو «متحدثين»." },
    ],
  },
];

const NAMES = GROUPS.flatMap((g) => g.fields.map((f) => f.name));

/**
 * Texts the site shows in fixed places — the event's name in headings, the
 * registration button, and the headings of each session's table — so the same
 * design can carry a forum or a symposium, not only a conference.
 */
export function TextsSettings() {
  const { get, loading, setMany } = useSiteContentValue();
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const saved = Object.fromEntries(NAMES.map((n) => [n, setting(get, n)]));
  const form = draft ?? saved;
  const edit = (name: SettingName, value: string) => {
    setMessage(null);
    setDraft({ ...form, [name]: value });
  };

  const url = (form.registerUrl ?? "").trim();
  const invalid = url && !/^https:\/\/[^\s"'<>]+$/i.test(url) ? "رابط التسجيل يجب أن يبدأ بـ https://" : null;

  const save = async () => {
    if (invalid) {
      setMessage({ ok: false, text: invalid });
      return;
    }
    // An emptied field goes back to its default (the link may stay empty).
    const entries = Object.fromEntries(
      NAMES.map((n) => {
        const v = (form[n] ?? "").trim();
        return [SETTINGS[n].key, v || (n === "registerUrl" ? "" : SETTINGS[n].fallback)];
      }),
    );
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
      setMessage({ ok: true, text: "تم الحفظ، والنصوص ظاهرة الآن على الموقع" });
    } catch {
      setMessage({ ok: false, text: "تعذر الحفظ — تأكد من اتصال قاعدة البيانات" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <SettingsCard
      title="النصوص العامة"
      description="اسم الفعالية في العناوين، وزر التسجيل، وعناوين جدول كل جلسة."
    >
      <div className="space-y-4" dir="rtl">
        {GROUPS.map((g) => (
          <div key={g.title} className="rounded-xl border border-[#E2E5EC] bg-[#FAFBFC] p-4">
            <p className="text-sm font-bold text-[#0B1B3D]">{g.title}</p>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {g.fields.map((f) => (
                <div key={f.name}>
                  <label htmlFor={`text-${f.name}`} className="block text-xs font-bold text-[#6B7280]">
                    {f.title}
                  </label>
                  <input
                    id={`text-${f.name}`}
                    type={f.ltr ? "url" : "text"}
                    dir={f.ltr ? "ltr" : "rtl"}
                    value={form[f.name] ?? ""}
                    onChange={(e) => edit(f.name, e.target.value)}
                    placeholder={SETTINGS[f.name].fallback || "https://"}
                    maxLength={f.ltr ? 500 : 80}
                    disabled={loading}
                    className="mt-1 h-10 w-full rounded-lg border border-[#E2E5EC] bg-white px-3 text-sm text-[#0B1B3D] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20"
                  />
                  {f.hint && <p className="mt-1 text-[11px] text-[#9CA3AF]">{f.hint}</p>}
                </div>
              ))}
            </div>
          </div>
        ))}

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
