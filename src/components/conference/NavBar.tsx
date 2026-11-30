"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import { conferenceInfo } from "@/lib/conference-info";
import { useSiteContentValue } from "./SiteContentProvider";
import { usePublicSections } from "./HiddenTracks";
import { eventNoun } from "@/lib/site-settings";

const NAV_ITEMS = [
  { id: "about", label: "عن المؤتمر" },
  { id: "tracks", label: "المحاور" },
  { id: "schedule", label: "البرنامج" },
] as const;

/**
 * Sticky top navigation. Hidden initially (so the hero shines), then slides
 * down once the user scrolls past the hero. Includes a mobile menu.
 *
 * The brand title is dynamic — reads `conference.title` from the site content
 * (DB-backed) so it updates when the admin edits the conference title in
 * /admin → محتوى الموقع → بيانات المؤتمر.
 */
export function NavBar() {
  const [visible, setVisible] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { get } = useSiteContentValue();
  // «المحاور» / «البرنامج» only while their sections are shown.
  const sections = usePublicSections();
  const noun = eventNoun(get);
  const navItems = NAV_ITEMS.filter(
    (item) => (item.id !== "tracks" || sections.tracks) && (item.id !== "schedule" || sections.schedule),
  ).map((item) => (item.id === "about" ? { ...item, label: `عن ${noun}` } : item));

  // Dynamic brand title — falls back to the static conference title, then
  // to a generic "المؤتمر الدولي الثالث" if neither is available.
  const brandTitle =
    get("conference.title", conferenceInfo.title) || "المؤتمر الدولي الثالث";

  useEffect(() => {
    const onScroll = () => {
      const trigger = window.innerHeight * 0.6;
      setVisible(window.scrollY > trigger);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const scrollTo = (id: string) => {
    setMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.nav
          initial={{ y: -80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -80, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 28 }}
          className="fixed inset-x-0 top-0 z-40 border-b border-[#D4AF37]/15 bg-[#0B1B3D]/95 text-white shadow-lg backdrop-blur-md"
          aria-label="التنقل"
        >
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            {/* Brand — academy logo + dynamic title */}
            <button
              type="button"
              onClick={() =>
                window.scrollTo({ top: 0, behavior: "smooth" })
              }
              className="flex min-w-0 items-center gap-2.5 transition-opacity hover:opacity-80"
              aria-label={`العودة إلى أعلى الصفحة — ${brandTitle}`}
              title={brandTitle}
            >
              {/* Academy logo (circular, gold-ringed) */}
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full ring-2 ring-[#D4AF37]/40">
                <Image
                  src="/logo/academy-logo.webp"
                  alt="شعار أكاديمية السلطان قابوس لعلوم الشرطة"
                  fill
                  sizes="36px"
                  className="object-contain"
                />
              </span>
              <span
                className="truncate text-sm font-bold sm:max-w-[260px] md:max-w-[360px]"
                dir="rtl"
              >
                {brandTitle}
              </span>
            </button>

            {/* Desktop nav */}
            <div className="hidden items-center gap-1 md:flex">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollTo(item.id)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
                  dir="rtl"
                >
                  {item.label}
                </button>
              ))}
              <a
                href="/map"
                className="rounded-lg px-3 py-2 text-sm font-bold text-[#D4AF37] transition-colors hover:bg-white/10"
                dir="rtl"
              >
                دليل القاعات
              </a>
            </div>

            {/* Mobile toggle */}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 md:hidden"
              aria-label={menuOpen ? "إغلاق القائمة" : "فتح القائمة"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>

          {/* Mobile menu */}
          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden border-t border-white/10 bg-[#0B1B3D] md:hidden"
              >
                <div className="flex flex-col gap-1 px-4 py-3">
                  {navItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => scrollTo(item.id)}
                      className="rounded-lg px-3 py-2.5 text-right text-sm font-medium text-white/85 transition-colors hover:bg-white/10"
                      dir="rtl"
                    >
                      {item.label}
                    </button>
                  ))}
                  <a
                    href="/map"
                    className="rounded-lg px-3 py-2.5 text-right text-sm font-bold text-[#D4AF37] transition-colors hover:bg-white/10"
                    dir="rtl"
                  >
                    دليل القاعات (الخريطة)
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.nav>
      )}
    </AnimatePresence>
  );
}
