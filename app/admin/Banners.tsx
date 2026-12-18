import { useState } from "react";
import {
  holidays,
  holidayNames,
  visible,
  todayHR,
  parseSchedule,
  type Schedule,
} from "../../lib/holidays";
import { HolidayBanner } from "../HolidayBanner";

export default function Banners({
  initial,
  onSave,
}: {
  initial: Schedule;
  onSave: (value: Schedule) => void;
}) {
  const [schedule, setSchedule] = useState(initial);
  const [busy, wait] = useState(false);
  const [status, say] = useState("");
  const day = todayHR();
  return (
    <details className="my-5">
      <summary>Blagdanski banneri</summary>
      <p className="my-3">
        Raspored vrijedi po hrvatskom vremenu. Uskrsne datume postavi ručno za
        svaku godinu. Završni dan uključen je u cijelosti.
      </p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!parseSchedule(schedule))
            return say("Završetak ne smije biti prije početka.");
          wait(true);
          try {
            const res = await fetch("/api/import/?action=banners", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(schedule),
            });
            const data = await res.json();
            if (!res.ok) return say(data.error || "Spremanje nije uspjelo.");
            onSave(schedule);
            say("Postavke su spremljene. Osvježi javnu stranicu za provjeru.");
          } catch {
            say("Spremanje nije potvrđeno. Provjeri vezu.");
          } finally {
            wait(false);
          }
        }}
      >
        {holidays.map((id) => {
          const period = schedule[id];
          function change(patch: Partial<typeof period>) {
            setSchedule({ ...schedule, [id]: { ...period, ...patch } });
            say("");
          }
          return (
            <fieldset
              key={id}
              disabled={busy}
              className="mb-5 min-w-0 border border-zinc-700 rounded-xl p-3"
            >
              <legend className="font-bold px-2">{holidayNames[id]}</legend>
              <HolidayBanner id={id} />
              <div className="mt-3 flex flex-wrap gap-3 items-center">
                <label>
                  <input
                    type="checkbox"
                    checked={period.enabled}
                    onChange={(e) => change({ enabled: e.target.checked })}
                  />{" "}
                  Uključi banner
                </label>
                {id === "christmas" ? (
                  <span>
                    Svake godine od 1. prosinca u 00:00:00 do 1. siječnja u
                    23:59:59.
                  </span>
                ) : (
                  <>
                    <label>
                      Od datuma (00:00:00){" "}
                      <input
                        type="date"
                        value={period.from}
                        onChange={(e) => change({ from: e.target.value })}
                      />
                    </label>
                    <label>
                      Do datuma (23:59:59){" "}
                      <input
                        type="date"
                        min={period.from || undefined}
                        value={period.to}
                        onChange={(e) => change({ to: e.target.value })}
                      />
                    </label>
                  </>
                )}
              </div>
              <small>
                {visible(id, period, day)
                  ? "Vidljiv danas"
                  : !period.enabled
                    ? "Isključen"
                    : id === "christmas" || period.from > day
                      ? "Zakazan"
                      : "Razdoblje je završilo"}
              </small>
            </fieldset>
          );
        })}
        <button className="primary" disabled={busy}>
          {busy ? "Spremam…" : "Spremi bannere"}
        </button>
        <p role="status">{status}</p>
      </form>
    </details>
  );
}
