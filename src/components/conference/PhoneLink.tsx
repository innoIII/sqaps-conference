import { Phone, MessageCircle } from "lucide-react";

/** Keep only what a tel: URI accepts (digits and a leading +). */
function telHref(phone: string): string {
  const trimmed = phone.trim();
  return `tel:${trimmed.startsWith("+") ? "+" : ""}${trimmed.replace(/\D/g, "")}`;
}

/**
 * WhatsApp chat link (wa.me wants the full international number, digits only).
 * A local Omani number (8 digits) gets the country code 968; "00…" loses its
 * leading zeros. Exported for tests.
 */
export function whatsappHref(phone: string): string | null {
  let digits = phone.trim().replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 8) digits = `968${digits}`;
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

/**
 * A small phone number shown under a person's name. Tap to call, or with
 * `whatsapp` tap to open a WhatsApp chat with the person.
 * Digits stay left-to-right inside the RTL layout.
 */
export function PhoneLink({
  phone,
  name,
  tone = "light",
  whatsapp = false,
  boxed = false,
}: {
  phone?: string;
  name?: string;
  /** "light" on white/grey cards, "muted" for secondary placement. */
  tone?: "light" | "muted";
  /** Open a WhatsApp chat instead of a call. */
  whatsapp?: boolean;
  /** A fixed-size bordered box, so a row of numbers lines up at one width. */
  boxed?: boolean;
}) {
  if (!phone?.trim()) return null;
  const wa = whatsapp ? whatsappHref(phone) : null;
  const Icon = wa ? MessageCircle : Phone;
  return (
    <a
      href={wa ?? telHref(phone)}
      {...(wa ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      aria-label={
        wa
          ? name ? `مراسلة ${name} عبر واتساب: ${phone}` : `مراسلة عبر واتساب: ${phone}`
          : name ? `الاتصال بـ ${name}: ${phone}` : `الاتصال: ${phone}`
      }
      title={wa ? "مراسلة عبر واتساب" : undefined}
      className={[
        "inline-flex items-center gap-1 rounded-md text-[11px] font-semibold tabular-nums transition-colors",
        boxed
          ? "h-8 w-[9.5rem] max-w-full justify-center gap-1.5 rounded-lg border bg-white px-2 shadow-sm " +
            (wa ? "border-[#25D366]/40 hover:border-[#25D366] hover:bg-[#F0FBF4]" : "border-[#D4AF37]/40 hover:border-[#D4AF37] hover:bg-[#FBF7EA]")
          : "",
        wa
          ? "text-[#128C7E] hover:text-[#0B1B3D]"
          : tone === "light"
            ? "text-[#8A6D1A] hover:text-[#0B1B3D]"
            : "text-[#6B7280] hover:text-[#0B1B3D]",
      ].join(" ")}
    >
      <Icon className={`h-3 w-3 shrink-0 ${wa ? "text-[#25D366]" : "text-[#D4AF37]"}`} aria-hidden />
      <span dir="ltr">{phone.trim()}</span>
    </a>
  );
}
