"use client";

import { Layers3 } from "lucide-react";
import { TrackList } from "./TrackList";
import { useSiteContentValue } from "./SiteContentProvider";
import { tracks as staticTracks, visibleTrackIds } from "@/lib/tracks";
import { eventNoun } from "@/lib/site-settings";

interface TracksSectionProps {
  selectedId: number;
  onSelect: (id: number) => void;
}

/**
 * The white "محاور المؤتمر" card that wraps the track list.
 * Purely presentational container. Reads the dynamic track count to show
 * the actual number of tracks (not a hardcoded "٥ محاور").
 */
export function TracksSection({ selectedId, onSelect }: TracksSectionProps) {
  const { get } = useSiteContentValue();
  const trackCount = Math.max(
    1,
    parseInt(get("tracks.count", String(staticTracks.length)), 10) ||
      staticTracks.length,
  );
  // Only the sessions visitors can see (hidden ones are left out).
  const shownCount = visibleTrackIds(get, trackCount).length;
  // Convert to Arabic-Indic digits for display.
  const arabicCount = shownCount.toLocaleString("ar-EG");

  return (
    <section
      aria-labelledby="tracks-heading"
      className="mx-auto w-full max-w-6xl px-4 sm:px-6"
    >
      <div className="rounded-2xl border border-[#E2E5EC] bg-white p-5 shadow-lg shadow-[#0B1B3D]/5 sm:p-7">
        <div className="mb-5 flex items-center gap-3 border-b border-[#F5F6F8] pb-4">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#0B1B3D] to-[#07152F] text-[#D4AF37] shadow-sm">
            <Layers3 className="h-5 w-5" aria-hidden />
          </span>
          <div className="flex-1">
            <h2
              id="tracks-heading"
              className="text-lg font-bold text-[#0B1B3D] sm:text-xl"
            >
              محاور {eventNoun(get)}
            </h2>
            <p className="text-xs text-[#6B7280] sm:text-sm">
              اختر أحد المحاور لاستعراض ملفاته وأوراقه العلمية
            </p>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full bg-[#F4ECD0] px-3 py-1 text-xs font-bold text-[#0B1B3D] sm:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#D4AF37]" />
            {arabicCount} محاور
          </span>
        </div>

        <TrackList selectedId={selectedId} onSelect={onSelect} />
      </div>
    </section>
  );
}
