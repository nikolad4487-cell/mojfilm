"use client";
import Link from "next/link";
import { useState, useSyncExternalStore, useRef } from "react";
import {
  Search,
  Play,
  Plus,
  Check,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Clapperboard,
  X,
  ArrowLeft,
} from "lucide-react";
import { sections, type Film } from "../lib/catalog";
function subscribe(f: () => void) {
  window.addEventListener("storage", f);
  return () => window.removeEventListener("storage", f);
}
function Art({ f }: { f: Film }) {
  return f.art < 0 ? (
    <img src={f.poster || "/placeholder.svg"} alt="" />
  ) : (
    <div
      className="sprite"
      style={{
        backgroundSize: f.art ? "600% auto" : "auto 200%",
        backgroundPosition: f.art ? (f.art - 1) * 20 + "% 82%" : "65% top",
      }}
    />
  );
}
function Row({ name, films }: { name: string; films: Film[] }) {
  const rail = useRef<HTMLDivElement>(null);
  function scroll(d: number) {
    rail.current?.scrollBy({
      left: d * window.innerWidth * 0.7,
      behavior: "smooth",
    });
  }
  return (
    <section>
      <div className="flex items-center justify-between">
        <h2>{name}</h2>
        <div className="flex gap-2">
          <button aria-label="Prethodno" onClick={() => scroll(-1)}>
            <ChevronLeft />
          </button>
          <button aria-label="Dalje" onClick={() => scroll(1)}>
            <ChevronRight />
          </button>
        </div>
      </div>
      <div ref={rail} className="rail">
        {films.map((f) => (
          <Link key={f.path} href={f.path}>
            <div className="poster">
              <Art f={f} />
              <small>{f.language.toUpperCase()}</small>
            </div>
            <b>{f.title}</b>
            <p>
              {f.year} · {sections[f.kind]} · {f.genre}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
function Player({ f, start }: { f: Film; start: boolean }) {
  const [index, set] = useState(0),
    [active, show] = useState(start);
  const ep = f.episodes[index];
  if (!ep) return <p>Nema dostupnog videa.</p>;
  const seasons = [...new Set(f.episodes.map((e) => e.season))];
  const showSeasons = seasons.length > 1;
  const select = (i: number) => {
    set(i);
    show(true);
  };
  return (
    <div className="player">
      <Link href={"/" + f.kind + "/"} className="flex gap-2">
        <ArrowLeft /> {sections[f.kind]}
      </Link>
      <h2>
        {f.title}
        {ep.number && showSeasons ? " – " + ep.season + ". sezona" : ""} (
        {[f.language, f.translation].filter(Boolean).join(" – ")})
      </h2>
      <p>{f.description}</p>
      {!active ? (
        <button className="primary" onClick={() => show(true)}>
          <Play /> Gledaj
        </button>
      ) : ep.url === "/proba.mp4" ? (
        <video
          key={index}
          controls
          autoPlay
          muted
          playsInline
          src={ep.url}
          onLoadedMetadata={(e) => {
            e.currentTarget.currentTime = Number(
              localStorage.getItem(f.path + index) || 0,
            );
          }}
          onTimeUpdate={(e) =>
            localStorage.setItem(
              f.path + index,
              String(e.currentTarget.currentTime),
            )
          }
        />
      ) : (
        <iframe
          title={ep.name}
          src={ep.url}
          allow="fullscreen; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      )}
      {ep.number > 0 && (
        <>
          <div className="flex gap-4 flex-wrap items-center">
            {showSeasons && (
              <select
                aria-label="Odaberi sezonu"
                value={ep.season}
                onChange={(e) =>
                  select(
                    f.episodes.findIndex(
                      (x) => x.season === Number(e.target.value),
                    ),
                  )
                }
              >
                {seasons.map((s) => (
                  <option key={s} value={s}>
                    {s}. sezona
                  </option>
                ))}
              </select>
            )}
            <button disabled={!index} onClick={() => select(index - 1)}>
              ← Prethodna
            </button>
            <button
              disabled={index === f.episodes.length - 1}
              onClick={() => select(index + 1)}
            >
              Sljedeća →
            </button>
          </div>
          {f.episodes.map(
            (e, i) =>
              e.season === ep.season && (
                <button
                  className={"episode " + (index === i ? "chosen" : "")}
                  key={i}
                  onClick={() => select(i)}
                >
                  <span>
                    {e.thumbnail ? (
                      <img src={e.thumbnail} alt="" />
                    ) : (
                      <Art f={f} />
                    )}
                  </span>
                  <span>
                    {e.number}. {e.name}
                    <br />
                    <small>
                      {e.description} {e.duration ? e.duration + " min · " : ""}
                      {f.language} {f.translation} · Dostupan
                    </small>
                  </span>
                </button>
              ),
          )}
        </>
      )}
    </div>
  );
}
export default function Catalog({
  films,
  page = "",
  detail,
}: {
  films: Film[];
  page?: string;
  detail?: Film;
}) {
  const [search, open] = useState(false),
    [q, query] = useState(""),
    [slide, set] = useState(0),
    [lang, filter] = useState("");
  const saved = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem("lista") || "[]",
    () => "[]",
  );
  const list: string[] = JSON.parse(saved);
  const home = !page && !detail && !search;
  const selection = films.filter(
    (f) =>
      (search
        ? f.title.toLowerCase().includes(q.toLowerCase())
        : page === "lista"
          ? list.includes(f.path)
          : !page || page === "najnovije" || f.kind === page) &&
      (!lang || [f.language, f.translation].includes(lang)),
  );
  const f = detail || films[slide],
    has = f && list.includes(f.path);
  function toggle() {
    localStorage.setItem(
      "lista",
      JSON.stringify(
        has ? list.filter((p) => p !== f.path) : [...list, f.path],
      ),
    );
    window.dispatchEvent(new Event("storage"));
  }
  const isDemo = f?.art >= 0;
  return (
    <>
      <header>
        <Link className="logo" href="/">
          <Clapperboard size={31} strokeWidth={2.6} />
          Moj<span>Film</span>
        </Link>
        <nav>
          {Object.entries(sections).map(([k, v]) => (
            <Link
              className={!detail && k === page ? "current" : ""}
              key={k}
              href={k ? "/" + k + "/" : "/"}
            >
              {v}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-6">
          <button
            aria-label="Traži"
            onClick={() => {
              open(!search);
              filter("");
            }}
          >
            {search ? <X /> : <Search />}
          </button>
          <Link aria-label="Moja lista" href="/lista/">
            <Bookmark />
          </Link>
        </div>
      </header>
      {home && f ? (
        <>
          <div
            className={isDemo ? "hero" : "hero featured"}
            style={
              f.art < 0
                ? {
                    backgroundImage:
                      'url("' +
                      (f.banner || f.poster || "/placeholder.svg") +
                      '")',
                  }
                : f.art
                  ? {
                      backgroundSize: "600% auto",
                      backgroundPosition: (f.art - 1) * 20 + "% 75%",
                    }
                  : {}
            }
          >
            {!isDemo && (
              <img
                className="featured-art"
                src={f.banner || f.poster || "/placeholder.svg"}
                alt=""
                fetchPriority="high"
              />
            )}
            <div className="copy">
              <strong>
                <i /> IZDVAJAMO
              </strong>
              <h1>{f.title}</h1>
              <div className="meta">
                <b>{f.year}</b>
                <span>{f.age}</span>
                {f.genre} <em>•</em> {f.language.toUpperCase()}
              </div>
              <p>{f.description}</p>
              <div className="flex gap-3">
                <Link className="primary" href={f.path + "?play=1"}>
                  <Play size={19} fill="white" />
                  Gledaj
                </Link>
                <button className="secondary" onClick={toggle}>
                  {has ? <Check /> : <Plus />}
                  {has ? "Na listi" : "Moja lista"}
                </button>
              </div>
            </div>
            <div className="dots">
              {films.slice(0, 5).map((item, i) => (
                <button
                  key={i}
                  aria-label={item.title}
                  className={slide === i ? "on" : ""}
                  onClick={() => set(i)}
                />
              ))}
            </div>
          </div>
          <Row name="Najnovije" films={[...films.slice(1), films[0]]} />
          <Row
            name="Nedavno dodane epizode"
            films={films.filter((x) => x.episodes.some((e) => e.number))}
          />
          <Row name="Preporučujemo" films={films.slice().reverse()} />
        </>
      ) : detail && !search ? (
        <main>
          <Player f={detail} start={true} />
          <button className="secondary" onClick={toggle}>
            {has ? "Ukloni s liste" : "Dodaj na listu"}
          </button>
        </main>
      ) : (
        <main>
          {search && (
            <input
              autoFocus
              value={q}
              placeholder="Pretraži naslove…"
              onChange={(e) => query(e.target.value)}
            />
          )}
          <select
            aria-label="Jezik i prijevod"
            value={lang}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">Svi jezici i prijevodi</option>
            {[...new Set(films.flatMap((x) => [x.language, x.translation]))]
              .filter(Boolean)
              .map((l) => (
                <option key={l}>{l}</option>
              ))}
          </select>
          <Row
            name={search ? "Rezultati pretraživanja" : sections[page]}
            films={selection}
          />
          {!selection.length && <p>Nema naslova za prikaz.</p>}
        </main>
      )}
      <footer>
        MojFilm {isDemo ? "· Demo katalog s probnom snimkom" : ""}{" "}
        <Link href="/admin/">Administracija</Link>
      </footer>
    </>
  );
}
