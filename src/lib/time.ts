/**
 * Store UTC, display WAT. Africa/Lagos is UTC+1 with no daylight saving, but formatting still goes
 * through Intl with the named zone so the code stays correct if that ever changes.
 */
export const CAMPUS_TZ = "Africa/Lagos";

const timeFmt = new Intl.DateTimeFormat("en-NG", { timeZone: CAMPUS_TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const dateFmt = new Intl.DateTimeFormat("en-NG", { timeZone: CAMPUS_TZ, weekday: "short", day: "numeric", month: "short" });
const dateTimeFmt = new Intl.DateTimeFormat("en-NG", {
  timeZone: CAMPUS_TZ,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const isoDateFmt = new Intl.DateTimeFormat("en-CA", { timeZone: CAMPUS_TZ, year: "numeric", month: "2-digit", day: "2-digit" });

const asDate = (d: Date | string) => (typeof d === "string" ? new Date(d) : d);

/** "12:15" in WAT. */
export const formatTimeWAT = (d: Date | string) => timeFmt.format(asDate(d));
/** "Thu, 10 Dec" in WAT. */
export const formatDateWAT = (d: Date | string) => dateFmt.format(asDate(d));
/** "10 Dec, 12:15" in WAT. */
export const formatDateTimeWAT = (d: Date | string) => dateTimeFmt.format(asDate(d));
/** "12:15–12:30 WAT". */
export const formatWindowWAT = (start: Date | string, end: Date | string) => `${formatTimeWAT(start)}–${formatTimeWAT(end)} WAT`;

/** Campus-local service date (YYYY-MM-DD) for an instant. */
export const localDateWAT = (d: Date | string = new Date()) => isoDateFmt.format(asDate(d));

/** Converts a WAT wall-clock time on a WAT date to a UTC instant. Lagos is fixed UTC+01:00. */
export function watToUtc(localDate: string, hhmm: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate) || !/^\d{2}:\d{2}$/.test(hhmm)) throw new RangeError("expected YYYY-MM-DD and HH:MM");
  return new Date(`${localDate}T${hhmm}:00+01:00`);
}

/** The current time for a server render. Server components render once per request, so this is the request's clock. */
export function requestTime(): number {
  return Date.now();
}
