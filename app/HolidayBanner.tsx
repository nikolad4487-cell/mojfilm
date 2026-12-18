"use client";
import { useSyncExternalStore } from "react";
import { Egg, Snowflake } from "lucide-react";
import {
  holidays,
  todayHR,
  visible,
  type Schedule,
  type Holiday,
} from "../lib/holidays";
export function HolidayBanner({ id }: { id: Holiday }) {
  const Icon = id === "christmas" ? Snowflake : Egg;
  return (
    <div className={"holiday-banner " + id}>
      <Icon size={20} aria-hidden="true" />
      <p>
        {id === "christmas"
          ? "Sretan i blagoslovljen Božić i sretnu Novu godinu želi Vam"
          : "Sretan i blagoslovljen Uskrs želi Vam"}{" "}
        <span>MojFilm.hr!</span>
      </p>
      <Icon size={20} aria-hidden="true" />
    </div>
  );
}

// Zagrebačka ponoć pada na puni UTC sat i zimi i ljeti.
function watchDay(update: () => void) {
  let timer: number;
  function schedule() {
    timer = window.setTimeout(
      () => {
        update();
        schedule();
      },
      3600000 - (Date.now() % 3600000),
    );
  }
  schedule();
  document.addEventListener("visibilitychange", update);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", update);
  };
}
export function ScheduledBanners({
  schedule,
  initialDay,
}: {
  schedule: Schedule;
  initialDay: string;
}) {
  const day = useSyncExternalStore(watchDay, todayHR, () => initialDay);
  return holidays.map((id) =>
    visible(id, schedule[id], day) ? <HolidayBanner key={id} id={id} /> : null,
  );
}
