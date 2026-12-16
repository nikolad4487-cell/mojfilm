"use client";
import { Settings, X } from "lucide-react";
import { useRef, useSyncExternalStore } from "react";

const key = "mojfilm-prikaz";
const defaults = {
  size: "normal",
  descriptions: true,
  metadata: true,
  reduced: false,
};
type Preferences = typeof defaults;
function subscribe(update: () => void) {
  window.addEventListener("storage", update);
  return () => window.removeEventListener("storage", update);
}
function read() {
  try {
    return localStorage.getItem(key) || "";
  } catch {
    return "";
  }
}
export function usePreferences() {
  const raw = useSyncExternalStore(subscribe, read, () => "");
  try {
    const value = JSON.parse(raw);
    return { ...defaults, ...value } as Preferences;
  } catch {
    return defaults;
  }
}
export function PreferencesButton({ value }: { value: Preferences }) {
  const ref = useRef<HTMLDialogElement>(null);
  function save(next: Partial<Preferences>) {
    try {
      localStorage.setItem(key, JSON.stringify({ ...value, ...next }));
      window.dispatchEvent(new Event("storage"));
    } catch {
      alert("Preglednik ne dopušta spremanje postavki.");
    }
  }
  return (
    <>
      <button
        aria-label="Postavke gledatelja"
        title="Postavke gledatelja"
        onClick={() => ref.current?.showModal()}
      >
        <Settings size={22} />
      </button>
      <dialog
        ref={ref}
        className="social prefs"
        aria-label="Postavke gledatelja"
      >
        <button
          className="float-right"
          aria-label="Zatvori postavke"
          onClick={() => ref.current?.close()}
        >
          <X />
        </button>
        <h2>Postavke prikaza</h2>
        <fieldset className="my-5">
          <legend>Veličina kartica</legend>
          <div className="flex flex-wrap gap-2">
            {[
              ["small", "Male"],
              ["normal", "Srednje"],
              ["large", "Velike"],
            ].map(([size, label]) => (
              <button
                key={size}
                className="pill"
                aria-pressed={value.size === size}
                onClick={() => save({ size })}
              >
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        {(
          [
            ["descriptions", "Opis u rubrici Izdvajamo"],
            ["metadata", "Podaci ispod naslova"],
            ["reduced", "Smanjeno kretanje"],
          ] as const
        ).map(([field, label]) => (
          <label
            key={field}
            className="flex items-center justify-between py-2 border-t border-white/10"
          >
            {label}
            <input
              type="checkbox"
              className="accent-rose-600 size-5"
              checked={value[field]}
              onChange={(e) => save({ [field]: e.target.checked })}
            />
          </label>
        ))}
        <p className="text-sm text-zinc-400 my-4">
          Promjene se automatski spremaju u ovom pregledniku.
        </p>
        <button className="underline" onClick={() => save(defaults)}>
          Vrati zadane postavke
        </button>
      </dialog>
    </>
  );
}
