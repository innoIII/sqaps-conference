"use client";

import { useEffect, useState } from "react";
import { getPin, pinHeaders, PIN_EVENT, PIN_OK_EVENT } from "@/lib/report-pin-client";

const NONE: Record<number, string> = {};

/**
 * The speakers' phone numbers of a session (slot → numbers, one per line), for
 * the session's chair only: loaded after the report editor's PIN has been
 * accepted, dropped again when the PIN is cleared («قفل») or the session
 * changes. Empty for everyone else.
 */
export function useSpeakerPhones(trackId: number): Record<number, string> {
  // Kept with the session they belong to, so another session never shows them.
  const [state, setState] = useState<{ trackId: number; phones: Record<number, string> }>({
    trackId,
    phones: {},
  });

  useEffect(() => {
    let active = true;
    let request = 0;
    const setPhones = (phones: Record<number, string>) => setState({ trackId, phones });

    const load = () => {
      if (!getPin(trackId)) return;
      const current = ++request;
      fetch(`/api/sessions/${trackId}/contacts`, { cache: "no-store", headers: pinHeaders(trackId) })
        .then(async (r) => {
          if (!active || current !== request) return;
          if (!r.ok) {
            setPhones({});
            return;
          }
          const data = (await r.json()) as { phones?: { slot: number; phone: string }[] };
          if (!active || current !== request) return;
          const next: Record<number, string> = {};
          for (const p of data.phones ?? []) next[p.slot] = p.phone;
          setPhones(next);
        })
        .catch(() => {
          if (active && current === request) setPhones({});
        });
    };

    const onAccepted = (e: Event) => {
      if ((e as CustomEvent<number>).detail === trackId) load();
    };
    // PIN set or cleared: hide the numbers until the new PIN is accepted.
    const onPinChange = (e: Event) => {
      if ((e as CustomEvent<number>).detail !== trackId) return;
      request++;
      setPhones({});
    };
    window.addEventListener(PIN_OK_EVENT, onAccepted);
    window.addEventListener(PIN_EVENT, onPinChange);
    return () => {
      active = false;
      window.removeEventListener(PIN_OK_EVENT, onAccepted);
      window.removeEventListener(PIN_EVENT, onPinChange);
    };
  }, [trackId]);

  return state.trackId === trackId ? state.phones : NONE;
}
