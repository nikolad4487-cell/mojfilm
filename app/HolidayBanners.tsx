import { holidaySettings } from "../lib/db";
import { todayHR, visible, holidays } from "../lib/holidays";
import { HolidayBanner } from "./HolidayBanner";
export default async function HolidayBanners() {
  const schedule = await holidaySettings();
  if (!schedule) return null;
  const day = todayHR();
  return holidays.map((id) =>
    visible(schedule[id], day) ? <HolidayBanner key={id} id={id} /> : null,
  );
}
