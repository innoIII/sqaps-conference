"use client";

import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  Loader2,
  Check,
  AlertCircle,
  ArrowRight,
  X,
  FileText,
} from "lucide-react";
import { tracks, getTrackById, isTrackHidden, trackNumber } from "@/lib/tracks";
import { useSiteContentValue } from "@/components/conference/SiteContentProvider";
import { QuestionsClosedNotice } from "@/components/conference/QuestionsClosedNotice";
import { useConferenceLogo } from "@/hooks/use-conference-logo";
import { label as settingLabel, setting } from "@/lib/site-settings";

/** A random id per browser, so the question rate limit counts people, not the venue Wi-Fi. */
function clientId(): string {
  try {
    let id = window.localStorage.getItem("sqaps-client-id");
    if (!id) {
      id = crypto.randomUUID();
      window.localStorage.setItem("sqaps-client-id", id);
    }
    return id;
  } catch {
    return "";
  }
}

/**
 * Public audience question-submission page (/qn).
 *
 * Features:
 *   1. Track selector (dynamic count, dynamic titles from DB)
 *   2. Author name (optional)
 *   3. Question textarea
 *   4. Submit → saved to DB → appears on the main site for the chair
 *
 * This page does NOT display questions — it's submission-only.
 * AI features (refine + agent) were removed to save tokens.
 */
export default function QnPage() {
  const { get } = useSiteContentValue();
  const conferenceLogo = useConferenceLogo();
  // Turned off in /admin → «الإعدادات العامة» (the API refuses new questions too).
  const questionsClosed = setting(get, "questionsEnabled") === "0";
  const [trackId, setTrackId] = useState<number>(0); // 0 = not selected yet
  // The session lists its axes once (forum style) → questions go to a speaker, not a paper title.
  const sharedAxes = trackId > 0 && !!get(`track.${trackId}.axes`, "").trim();
  const [trackConfirmed, setTrackConfirmed] = useState(false);
  const [name, setName] = useState("");
  const [question, setQuestion] = useState("");
  const [paperSlot, setPaperSlot] = useState<number>(0); // 0 = عام (no specific paper)
  const [papers, setPapers] = useState<{ slot: number; title?: string; researcher?: string }[]>([]);
  const [papersLoading, setPapersLoading] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    "idle",
  );
  const [errorText, setErrorText] = useState("");

  // Direct link to a session — /qn?s=3 opens session 3's question form straight
  // away (used by the per-session QR codes printed in each hall).
  useEffect(() => {
    const s = parseInt(new URLSearchParams(window.location.search).get("s") ?? "", 10);
    if (Number.isInteger(s) && s >= 1 && s <= 50) {
      setTrackId(s);
      setTrackConfirmed(true);
    }
  }, []);

  // Fetch papers when track is confirmed.
  useEffect(() => {
    if (!trackConfirmed || trackId === 0) return;
    setPapersLoading(true);
    setPaperSlot(0);
    fetch(`/api/sessions/${trackId}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("bad");
        const data = await res.json();
        setPapers(data.papers ?? []);
      })
      .catch(() => setPapers([]))
      .finally(() => setPapersLoading(false));
  }, [trackId, trackConfirmed]);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!question.trim() || status === "sending") return;
      setStatus("sending");
      try {
        const res = await fetch("/api/questions", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-client-id": clientId() },
          body: JSON.stringify({
            trackId,
            question: question.trim(),
            author: name.trim() || undefined,
            paperSlot: paperSlot || undefined,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "حاول مرة أخرى بعد لحظات");
        }
        setStatus("sent");
        setQuestion("");
      } catch (err) {
        setErrorText(err instanceof Error ? err.message : "حاول مرة أخرى بعد لحظات");
        setStatus("error");
        setTimeout(() => setStatus("idle"), 5000);
      }
    },
    [trackId, question, name, status, paperSlot],
  );

  // Build dynamic tracks list from content (same as main site).
  const trackCount = Math.max(
    1,
    parseInt(get("tracks.count", String(tracks.length)), 10) || tracks.length,
  );
  const dynamicTracks = Array.from({ length: trackCount }, (_, i) => {
    const id = i + 1;
    const staticTrack = getTrackById(id);
    return {
      id,
      // The number visitors see (as on the main site), not the internal id.
      number: trackNumber(get, id),
      title: get(`track.${id}.title`, staticTrack?.title ?? `الجلسة ${id}`),
      subtitle: get(`track.${id}.subtitle`, staticTrack?.subtitle ?? ""),
      folder: staticTrack?.folder ?? `track-${id}`,
      sessionId: staticTrack?.sessionId ?? `track-${id}`,
    };
  }).filter((t) => !isTrackHidden(get, t.id)); // hidden sessions are not offered
  // /qn?s=N of a hidden session (an old QR code): no form, a notice instead.
  const unavailable = trackConfirmed && trackId > 0 && isTrackHidden(get, trackId);

  const selectedTrack = trackId > 0
    ? dynamicTracks.find((t) => t.id === trackId)
    : null;
  const conferenceTitle = get("conference.title", "المؤتمر العلمي الدولي الثالث");
  const conferenceSubtitle = get("conference.subtitle", "الجرائم العابرة للحدود");

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0B1B3D] via-[#0B1B3D] to-[#07152F] px-4 py-8 sm:py-12">
      <div
        aria-hidden
        className="geometric-pattern pointer-events-none fixed inset-0 opacity-40"
      />

      <div className="relative mx-auto max-w-2xl">
        {/* Logo + title */}
        <div className="hero-rise mb-8 flex flex-col items-center text-center">
          {/* Dual logos — same layout as the main site header:
              academy (right) · gold line with diamond · conference (left) */}
          <div className="mb-4 flex items-center gap-3 sm:grid sm:w-full sm:grid-cols-[1fr_auto_1fr] sm:gap-5">
            <img
              src="/logo/academy-logo.webp"
              alt="شعار أكاديمية السلطان قابوس لعلوم الشرطة"
              width={80}
              height={80}
              fetchPriority="high"
              className="h-20 w-20 object-contain drop-shadow-2xl sm:h-24 sm:w-24 sm:justify-self-end"
            />
            <div className="relative flex h-20 w-1 items-center justify-center sm:h-24" aria-hidden>
              <div className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-gradient-to-b from-[#D4AF37]/30 via-[#D4AF37] to-[#D4AF37]/30" />
              <span className="relative h-2 w-2 rotate-45 bg-[#D4AF37] shadow-md shadow-[#D4AF37]/50" />
            </div>
            <img
              src={conferenceLogo}
              alt="شعار الجهة المشاركة"
              height={80}
              fetchPriority="high"
              className="h-20 w-auto max-w-[calc(100vw-9.5rem)] min-w-0 object-contain drop-shadow-2xl sm:h-24 sm:max-w-full sm:justify-self-start"
            />
          </div>
          <p className="text-xs font-medium tracking-wide text-white/60">
            أكاديمية السلطان قابوس لعلوم الشرطة
          </p>
          <h1
            className="mt-2 text-xl font-extrabold text-[#D4AF37] sm:text-2xl"
            dir="rtl"
          >
            {conferenceTitle}
          </h1>
          <p className="mt-1 text-sm font-semibold text-white/80 sm:text-base" dir="rtl">
            {conferenceSubtitle}
          </p>
          <div className="mt-4 flex items-center gap-3">
            <span className="h-px w-12 bg-gradient-to-l from-transparent to-[#D4AF37]" />
            <span className="h-1.5 w-1.5 rotate-45 bg-[#D4AF37]" />
            <span className="h-px w-12 bg-gradient-to-r from-transparent to-[#D4AF37]" />
          </div>
          <p className="mt-4 text-sm text-white/70" dir="rtl">
            اطرح سؤالك على {settingLabel(get, "chairLabel")}
          </p>
        </div>

        {/* Form card (inner block left at its old indent to keep this change small) */}
        {questionsClosed ? (
          <QuestionsClosedNotice />
        ) : (
        <div
          className="hero-rise overflow-hidden rounded-3xl bg-white shadow-2xl"
          style={{ animationDelay: "150ms" }}
        >
          {/* Card header */}
          <div className="bg-gradient-to-l from-[#0B1B3D] to-[#07152F] px-6 py-4 text-white transition duration-300">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#D4AF37] text-sm font-extrabold text-[#0B1B3D]">
                {trackConfirmed && trackId > 0 ? selectedTrack?.number || "★" : "?"}
              </span>
              <div className="flex-1">
                <h2 className="text-base font-bold" dir="rtl">
                  {trackConfirmed && selectedTrack ? selectedTrack.title : "طرح سؤال"}
                </h2>
                <p className="text-xs text-white/80" dir="rtl">
                  {trackConfirmed
                    ? selectedTrack?.subtitle || (selectedTrack?.number ? `الجلسة ${selectedTrack.number}` : "")
                    : "اختر الجلسة أولاً لطرح سؤالك"}
                </p>
              </div>
              {/* Back button when confirmed */}
              {trackConfirmed && (
                <button
                  type="button"
                  onClick={() => {
                    setTrackConfirmed(false);
                    setTrackId(0);
                    setQuestion("");
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-bold text-white transition-colors hover:bg-white/20"
                  dir="rtl"
                >
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                  تغيير الجلسة
                </button>
              )}
            </div>
          </div>

          {/* ── STEP 1: Track selection only ── */}
          {!trackConfirmed && (
            <div className="p-6">
              <label
                className="mb-4 flex items-center gap-1.5 text-sm font-bold text-[#0B1B3D]"
                dir="rtl"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#0B1B3D] text-[10px] font-bold text-[#D4AF37]">١</span>
                اختر الجلسة التي تريد طرح سؤالك فيها
              </label>
              {dynamicTracks.length === 0 && (
                <p className="rounded-xl bg-[#F5F6F8] p-4 text-center text-sm text-[#6B7280]" dir="rtl">
                  لا توجد جلسات متاحة حالياً
                </p>
              )}
              <div className="grid grid-cols-1 gap-3">
                {dynamicTracks.map((t) => {
                  const active = t.id === trackId;
                  return (
                    <motion.button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setTrackId(t.id);
                      }}
                      whileHover={{ y: -4 }}
                      whileTap={{ scale: 0.98 }}
                      className={[
                        "group relative flex items-start gap-3 overflow-hidden rounded-2xl border-2 p-4 text-right transition",
                        active
                          ? "border-[#D4AF37] bg-white shadow-lg shadow-[#D4AF37]/10"
                          : "border-[#E2E5EC] bg-[#F5F6F8] hover:border-[#D4AF37]/40 hover:bg-white hover:shadow-md",
                      ].join(" ")}
                      dir="rtl"
                    >
                      {/* Top gold accent — appears on hover/active */}
                      <span
                        aria-hidden
                        className={[
                          "absolute inset-x-0 top-0 h-0.5 bg-gradient-to-l from-transparent via-[#D4AF37] to-transparent transition-opacity",
                          active ? "opacity-100" : "opacity-0 group-hover:opacity-60",
                        ].join(" ")}
                      />
                      {/* Number badge */}
                      <span
                        className={[
                          "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold shadow-sm transition",
                          active
                            ? "bg-gradient-to-br from-[#D4AF37] to-[#B8941F] text-[#0B1B3D]"
                            : "bg-gradient-to-br from-[#0B1B3D] to-[#07152F] text-[#D4AF37] group-hover:scale-110",
                        ].join(" ")}
                      >
                        {t.number || "★"}
                      </span>
                      {/* Title + subtitle */}
                      <div className="min-w-0 flex-1">
                        {t.number && (
                          <span
                            className={[
                              "block text-xs font-bold",
                              active ? "text-[#D4AF37]" : "text-[#9CA3AF]",
                            ].join(" ")}
                            dir="rtl"
                          >
                            الجلسة {t.number}
                          </span>
                        )}
                        <span
                          className="mt-0.5 block text-[15px] font-bold leading-relaxed text-[#0B1B3D]"
                          dir="rtl"
                        >
                          {cardTitle(t.title || `الجلسة ${t.id}`, !!t.number)}
                        </span>
                        {t.subtitle && (
                          <span
                            className="mt-1 block text-xs leading-relaxed text-[#6B7280]"
                            dir="rtl"
                          >
                            {t.subtitle}
                          </span>
                        )}
                      </div>
                    </motion.button>
                  );
                })}
              </div>

              {/* Confirm button */}
              {trackId > 0 && (
                <motion.button
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  type="button"
                  onClick={() => setTrackConfirmed(true)}
                  className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0B1B3D] px-6 text-sm font-bold text-white shadow-lg transition hover:bg-[#07152F] sm:text-base"
                  dir="rtl"
                >
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#D4AF37] text-[10px] font-bold text-[#0B1B3D]">٢</span>
                  التالي — اكتب سؤالك
                </motion.button>
              )}
            </div>
          )}

          {unavailable && (
            <div className="flex flex-col items-center gap-2 p-8 text-center" dir="rtl">
              <AlertCircle className="h-8 w-8 text-[#D4AF37]" aria-hidden />
              <p className="text-base font-bold text-[#0B1B3D]">الجلسة غير متاحة حالياً</p>
              <p className="text-xs text-[#6B7280]">يمكنك اختيار جلسة أخرى من زر «تغيير الجلسة».</p>
            </div>
          )}

          {/* ── STEP 2: Question form (only after track confirmed) ── */}
          {trackConfirmed && trackId > 0 && !unavailable && (
            <form onSubmit={handleSubmit} className="space-y-5 p-6">
              {/* Paper selector — dynamic from DB */}
              {papersLoading ? (
                <div className="flex items-center gap-2 rounded-xl border border-[#E2E5EC] bg-[#F5F6F8] p-3">
                  <Loader2 className="h-4 w-4 animate-spin text-[#D4AF37]" />
                  <span className="text-xs text-[#6B7280]" dir="rtl">جاري تحميل الأوراق...</span>
                </div>
              ) : papers.some((p) => p.title || p.researcher) ? (
                <div>
                  <label
                    className="mb-1.5 flex items-center gap-1.5 text-sm font-bold text-[#0B1B3D]"
                    dir="rtl"
                  >
                    <FileText className="h-4 w-4 text-[#D4AF37]" />
                    {sharedAxes ? "المتحدث" : "الورقة البحثية"}
                  </label>
                  <select
                    value={paperSlot}
                    onChange={(e) => setPaperSlot(parseInt(e.target.value, 10))}
                    dir="rtl"
                    className="h-12 w-full appearance-none rounded-xl border border-[#E2E5EC] bg-[#F5F6F8] px-4 text-sm text-[#0B1B3D] focus:border-[#D4AF37] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20"
                  >
                    <option value={0}>سؤال عام عن الجلسة</option>
                    {papers.map((p, i) => {
                      const researcher = (p.researcher ?? "").split(/\r?\n/)[0].replace(/^[\s*]+/, "").trim();
                      // Shared axes: the speakers are listed by name only.
                      if (sharedAxes) {
                        return (
                          <option key={p.slot} value={p.slot}>
                            {researcher || `المتحدث ${i + 1}`}
                          </option>
                        );
                      }
                      // Truncate long titles for the dropdown UI.
                      const rawTitle = p.title || "";
                      const shortTitle = rawTitle.length > 60 ? rawTitle.slice(0, 60).trim() + "…" : rawTitle;
                      const text = [shortTitle, researcher].filter(Boolean).join(" — ") || `ورقة ${p.slot}`;
                      return (
                        <option key={p.slot} value={p.slot}>
                          {`${p.slot}. ${text}`}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : null}

            {/* Author name */}
            <div>
              <label
                htmlFor="qn-name"
                className="mb-1.5 block text-sm font-bold text-[#0B1B3D]"
                dir="rtl"
              >
                الاسم{" "}
                <span className="text-[#9CA3AF]" dir="rtl">
                  (اختياري)
                </span>
              </label>
              <input
                id="qn-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={80}
                autoComplete="name"
                placeholder="اكتب اسمك…"
                dir="rtl"
                className="h-12 w-full rounded-xl border border-[#E2E5EC] bg-[#F5F6F8] px-4 text-sm text-[#0B1B3D] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20"
              />
            </div>

            {/* Question text */}
            <div>
              <label
                htmlFor="qn-question"
                className="mb-1.5 block text-sm font-bold text-[#0B1B3D]"
                dir="rtl"
              >
                سؤالك
              </label>
              <textarea
                id="qn-question"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                rows={5}
                maxLength={1000}
                placeholder="اكتب سؤالك هنا بوضوح…"
                dir="rtl"
                className="scroll-elegant w-full rounded-xl border border-[#E2E5EC] bg-[#F5F6F8] p-4 text-sm leading-relaxed text-[#0B1B3D] placeholder:text-[#9CA3AF] focus:border-[#D4AF37] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#D4AF37]/20"
                required
              />
              <p className="mt-1 text-left text-[11px] tabular-nums text-[#9CA3AF]">
                {question.length} / 1000
              </p>
            </div>

            {/* Status feedback */}
            <AnimatePresence mode="wait">
              {status === "sent" && (
                <motion.div
                  key="sent"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-3 rounded-xl border border-green-200 bg-green-50 p-4"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-green-100">
                    <Check className="h-5 w-5 text-green-600" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-green-800" dir="rtl">
                      تم إرسال سؤالك بنجاح
                    </p>
                    <p className="text-xs text-green-700" dir="rtl">
                      وصل سؤالك إلى رئيس {selectedTrack?.number ? `الجلسة ${selectedTrack.number}` : "الجلسة"}. شكرًا لمشاركتك.
                    </p>
                    <button
                      type="button"
                      onClick={() => setStatus("idle")}
                      className="mt-2 inline-flex h-8 items-center rounded-lg bg-green-700 px-3 text-xs font-bold text-white transition-colors hover:bg-green-800"
                    >
                      إرسال سؤال آخر
                    </button>
                  </div>
                </motion.div>
              )}

              {status === "error" && (
                <motion.div
                  key="error"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="flex items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
                    <AlertCircle className="h-5 w-5 text-[#B91C1C]" aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-[#B91C1C]" dir="rtl">
                      تعذر إرسال السؤال
                    </p>
                    <p className="text-xs text-[#B91C1C]/80" dir="rtl">
                      {errorText || "حاول مرة أخرى بعد لحظات"}
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Submit button */}
            <button
              type="submit"
              disabled={!question.trim() || status === "sending" || status === "sent"}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0B1B3D] px-6 text-sm font-bold text-white shadow-lg shadow-[#0B1B3D]/20 transition hover:bg-[#07152F] disabled:cursor-not-allowed disabled:opacity-40 sm:text-base"
              dir="rtl"
            >
              {status === "sending" ? (
                <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
              ) : (
                <Send className="h-5 w-5" aria-hidden />
              )}
              إرسال السؤال
            </button>
          </form>
          )}

        </div>
        )}

        {/* Footer note */}
        {!questionsClosed && (
        <p
          className="hero-rise mt-6 flex items-center justify-center gap-1.5 text-center text-xs text-white/50"
          dir="rtl"
        >
          <ArrowRight className="h-3 w-3" aria-hidden />
          الأسئلة تُرسل مباشرة إلى {settingLabel(get, "chairLabel")} في الجلسة المختارة
        </p>
        )}
      </div>
    </div>
  );
}

/**
 * A session card already shows «الجلسة 01» above the title, so the title's own
 * «الجلسة الأولى:» prefix is dropped there; titles without such a prefix stay whole.
 */
function cardTitle(title: string, numbered: boolean): string {
  if (!numbered) return title;
  const m = title.match(/^\s*الجلسة\s+[^:]{1,20}:\s*([\s\S]+)$/);
  return m ? m[1].trim() : title;
}
