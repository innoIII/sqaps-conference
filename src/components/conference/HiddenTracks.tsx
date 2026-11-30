"use client";

import { useState } from "react";
import { EyeOff } from "lucide-react";
import { isTrackHidden, tracks as staticTracks, visibleTrackIds } from "@/lib/tracks";
import { setting } from "@/lib/site-settings";
import { useSiteContentValue } from "./SiteContentProvider";

/**
 * Whether visitors can see at least one session. When every session is hidden
 * the «محاور المؤتمر» section and its «المحاور» links (nav bar, footer) go away.
 */
export function useHasVisibleTracks(): boolean {
  const { get } = useSiteContentValue();
  const count =
    parseInt(get("tracks.count", String(staticTracks.length)), 10) || staticTracks.length;
  return visibleTrackIds(get, count).length > 0;
}

/**
 * Which home-page sections visitors see (admin → الإعدادات العامة): the
 * «محاور المؤتمر» section needs the section switch on and a visible session;
 * the program has its own switch. Nav bar and footer links follow.
 */
export function usePublicSections(): { tracks: boolean; schedule: boolean } {
  const { get } = useSiteContentValue();
  const hasTracks = useHasVisibleTracks();
  return {
    tracks: hasTracks && setting(get, "tracksShow") !== "0",
    schedule: setting(get, "programShow") !== "0",
  };
}

/**
 * Hidden sessions in the admin lists (/admin → الإعدادات العامة hides a
 * session from visitors). The admin lists show only the visible sessions by
 * default; «عرض الجلسات المخفية» brings the hidden ones back, with a badge.
 */
export function useTrackVisibility(count: number) {
  const { get } = useSiteContentValue();
  const [showHidden, setShowHidden] = useState(false);
  const all = Array.from({ length: Math.max(0, count) }, (_, i) => i + 1);
  const hiddenIds = all.filter((id) => isTrackHidden(get, id));
  const shownIds = showHidden ? all : all.filter((id) => !hiddenIds.includes(id));
  return {
    showHidden,
    setShowHidden,
    hiddenIds,
    shownIds,
    /** Whether session `id` is hidden from visitors. */
    isHidden: (id: number) => hiddenIds.includes(id),
    /** Whether session `id` is in the admin list right now. */
    isShown: (id: number) => shownIds.includes(id),
  };
}

/** The «عرض الجلسات المخفية» switch; nothing when no session is hidden. */
export function ShowHiddenToggle({
  checked,
  onChange,
  hiddenCount,
  className = "",
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  hiddenCount: number;
  className?: string;
}) {
  if (hiddenCount === 0) return null;
  return (
    <label
      className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-[#E2E5EC] bg-white px-3 text-xs font-bold text-[#0B1B3D] transition-colors hover:border-[#D4AF37]/50 ${className}`}
      dir="rtl"
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 accent-[#D4AF37]"
      />
      عرض الجلسات المخفية ({hiddenCount})
    </label>
  );
}

/** Small «مخفية» badge next to a hidden session's name. */
export function HiddenBadge({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E] ${className}`}
      dir="rtl"
    >
      <EyeOff className="h-3 w-3" aria-hidden />
      مخفية
    </span>
  );
}
