"use client";
import { useState, useEffect, useRef } from "react";
import {
  UserRound,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  Trash2,
  X,
} from "lucide-react";
export async function api(action: string, body: object = {}) {
  const response = await fetch("/api/community/", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...body }),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Pokušaj ponovno.");
  return data;
}
type Profile = {
  firstName: string;
  lastName: string;
  displayName: string;
  email: string;
  marketing: boolean;
};
export function Account({
  name,
  onNameChange,
}: {
  name?: string;
  onNameChange?: (name: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [register, set] = useState(false),
    [error, say] = useState(""),
    [busy, wait] = useState(false),
    [profile, setProfile] = useState<Profile>();
  async function loadProfile() {
    wait(true);
    say("");
    setProfile(undefined);
    try {
      setProfile(await api("account"));
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function repairAuthors() {
    wait(true);
    say("");
    try {
      const result = await api("account-repair-forum-author");
      say(
        result.topics + result.replies > 0
          ? `Ispravljeno: teme (${result.topics}), odgovori (${result.replies}). Ime autora: ${result.displayName}.`
          : "Nema tvojih starih forumskih objava s potpisom „Gledatelj”.",
      );
      window.dispatchEvent(new Event("forum-author-updated"));
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  async function logout() {
    wait(true);
    say("");
    try {
      await api("logout");
      location.reload();
    } catch (e) {
      say((e as Error).message);
      wait(false);
    }
  }
  return (
    <>
      <button
        className="account"
        aria-label={name ? "Moj račun" : "Prijava"}
        title={name || "Prijava"}
        onClick={() => {
          say("");
          dialog.current?.showModal();
          if (name) void loadProfile();
        }}
      >
        <UserRound size={22} />
        <span>{name || "Prijava"}</span>
      </button>
      <dialog
        ref={dialog}
        className="social account-dialog"
        onClose={() => {
          if (name) setProfile(undefined);
        }}
      >
        <button
          className="float-right"
          aria-label="Zatvori"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2>
          {name ? "Postavke računa" : register ? "Registracija" : "Prijava"}
        </h2>
        {name ? (
          <>
            <p>
              Prikazano ime: <b>{profile?.displayName || name}</b>
            </p>
            {profile ? (
              <form
                className="account-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  wait(true);
                  say("");
                  try {
                    const fields = new FormData(e.currentTarget);
                    const result = await api("account-update", {
                      firstName: fields.get("firstName"),
                      lastName: fields.get("lastName"),
                      marketing: fields.has("marketing"),
                    });
                    setProfile(result);
                    onNameChange?.(result.displayName);
                    say("Postavke su spremljene.");
                  } catch (err) {
                    say((err as Error).message);
                  } finally {
                    wait(false);
                  }
                }}
              >
                <label>
                  Ime
                  <input
                    name="firstName"
                    defaultValue={profile.firstName}
                    autoComplete="given-name"
                    maxLength={80}
                  />
                </label>
                <label>
                  Prezime
                  <input
                    name="lastName"
                    defaultValue={profile.lastName}
                    autoComplete="family-name"
                    maxLength={80}
                  />
                </label>
                <small>
                  Ime i prezime prikazuju se na računu, uz nove teme i
                  komentare. Ako ih ne uneseš, koristi se postojeće prikazano
                  ime ili nadimak.
                </small>
                <label>
                  E-pošta računa
                  <input value={profile.email} type="email" readOnly />
                </label>
                <small>
                  Na ovu adresu primit ćeš promotivne poruke ako ih uključiš.
                  E-pošta nije javna.
                </small>
                <label className="marketing-choice">
                  <input
                    type="checkbox"
                    name="marketing"
                    defaultChecked={profile.marketing}
                  />
                  <span>
                    Želim primati promotivne e-poruke i novosti MojFilma.
                  </span>
                </label>
                <small>
                  Privolu možeš povući u bilo kojem trenutku poništavanjem
                  kvačice i spremanjem.
                </small>
                <button disabled={busy} className="primary">
                  Spremi postavke
                </button>
              </form>
            ) : busy ? (
              <p>Učitavanje postavki…</p>
            ) : (
              <button onClick={loadProfile}>Ponovno učitaj postavke</button>
            )}
            {profile && profile.displayName !== "Gledatelj" && (
              <div className="account-repair">
                <small>
                  Stari potpis „Gledatelj” na svojim forumskim temama i
                  odgovorima možeš zamijeniti spremljenim imenom{" "}
                  <b>{profile.displayName}</b>.
                </small>
                <button
                  type="button"
                  className="account-logout"
                  disabled={busy}
                  onClick={repairAuthors}
                >
                  Ispravi ime na starim objavama
                </button>
              </div>
            )}
            <button
              type="button"
              className="account-logout"
              disabled={busy}
              onClick={logout}
            >
              Odjava
            </button>
          </>
        ) : (
          <>
            {register && (
              <p>
                Nakon registracije i eventualne potvrde e-pošte možeš odmah
                sudjelovati na forumu, bez odobrenja administratora.
              </p>
            )}
            <form
              className="account-form"
              key={register ? "register" : "login"}
              onSubmit={async (e) => {
                e.preventDefault();
                wait(true);
                say("");
                try {
                  const fields = new FormData(e.currentTarget);
                  const result = await api(register ? "register" : "login", {
                    ...Object.fromEntries(fields),
                    ...(register ? { marketing: fields.has("marketing") } : {}),
                  });
                  if (result.message) {
                    say(result.message);
                    set(false);
                  } else location.reload();
                } catch (err) {
                  say((err as Error).message);
                } finally {
                  wait(false);
                }
              }}
            >
              {register && (
                <>
                  <label>
                    Ime
                    <input
                      name="firstName"
                      autoComplete="given-name"
                      maxLength={80}
                    />
                  </label>
                  <label>
                    Prezime
                    <input
                      name="lastName"
                      autoComplete="family-name"
                      maxLength={80}
                    />
                  </label>
                  <label>
                    Nadimak (neobavezno uz ime i prezime)
                    <input
                      name="name"
                      placeholder="Javni nadimak"
                      minLength={2}
                      maxLength={30}
                    />
                  </label>
                  <small>
                    Ime i prezime prikazuju se javno uz nove objave. Ako ih ne
                    uneseš, odaberi nadimak.
                  </small>
                </>
              )}
              <label>
                E-pošta
                <input
                  type="email"
                  name="email"
                  required
                  autoComplete="email"
                  placeholder="E-pošta"
                />
              </label>
              <label>
                Lozinka
                <input
                  type="password"
                  name="password"
                  required
                  minLength={register ? 8 : 1}
                  autoComplete={register ? "new-password" : "current-password"}
                  placeholder={
                    register ? "Lozinka (barem 8 znakova)" : "Lozinka"
                  }
                />
              </label>
              {register && (
                <>
                  <label className="marketing-choice">
                    <input type="checkbox" name="marketing" />
                    <span>
                      Želim primati promotivne e-poruke i novosti MojFilma.
                    </span>
                  </label>
                  <small>
                    Neobavezno. Privolu možeš kasnije povući u postavkama
                    računa.
                  </small>
                </>
              )}
              <button disabled={busy} className="primary">
                {register ? "Registriraj se" : "Prijavi se"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  set(!register);
                  say("");
                }}
              >
                {register ? "Već imam račun" : "Stvori račun"}
              </button>
            </form>
          </>
        )}
        <p role="status">{error}</p>
      </dialog>
    </>
  );
}
type Post = {
  id: string;
  author: string;
  created_at: string;
  body: string;
  subject?: string;
  canDelete: boolean;
};
type Data = { rows: Post[]; more: boolean; mine: number; counts: number[] };
export function Discussion({ name, title }: { name?: string; title?: string }) {
  const [topic, open] = useState<Post>(),
    [offset, page] = useState(0),
    [version, reload] = useState(0),
    [data, set] = useState<Data>(),
    [error, say] = useState(""),
    [busy, wait] = useState(false);
  const forum = !title && !topic;
  const topicId = topic?.id;
  useEffect(() => {
    let current = true;
    api("read", { title, topic: topicId, offset })
      .then((r) => {
        if (current) set(r);
      })
      .catch((e) => {
        if (current) say(e.message);
      });
    return () => {
      current = false;
    };
  }, [title, topicId, offset, version]);
  function navigate(t?: Post, n = 0) {
    open(t);
    page(n);
    set(undefined);
    say("");
  }
  async function send(action: string, body: object) {
    wait(true);
    say("");
    try {
      await api(action, { title, topic: topicId, ...body });
      if (action === "post") page(0);
      reload((v) => v + 1);
      return true;
    } catch (err) {
      say((err as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }
  return (
    <div className="social discussion">
      {title && (
        <div className="flex flex-wrap gap-2">
          {[1, -1].map((vote, i) => (
            <button
              className="pill"
              key={vote}
              disabled={!name || busy}
              aria-pressed={data?.mine === vote}
              onClick={() =>
                send("vote", { vote: data?.mine === vote ? 0 : vote })
              }
            >
              {i ? <ThumbsDown size={18} /> : <ThumbsUp size={18} />}
              {i ? "Ne sviđa mi se" : "Sviđa mi se"} · {data?.counts[i] ?? 0}
            </button>
          ))}
        </div>
      )}
      {topic && <button onClick={() => navigate()}>← Sve teme</button>}
      <h2>{title ? "Komentari" : topic?.subject || "Forum"}</h2>
      {forum && <p>Koji crtić, film ili seriju želiš vidjeti na MojFilmu?</p>}
      {topic && (
        <article>
          <b>{topic.author}</b>
          <p>{topic.body}</p>
        </article>
      )}
      {name ? (
        <form
          key={topicId || title || "forum"}
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            if (await send("post", Object.fromEntries(new FormData(form))))
              form.reset();
          }}
        >
          {forum && (
            <input
              name="subject"
              required
              placeholder="Naslov nove teme"
              maxLength={150}
            />
          )}
          <textarea
            name="body"
            required
            maxLength={3000}
            placeholder={
              forum
                ? "Opiši svoj prijedlog…"
                : topic
                  ? "Napiši odgovor…"
                  : "Napiši komentar…"
            }
          />
          <small>
            Objavljuješ javno kao <b>{name}</b>.
          </small>
          <button className="primary" disabled={busy}>
            <MessageSquare size={18} />
            {forum ? "Otvori temu" : topic ? "Odgovori" : "Objavi komentar"}
          </button>
        </form>
      ) : (
        <div className="flex gap-3 items-center my-5">
          <Account /> za{" "}
          {title ? "ocjenjivanje i komentiranje" : "sudjelovanje u raspravi"}
        </div>
      )}
      <p role="status">{error}</p>
      {data?.rows.map((r) => (
        <article key={r.id}>
          {r.canDelete && (
            <button
              className="float-right"
              disabled={busy}
              aria-label="Obriši"
              onClick={() => {
                if (
                  confirm(
                    forum
                      ? "Obrisati temu i sve odgovore?"
                      : "Obrisati objavu?",
                  )
                )
                  send("remove", { id: r.id, isTopic: forum });
              }}
            >
              <Trash2 size={18} />
            </button>
          )}
          <small>
            {r.author} · {new Date(r.created_at).toLocaleDateString("hr-HR")}
          </small>
          {forum ? (
            <button
              className="block text-left font-bold text-xl my-2"
              onClick={() => navigate(r)}
            >
              {r.subject} →
            </button>
          ) : null}
          <p className={forum ? "line-clamp-2" : ""}>{r.body}</p>
        </article>
      ))}
      {data && !data.rows.length && (
        <p>
          {forum
            ? "Još nema tema."
            : topic
              ? "Još nema odgovora."
              : "Još nema komentara."}
        </p>
      )}
      {offset > 0 && (
        <button className="pill" onClick={() => navigate(topic, offset - 20)}>
          Novije
        </button>
      )}
      {data?.more && (
        <button className="pill" onClick={() => navigate(topic, offset + 20)}>
          Starije
        </button>
      )}
    </div>
  );
}
