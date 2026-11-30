import { conferenceInfo } from "@/lib/conference-info";
import { SETTINGS } from "@/lib/site-settings";

/**
 * Who / what the current event is, for text the server writes (المفكّر's
 * prompts, page metadata): taken from the site content so a new event (e.g. a
 * forum) needs no code change.
 */
export interface EventContext {
  /** «المؤتمر» / «الملتقى» — the noun used in fixed phrases. */
  noun: string;
  /** e.g. «الملتقى العلمي المشترك». */
  title: string;
  /** e.g. «الأمن الفكري في البيئة التعليمية». */
  theme: string;
  /** e.g. «أكاديمية السلطان قابوس لعلوم الشرطة وجامعة نزوى». */
  host: string;
  /** The «عن …» paragraphs (rationale, objectives, outputs), for the AI's context. */
  about: string;
}

/** The event described by a content map (falls back to the static defaults). */
export function eventFromContent(content: Record<string, string | undefined>): EventContext {
  const pick = (key: string, fallback: string) => (content[key] ?? "").trim() || fallback;
  return {
    noun: pick(SETTINGS.eventNoun.key, SETTINGS.eventNoun.fallback),
    title: pick("conference.title", conferenceInfo.title),
    theme: pick("conference.subtitle", conferenceInfo.subtitle),
    host: pick("conference.academy", conferenceInfo.academy),
    about: conferenceInfo.about
      .map((p, i) => pick(`conference.about.${i}`, p))
      .filter(Boolean)
      .join("\n\n")
      .slice(0, 3000),
  };
}

/** The current event, read from the site content (server only). */
export async function getEventContext(): Promise<EventContext> {
  const { getAllContent } = await import("@/lib/site-content-server");
  try {
    return eventFromContent(await getAllContent());
  } catch {
    return eventFromContent({});
  }
}

/**
 * Fills the event placeholders used in the AI prompts (src/lib/ai-prompts.ts):
 * {{EVENT}} the event's full name, {{THEME}} its topic, {{HOST}} the organiser,
 * {{NOUN}} «المؤتمر»/«الملتقى», {{ABOUT}} the event's rationale and objectives.
 */
export function withEvent(text: string, ev: EventContext): string {
  return text
    .replaceAll("{{ABOUT}}", ev.about)
    .replaceAll("{{EVENT}}", ev.theme ? `${ev.title} — ${ev.theme}` : ev.title)
    .replaceAll("{{THEME}}", ev.theme || ev.title)
    .replaceAll("{{HOST}}", ev.host)
    .replaceAll("{{NOUN}}", ev.noun);
}
