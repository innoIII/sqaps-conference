"use client";

import { createContext, useContext, useCallback, useEffect, type ReactNode } from "react";
import { useSiteContent } from "@/hooks/use-site-content";
import { SETTINGS } from "@/lib/site-settings";

type ContentMap = Record<string, string>;

interface SiteContentContextValue {
  content: ContentMap;
  loading: boolean;
  /** Get a content value by key, falling back to the provided default. */
  get: (key: string, fallback: string) => string;
  /** Force a re-fetch of the content (e.g. after the admin saves). */
  reload: () => void;
  /** Optimistically merge values into the in-memory content map (no fetch). */
  setMany: (entries: ContentMap) => void;
  /** Remove keys from the in-memory content map (no fetch). */
  deleteMany: (keys: string[]) => void;
}

const SiteContentContext = createContext<SiteContentContextValue>({
  content: {},
  loading: true,
  get: (_key, fallback) => fallback,
  reload: () => {},
  setMany: () => {},
  deleteMany: () => {},
});

/**
 * Wraps the app so every component can read editable site content via
 * `useSiteContentValue()` without re-fetching.
 */
export function SiteContentProvider({
  children,
  initialContent,
}: {
  children: ReactNode;
  /**
   * The saved content as rendered on the server (refreshed every minute), so
   * the first paint already shows the current event — not the built-in
   * defaults of the first conference — until /api/site-content answers.
   */
  initialContent?: ContentMap;
}) {
  const { content: fetched, loading, reload, setContent } = useSiteContent();
  // Until the browser has its own copy, read the server's. (The hook's own
  // state is untouched, so the admin page's optimistic merge never takes these
  // possibly minute-old values for unsaved edits.)
  const content = Object.keys(fetched).length > 0 || !initialContent ? fetched : initialContent;

  const get = useCallback(
    (key: string, fallback: string) => content[key] ?? fallback,
    [content],
  );

  const setMany = useCallback(
    (entries: ContentMap) => {
      setContent((prev) => ({ ...prev, ...entries }));
    },
    [setContent],
  );

  const deleteMany = useCallback(
    (keys: string[]) => {
      setContent((prev) => {
        const next = { ...prev };
        for (const k of keys) delete next[k];
        return next;
      });
    },
    [setContent],
  );

  // The tab title follows the current event (the server title is neutral).
  const title = content["conference.title"]?.trim();
  const subtitle = content["conference.subtitle"]?.trim();
  const systemName = content[SETTINGS.systemName.key]?.trim() || SETTINGS.systemName.fallback;
  useEffect(() => {
    if (title) document.title = `${title}${subtitle ? ` — ${subtitle}` : ""} | ${systemName}`;
  }, [title, subtitle, systemName]);

  return (
    <SiteContentContext.Provider
      value={{ content, loading, get, reload, setMany, deleteMany }}
    >
      {children}
    </SiteContentContext.Provider>
  );
}

/** Hook to read editable site content anywhere in the tree. */
export function useSiteContentValue() {
  return useContext(SiteContentContext);
}
