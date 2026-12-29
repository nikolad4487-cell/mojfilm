"use client";
import {
  canReopen,
  consentDiagnostic,
  startConsent,
  observeConsent,
  showGoogleChoices,
  type ConsentState,
} from "./google-consent";
import { useEffect, useState } from "react";
/* eslint-disable @next/next/no-html-link-for-pages -- Pravne stranice otvaramo u novom dokumentu bez oglasa. */

const messages: Record<ConsentState, string> = {
  saved:
    "Google je učitao prethodni odabir. Možeš ga pregledati ili promijeniti u Googleovim postavkama privole.",
  loading: "Čekamo odgovor Googleova sustava za privole…",
  blocked:
    "Googleova skripta nije se učitala. Oglasi su isključeni. Provjeri vezu ili blokator oglasa pa pokušaj ponovno.",
  unavailable:
    "Google nije potvrdio dostupnost poruke. Oglasi ostaju isključeni bez potvrde.",
  outside:
    "Google je javio da se europska privola ovdje ne primjenjuje. Oglasi su isključeni.",
  shown: "Googleova poruka je otvorena.",
  granted:
    "Google je potvrdio privolu za oglase. Ovdje možeš promijeniti svoj odabir.",
  declined:
    "Google nije dobio sve potrebne privole. Oglasi su isključeni. Ovdje možeš promijeniti odabir.",
};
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
  const [status, update] = useState<ConsentState>("loading");
  const [interacting, interact] = useState(false);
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
    const stop = observeConsent((value) => {
      try {
        if (sessionStorage.getItem("mf-retry-cmp")) {
          sessionStorage.removeItem("mf-retry-cmp");
          interact(true);
        }
      } catch {}
      update(value);
      if (["shown", "granted", "declined"].includes(value)) interact(false);
    });
    startConsent(() => readChoice()?.allowed === true);
    return stop;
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
    interact(value && catalog);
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
      <button
        type="button"
        aria-expanded={open || interacting}
        onClick={() => {
          setOpen(!(open || interacting));
          interact(false);
        }}
      >
        Postavke oglasa
      </button>
      {(open || interacting) && (
        <aside className="ad-choice" aria-label="Privola za oglase">
          <h2>
            {allowed && catalog
              ? "Googleova privola"
              : "Želiš li dopustiti oglase?"}
          </h2>
          {!(allowed && catalog) && (
            <>
              <p>
                Uz tvoj pristanak Google AdSense može koristiti kolačiće, IP
                adresu i podatke o uređaju za prikaz, personalizaciju i mjerenje
                oglasa. MojFilm možeš koristiti i bez oglasa.
              </p>
              <p>
                Odabir pamti ovaj preglednik do 180 dana. Promijeni ga u
                podnožju pod „Postavke oglasa”.{" "}
                <a href="/politika-privatnosti/" onClick={() => setOpen(false)}>
                  Politika privatnosti
                </a>
              </p>
            </>
          )}
          {allowed !== undefined && (
            <p role="status">
              {allowed
                ? catalog
                  ? messages[status]
                  : "Lokalna privola je uključena. Googleove postavke dostupne su u katalogu."
                : "Oglasi su isključeni."}
            </p>
          )}
          {allowed && catalog && status === "unavailable" && (
            <p>{consentDiagnostic()}</p>
          )}
          {allowed &&
            catalog &&
            status !== "outside" &&
            status !== "loading" && (
              <button
                type="button"
                className="w-full"
                onClick={() => {
                  if (
                    status === "blocked" ||
                    (status === "unavailable" && !canReopen())
                  ) {
                    try {
                      sessionStorage.setItem("mf-retry-cmp", "1");
                    } catch {}
                    location.reload();
                    return;
                  }
                  setOpen(false);
                  interact(true);
                  showGoogleChoices();
                }}
              >
                {status === "blocked" ||
                (status === "unavailable" && !canReopen())
                  ? "Ponovno učitaj stranicu"
                  : "Googleove postavke privole"}
              </button>
            )}
          <div>
            <button type="button" onClick={() => choose(false)}>
              Odbij oglase
            </button>
            {allowed ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  interact(false);
                }}
              >
                Zatvori
              </button>
            ) : (
              <button type="button" onClick={() => choose(true)}>
                Prihvati oglase
              </button>
            )}
          </div>
        </aside>
      )}
    </>
  );
}
