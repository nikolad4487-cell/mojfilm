type Consent = {
  cmpStatus: string;
  eventStatus: string;
  tcString?: string;
  gdprApplies?: boolean;
  purpose?: { consents?: Record<number, boolean> };
  vendor?: { consents?: Record<number, boolean> };
};
type GoogleWindow = Window & {
  googlefc?: {
    callbackQueue: Array<
      { CONSENT_API_READY: () => void } | { CONSENT_DATA_READY: () => void }
    >;
    showRevocationMessage?: () => void;
  };
  __tcfapi?: (
    command: string,
    version: number,
    callback: (data: Consent, success: boolean) => void,
  ) => void;
};

export function canReopen() {
  return (
    !reopenPending &&
    typeof (window as GoogleWindow).googlefc?.showRevocationMessage ===
      "function"
  );
}
function reopenConsent() {
  const fc = (window as GoogleWindow).googlefc;
  if (!fc?.showRevocationMessage) return false;
  try {
    fc.showRevocationMessage();
    return true;
  } catch {
    return false;
  }
}

export type ConsentState =
  | "saved"
  | "loading"
  | "shown"
  | "unavailable"
  | "outside"
  | "granted"
  | "declined"
  | "blocked";
let state: ConsentState = "loading";
let timeout: number;
let checkApi: (() => void) | undefined;
let subscribed = false;
let responseDetail = "";
let reopenPending = false;
function describeResponse(data: Consent | undefined, ok: boolean) {
  if (!ok)
    return "Googleovo sučelje nije prihvatilo zahtjev za praćenje privole.";
  if (data?.cmpStatus === "error")
    return "Googleov sustav za privole prijavio je pogrešku.";
  if (data?.cmpStatus === "loading" || data?.cmpStatus === "stub")
    return "Googleov sustav za privole još se učitava.";
  if (data?.cmpStatus !== "loaded")
    return "Google nije potvrdio da je sustav za privole spreman.";
  if (data.gdprApplies === undefined)
    return "Google još nije odredio primjenjuju li se europska pravila.";
  if (!data.tcString)
    return "Google nije poslao zapis o privoli. Oglasi ostaju isključeni.";
  if (data.eventStatus === "tcloaded") return "Prethodni odabir je učitan.";
  if (data.eventStatus === "useractioncomplete")
    return "Google je prethodno zabilježio odabir.";
  return "Google još nije potvrdio prikaz poruke.";
}
let loaded = false;
export function consentDiagnostic() {
  if (reopenPending)
    return (
      "Google nije potvrdio otvaranje postavki privole. " + responseDetail
    ).trim();
  if (responseDetail) return responseDetail;
  if (subscribed)
    return "Sučelje za privolu je dostupno, ali još nije vratilo odgovor.";
  if (loaded)
    return "Skripta je učitana, ali sučelje za europsku privolu nije dostupno.";
  return "Učitavanje Googleove skripte još nije završilo.";
}
const subscribers = new Set<(value: ConsentState) => void>();
function report(value: ConsentState) {
  clearTimeout(timeout);
  state = value;
  subscribers.forEach((fn) => fn(value));
}
function pending() {
  report("loading");
  timeout = window.setTimeout(() => report("unavailable"), 10000);
}
export function showGoogleChoices() {
  pending();
  reopenPending = true;
  checkApi?.();
  if (!reopenConsent()) report("unavailable");
}
export function observeConsent(fn: (value: ConsentState) => void) {
  subscribers.add(fn);
  fn(state);
  return () => {
    subscribers.delete(fn);
  };
}

// Lokalni odabir dopušta pokretanje CMP-a. Google prima stvarni TCF signal iz CMP-a.
export function startConsent(stillAllowed: () => boolean) {
  if (document.getElementById("mf-cmp")) return;
  pending();
  // Signal prisutnosti Googleove oznake za Privacy & messaging.
  if (!document.querySelector('iframe[name="googlefcPresent"]')) {
    const marker = document.createElement("iframe");
    marker.name = "googlefcPresent";
    marker.title = "Googleova privola";
    marker.hidden = true;
    document.body.append(marker);
  }
  const w = window as GoogleWindow;
  const fc = (w.googlefc ??= { callbackQueue: [] });
  // Googleova obavijest može prethoditi dostupnosti TCF sučelja.
  let retry: number;
  let generation = 0;
  let attached: GoogleWindow["__tcfapi"];
  let answered = false;
  let retries = 0;
  function retryLater() {
    clearTimeout(retry);
    if (retries < 10)
      retry = window.setTimeout(
        subscribe,
        Math.min(250 * 2 ** retries++, 1500),
      );
  }
  const subscribe = () => {
    if (subscribed && (answered || attached === w.__tcfapi)) return;
    if (typeof w.__tcfapi !== "function") return retryLater();
    subscribed = true;
    attached = w.__tcfapi;
    answered = false;
    const current = ++generation;
    try {
      w.__tcfapi("addEventListener", 2, (data, ok) => {
        if (current !== generation) return;
        answered = ok && data?.cmpStatus === "loaded";
        responseDetail = describeResponse(data, ok);
        // Neuspjela registracija ne daje aktivan TCF listener.
        if (!ok) {
          subscribed = false;
          retryLater();
        }
        if (
          ok &&
          (data?.eventStatus === "cmpuishown" ||
            data?.eventStatus === "useractioncomplete")
        )
          reopenPending = false;
        if (ok && data?.eventStatus === "cmpuishown") return report("shown");
        if (ok && (data?.cmpStatus === "loading" || data?.cmpStatus === "stub"))
          return;
        const permitted =
          ok &&
          data?.cmpStatus === "loaded" &&
          ["tcloaded", "useractioncomplete"].includes(data.eventStatus) &&
          data.gdprApplies === true &&
          !!data.tcString &&
          data.vendor?.consents?.[755] === true &&
          [1, 3, 4].every((n) => data.purpose?.consents?.[n] === true);
        if (
          ok &&
          data?.cmpStatus === "loaded" &&
          data.eventStatus === "tcloaded" &&
          data.gdprApplies === true &&
          data.tcString
        )
          report("saved");
        else if (permitted) report("granted");
        else if (!ok || data?.cmpStatus !== "loaded") {
          if (state !== "loading") report("unavailable");
        } else if (data.gdprApplies === false) report("outside");
        else if (
          data.gdprApplies === true &&
          data.tcString &&
          ["tcloaded", "useractioncomplete"].includes(data.eventStatus)
        )
          report("declined");
        const active = document.getElementById("mf-ads");
        if (!permitted || !stillAllowed()) {
          if (active) location.reload();
          return;
        }
        if (active) return;
        const script = document.createElement("script");
        script.id = "mf-ads";
        script.async = true;
        script.crossOrigin = "anonymous";
        script.src =
          "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7801390256645241";
        document.head.append(script);
      });
    } catch {
      subscribed = false;
      retryLater();
    }
  };
  checkApi = () => {
    clearTimeout(retry);
    retries = 0;
    subscribe();
  };
  fc.callbackQueue.push({ CONSENT_API_READY: checkApi });
  fc.callbackQueue.push({ CONSENT_DATA_READY: checkApi });
  const script = document.createElement("script");
  script.onload = () => {
    loaded = true;
    checkApi?.();
  };
  script.id = "mf-cmp";
  script.onerror = () => report("blocked");
  script.async = true;
  script.src =
    "https://fundingchoicesmessages.google.com/i/pub-7801390256645241?ers=1";
  document.head.append(script);
}
