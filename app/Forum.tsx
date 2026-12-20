"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronRight,
  Film,
  HelpCircle,
  Lock,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Pin,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Tv,
  Users,
  Pencil,
} from "lucide-react";
import { Account, Discussion, api } from "./community";
import {
  categoryById,
  forumCategories,
  forumGroups,
  forumPageSize,
  forumPath,
  type ForumReply,
  type ForumStats,
  type ForumTopic,
} from "../lib/forum";

const icons = {
  megaphone: Megaphone,
  help: HelpCircle,
  plus: Plus,
  film: Film,
  tv: Tv,
  sparkles: Sparkles,
  star: Star,
  users: Users,
  messages: MessagesSquare,
};
const number = (n: number) => new Intl.NumberFormat("hr-HR").format(n);
function date(value: string) {
  return new Date(value).toLocaleString("hr-HR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Zagreb",
  });
}
const topicLink = (id: string) => "/forum/tema/" + id + "/";
const categoryLink = (id: string) => "/forum/" + id + "/";
type IndexData = { stats: ForumStats[]; recent: ForumTopic[]; admin: boolean };
type ListData = { rows: ForumTopic[]; total: number; admin: boolean };
type TopicData = {
  topic: ForumTopic;
  rows: ForumReply[];
  total: number;
  admin: boolean;
};
function useForum<T>(action: string, params: object) {
  const request = JSON.stringify(params);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const reload = () => setVersion((v) => v + 1);
    window.addEventListener("forum-author-updated", reload);
    return () => window.removeEventListener("forum-author-updated", reload);
  }, []);
  const key = action + request + version;
  const [result, setResult] = useState<{
    key: string;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    let current = true;
    api(action, JSON.parse(request))
      .then((data) => {
        if (current) setResult({ key, data });
      })
      .catch((error) => {
        if (current) setResult({ key, error: (error as Error).message });
      });
    return () => {
      current = false;
    };
  }, [action, request, key]);
  return {
    data: result?.key === key ? result.data : undefined,
    error: result?.key === key ? result.error : undefined,
    reload: () => setVersion((v) => v + 1),
  };
}

function Bread({ category, subject }: { category?: string; subject?: string }) {
  return (
    <div className="forum-breadcrumb">
      <Link href="/">MojFilm</Link>
      <ChevronRight size={14} />
      <Link href="/forum/">Forum</Link>
      {category && (
        <>
          <ChevronRight size={14} />
          <Link href={categoryLink(category)}>
            {categoryById(category)?.name || "Sve teme"}
          </Link>
        </>
      )}
      {subject && (
        <>
          <ChevronRight size={14} />
          <span>{subject}</span>
        </>
      )}
    </div>
  );
}

function Composer({ name, category }: { name?: string; category?: string }) {
  const router = useRouter();
  const [opened, open] = useState(false),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  if (!name)
    return (
      <div className="forum-login">
        <span>Prijavi se ili izradi račun za pokretanje rasprave.</span>
        <Account />
      </div>
    );
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    wait(true);
    say("");
    try {
      const result = await api(
        "forum-create",
        Object.fromEntries(new FormData(e.currentTarget)),
      );
      router.push(topicLink(result.id));
    } catch (e) {
      say((e as Error).message);
      wait(false);
    }
  }
  return (
    <div className="forum-compose">
      <button
        className="primary"
        type="button"
        aria-expanded={opened}
        onClick={() => open(!opened)}
      >
        <Plus size={19} />
        {opened ? "Zatvori obrazac" : "Nova tema"}
      </button>
      {opened && (
        <form className="forum-form" onSubmit={submit}>
          <h2>Pokreni novu temu</h2>
          <label>
            Kategorija
            <select
              name="category"
              required
              defaultValue={categoryById(category)?.id || ""}
            >
              <option value="" disabled>
                Odaberi kategoriju
              </option>
              {forumGroups.map((group) => (
                <optgroup key={group.name} label={group.name}>
                  {group.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label>
            Naslov
            <input
              name="subject"
              required
              maxLength={150}
              placeholder="O čemu želiš razgovarati?"
            />
          </label>
          <label>
            Tekst teme
            <textarea
              name="body"
              required
              maxLength={3000}
              rows={6}
              placeholder="Napiši svoju poruku…"
            />
          </label>
          <div className="forum-form-actions">
            <button className="primary" disabled={busy}>
              {busy ? "Objavljujem…" : "Objavi temu"}
            </button>
            <button type="button" onClick={() => open(false)}>
              Odustani
            </button>
          </div>
          {error && <p role="alert">{error}</p>}
          <small>
            Objavljuješ javno kao <b>{name}</b>. Objavljuj samo sadržaj i
            poveznice koje imaš pravo dijeliti.
          </small>
        </form>
      )}
    </div>
  );
}
function Loading({ error }: { error?: string }) {
  return (
    <p className="forum-state" role="status">
      {error || "Učitavam forum…"}
    </p>
  );
}
function ForumIndex({ name }: { name?: string }) {
  const { data, error } = useForum<IndexData>("forum-index", {});
  const stats = new Map((data?.stats || []).map((s) => [s.category, s]));
  const total = (data?.stats || []).reduce(
    (acc, s) => ({
      topics: acc.topics + Number(s.topics),
      replies: acc.replies + Number(s.replies),
    }),
    { topics: 0, replies: 0 },
  );
  return (
    <>
      <Bread />
      <div className="forum-intro">
        <div>
          <h1>MojFilm forum</h1>
          <p>
            Razgovaraj o najdražim naslovima, predlaži sadržaj i upoznaj
            zajednicu.
          </p>
        </div>
        <Link className="secondary" href="/forum/sve/">
          <Search size={18} />
          Pretraži teme
        </Link>
      </div>
      <Composer name={name} />
      {error && <Loading error={error} />}
      <div className="forum-columns">
        <div className="forum-groups">
          {forumGroups.map((group) => (
            <section className="forum-panel" key={group.name}>
              <div className="forum-panel-heading">
                <h2>{group.name}</h2>
                <span>Teme / odgovori</span>
                <span>Posljednja aktivnost</span>
              </div>
              {group.categories.map((c) => {
                const Icon = icons[c.icon],
                  s = stats.get(c.id);
                return (
                  <div className="forum-category-row" key={c.id}>
                    <Link
                      className="forum-category-label"
                      href={categoryLink(c.id)}
                    >
                      <div className="forum-category-icon">
                        <Icon size={22} />
                      </div>
                      <div>
                        <h3>{c.name}</h3>
                        <p>{c.description}</p>
                      </div>
                    </Link>
                    <div className="forum-category-count">
                      <b>{data ? number(Number(s?.topics || 0)) : "–"}</b> tema{" "}
                      <span>·</span>{" "}
                      <b>{data ? number(Number(s?.replies || 0)) : "–"}</b>{" "}
                      odgovora
                    </div>
                    <div className="forum-last">
                      {s?.last_id ? (
                        <>
                          <Link href={topicLink(s.last_id)}>
                            {s.last_subject}
                          </Link>
                          <small>
                            {s.last_author} · {date(s.last_activity!)}
                          </small>
                        </>
                      ) : (
                        <small>{data ? "Još nema tema" : "–"}</small>
                      )}
                    </div>
                  </div>
                );
              })}
            </section>
          ))}
        </div>
        <aside className="forum-sidebar">
          <section className="forum-panel forum-side">
            <h2>
              <MessageCircle size={19} /> Najnovija aktivnost
            </h2>
            {data?.recent.map((t) => (
              <Link className="forum-recent" href={topicLink(t.id)} key={t.id}>
                <b>{t.subject}</b>
                <small>
                  {categoryById(t.category)?.name} · {t.last_author}
                </small>
                <small>{date(t.last_activity)}</small>
              </Link>
            ))}
            {data && !data.recent.length && <p>Nema rasprava. Budi prvi!</p>}
            {!data && !error && <p>Učitavam…</p>}
            <Link className="forum-more" href="/forum/sve/">
              Sve teme <ChevronRight size={16} />
            </Link>
          </section>
          <section className="forum-panel forum-side">
            <h2>Statistika foruma</h2>
            <div className="forum-totals">
              <div>
                <b>{data ? number(total.topics) : "–"}</b>
                <span>Teme</span>
              </div>
              <div>
                <b>{data ? number(total.replies) : "–"}</b>
                <span>Odgovori</span>
              </div>
            </div>
          </section>
          <section className="forum-panel forum-side">
            <h2>Pravila zajednice</h2>
            <p>
              Poštuj ostale članove. Ne objavljuj uvredljiv sadržaj, neželjene
              poruke ni neovlaštene kopije.
            </p>
            <p>Teme i odgovori objavljuju se bez odobrenja administratora.</p>
          </section>
        </aside>
      </div>
      {error?.includes("009_forum") && (
        <section className="forum-legacy">
          <h2>Postojeće teme</h2>
          <Discussion name={name} />
        </section>
      )}
    </>
  );
}

function Pages({
  offset,
  total,
  change,
}: {
  offset: number;
  total: number;
  change: (n: number) => void;
}) {
  const count = Math.max(1, Math.ceil(total / forumPageSize)),
    current = Math.floor(offset / forumPageSize) + 1;
  if (count === 1 && current === 1) return null;
  return (
    <div className="forum-pagination">
      <button
        disabled={offset === 0}
        onClick={() => change(Math.max(0, offset - forumPageSize))}
      >
        Prethodna
      </button>
      <span>
        Stranica {current} od {count}
      </span>
      <button
        disabled={offset + forumPageSize >= total}
        onClick={() => change(offset + forumPageSize)}
      >
        Sljedeća
      </button>
    </div>
  );
}
function ForumCategoryPage({
  name,
  category,
}: {
  name?: string;
  category: string;
}) {
  const [search, setSearch] = useState(""),
    [query, apply] = useState(""),
    [sort, setSort] = useState("activity"),
    [offset, setOffset] = useState(0);
  const c = categoryById(category);
  const { data, error } = useForum<ListData>("forum-list", {
    category: c?.id,
    search: query,
    sort,
    offset,
  });
  return (
    <>
      <Bread category={category} />
      <div className="forum-intro">
        <div>
          <h1>{c?.name || "Sve teme"}</h1>
          <p>
            {c?.description ||
              "Pregledaj i pretraži rasprave u svim kategorijama."}
          </p>
        </div>
        <Link className="secondary" href="/forum/">
          <ArrowLeft size={18} />
          Kategorije
        </Link>
      </div>
      <Composer name={name} category={category} />
      <div className="forum-toolbar">
        <form
          className="forum-search"
          onSubmit={(e) => {
            e.preventDefault();
            apply(search.trim());
            setOffset(0);
          }}
        >
          <label className="sr-only" htmlFor="forum-query">
            Pretraži teme
          </label>
          <input
            id="forum-query"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Pretraži naslove tema…"
            maxLength={100}
          />
          <button className="secondary" type="submit">
            <Search size={18} />
            Traži
          </button>
        </form>
        <label>
          Razvrstaj{" "}
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setOffset(0);
            }}
          >
            <option value="activity">Posljednja aktivnost</option>
            <option value="newest">Najnovije teme</option>
            <option value="replies">Najviše odgovora</option>
            <option value="views">Najviše pregleda</option>
          </select>
        </label>
      </div>
      <section className="forum-panel">
        <div className="forum-topic-heading">
          <h2>{query ? "Rezultati pretrage" : "Teme"}</h2>
          <span>Odgovori / pregledi</span>
          <span>Posljednja aktivnost</span>
        </div>
        {data?.rows.map((t) => (
          <article className="forum-topic-row" key={t.id}>
            <Link className="forum-topic-label" href={topicLink(t.id)}>
              <div className="forum-category-icon">
                <MessagesSquare size={20} />
              </div>
              <div>
                <h3>
                  {t.pinned && <Pin size={15} aria-label="Prikvačena" />}
                  {t.locked && <Lock size={15} aria-label="Zaključana" />}
                  {t.subject}
                </h3>
                <small>
                  {t.author} · {date(t.created_at)}
                  {!c && " · " + categoryById(t.category)?.name}
                </small>
                <p>{t.body}</p>
              </div>
            </Link>
            <div className="forum-category-count">
              <b>{number(t.reply_count)}</b> odgovora
              <br />
              <small>{number(t.views)} pregleda</small>
            </div>
            <div className="forum-last">
              <Link href={topicLink(t.id)}>{t.last_author}</Link>
              <small>{date(t.last_activity)}</small>
            </div>
          </article>
        ))}
        {!data && <Loading error={error} />}
        {data && !data.rows.length && (
          <p className="forum-state">
            {query
              ? "Nema rezultata za upisani pojam."
              : "Još nema tema u ovoj kategoriji."}
          </p>
        )}
      </section>
      {data && <Pages offset={offset} total={data.total} change={setOffset} />}
    </>
  );
}

function PostCard({
  post,
  isTopic = false,
  onChange,
  busy,
  admin,
}: {
  post: ForumReply | ForumTopic;
  isTopic?: boolean;
  onChange: () => void;
  busy: boolean;
  admin: boolean;
}) {
  const [editing, edit] = useState(false),
    [saving, wait] = useState(false),
    [error, say] = useState("");
  async function change(action: string, body: object) {
    wait(true);
    say("");
    try {
      await api(action, body);
      edit(false);
      onChange();
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <article className="forum-post">
      <aside className="forum-post-author">
        <div className="forum-avatar" aria-hidden="true">
          {Array.from(post.author)[0]?.toUpperCase() || "?"}
        </div>
        <b>{post.author}</b>
        <small>{date(post.created_at)}</small>
      </aside>
      <div className="forum-post-body">
        {editing ? (
          <form
            className="forum-form"
            onSubmit={(e) => {
              e.preventDefault();
              change("forum-edit", {
                id: post.id,
                isTopic,
                ...Object.fromEntries(new FormData(e.currentTarget)),
              });
            }}
          >
            {isTopic && (
              <label>
                Naslov
                <input
                  name="subject"
                  maxLength={150}
                  required
                  defaultValue={(post as ForumTopic).subject}
                />
              </label>
            )}
            <label>
              Tekst
              <textarea
                name="body"
                maxLength={3000}
                required
                rows={5}
                defaultValue={post.body}
              />
            </label>
            <div className="forum-form-actions">
              <button className="primary" disabled={saving}>
                Spremi izmjene
              </button>
              <button type="button" onClick={() => edit(false)}>
                Odustani
              </button>
            </div>
          </form>
        ) : (
          <p>{post.body}</p>
        )}
        {(post.canEdit || post.canDelete) && !editing && (
          <div className="forum-post-actions">
            {post.canEdit && (
              <button disabled={busy || saving} onClick={() => edit(true)}>
                <Pencil size={15} />
                Uredi
              </button>
            )}
            {post.canDelete && (
              <button
                disabled={busy || saving}
                onClick={() => {
                  if (
                    confirm(
                      isTopic
                        ? "Obrisati temu i sve njezine odgovore?"
                        : "Obrisati odgovor?",
                    )
                  )
                    change("remove", { id: post.id, isTopic });
                }}
              >
                <Trash2 size={15} />
                {admin ? "Obriši" : "Obriši svoju objavu"}
              </button>
            )}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </article>
  );
}

function ForumTopicPage({ name, id }: { name?: string; id: string }) {
  const [offset, setOffset] = useState(0),
    [busy, wait] = useState(false),
    [error, say] = useState("");
  const q = useForum<TopicData>("forum-topic", {
    topic: id,
    offset,
    track: offset === 0,
  });
  const t = q.data?.topic;
  async function submit(action: string, body: object) {
    wait(true);
    say("");
    try {
      await api(action, body);
      q.reload();
      return true;
    } catch (e) {
      say((e as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }
  if (!t)
    return (
      <>
        <Bread />
        <Loading error={q.error} />
        <Link className="secondary" href="/forum/">
          Povratak na forum
        </Link>
      </>
    );
  return (
    <>
      <Bread category={t.category} subject={t.subject} />
      <div className="forum-intro">
        <div>
          <h1>
            {t.pinned && <Pin size={25} />} {t.locked && <Lock size={25} />}{" "}
            {t.subject}
          </h1>
          <p>
            {t.author} · {number(t.reply_count)} odgovora · {number(t.views)}{" "}
            pregleda
          </p>
        </div>
        <Link className="secondary" href={categoryLink(t.category)}>
          <ArrowLeft size={18} />
          Natrag na teme
        </Link>
      </div>
      {q.data?.admin && (
        <div className="forum-moderation">
          <strong>Moderiranje teme</strong>
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              submit("forum-moderate", { topic: id, pinned: !t.pinned })
            }
          >
            <Pin size={16} />
            {t.pinned ? "Ukloni prikvačivanje" : "Prikvači"}
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() =>
              submit("forum-moderate", { topic: id, locked: !t.locked })
            }
          >
            <Lock size={16} />
            {t.locked ? "Otključaj" : "Zaključaj"}
          </button>
          <label>
            Premjesti{" "}
            <select
              value={t.category}
              disabled={busy}
              onChange={(e) =>
                submit("forum-moderate", {
                  topic: id,
                  category: e.target.value,
                })
              }
            >
              {forumCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <section className="forum-panel forum-thread">
        <PostCard
          post={t}
          isTopic
          onChange={q.reload}
          busy={busy}
          admin={!!q.data?.admin}
        />
      </section>
      <h2 className="forum-replies-title">
        Odgovori ({number(t.reply_count)})
      </h2>
      <section className="forum-panel forum-thread">
        {q.data?.rows.map((r) => (
          <PostCard
            key={r.id}
            post={r}
            onChange={q.reload}
            busy={busy}
            admin={!!q.data?.admin}
          />
        ))}
        {!q.data?.rows.length && (
          <p className="forum-state">Još nema odgovora.</p>
        )}
      </section>
      <Pages offset={offset} total={q.data?.total || 0} change={setOffset} />
      <div className="forum-panel forum-reply-form">
        <h2>Odgovori na temu</h2>
        {t.locked ? (
          <p>
            <Lock size={16} /> Tema je zaključana. Novi odgovori nisu dopušteni.
          </p>
        ) : name ? (
          <form
            className="forum-form"
            onSubmit={async (e) => {
              e.preventDefault();
              const form = e.currentTarget;
              if (
                await submit("forum-reply", {
                  topic: id,
                  body: new FormData(form).get("body"),
                })
              ) {
                form.reset();
                setOffset(
                  Math.floor(t.reply_count / forumPageSize) * forumPageSize,
                );
              }
            }}
          >
            <label className="sr-only" htmlFor="reply-body">
              Tvoj odgovor
            </label>
            <textarea
              id="reply-body"
              name="body"
              required
              maxLength={3000}
              rows={5}
              placeholder="Napiši odgovor…"
            />
            <small>
              Objavljuješ javno kao <b>{name}</b>.
            </small>
            <button className="primary" disabled={busy}>
              Objavi odgovor
            </button>
          </form>
        ) : (
          <div className="forum-login">
            <span>Prijavi se ili izradi račun za odgovor.</span>
            <Account />
          </div>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  );
}

export default function Forum({ page, name }: { page: string; name?: string }) {
  const route = forumPath(page);
  return (
    <main className="forum-main">
      {route?.kind === "category" ? (
        <ForumCategoryPage
          key={route.category}
          category={route.category}
          name={name}
        />
      ) : route?.kind === "topic" ? (
        <ForumTopicPage key={route.id} id={route.id} name={name} />
      ) : (
        <ForumIndex name={name} />
      )}
    </main>
  );
}
