import { SETTING_KEYS } from "@/lib/site-settings";
import { trackNumber } from "@/lib/tracks";

/**
 * «استيراد محتوى من ملف» (admin → الإعدادات العامة): a JSON file that dresses
 * the site for another event. This module only reads and checks the file and
 * builds what will be written — no React, no DOM, no fetch — so it can be
 * tested with node. ImportSettings.tsx sends the result through the existing
 * admin APIs (site content + sessions); nothing is ever deleted.
 *
 * File format, version 1:
 *   {
 *     "format": "sqaps-event-import", "version": 1, "name": "…",
 *     "hideExistingSessions": true,
 *     "content":  { "<site-content key>": "<string>", … },
 *     "sessions": [ { "title", "subtitle"?, "number"?, "time"?, "venue"?, "chair"?, "secretary"?, "axes"?,
 *                     "mapHall"?, "papers": [ { "title", "researcher" } ] } ],
 *     "schedule": [ { "label", "date",
 *                     "items": [ { "time"?, "title", "speaker"?, "type", "session"? } ] } ]
 *     "map": { "event": { "ar"?, "sub_ar"?, "en"?, "sub_en"?, "host_ar"?, "host_en"?, "dates_ar"?, "dates_en"? },
 *              "halls": { "<hall id>": { "ar"?, "en"? } } }
 *   }
 *   type: keynote | session | break | panel | reception
 *   mapHall: a hall id of the map (/map), e.g. "lh1"; the session's venue becomes the hall's name.
 *   map.event: the /map page header, merged into the saved map configuration.
 *   map.halls: new names of existing halls (by id).
 * New sessions are appended after the current ones; `item.session` is the
 * 1-based position of a session in `sessions`.
 */

export const IMPORT_FORMAT = "sqaps-event-import";
export const IMPORT_VERSION = 1;
/** Largest file accepted (bytes). */
export const IMPORT_MAX_BYTES = 1024 * 1024;
/** Longest text value. */
export const IMPORT_MAX_VALUE = 5000;
/** Longest event name (it goes into the archive's name, cut at 120). */
export const IMPORT_MAX_NAME = 80;
/** Highest session id the sessions API accepts (isValidTrackId). */
export const MAX_TRACK_ID = 50;
const MAX_PAPERS = 50;
const MAX_DAYS = 10;
const MAX_ITEMS = 100;
/** Longest map header text (PUT /api/map-config keeps 160). */
const MAX_MAP_TEXT = 160;

/** Fields of the /map page header (the map configuration's `event`). */
export const MAP_EVENT_FIELDS = ["ar", "sub_ar", "en", "sub_en", "host_ar", "host_en", "dates_ar", "dates_en"] as const;
export type MapEvent = Partial<Record<(typeof MAP_EVENT_FIELDS)[number], string>>;
/** New names of a hall on the map (`map.halls.<id>`). */
export type HallRename = { ar?: string; en?: string };
/** Longest hall name (PUT /api/map-config keeps 120). */
const MAX_HALL_NAME = 120;

export const SCHEDULE_TYPES = ["keynote", "session", "break", "panel", "reception"] as const;
export type ScheduleType = (typeof SCHEDULE_TYPES)[number];

export interface ImportPaper {
  title: string;
  researcher: string;
}

export interface ImportSession {
  title: string;
  subtitle: string;
  /** The session's axes, one per line (shown once above its speakers). */
  axes: string;
  /** Chip number; undefined = not set in the file (the site's default applies). */
  number?: string;
  time: string;
  venue: string;
  chair: string;
  secretary: string;
  /** Hall id on the map; undefined = not set in the file. */
  mapHall?: string;
  papers: ImportPaper[];
}

export interface ImportScheduleItem {
  time: string;
  title: string;
  speaker: string;
  type: ScheduleType;
  /** 1-based position in `sessions`, or undefined. */
  session?: number;
}

export interface ImportScheduleDay {
  label: string;
  date: string;
  items: ImportScheduleItem[];
}

export interface EventImport {
  name: string;
  hideExistingSessions: boolean;
  /** Accepted content keys only. */
  content: Record<string, string>;
  sessions: ImportSession[];
  /** null = the file has no program; the current one stays. */
  schedule: ImportScheduleDay[] | null;
  /** null = the file does not change the /map header. */
  mapEvent: MapEvent | null;
  /** null = no hall is renamed. */
  mapHalls: Record<string, HallRename> | null;
}

export interface RejectedKey {
  key: string;
  reason: string;
}

export type ParseResult =
  | { ok: true; data: EventImport; rejected: RejectedKey[]; warnings: string[] }
  | { ok: false; errors: string[] };

/** Event texts the file may set (the keys PUT /api/site-content knows). */
const CONFERENCE_KEY =
  /^conference\.(title|subtitle|tagline|academy|edition|dates|duration|venue|city|about\.[0-2]|stats\.[0-3]\.(value|label))$/;

/** Keys the importer writes itself, never taken from `content`. */
const GENERATED_PREFIXES = ["tracks.", "track.", "schedule."];

const TOP_LEVEL = ["format", "version", "name", "hideExistingSessions", "content", "sessions", "schedule", "map"];

/** Why a content key is not accepted, or null when it is. */
export function contentKeyProblem(key: string): string | null {
  if (GENERATED_PREFIXES.some((p) => key.startsWith(p))) {
    return "مفاتيح الجلسات والبرنامج تُنشأ تلقائياً من قسمي الجلسات والبرنامج في الملف";
  }
  if (CONFERENCE_KEY.test(key) || SETTING_KEYS.includes(key)) return null;
  return "مفتاح غير معروف";
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Read and check the file's text. Structural problems make the whole file
 * invalid (nothing is imported); a content key that is not allowed is only
 * left out and listed in `rejected`.
 */
export function parseEventImport(text: string): ParseResult {
  let json: unknown;
  try {
    // A BOM (files saved from Notepad) is not part of the JSON.
    json = JSON.parse(text.replace(/^﻿/, ""));
  } catch {
    return { ok: false, errors: ["الملف ليس بصيغة JSON صحيحة"] };
  }
  if (!isObject(json)) return { ok: false, errors: ["محتوى الملف يجب أن يكون كائناً JSON واحداً { … }"] };
  if (json.format !== IMPORT_FORMAT) {
    return { ok: false, errors: [`الملف ليس ملف استيراد لهذا الموقع (يجب أن يكون "format": "${IMPORT_FORMAT}")`] };
  }
  if (json.version !== IMPORT_VERSION) {
    return { ok: false, errors: [`إصدار الملف غير مدعوم (المدعوم: "version": ${IMPORT_VERSION})`] };
  }

  const errors: string[] = [];
  const warnings: string[] = [];
  const rejected: RejectedKey[] = [];

  /** A text field: required → must be a non-empty string; optional → string or absent. */
  const text_ = (v: unknown, where: string, required: boolean): string => {
    if (v === undefined || v === null) {
      if (required) errors.push(`${where}: الحقل مطلوب`);
      return "";
    }
    if (typeof v !== "string") {
      errors.push(`${where}: يجب أن يكون نصاً`);
      return "";
    }
    const s = v.trim();
    if (required && !s) errors.push(`${where}: الحقل فارغ`);
    if (s.length > IMPORT_MAX_VALUE) errors.push(`${where}: النص أطول من ${IMPORT_MAX_VALUE} حرف`);
    return s;
  };

  for (const k of Object.keys(json)) {
    if (!TOP_LEVEL.includes(k)) warnings.push(`الحقل «${k}» غير معروف وسيُتجاهل`);
  }

  // ── name ──
  const name = text_(json.name, "اسم الفعالية (name)", true);
  if (name.length > IMPORT_MAX_NAME) errors.push(`اسم الفعالية (name): أطول من ${IMPORT_MAX_NAME} حرفاً`);

  // ── hideExistingSessions ──
  let hideExistingSessions = false;
  if (json.hideExistingSessions !== undefined) {
    if (typeof json.hideExistingSessions !== "boolean") {
      errors.push("hideExistingSessions: يجب أن تكون القيمة true أو false");
    } else {
      hideExistingSessions = json.hideExistingSessions;
    }
  }

  // ── content ──
  const content: Record<string, string> = {};
  if (json.content !== undefined) {
    if (!isObject(json.content)) {
      errors.push("content: يجب أن يكون كائناً { \"المفتاح\": \"القيمة\" }");
    } else {
      for (const [key, value] of Object.entries(json.content)) {
        const problem = contentKeyProblem(key);
        if (problem) rejected.push({ key, reason: problem });
        else if (typeof value !== "string") rejected.push({ key, reason: "القيمة يجب أن تكون نصاً" });
        else if (value.length > IMPORT_MAX_VALUE) rejected.push({ key, reason: `النص أطول من ${IMPORT_MAX_VALUE} حرف` });
        else content[key] = value;
      }
    }
  }

  // ── sessions ──
  const sessions: ImportSession[] = [];
  if (json.sessions !== undefined) {
    if (!Array.isArray(json.sessions)) {
      errors.push("sessions: يجب أن تكون قائمة [ … ]");
    } else if (json.sessions.length > MAX_TRACK_ID) {
      errors.push(`sessions: عدد الجلسات أكبر من ${MAX_TRACK_ID}`);
    } else {
      json.sessions.forEach((raw, i) => {
        const where = `الجلسة ${i + 1}`;
        if (!isObject(raw)) {
          errors.push(`${where}: يجب أن تكون كائناً { … }`);
          return;
        }
        let number: string | undefined;
        if (raw.number !== undefined && raw.number !== null) {
          // A plain number (1) is read as the text "1".
          if (typeof raw.number === "number" && Number.isInteger(raw.number) && raw.number >= 0) {
            number = String(raw.number);
          } else if (typeof raw.number === "string" && raw.number.trim().length <= 10) {
            number = raw.number.trim();
          } else {
            errors.push(`${where}: الرقم (number) يجب أن يكون نصاً قصيراً مثل "1"`);
          }
        }
        let mapHall: string | undefined;
        if (raw.mapHall !== undefined && raw.mapHall !== null) {
          if (typeof raw.mapHall !== "string" || !/^[A-Za-z0-9_-]{1,40}$/.test(raw.mapHall.trim())) {
            errors.push(`${where}: القاعة (mapHall) يجب أن تكون معرّف قاعة من الخريطة مثل "lh1"`);
          } else {
            mapHall = raw.mapHall.trim();
          }
        }
        const papers: ImportPaper[] = [];
        if (raw.papers !== undefined) {
          if (!Array.isArray(raw.papers)) {
            errors.push(`${where}: papers يجب أن تكون قائمة [ … ]`);
          } else if (raw.papers.length > MAX_PAPERS) {
            errors.push(`${where}: عدد الأوراق أكبر من ${MAX_PAPERS}`);
          } else {
            raw.papers.forEach((p, j) => {
              const pw = `${where}، الورقة ${j + 1}`;
              if (!isObject(p)) {
                errors.push(`${pw}: يجب أن تكون كائناً { … }`);
                return;
              }
              papers.push({
                title: text_(p.title, `${pw}، العنوان (title)`, true),
                researcher: text_(p.researcher, `${pw}، الباحث (researcher)`, false),
              });
            });
          }
        }
        sessions.push({
          title: text_(raw.title, `${where}، العنوان (title)`, true),
          subtitle: text_(raw.subtitle, `${where}، العنوان الفرعي (subtitle)`, false),
          axes: text_(raw.axes, `${where}، محاور الجلسة (axes)`, false),
          number,
          time: text_(raw.time, `${where}، التوقيت (time)`, false),
          venue: text_(raw.venue, `${where}، المكان (venue)`, false),
          chair: text_(raw.chair, `${where}، رئيس الجلسة (chair)`, false),
          secretary: text_(raw.secretary, `${where}، المقرر (secretary)`, false),
          mapHall,
          papers,
        });
      });
    }
  }

  // ── schedule ──
  let schedule: ImportScheduleDay[] | null = null;
  if (json.schedule !== undefined) {
    if (!Array.isArray(json.schedule)) {
      errors.push("schedule: يجب أن يكون قائمة أيام [ … ]");
    } else if (json.schedule.length === 0 || json.schedule.length > MAX_DAYS) {
      errors.push(`schedule: عدد الأيام يجب أن يكون بين 1 و${MAX_DAYS}`);
    } else {
      schedule = [];
      json.schedule.forEach((raw, d) => {
        const where = `البرنامج، اليوم ${d + 1}`;
        if (!isObject(raw)) {
          errors.push(`${where}: يجب أن يكون كائناً { … }`);
          return;
        }
        const items: ImportScheduleItem[] = [];
        if (!Array.isArray(raw.items)) {
          errors.push(`${where}: items يجب أن تكون قائمة [ … ]`);
        } else if (raw.items.length > MAX_ITEMS) {
          errors.push(`${where}: عدد الفقرات أكبر من ${MAX_ITEMS}`);
        } else {
          raw.items.forEach((it, i) => {
            const iw = `${where}، الفقرة ${i + 1}`;
            if (!isObject(it)) {
              errors.push(`${iw}: يجب أن تكون كائناً { … }`);
              return;
            }
            const type = it.type as ScheduleType;
            if (!SCHEDULE_TYPES.includes(type)) {
              errors.push(`${iw}: النوع (type) يجب أن يكون أحد: ${SCHEDULE_TYPES.join("، ")}`);
            }
            let session: number | undefined;
            if (it.session !== undefined && it.session !== null) {
              const n = it.session;
              if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > sessions.length) {
                errors.push(
                  sessions.length
                    ? `${iw}: session يجب أن يكون رقم جلسة من 1 إلى ${sessions.length} (ترتيبها في sessions)`
                    : `${iw}: session يشير إلى جلسة، والملف بلا جلسات`,
                );
              } else {
                session = n;
              }
            }
            items.push({
              // A program item may have no time (e.g. «استقبال»).
              time: text_(it.time, `${iw}، الوقت (time)`, false),
              title: text_(it.title, `${iw}، العنوان (title)`, true),
              speaker: text_(it.speaker, `${iw}، المتحدث (speaker)`, false),
              type,
              session,
            });
          });
        }
        schedule!.push({
          label: text_(raw.label, `${where}، اسم اليوم (label)`, true),
          date: text_(raw.date, `${where}، التاريخ (date)`, false),
          items,
        });
      });
    }
  }

  // ── map ──
  let mapEvent: MapEvent | null = null;
  let mapHalls: Record<string, HallRename> | null = null;
  if (json.map !== undefined) {
    const ev = isObject(json.map) ? json.map.event : undefined;
    const hl = isObject(json.map) ? json.map.halls : undefined;
    if (!isObject(json.map) || (ev !== undefined && !isObject(ev)) || (hl !== undefined && !isObject(hl))) {
      errors.push('map: يجب أن يكون بالشكل { "event": { … }, "halls": { "معرّف القاعة": { "ar": "…", "en": "…" } } }');
    }
    if (isObject(json.map)) {
      for (const k of Object.keys(json.map)) {
        if (k !== "event" && k !== "halls") warnings.push(`دليل القاعات: الحقل «map.${k}» غير معروف وسيُتجاهل`);
      }
    }
    if (isObject(hl)) {
      mapHalls = {};
      for (const [id, raw] of Object.entries(hl)) {
        const where = `إعادة تسمية القاعة «${id}» (map.halls)`;
        if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) {
          errors.push(`${where}: معرّف القاعة غير صالح`);
          continue;
        }
        if (!isObject(raw)) {
          errors.push(`${where}: يجب أن تكون بالشكل { "ar": "…", "en": "…" }`);
          continue;
        }
        const rename: HallRename = {};
        for (const [k, v] of Object.entries(raw)) {
          if (k !== "ar" && k !== "en") {
            warnings.push(`${where}: الحقل «${k}» غير معروف وسيُتجاهل`);
          } else if (typeof v !== "string" || !v.trim()) {
            errors.push(`${where}: الاسم (${k}) يجب أن يكون نصاً غير فارغ`);
          } else if (v.trim().length > MAX_HALL_NAME) {
            errors.push(`${where}: الاسم (${k}) أطول من ${MAX_HALL_NAME} حرفاً`);
          } else {
            rename[k] = v.trim();
          }
        }
        if (rename.ar || rename.en) mapHalls[id] = rename;
      }
      if (!Object.keys(mapHalls).length) mapHalls = null;
    }
    if (isObject(ev)) {
      mapEvent = {};
      for (const [k, v] of Object.entries(ev)) {
        const field = MAP_EVENT_FIELDS.find((f) => f === k);
        if (!field) {
          warnings.push(`ترويسة دليل القاعات: الحقل «${k}» غير معروف وسيُتجاهل`);
        } else if (typeof v !== "string") {
          errors.push(`ترويسة دليل القاعات (map.event.${k}): يجب أن تكون نصاً`);
        } else if (v.trim().length > MAX_MAP_TEXT) {
          errors.push(`ترويسة دليل القاعات (map.event.${k}): النص أطول من ${MAX_MAP_TEXT} حرفاً`);
        } else {
          mapEvent[field] = v.trim();
        }
      }
      if (!Object.keys(mapEvent).length) mapEvent = null;
    }
  }

  if (errors.length) return { ok: false, errors };
  if (
    !sessions.length &&
    !schedule &&
    !Object.keys(content).length &&
    !hideExistingSessions &&
    !mapEvent &&
    !mapHalls
  ) {
    return { ok: false, errors: ["الملف لا يحتوي على شيء للاستيراد (لا محتوى ولا جلسات ولا برنامج)"] };
  }
  return {
    ok: true,
    data: { name, hideExistingSessions, content, sessions, schedule, mapEvent, mapHalls },
    rejected,
    warnings,
  };
}

/** One PUT /api/sessions/<id> body. Papers fill slots 1..n; nothing is deleted. */
export interface SessionRequest {
  id: number;
  body: {
    session: { time: string; venue: string; chair: string; secretary: string; mapHall?: string };
    papers: { slot: number; title: string; researcher: string }[];
  };
}

export interface ImportPlan {
  /** The new sessions' ids, in the file's order. */
  newIds: number[];
  /** Existing sessions that will be hidden. */
  hiddenIds: number[];
  /** Everything for PUT /api/site-content, in one request. */
  entries: Record<string, string>;
  sessionRequests: SessionRequest[];
  programItems: number;
}

/**
 * What the import writes, for a site that has `currentCount` sessions now.
 * Throws (Arabic message) when the new sessions would pass the highest id.
 */
export function buildImportPlan(data: EventImport, currentCount: number): ImportPlan {
  const count = Math.max(0, Math.floor(currentCount) || 0);
  if (count + data.sessions.length > MAX_TRACK_ID) {
    throw new Error(
      `عدد الجلسات بعد الاستيراد (${count + data.sessions.length}) يتجاوز الحد الأعلى ${MAX_TRACK_ID}`,
    );
  }
  const newIds = data.sessions.map((_, i) => count + i + 1);
  const hiddenIds = data.hideExistingSessions ? Array.from({ length: count }, (_, i) => i + 1) : [];
  const entries: Record<string, string> = {};

  for (const id of hiddenIds) entries[`track.${id}.hidden`] = "1";

  if (data.sessions.length) entries["tracks.count"] = String(count + data.sessions.length);
  data.sessions.forEach((s, i) => {
    const id = newIds[i];
    entries[`track.${id}.title`] = s.title;
    entries[`track.${id}.subtitle`] = s.subtitle;
    entries[`track.${id}.axes`] = s.axes;
    if (s.number !== undefined) entries[`track.${id}.number`] = s.number;
    entries[`track.${id}.hidden`] = "";
  });

  let programItems = 0;
  if (data.schedule) {
    entries["schedule.days"] = String(data.schedule.length);
    data.schedule.forEach((day, d) => {
      const p = `schedule.day${d + 1}`;
      entries[`${p}.label`] = day.label;
      entries[`${p}.date`] = day.date;
      entries[`${p}.count`] = String(day.items.length);
      day.items.forEach((it, i) => {
        const q = `${p}.session.${i}`;
        entries[`${q}.time`] = it.time;
        entries[`${q}.title`] = it.title;
        entries[`${q}.speaker`] = it.speaker;
        entries[`${q}.type`] = it.type;
        entries[`${q}.trackId`] = it.session ? String(newIds[it.session - 1]) : "";
      });
      programItems += day.items.length;
    });
  }

  // The event's own texts (title, dates, settings…); they never overlap the keys above.
  Object.assign(entries, data.content);

  const sessionRequests: SessionRequest[] = data.sessions.map((s, i) => ({
    id: newIds[i],
    body: {
      session: {
        time: s.time,
        venue: s.venue,
        chair: s.chair,
        secretary: s.secretary,
        // The sessions API checks the hall and sets the venue to its name.
        ...(s.mapHall !== undefined ? { mapHall: s.mapHall } : {}),
      },
      papers: s.papers.map((p, j) => ({ slot: j + 1, title: p.title, researcher: p.researcher })),
    },
  }));

  return { newIds, hiddenIds, entries, sessionRequests, programItems };
}

/**
 * The number a new session's chip will show: the file's `number`, else the
 * site's default for that id (trackNumber in tracks.ts). "" = no chip.
 */
export function previewNumber(s: ImportSession, id: number): string {
  return trackNumber((key, fallback) => (key === `track.${id}.number` ? (s.number ?? fallback) : fallback), id);
}

/** A hall of the map, as GET /api/map-config lists it. */
export interface ImportHall {
  id: string;
  ar: string;
}

/**
 * Problems with the halls the file names (sessions' `mapHall`, `map.halls`)
 * against the map's halls (empty = all found).
 */
export function hallErrors(data: EventImport, halls: ImportHall[]): string[] {
  const ids = new Set(halls.map((h) => h.id));
  const known = halls.map((h) => h.id).join("، ") || "لا شيء";
  return [
    ...data.sessions.flatMap((s, i) =>
      s.mapHall !== undefined && !ids.has(s.mapHall)
        ? [`الجلسة ${i + 1}: القاعة «${s.mapHall}» غير موجودة في الخريطة (الموجودة: ${known})`]
        : [],
    ),
    ...Object.keys(data.mapHalls ?? {})
      .filter((id) => !ids.has(id))
      .map((id) => `إعادة تسمية القاعة: «${id}» غير موجودة في الخريطة (الموجودة: ${known})`),
  ];
}

/** A hall's Arabic name after the import (renamed in `map.halls`, else the current one). */
export function hallName(data: EventImport, halls: ImportHall[], id: string): string {
  return data.mapHalls?.[id]?.ar ?? halls.find((h) => h.id === id)?.ar ?? id;
}

/**
 * The map configuration to save: the saved one with the file's header fields
 * merged into its `event` and its halls renamed. Never carries `assignments`
 * (sessions' halls are set per session).
 */
export function applyMapChanges(
  config: Record<string, unknown>,
  ev: MapEvent | null,
  halls: Record<string, HallRename> | null,
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...config };
  delete next.assignments;
  if (ev) next.event = { ...(isObject(config.event) ? config.event : {}), ...ev };
  if (halls && Array.isArray(config.items)) {
    next.items = config.items.map((item: unknown) => {
      if (!isObject(item) || item.kind !== "hall" || typeof item.id !== "string") return item;
      const rename = halls[item.id];
      return rename ? { ...item, ...rename } : item;
    });
  }
  return next;
}
