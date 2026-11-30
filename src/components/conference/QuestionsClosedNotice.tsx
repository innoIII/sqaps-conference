import { MessageSquareOff } from "lucide-react";

/**
 * Shown on /qn instead of the question form when the admin has turned audience
 * questions off (/admin → «الإعدادات العامة»).
 */
export function QuestionsClosedNotice() {
  return (
    <div
      className="hero-rise overflow-hidden rounded-3xl bg-white shadow-2xl"
      style={{ animationDelay: "150ms" }}
      role="status"
      dir="rtl"
    >
      <div className="h-1 bg-gradient-to-l from-transparent via-[#D4AF37] to-transparent" aria-hidden />
      <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0B1B3D] text-[#D4AF37] shadow-md">
          <MessageSquareOff className="h-7 w-7" aria-hidden />
        </span>
        <h2 className="text-lg font-extrabold text-[#0B1B3D]">استقبال الأسئلة متوقف حالياً</h2>
        <p className="max-w-sm text-sm leading-relaxed text-[#6B7280]">
          شكراً لاهتمامكم. يُتاح طرح الأسئلة عند إعادة فتح استقبالها من إدارة المؤتمر.
        </p>
      </div>
    </div>
  );
}
