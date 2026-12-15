"use client";

import { motion } from "framer-motion";
import { Clock, MapPin, UserCog, UserCheck } from "lucide-react";
import type { TrackSessionInfo } from "@/types";
import { label as settingLabel, setting } from "@/lib/site-settings";
import { PhoneLink } from "./PhoneLink";
import { useSiteContentValue } from "./SiteContentProvider";

interface SessionHeaderProps {
  session: TrackSessionInfo | null;
  loading: boolean;
}

/** A single info cell in the session header. */
function InfoCell({
  icon: Icon,
  label,
  value,
  phone,
  mapHref,
  loading,
}: {
  icon: typeof Clock;
  label: string;
  value?: string;
  /** Optional tap-to-call number under the value (chair / secretary). */
  phone?: string;
  /** Link to this session's hall on the /map page. */
  mapHref?: string;
  loading: boolean;
}) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-[#E2E5EC] bg-[#F5F6F8] p-3 sm:p-4">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B1B3D] text-[#D4AF37]">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-[#6B7280]" dir="rtl">
          {label}
        </p>
        {loading ? (
          <div className="mt-1 h-4 w-24 animate-pulse rounded bg-[#E2E5EC]" />
        ) : (
          <>
            <p
              className="text-sm font-semibold leading-snug text-[#0B1B3D]"
              dir="rtl"
              title={value}
            >
              {value || "—"}
            </p>
            {value && <PhoneLink phone={phone} name={value} whatsapp />}
            {mapHref && (
              <a
                href={mapHref}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#8A6D1A] transition-colors hover:text-[#0B1B3D]"
                dir="rtl"
              >
                <MapPin className="h-3 w-3 text-[#D4AF37]" aria-hidden />
                عرض القاعة على الخريطة
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/**
 * Session header — 4 info cells (time / venue / chair / secretary, the last
 * two with the person's phone when the admin has set one) shown
 * inside the track content card, above the research-papers table.
 */
export function SessionHeader({ session, loading }: SessionHeaderProps) {
  const { get } = useSiteContentValue();
  // Each cell can be switched off in admin → الإعدادات العامة.
  const shown = {
    time: setting(get, "infoTimeShow") !== "0",
    venue: setting(get, "infoVenueShow") !== "0",
    chair: setting(get, "infoChairShow") !== "0",
    secretary: setting(get, "infoSecretaryShow") !== "0",
  };
  const count = Object.values(shown).filter(Boolean).length;
  if (count === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={[
        "grid grid-cols-1 gap-3",
        count >= 2 ? "sm:grid-cols-2" : "",
        count === 3 ? "lg:grid-cols-3" : count === 4 ? "lg:grid-cols-4" : "",
      ].join(" ")}
    >
      {shown.time && (
        <InfoCell
          icon={Clock}
          label="التوقيت"
          value={session?.time}
          loading={loading}
        />
      )}
      {shown.venue && (
        <InfoCell
          icon={MapPin}
          label="المكان"
          value={session?.venue}
          mapHref={session?.mapHall ? `/map?session=${session.trackId}` : undefined}
          loading={loading}
        />
      )}
      {shown.chair && (
        <InfoCell
          icon={UserCheck}
          label={settingLabel(get, "chairLabel")}
          value={session?.chair}
          phone={session?.chairPhone}
          loading={loading}
        />
      )}
      {shown.secretary && (
        <InfoCell
          icon={UserCog}
          label="مقرر الجلسة"
          value={session?.secretary}
          phone={session?.secretaryPhone}
          loading={loading}
        />
      )}
    </motion.div>
  );
}
