export const holidayNames = {
  christmas: "Božić i Nova godina",
  easter: "Uskrs",
};
export type Holiday = keyof typeof holidayNames;
export const holidays = Object.keys(holidayNames) as Holiday[];
export type Period = { enabled: boolean; from: string; to: string };
export type Schedule = Record<Holiday, Period>;
export const defaults: Schedule = {
  christmas: { enabled: true, from: "", to: "" },
  easter: { enabled: false, from: "", to: "" },
};
export const holidayKey = "holiday_banners";
export function todayHR(now = new Date()) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Zagreb",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
export function visible(id: Holiday, period: Period, day: string) {
  if (id === "christmas") {
    const monthDay = day.slice(5);
    return period.enabled && (monthDay >= "12-01" || monthDay === "01-01");
  }
  return (
    period.enabled &&
    (!period.from || day >= period.from) &&
    (!period.to || day <= period.to)
  );
}
function date(value: unknown): value is string {
  if (value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return false;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export function parseSchedule(input: unknown): Schedule | null {
  if (!input || typeof input !== "object") return null;
  const result = {} as Schedule;
  for (const id of holidays) {
    const p = (input as Partial<Schedule>)[id];
    if (
      !p ||
      typeof p.enabled !== "boolean" ||
      !date(p.from) ||
      !date(p.to) ||
      (p.from && p.to && p.from > p.to)
    )
      return null;
    result[id] = { enabled: p.enabled, from: p.from, to: p.to };
  }
  return result;
}
