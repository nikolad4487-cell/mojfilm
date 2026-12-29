"use client";
import { startConsent, reopenConsent } from "./google-consent";
import { useEffect, useState } from "react";
/* eslint-disable @next/next/no-html-link-for-pages -- Pravne stranice otvaramo u novom dokumentu bez oglasa. */

const key = "mojfilm-oglasi-v1";
const lifetime = 180 * 86400000;
function readChoice() {
  try {
    const { allowed, until } = JSON.parse(localStorage.getItem(key) || "{}");
    if (
      typeof allowed === "boolean" &&
      Number.isSafeInteger(until) &&
      until > Date.now()
    )
      return { allowed, until };
  } catch {
    /* Bez valjanog zapisa oglasi ostaju isključeni. */
  }
}

export default function PrivacyLinks({
  catalog = false,
}: {
  catalog?: boolean;
}) {
  const [allowed, setAllowed] = useState<boolean>();
  const [revision, refresh] = useState(0);
  const [notice, say] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    let timer: number;
    function sync() {
      clearTimeout(timer);
      const choice = readChoice();
      setAllowed(choice?.allowed);
      setOpen(catalog && !choice);
      if (choice)
        timer = window.setTimeout(
          sync,
          Math.min(86400000, choice.until - Date.now()),
        );
    }
    function changed(event: StorageEvent) {
      if (event.key === key || event.key === null) sync();
    }
    sync();
    window.addEventListener("storage", changed);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("storage", changed);
    };
  }, [catalog, revision]);
  useEffect(() => {
    if (!catalog) return;
    if (!allowed) {
      if (document.getElementById("mf-cmp") && !readChoice()?.allowed)
        location.reload();
      return;
    }
    startConsent(() => readChoice()?.allowed === true);
  }, [allowed, catalog]);
  function choose(value: boolean) {
    try {
      localStorage.setItem(
        key,
        JSON.stringify({ allowed: value, until: Date.now() + lifetime }),
      );
      refresh((n) => n + 1);
    } catch {
      if (!value)
        try {
          localStorage.removeItem(key);
        } catch {
          /* Pohrana nije dostupna. */
        }
    }
    setAllowed(value);
    setOpen(false);
  }
  return (
    <>
      <a href="/o-nama/">O nama</a>
      <a href="/preporuke/">Preporuke i recenzije</a>
      <a href="/kontakt/">Kontakt</a>
      <a href="/autorska-prava/">Prijava povrede autorskih prava</a>
      <a href="/politika-privatnosti/">Politika privatnosti</a>
      <a href="/uvjeti-koristenja/">Uvjeti korištenja</a>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        Postavke oglasa
      </button>
      {open && (
        <aside className="ad-choice" aria-label="Privola za oglase">
          <h2>Želiš li dopustiti oglase?</h2>
          <p>
            Uz tvoj pristanak Google AdSense može koristiti kolačiće, IP adresu
            i podatke o uređaju za prikaz, personalizaciju i mjerenje oglasa.
            MojFilm možeš koristiti i bez oglasa.
          </p>
          <p>
            Odabir pamti ovaj preglednik do 180 dana. Promijeni ga u podnožju
            pod „Postavke oglasa”.{" "}
            <a href="/politika-privatnosti/" onClick={() => setOpen(false)}>
              Politika privatnosti
            </a>
          </p>
          {allowed !== undefined && (
            <p>
              {allowed
                ? "Lokalna privola je uključena. Oglasi čekaju i potvrdu putem Googleova sustava."
                : "Oglasi su isključeni."}
            </p>
          )}
          {allowed && catalog && (
            <button
              type="button"
              className="w-full"
              onClick={() => {
                if (reopenConsent()) setOpen(false);
                else
                  say(
                    "Googleove postavke trenutačno nisu dostupne. Oglase možeš odbiti ovdje.",
                  );
              }}
            >
              Googleove postavke privole
            </button>
          )}
          {notice && allowed && <p role="status">{notice}</p>}
          <div>
            <button type="button" onClick={() => choose(false)}>
              Odbij oglase
            </button>
            <button type="button" onClick={() => choose(true)}>
              Prihvati oglase
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
