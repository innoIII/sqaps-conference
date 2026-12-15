"use client";

import { motion } from "framer-motion";
import { FileText, Eye, Download, User, FileBadge, Inbox, Users } from "lucide-react";
import type { ResearchPaper } from "@/types";
import { PhoneLink } from "./PhoneLink";
import { useSiteContentValue } from "./SiteContentProvider";
import { SETTINGS, setting, type SettingName } from "@/lib/site-settings";

interface ResearchPapersTableProps {
  papers: ResearchPaper[];
  loading: boolean;
  onPreview: (url: string, name: string) => void;
  /**
   * The session's axes (one per line, from «محتوى الموقع» → `track.N.axes`).
   * When set, the axes are listed once above the speakers instead of a title
   * per speaker — several speakers share the session's axes.
   */
  axes?: string;
}

/** The axes as clean lines (bullets / numbers typed by the admin are dropped). */
function parseAxes(raw?: string): string[] {
  return (raw ?? "")
    .split("\n")
    .map((s) => s.replace(/^\s*(?:[•\-–*]|\d+[.)\-]|[٠-٩]+[.)\-])\s*/, "").trim())
    .filter(Boolean);
}

/** "باحث دكتوراه: عبدالله …" → role «باحث دكتوراه» shown small above the name. */
function splitRole(full: string): { role: string; name: string } {
  const i = full.indexOf(":");
  if (i > 0 && i < 30) return { role: full.slice(0, i).trim(), name: full.slice(i + 1).trim() };
  return { role: "", name: full };
}

/** Speaker card width: 1 per row on phones, then 2, 3 and 5; a short last row is centred. */
const CARD_W =
  "w-full min-[480px]:w-[calc((100%-0.625rem)/2)] md:w-[calc((100%-1.25rem)/3)] xl:w-[calc((100%-2.5rem)/5)]";

/**
 * Session layout with shared axes: the axes as one numbered list, then every
 * speaker in an equal-size card — name on top, phone box at the bottom, so all
 * the phone boxes sit on one line.
 */
function AxesAndSpeakers({
  axes,
  slots,
  fileColumns,
  onPreview,
}: {
  axes: string[];
  slots: ResearchPaper[];
  fileColumns: { kind: string; label: string; url: (p: ResearchPaper) => string | undefined }[];
  onPreview: (url: string, name: string) => void;
}) {
  const anyPhone = slots.some((p) => p.phone?.trim());
  const speakers = slots.flatMap((p) =>
    parseResearchers(p.researcher).map((name, ri) => ({ paper: p, name, phone: phoneAt(p.phone, ri), first: ri === 0 })),
  );
  return (
    <div className="space-y-5 p-4 sm:p-5" dir="rtl">
      {axes.length > 0 && (
        <section>
          {/* Only the axes (a workshop, no speakers): the table's title already names them. */}
          {speakers.length > 0 && (
            <h5 className="mb-2.5 flex items-center gap-2 text-xs font-bold text-[#8A6D1A]">
              <span className="h-3.5 w-1 rounded-full bg-[#D4AF37]" aria-hidden />
              محاور الجلسة
            </h5>
          )}
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {axes.map((axis, i) => (
              <li key={i} className="flex items-start gap-2.5 rounded-xl border border-[#E2E5EC] bg-[#FAFBFC] px-3 py-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D4AF37]" aria-hidden />
                <p className="text-[13px] font-semibold leading-relaxed text-[#0B1B3D]">{axis}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {speakers.length > 0 && (
        <section>
          <h5 className="mb-2.5 flex items-center gap-2 text-xs font-bold text-[#8A6D1A]">
            <span className="h-3.5 w-1 rounded-full bg-[#D4AF37]" aria-hidden />
            المتحدثون
          </h5>
          <ul className="flex flex-wrap justify-center gap-2.5">
            {speakers.map((s, i) => {
              const { role, name } = splitRole(s.name);
              return (
                <li key={i} className={`flex flex-col rounded-xl border border-[#E2E5EC] bg-white p-3 text-center shadow-sm ${CARD_W}`}>
                  {role && <p className="text-[10px] font-semibold text-[#6B7280]">{role}</p>}
                  <p className={`${role ? "mt-0.5" : ""} text-[13px] font-bold leading-snug text-[#0B1B3D]`}>{name}</p>
                  {/* Pushed to the bottom: every card's phone box lines up. */}
                  <div className="mt-auto space-y-2 pt-3">
                    {s.phone ? (
                      <PhoneLink phone={s.phone} name={s.name} whatsapp boxed />
                    ) : (
                      // Numbers are shown (PIN entered) but this speaker has none: keep the card's shape.
                      anyPhone && <span className="block h-9 rounded-lg border border-dashed border-[#E2E5EC]" aria-hidden />
                    )}
                    {s.first &&
                      fileColumns.map((col) => {
                        const url = col.url(s.paper);
                        return url ? (
                          <PdfCell
                            key={col.kind}
                            url={url}
                            label={`${col.label} - ${s.name}`}
                            onPreview={onPreview}
                            compact
                          />
                        ) : null;
                      })}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Convert a number to Arabic-Indic digits. */
function toArabic(n: number): string {
  return String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[Number(d)]);
}

/** Parse the researcher field into an array of names (one per line). */
function parseResearchers(raw?: string): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split("\n")
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** The phone for researcher #i (phones are stored one per line, same order). */
function phoneAt(raw: string | undefined, i: number): string | undefined {
  return raw?.split("\n")[i]?.trim() || undefined;
}

/** Format researchers for display: "د. العامري، أ. الكندي" or numbered list. */
function formatResearchers(raw?: string): string {
  const list = parseResearchers(raw);
  if (list.length === 0) return "";
  if (list.length === 1) return list[0];
  // Multiple: join with "، " (Arabic comma).
  return list.join("، ");
}

/** A PDF cell — shows download + preview buttons, or an empty state. */
function PdfCell({
  url,
  label,
  onPreview,
  compact,
}: {
  url?: string;
  label: string;
  onPreview: (url: string, name: string) => void;
  compact?: boolean;
}) {
  if (!url) {
    return (
      <div className="flex items-center justify-center gap-1 py-2 text-[11px] text-[#9CA3AF]" dir="rtl">
        <Inbox className="h-3 w-3" aria-hidden />
        <span>غير متاح</span>
      </div>
    );
  }
  return (
    <div className="flex items-center justify-center gap-1.5 py-1">
      <button
        type="button"
        onClick={() => onPreview(url, label)}
        aria-label={`معاينة ${label}`}
        className={`inline-flex items-center gap-1 rounded-lg bg-[#0B1B3D] px-2 text-[11px] font-bold text-white transition-colors hover:bg-[#07152F] ${compact ? "h-7" : "h-8"}`}
      >
        <Eye className="h-3 w-3" aria-hidden />
        معاينة
      </button>
      <a
        href={url}
        download
        aria-label={`تحميل ${label}`}
        className={`inline-flex items-center gap-1 rounded-lg border border-[#D4AF37]/40 bg-[#F4ECD0] px-2 text-[11px] font-bold text-[#0B1B3D] transition-colors hover:bg-[#D4AF37] ${compact ? "h-7" : "h-8"}`}
      >
        <Download className="h-3 w-3" aria-hidden />
        تحميل
      </a>
    </div>
  );
}

/**
 * Research-papers display — responsive:
 *   - Mobile (<768px): card layout (one card per paper)
 *   - iPad/Desktop (≥768px): horizontal table with sticky header column
 *
 * Supports multiple researchers (one name per line in the DB field).
 * Titles auto-wrap with proper Arabic text balancing.
 */
export function ResearchPapersTable({
  papers,
  loading,
  onPreview,
  axes,
}: ResearchPapersTableProps) {
  const axisList = parseAxes(axes);
  const { get } = useSiteContentValue();
  const slots = papers.filter((p) => p.title || p.researcher || p.paperUrl || p.cvUrl);
  const count = slots.length;

  // File columns shown (and their names), from /admin → «الإعدادات العامة».
  const label = (name: SettingName) => setting(get, name).trim() || SETTINGS[name].fallback;
  // The table's own headings (e.g. «المتحدثون» / «المحور» for a forum).
  const tableTitle = label("papersTitle");
  const fileColumns = [
    { kind: "paper", show: setting(get, "paperShow") !== "0", label: label("paperLabel"), icon: FileText, url: (p: ResearchPaper) => p.paperUrl },
    { kind: "cv", show: setting(get, "cvShow") !== "0", label: label("cvLabel"), icon: FileBadge, url: (p: ResearchPaper) => p.cvUrl },
  ].filter((c) => c.show);

  // ── Loading state ──
  if (loading) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="overflow-hidden rounded-2xl border border-[#E2E5EC] bg-white"
      >
        <div className="flex items-center gap-2 border-b border-[#E2E5EC] bg-[#F5F6F8] px-4 py-2.5">
          <FileBadge className="h-4 w-4 text-[#D4AF37]" aria-hidden />
          <h4 className="text-sm font-bold text-[#0B1B3D]" dir="rtl">{tableTitle}</h4>
        </div>
        <div className="space-y-3 p-5">
          {Array.from({ length: 3 }, (_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-[#F5F6F8]" />
          ))}
        </div>
      </motion.div>
    );
  }

  // ── Empty state ──
  if (count === 0 && axisList.length === 0) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="overflow-hidden rounded-2xl border border-[#E2E5EC] bg-white"
      >
        <div className="flex items-center gap-2 border-b border-[#E2E5EC] bg-[#F5F6F8] px-4 py-2.5">
          <FileBadge className="h-4 w-4 text-[#D4AF37]" aria-hidden />
          <h4 className="text-sm font-bold text-[#0B1B3D]" dir="rtl">{tableTitle}</h4>
        </div>
        <div className="flex items-center justify-center gap-2 py-10 text-[#9CA3AF]">
          <Inbox className="h-5 w-5" aria-hidden />
          <span className="text-sm" dir="rtl">لا يوجد محتوى مسجّل لهذا المحور بعد</span>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, delay: 0.1 }}
      className="overflow-hidden rounded-2xl border border-[#E2E5EC] bg-white"
    >
      {/* Section title */}
      <div className="flex items-center gap-2 border-b border-[#E2E5EC] bg-[#F5F6F8] px-4 py-2.5">
        <FileBadge className="h-4 w-4 text-[#D4AF37]" aria-hidden />
        <h4 className="text-sm font-bold text-[#0B1B3D]" dir="rtl">{tableTitle}</h4>
        <span className="ms-auto text-[11px] text-[#9CA3AF]" dir="rtl">
          {count > 0 && `${toArabic(count)} ${count === 1 ? label("papersCountOne") : label("papersCountMany")}`}
        </span>
      </div>

      {axisList.length > 0 ? (
        <AxesAndSpeakers axes={axisList} slots={slots} fileColumns={fileColumns} onPreview={onPreview} />
      ) : (
        <>
      {/* ── Mobile: Card layout (< 768px) ── */}
      <div className="space-y-3 p-3 md:hidden">
        {slots.map((p, i) => {
          const researchers = parseResearchers(p.researcher);
          return (
            <div key={i} className="rounded-xl border border-[#E2E5EC] bg-[#FAFBFC] p-3">
              {/* Slot number */}
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#0B1B3D] text-[10px] font-bold text-[#D4AF37]">
                  {p.slot}
                </span>
                {p.title && (
                  <h5
                    className="flex-1 text-xs font-bold leading-snug text-[#0B1B3D]"
                    dir="rtl"
                    style={{ textWrap: "balance" } as React.CSSProperties}
                  >
                    {p.title}
                  </h5>
                )}
              </div>
              {/* Researchers */}
              {researchers.length > 0 && (
                <div className="mb-2 space-y-0.5">
                  {researchers.map((name, ri) => (
                    <div key={ri}>
                      <p className="flex items-center gap-1 text-[11px] text-[#374151]" dir="rtl">
                        <User className="h-3 w-3 shrink-0 text-[#9CA3AF]" aria-hidden />
                        {name}
                      </p>
                      {phoneAt(p.phone, ri) && (
                        <div className="ps-4" dir="rtl">
                          <PhoneLink phone={phoneAt(p.phone, ri)} name={name} whatsapp />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {/* PDF buttons (the file columns chosen in the admin settings) */}
              {fileColumns.length > 0 && (
                <div
                  className={`grid gap-2 border-t border-[#E2E5EC] pt-2 ${fileColumns.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}
                >
                  {fileColumns.map((col) => (
                    <div key={col.kind}>
                      <p className="mb-1 text-[9px] font-bold text-[#9CA3AF]" dir="rtl">{col.label}</p>
                      <PdfCell
                        url={col.url(p)}
                        label={`${col.label} ${p.slot} - ${formatResearchers(p.researcher)}`}
                        onPreview={onPreview}
                        compact
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* ── iPad/Desktop: Table layout (≥ 768px) ── */}
      <div className="hidden scroll-elegant overflow-x-auto md:block">
        <table
          className="w-full border-collapse text-center"
          style={{ minWidth: `${Math.max(640, count * 180)}px` }}
          dir="rtl"
        >
          <tbody>
            {/* Row 1: Title */}
            <tr className="border-b border-[#E2E5EC]">
              <th
                scope="row"
                className="sticky right-0 z-10 w-28 border-l border-[#E2E5EC] bg-[#0B1B3D] px-3 py-3 text-xs font-bold text-[#D4AF37]"
                dir="rtl"
              >
                {label("papersItemTitle")}
              </th>
              {slots.map((p, i) => (
                <td key={i} className="min-w-[160px] px-3 py-3 align-middle">
                  {p.title ? (
                    <p
                      className="text-xs font-semibold leading-snug text-[#0B1B3D]"
                      dir="rtl"
                      style={{ textWrap: "balance" } as React.CSSProperties}
                    >
                      {p.title}
                    </p>
                  ) : (
                    <span className="text-[11px] text-[#9CA3AF]">—</span>
                  )}
                </td>
              ))}
            </tr>

            {/* Row 2: Researchers (supports multiple) */}
            <tr className="border-b border-[#E2E5EC] bg-[#FAFBFC]">
              <th
                scope="row"
                className="sticky right-0 z-10 w-28 border-l border-[#E2E5EC] bg-[#0B1B3D] px-3 py-3 text-xs font-bold text-[#D4AF37]"
                dir="rtl"
              >
                <span className="flex items-center justify-center gap-1">
                  <Users className="h-3.5 w-3.5" aria-hidden />
                  {label("papersItemPerson")}
                </span>
              </th>
              {slots.map((p, i) => {
                const researchers = parseResearchers(p.researcher);
                return (
                  <td key={i} className="min-w-[160px] px-3 py-3 align-top">
                    {researchers.length > 0 ? (
                      <div className="space-y-0.5">
                        {researchers.map((name, ri) => (
                          <div key={ri}>
                            <p
                              className="flex items-start gap-1 text-[11px] leading-snug text-[#374151]"
                              dir="rtl"
                            >
                              <span className="mt-0.5 h-1 w-1 shrink-0 rounded-full bg-[#D4AF37]" aria-hidden />
                              {name}
                            </p>
                            {phoneAt(p.phone, ri) && (
                              <div className="ps-2" dir="rtl">
                                <PhoneLink phone={phoneAt(p.phone, ri)} name={name} whatsapp />
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-[#9CA3AF]">—</span>
                    )}
                  </td>
                );
              })}
            </tr>

            {/* Rows 3–4: file PDFs (paper, CV — shown and named in the admin settings) */}
            {fileColumns.map((col, ci) => (
              <tr key={col.kind} className={ci < fileColumns.length - 1 ? "border-b border-[#E2E5EC]" : undefined}>
                <th
                  scope="row"
                  className="sticky right-0 z-10 w-28 border-l border-[#E2E5EC] bg-[#0B1B3D] px-3 py-3 text-xs font-bold text-[#D4AF37]"
                  dir="rtl"
                >
                  <span className="flex items-center justify-center gap-1">
                    <col.icon className="h-3.5 w-3.5" aria-hidden />
                    {col.label}
                  </span>
                </th>
                {slots.map((p, i) => (
                  <td key={i} className="min-w-[160px] px-2 align-middle">
                    <PdfCell
                      url={col.url(p)}
                      label={`${col.label} ${p.slot} - ${formatResearchers(p.researcher)}`}
                      onPreview={onPreview}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
        </>
      )}
    </motion.div>
  );
}
