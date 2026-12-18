import { holidaySettings } from "../lib/db";
import { todayHR } from "../lib/holidays";
import { ScheduledBanners } from "./HolidayBanner";
export default async function HolidayBanners() {
  const schedule = await holidaySettings();
  if (!schedule) return null;
  return <ScheduledBanners schedule={schedule} initialDay={todayHR()} />;
}
