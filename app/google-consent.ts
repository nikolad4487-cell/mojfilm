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
    callbackQueue: Array<{ CONSENT_API_READY: () => void }>;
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
  fc.callbackQueue.push({
    CONSENT_API_READY: () => {
      w.__tcfapi?.("addEventListener", 2, (data, ok) => {
        if (ok && data?.eventStatus === "cmpuishown") return report("shown");
        if (ok && data?.cmpStatus === "loading") return;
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
        else if (!ok || data?.cmpStatus !== "loaded") report("unavailable");
        else if (data.gdprApplies === false) report("outside");
        else if (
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
    },
  });
  const script = document.createElement("script");
  script.id = "mf-cmp";
  script.onerror = () => report("blocked");
  script.async = true;
  script.src =
    "https://fundingchoicesmessages.google.com/i/pub-7801390256645241?ers=1";
  document.head.append(script);
}
