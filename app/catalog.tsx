"use client";
import PrivacyLinks from "./AdSense";
import { PreferencesButton, usePreferences } from "./preferences";
import { Account, Discussion, api } from "./community";
import Forum from "./Forum";
import Flimko from "./Flimko";
import type { PublicFlimko } from "../lib/flimko";
import { forumPath } from "../lib/forum";
import Link from "next/link";
import {
  useEffect,
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  useRef,
} from "react";
import {
  Maximize,
  Minimize,
  Download,
  Search,
  Play,
  Plus,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Clapperboard,
  X,
  ArrowLeft,
} from "lucide-react";
import {
  sections,
  type Film,
  seasonLabels,
  catalogLabels,
} from "../lib/catalog";
import { emptySocialLinks, type SocialLinks } from "../lib/social-links";
import SocialIcons from "./SocialIcons";
function subscribe(f: () => void) {
  window.addEventListener("storage", f);
  return () => window.removeEventListener("storage", f);
}
function detectShape(img: HTMLImageElement | null) {
  if (!img?.naturalWidth) return;
  img.dataset.shape =
    img.naturalWidth === img.naturalHeight
      ? "square"
      : img.naturalWidth > img.naturalHeight
        ? "wide"
        : "tall";
}
function Artwork({
  sources,
  featured = false,
}: {
  sources: (string | undefined)[];
  featured?: boolean;
}) {
  const options = [
    ...new Set(
      sources
        .filter((s): s is string => !!s)
        .flatMap((src) => {
          const path = URL.parse(src)?.pathname.match(
            /\/storage\/v1\/object\/sign\/mojfilm-images\/([a-f0-9]{64}\/(?:poster|banner|\d+-\d+)\.webp)$/,
          )?.[1];
          return path
            ? [src, "/api/art/?path=" + encodeURIComponent(path)]
            : [src];
        })
        .concat("/placeholder.svg"),
    ),
  ];
  function retry(img: HTMLImageElement) {
    const index = options.indexOf(img.getAttribute("src") || "");
    if (index >= 0 && options[index + 1]) img.src = options[index + 1];
  }
  return (
    <img
      key={options[0]}
      src={options[0]}
      className={featured ? "featured-art" : undefined}
      fetchPriority={featured ? "high" : "auto"}
      alt=""
      ref={(img) => {
        if (img?.complete && !img.naturalWidth) retry(img);
        else detectShape(img);
      }}
      onLoad={(e) => detectShape(e.currentTarget)}
      onError={(e) => retry(e.currentTarget)}
    />
  );
}
function Art({ f }: { f: Film }) {
  return f.art < 0 ? (
    <Artwork sources={[f.poster, f.originalPoster, f.banner]} />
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
const Lists = createContext<{
  has: (f: Film) => boolean;
  toggle: (f: Film) => void;
  busy: boolean;
}>({ has: () => false, toggle: () => {}, busy: false });
function Row({ name, films }: { name: string; films: Film[] }) {
  const list = useContext(Lists);
  const rail = useRef<HTMLDivElement>(null);
  function scroll(d: number) {
    rail.current?.scrollBy({
      left: d * window.innerWidth * 0.7,
      behavior: "auto",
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
          <div className="card" key={f.path}>
            <Link href={f.path}>
              <div className="poster">
                <Art f={f} />
              </div>
              <b>{f.title}</b>
              <p>
                {[f.year, sections[f.kind], catalogLabels(f).languages, f.genre]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </Link>
            <button
              className="quick"
              aria-label={
                (list.has(f) ? "Ukloni s liste " : "Dodaj na listu ") + f.title
              }
              aria-pressed={list.has(f)}
              disabled={list.busy}
              onClick={() => list.toggle(f)}
            >
              {list.has(f) ? <Check /> : <Plus />}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
function Screen({ children }: { children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"inline" | "native" | "expanded">("inline");
  const large = mode !== "inline";
  useEffect(() => {
    function sync() {
      if (document.fullscreenElement === box.current) setMode("native");
      else if (!document.fullscreenElement) setMode("inline");
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && mode === "expanded") setMode("inline");
    }
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("keydown", escape);
    };
  }, [mode]);
  async function toggle() {
    const node = box.current;
    if (!node) return;
    if (large) {
      if (document.fullscreenElement === node) await document.exitFullscreen();
      else setMode("inline");
      return;
    }
    try {
      await node.requestFullscreen();
    } catch {
      // Preglednici bez podrške za cijeli zaslon prikazuju video preko prozora.
      setMode("expanded");
    }
  }
  return (
    <div ref={box} className="screen-box" data-mode={mode}>
      {children}
      <div className="screen-tools">
        <button type="button" onClick={toggle}>
          {large ? (
            <>
              <Minimize size={20} /> Smanji prikaz
            </>
          ) : (
            <>
              <Maximize size={20} /> Cijeli zaslon
            </>
          )}
        </button>
        {large && <small>Za širi prikaz okreni uređaj.</small>}
      </div>
    </div>
  );
}
function Synopsis({ text }: { text: string }) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const p = paragraph.current;
    if (!p) return;
    const measure = () => {
      const style = getComputedStyle(p);
      const limit =
        parseInt(style.getPropertyValue("--lines"), 10) *
        parseFloat(style.lineHeight);
      setOverflows(p.scrollHeight > limit + 1);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(p);
    window.addEventListener("resize", measure);
    measure();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [text]);
  return (
    <div className="synopsis">
      <p
        ref={paragraph}
        id="opis-naslova"
        className={expanded ? "expanded" : ""}
      >
        {text}
      </p>
      {overflows && (
        <button
          type="button"
          aria-expanded={expanded}
          aria-controls="opis-naslova"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Prikaži manje" : "Prikaži više"}{" "}
          <ChevronDown size={17} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
function Player({
  f,
  start,
  useDriveSession,
}: {
  f: Film;
  start: boolean;
  useDriveSession: boolean;
}) {
  const [standard, setStandard] = useState(useDriveSession);
  const supported = useSyncExternalStore(
    subscribe,
    () => "credentialless" in HTMLIFrameElement.prototype,
    () => false,
  );
  function switchDrive() {
    const next = !standard;
    setStandard(next);
    document.cookie =
      "mf-drive-mode=standard; Path=/; SameSite=Lax; Max-Age=" +
      (next ? 31536000 : 0) +
      (location.protocol === "https:" ? "; Secure" : "");
  }
  const [index, set] = useState(0),
    [active, show] = useState(start);
  const [attempt, retry] = useState(0);
  const ep = f.episodes[index];
  if (!ep) return <p>Nema dostupnog videa.</p>;
  const labels = seasonLabels(f, ep.season);
  const drive = ep.url.startsWith("https://drive.google.com/");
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
        {ep.number && showSeasons ? " – " + ep.season + ". sezona" : ""}
      </h2>
      <div className="mt-2 text-sm text-zinc-300">
        {[
          f.year,
          f.genre,
          ep.number ? ep.number + ". epizoda" : "",
          ep.duration ? "Trajanje: " + ep.duration + " min" : "",
          labels.language,
          labels.translation,
        ]
          .filter(Boolean)
          .join(" · ")}
      </div>
      {f.description?.trim() && <Synopsis text={f.description} />}
      {!active ? (
        <button className="primary" onClick={() => show(true)}>
          <Play /> Gledaj
        </button>
      ) : ep.url === "/proba.mp4" ? (
        <Screen>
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
        </Screen>
      ) : (
        <>
          {drive && supported && (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-zinc-300">
              <span>
                {standard
                  ? "Google disk koristi postavke prijave i kolačića preglednika."
                  : "Google traži prijavu ili kolačiće?"}
              </span>
              <button type="button" className="pill" onClick={switchDrive}>
                {standard
                  ? "Vrati prikaz bez Google prijave"
                  : "Pokušaj s Google računom"}
              </button>
              {standard && (
                <a
                  className="underline"
                  href={ep.url.replace(/\/preview$/, "/view")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Ako prijava ne radi, otvori video na Disku ↗
                </a>
              )}
            </div>
          )}
          <Screen>
            <iframe
              key={ep.url + ":" + attempt + ":" + standard}
              {...(drive && !standard ? { credentialless: true } : {})}
              referrerPolicy="strict-origin-when-cross-origin"
              title={ep.name || f.title}
              src={ep.url}
              allow="fullscreen; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </Screen>
          <div className="flex items-center flex-wrap gap-3 mb-3">
            <button className="pill" onClick={() => retry((n) => n + 1)}>
              Ponovno učitaj player
            </button>
            {drive ? (
              <a
                className="pill"
                href={ep.url.replace(/\/preview$/, "/view")}
                target="_blank"
                rel="noopener noreferrer"
              >
                Otvori na Google disku ↗
              </a>
            ) : (
              <a
                className="pill"
                href={
                  "https://www.youtube.com/watch?v=" + ep.url.split("/").pop()
                }
                target="_blank"
                rel="noopener noreferrer"
              >
                Otvori na YouTubeu ↗
              </a>
            )}
          </div>
        </>
      )}
      {ep.url === "/proba.mp4" ? (
        <a className="pill" href={ep.url} download>
          <Download size={18} />
          Preuzmi probni video
        </a>
      ) : ep.offline && ep.url.startsWith("https://drive.google.com/") ? (
        <a
          className="pill"
          target="_blank"
          rel="noreferrer"
          href={
            "https://drive.google.com/uc?export=download&id=" +
            ep.url.split("/")[5]
          }
        >
          <Download size={18} />
          Preuzmi za gledanje bez interneta
          {ep.number ? " · S" + ep.season + " E" + ep.number : ""}
        </a>
      ) : (
        <small>Preuzimanje nije dostupno za ovaj video.</small>
      )}
      {ep.number > 0 && (
        <>
          <div className="flex gap-4 flex-wrap items-center">
            {showSeasons && (
              <select
                className="max-w-full min-w-0"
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
                    {f.seasonSettings && Object.keys(f.seasonSettings).length
                      ? " · " +
                        [
                          seasonLabels(f, s).language,
                          seasonLabels(f, s).translation,
                        ]
                          .filter(Boolean)
                          .join(" · ")
                      : ""}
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
                      <Artwork
                        sources={[
                          e.thumbnail,
                          f.poster,
                          f.originalPoster,
                          f.banner,
                        ]}
                      />
                    ) : (
                      <Art f={f} />
                    )}
                  </span>
                  <span>
                    {e.number}. {e.name}
                    <br />
                    <small>
                      {e.description} {e.duration ? e.duration + " min · " : ""}
                      {labels.language} {labels.translation} · Dostupan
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
  social = emptySocialLinks,
  flimko,
  page = "",
  useDriveSession = false,
  detail,
}: {
  films: Film[];
  social?: SocialLinks;
  flimko?: PublicFlimko;
  page?: string;
  detail?: Film;
  useDriveSession?: boolean;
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
  const guest: string[] = JSON.parse(saved);
  const [account, setAccount] = useState<{ name: string; list: string[] }>(),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  useEffect(() => {
    let current = true;
    api("session")
      .then((r) => {
        if (current && r.name) setAccount(r);
      })
      .catch(() => {});
    return () => {
      current = false;
    };
  }, []);
  const hasFilm = (film: Film) =>
    account && film.id
      ? account.list.includes(film.id)
      : guest.includes(film.path);

  const home = !page && !detail && !search;
  const selection = films.filter(
    (f) =>
      (search
        ? f.title.toLowerCase().includes(q.toLowerCase())
        : page === "lista"
          ? hasFilm(f)
          : !page || page === "najnovije" || f.kind === page) &&
      (!lang || catalogLabels(f).filters.includes(lang)),
  );
  const f = detail || films[slide],
    has = f && hasFilm(f);
  async function toggle(film: Film) {
    const saved = hasFilm(film);
    if (account && film.id) {
      wait(true);
      say("");
      const id = film.id;
      try {
        await api("save", { title: id, saved: !saved });
        setAccount((previous) =>
          previous
            ? {
                ...previous,
                list: saved
                  ? previous.list.filter((x) => x !== id)
                  : [...previous.list, id],
              }
            : previous,
        );
      } catch (e) {
        say((e as Error).message);
      } finally {
        wait(false);
      }
      return;
    }
    localStorage.setItem(
      "lista",
      JSON.stringify(
        saved ? guest.filter((x) => x !== film.path) : [...guest, film.path],
      ),
    );
    window.dispatchEvent(new Event("storage"));
  }
  const preferences = usePreferences();
  const isDemo = f?.art >= 0;
  return (
    <Lists.Provider value={{ has: hasFilm, toggle, busy }}>
      <div
        className="viewer"
        data-size={preferences.size}
        data-reduced={preferences.reduced}
        data-meta={preferences.metadata}
      >
        <header>
          <Link className="logo" href="/">
            <Clapperboard size={31} strokeWidth={2.6} />
            Moj<span>Film</span>
          </Link>
          <nav>
            {Object.entries(sections).map(([k, v]) => (
              <Link
                className={
                  !detail && (k === page || (k === "forum" && forumPath(page)))
                    ? "current"
                    : ""
                }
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
            <PreferencesButton value={preferences} />
            <Account
              name={account?.name}
              onNameChange={(name) =>
                setAccount((previous) =>
                  previous ? { ...previous, name } : previous,
                )
              }
            />
          </div>
        </header>
        {error && (
          <p role="alert" className="fixed top-24 z-10 bg-red-900 p-3">
            {error}
          </p>
        )}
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
                <Artwork
                  featured
                  sources={[f.banner, f.poster, f.originalPoster]}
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
                  {f.genre} <em>•</em>{" "}
                  {catalogLabels(f).languages.toUpperCase()}
                </div>
                {preferences.descriptions && <p>{f.description}</p>}
                <div className="flex gap-3">
                  <Link className="primary" href={f.path + "?play=1"}>
                    <Play size={19} fill="white" />
                    Gledaj
                  </Link>
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => toggle(f)}
                  >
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
            <Player
              key={detail.path}
              f={detail}
              start={true}
              useDriveSession={useDriveSession}
            />
            <button
              className="secondary"
              disabled={busy}
              onClick={() => toggle(f)}
            >
              {has ? "Ukloni s liste" : "Dodaj na listu"}
            </button>
            {detail.id && (
              <Discussion
                key={detail.id}
                title={detail.id}
                name={account?.name}
              />
            )}
          </main>
        ) : forumPath(page) && !search ? (
          <Forum name={account?.name} page={page} />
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
              {[...new Set(films.flatMap((x) => catalogLabels(x).filters))]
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
          <span>
            MojFilm {isDemo ? "· Demo katalog s probnom snimkom" : ""}
          </span>
          <PrivacyLinks catalog />
          <SocialIcons links={social} />
          {/* Administracija se otvara u novom dokumentu bez javnih skripti. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="footer-admin" href="/admin/">
            Administracija
          </a>
        </footer>
        {flimko?.enabled && <Flimko config={flimko} films={films} />}
      </div>
    </Lists.Provider>
  );
}
