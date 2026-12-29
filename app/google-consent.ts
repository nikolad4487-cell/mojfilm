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

export function reopenConsent() {
  const fc = (window as GoogleWindow).googlefc;
  if (!fc?.showRevocationMessage) return false;
  fc.showRevocationMessage();
  return true;
}

// Lokalni odabir dopušta pokretanje CMP-a. Google prima stvarni TCF signal iz CMP-a.
export function startConsent(stillAllowed: () => boolean) {
  if (document.getElementById("mf-cmp")) return;
  const w = window as GoogleWindow;
  const fc = (w.googlefc ??= { callbackQueue: [] });
  fc.callbackQueue.push({
    CONSENT_API_READY: () => {
      w.__tcfapi?.("addEventListener", 2, (data, ok) => {
        if (data?.eventStatus === "cmpuishown") return;
        const permitted =
          ok &&
          data?.cmpStatus === "loaded" &&
          ["tcloaded", "useractioncomplete"].includes(data.eventStatus) &&
          data.gdprApplies === true &&
          !!data.tcString &&
          data.vendor?.consents?.[755] === true &&
          [1, 3, 4].every((n) => data.purpose?.consents?.[n] === true);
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
  script.async = true;
  script.src =
    "https://fundingchoicesmessages.google.com/i/pub-7801390256645241?ers=1";
  document.head.append(script);
}
