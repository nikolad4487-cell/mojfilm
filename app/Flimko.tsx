"use client";
import { useState, useRef, useEffect, useMemo } from "react";
import { Bot, Send, X, RotateCcw, Sparkles, ChevronRight } from "lucide-react";
import Link from "next/link";
import {
  localAnswer,
  publicCandidates,
  cleanMessage,
  type Answer,
  type PublicFlimko,
} from "../lib/flimko";
import type { Film } from "../lib/catalog";

type Message =
  { role: "user"; text: string } | ({ role: "assistant" } & Answer);
const examples = [
  "Preporuči mi neki crtić",
  "Koje serije mogu gledati?",
  "Kako mogu koristiti forum?",
];
export default function Flimko({
  config,
  films,
}: {
  config: PublicFlimko;
  films: Film[];
}) {
  const candidates = useMemo(() => publicCandidates(films), [films]);
  const [open, setOpen] = useState(false),
    [useAI, chooseAI] = useState(false),
    [input, setInput] = useState(""),
    [messages, setMessages] = useState<Message[]>([]),
    [busy, setBusy] = useState(false);
  const list = useRef<HTMLDivElement>(null),
    field = useRef<HTMLInputElement>(null),
    launcher = useRef<HTMLButtonElement>(null);
  const inFlight = useRef(false);
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);
  useEffect(() => {
    if (open && list.current)
      list.current.scrollTop = list.current.scrollHeight;
  }, [open, messages, busy]);
  function close() {
    setOpen(false);
    launcher.current?.focus();
  }
  async function send(text: string) {
    const message = cleanMessage(text);
    if (!message || inFlight.current) return;
    const history = messages
      .filter((m) => m.role === "user")
      .map((m) => m.text)
      .slice(-2);
    inFlight.current = true;
    setBusy(true);
    setInput("");
    setMessages(
      (old) =>
        [...old, { role: "user", text: message }].slice(-24) as Message[],
    );
    let response: Answer = localAnswer(candidates, message);
    if (useAI && config.aiAvailable) {
      try {
        const res = await fetch("/api/flimko/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message, history, consent: true }),
          signal: AbortSignal.timeout(18000),
        });
        const data = await res.json();
        if (
          res.ok &&
          typeof data.text === "string" &&
          Array.isArray(data.links)
        )
          response = data;
        else
          response = {
            ...response,
            notice:
              typeof data.error === "string"
                ? data.error
                : "AI odgovor trenutačno nije dostupan.",
          };
      } catch {
        response = {
          ...response,
          notice: "Gemini trenutačno nije dostupan. Koristim lokalnu pretragu.",
        };
      }
    }
    setMessages(
      (old) =>
        [...old, { role: "assistant", ...response }].slice(-24) as Message[],
    );
    inFlight.current = false;
    setBusy(false);
    if (open) field.current?.focus();
  }
  return (
    <div className="flimko-widget">
      {open && (
        <section
          className="flimko-panel"
          role="dialog"
          aria-modal="false"
          aria-labelledby="flimko-title"
          onKeyDown={(e) => {
            if (e.key === "Escape") close();
          }}
        >
          <div className="flimko-header">
            <div className="flimko-avatar">
              <Bot size={27} />
            </div>
            <div className="flimko-heading">
              <h2 id="flimko-title">Flimko</h2>
              <p>
                {useAI && config.aiAvailable
                  ? "Gemini AI pomoćnik"
                  : "Pomoćnik MojFilma"}
              </p>
            </div>
            <button
              type="button"
              className="flimko-icon"
              title="Novi razgovor"
              aria-label="Novi razgovor"
              disabled={busy}
              onClick={() => {
                setMessages([]);
                setInput("");
                field.current?.focus();
              }}
            >
              <RotateCcw size={19} />
            </button>
            <button
              type="button"
              className="flimko-icon"
              title="Zatvori Flimka"
              aria-label="Zatvori Flimka"
              onClick={close}
            >
              <X size={21} />
            </button>
          </div>
          {config.aiAvailable && (
            <div className="flimko-mode">
              <label>
                <input
                  type="checkbox"
                  checked={useAI}
                  disabled={busy}
                  onChange={(e) => chooseAI(e.target.checked)}
                />
                <Sparkles size={16} /> Koristi Gemini AI
              </label>
              <small>
                U tom načinu pitanje i do dvije prethodne poruke šalju se
                Googleu. Ne unosi osobne podatke.
              </small>
            </div>
          )}
          <div
            ref={list}
            className="flimko-messages"
            role="log"
            aria-live="polite"
          >
            <div className="flimko-message flimko-assistant">
              <p>{config.greeting}</p>
            </div>
            {!messages.length && (
              <div className="flimko-examples">
                {examples.map((text) => (
                  <button type="button" key={text} onClick={() => send(text)}>
                    {text}
                    <ChevronRight size={15} />
                  </button>
                ))}
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  "flimko-message " +
                  (m.role === "user" ? "flimko-user" : "flimko-assistant")
                }
              >
                <p>{m.text}</p>
                {m.role === "assistant" && (
                  <>
                    {m.links.length > 0 && (
                      <div className="flimko-results">
                        {m.links.map((l) => (
                          <Link key={l.path} href={l.path} onClick={close}>
                            <span>
                              <b>{l.title}</b>
                              {l.detail && <small>{l.detail}</small>}
                            </span>
                            <ChevronRight size={16} />
                          </Link>
                        ))}
                      </div>
                    )}
                    {m.notice && (
                      <small className="flimko-notice">{m.notice}</small>
                    )}
                    {m.mode === "gemini" && (
                      <small className="flimko-notice">Gemini AI</small>
                    )}
                  </>
                )}
              </div>
            ))}
            {busy && (
              <div className="flimko-message flimko-assistant" role="status">
                Flimko traži odgovor…
              </div>
            )}
          </div>
          <form
            className="flimko-input"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <input
              ref={field}
              aria-label="Pitanje za Flimka"
              placeholder="Pitaj Flimka…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={600}
              disabled={busy}
            />
            <button
              className="flimko-send"
              type="submit"
              disabled={busy || !input.trim()}
              aria-label="Pošalji pitanje"
            >
              <Send size={20} />
            </button>
          </form>
          <small className="flimko-footer">
            Odgovori mogu biti nepotpuni. Provjeri detalje naslova.
          </small>
        </section>
      )}
      <button
        ref={launcher}
        type="button"
        className="flimko-launcher"
        aria-label={open ? "Zatvori Flimka" : "Otvori Flimka"}
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        {open ? <X size={25} /> : <Bot size={27} />}
        <span>{open ? "Zatvori" : "Flimko"}</span>
      </button>
    </div>
  );
}
