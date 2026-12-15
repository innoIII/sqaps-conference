"use client";

import { motion } from "framer-motion";
import { tracks as staticTracks, isTrackHidden } from "@/lib/tracks";
import type { Track } from "@/types";
import { TrackItem } from "./TrackItem";
import { useSiteContentValue } from "./SiteContentProvider";

interface TrackListProps {
  selectedId: number;
  onSelect: (id: number) => void;
}

/**
 * Renders the conference tracks as a responsive grid of selectable cards.
 *
 * Reads the dynamic track count from the site content (DB-backed) so tracks
 * added/removed in the admin panel appear here automatically — without a
 * page refresh (the SiteContentProvider triggers a re-fetch after saves).
 *
 * Icons were removed per request — tracks are identified by their number
 * and title only.
 */
export function TrackList({ selectedId, onSelect }: TrackListProps) {
  const { get } = useSiteContentValue();

  const trackCount = Math.max(
    1,
    parseInt(get("tracks.count", String(staticTracks.length)), 10) ||
      staticTracks.length,
  );

  const allTracks: Track[] = Array.from({ length: trackCount }, (_, i) => {
    const id = i + 1;
    const staticTrack = staticTracks.find((t) => t.id === id);
    return {
      id,
      title: get(`track.${id}.title`, staticTrack?.title ?? `الجلسة ${id}`),
      subtitle: get(`track.${id}.subtitle`, staticTrack?.subtitle ?? ""),
      folder: staticTrack?.folder ?? `track-${id}`,
      icon: "law", // unused now (icons removed) but kept for type compatibility
      sessionId: staticTrack?.sessionId ?? `track-${id}`,
    };
  });

  // Sessions hidden in /admin → الإعدادات العامة are not listed.
  const dynamicTracks = allTracks.filter((t) => !isTrackHidden(get, t.id));
  const shownCount = dynamicTracks.length;

  // Responsive grid columns based on track count.
  // Rows stay full: 2 → 2 columns, 4 → 2×2 then one row of 4.
  const gridCols =
    shownCount <= 2
      ? "grid-cols-1 sm:grid-cols-2"
      : shownCount === 3
      ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
      : shownCount === 4
      ? "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4"
      : shownCount <= 5
        ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5"
        : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6";

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={{
        hidden: { transition: { staggerChildren: 0.05 } },
        show: { transition: { staggerChildren: 0.05 } },
      }}
      className={`grid ${gridCols} gap-3`}
    >
      {dynamicTracks.map((track) => (
        <motion.div
          key={track.id}
          variants={{
            hidden: { opacity: 0, y: 12 },
            show: { opacity: 1, y: 0 },
          }}
        >
          <TrackItem
            track={track}
            selected={selectedId === track.id}
            onSelect={onSelect}
          />
        </motion.div>
      ))}
    </motion.div>
  );
}
