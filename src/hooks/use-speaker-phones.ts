"use client";

import { useEffect, useState } from "react";
import { getPin, pinHeaders, pinKnownGood, PIN_EVENT, PIN_OK_EVENT } from "@/lib/report-pin-client";

/** A session's private phone numbers. */
export interface SessionPhones {
  /** Speakers: slot → numbers, one per line (same order as the names). */
  papers: Record<number, string>;
  chairPhone?: string;
  secretaryPhone?: string;
}

const NONE: SessionPhones = { papers: {} };

/**
 * The phone numbers of a session (speakers, chair, rapporteur), for the
 * session's chair only: loaded after the report editor's PIN has been
 * accepted, dropped again when the PIN is cleared («قفل») or the session
 * changes. Empty for everyone else.
 */
export function useSpeakerPhones(trackId: number): SessionPhones {
  // Kept with the session they belong to, so another session never shows them.
  const [state, setState] = useState<{ trackId: number; phones: SessionPhones }>({
    trackId,
    phones: NONE,
  });

  useEffect(() => {
    let active = true;
    let request = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const setPhones = (phones: SessionPhones) => setState({ trackId, phones });

    const load = () => {
      if (!getPin(trackId)) return;
      const current = ++request;
      clearTimeout(retryTimer);
      const stale = () => !active || current !== request;
      // A dropped connection or a server error (e.g. the database waking up) is
      // retried after 1, 2 and 4 seconds; the numbers already shown stay meanwhile.
      const retry = (attempt: number) => {
        if (attempt < 3) retryTimer = setTimeout(() => tryOnce(attempt + 1), 1000 * 2 ** attempt);
      };
      const tryOnce = (attempt: number) => {
        if (stale()) return;
        fetch(`/api/sessions/${trackId}/contacts`, { cache: "no-store", headers: pinHeaders(trackId) })
          .then(async (r) => {
            if (stale()) return;
            if (r.status >= 500) return retry(attempt);
            if (!r.ok) {
              setPhones(NONE); // wrong / changed PIN
              return;
            }
            const data = (await r.json()) as {
              phones?: { slot: number; phone: string }[];
              chairPhone?: string;
              secretaryPhone?: string;
            };
            if (stale()) return;
            const papers: Record<number, string> = {};
            for (const p of data.phones ?? []) papers[p.slot] = p.phone;
            setPhones({ papers, chairPhone: data.chairPhone, secretaryPhone: data.secretaryPhone });
          })
          .catch(() => {
            if (!stale()) retry(attempt);
          });
      };
      tryOnce(0);
    };

    // The PIN in this tab was already accepted: show the numbers right away,
    // without waiting for the report editor to check it again.
    if (pinKnownGood(trackId)) load();

    const onAccepted = (e: Event) => {
      if ((e as CustomEvent<number>).detail === trackId) load();
    };
    // PIN set or cleared: hide the numbers until the new PIN is accepted.
    const onPinChange = (e: Event) => {
      if ((e as CustomEvent<number>).detail !== trackId) return;
      request++;
      clearTimeout(retryTimer);
      setPhones(NONE);
    };
    // Back on the page (another tab, phone unlocked): pick up numbers the admin added meanwhile.
    const onVisible = () => {
      if (document.visibilityState === "visible" && pinKnownGood(trackId)) load();
    };
    window.addEventListener(PIN_OK_EVENT, onAccepted);
    window.addEventListener(PIN_EVENT, onPinChange);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearTimeout(retryTimer);
      window.removeEventListener(PIN_OK_EVENT, onAccepted);
      window.removeEventListener(PIN_EVENT, onPinChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [trackId]);

  return state.trackId === trackId ? state.phones : NONE;
}
