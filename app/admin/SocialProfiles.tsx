import { useState } from "react";
import {
  profileUrl,
  parseSocialLinks,
  socialNames,
  socialNetworks,
  type SocialLinks,
} from "../../lib/social-links";

const placeholders: SocialLinks = {
  facebook: "https://www.facebook.com/mojprofil",
  instagram: "https://www.instagram.com/mojprofil/",
  tiktok: "https://www.tiktok.com/@mojprofil",
};

export default function SocialProfiles({
  initial,
  localKey,
  onSave,
}: {
  initial: SocialLinks;
  localKey?: string;
  onSave: (value: SocialLinks) => void;
}) {
  const [links, setLinks] = useState(initial);
  const [busy, wait] = useState(false);
  const [status, say] = useState("");
  return (
    <details className="my-5">
      <summary>Društvene mreže</summary>
      <p>
        Unesi poveznice svojih profila. Prazno polje skriva odgovarajuću ikonu
        na javnoj stranici.
      </p>
      <form
        className="social-settings"
        onSubmit={async (e) => {
          e.preventDefault();
          const invalid = socialNetworks.find(
            (n) => profileUrl(n, links[n]) === null,
          );
          if (invalid) {
            say(
              "Unesi valjanu HTTPS poveznicu za " + socialNames[invalid] + ".",
            );
            return;
          }
          wait(true);
          say("");
          try {
            const res = await fetch("/api/import/?action=social-links", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                ...(localKey ? { Authorization: "Bearer " + localKey } : {}),
              },
              body: JSON.stringify(links),
            });
            const data = await res.json();
            const saved = parseSocialLinks(data.social);
            if (!res.ok || !saved) {
              say(data.error || "Spremanje nije uspjelo.");
              return;
            }
            setLinks(saved);
            onSave(saved);
            say("Poveznice su spremljene. Osvježi javnu stranicu za provjeru.");
          } catch {
            say("Spremanje nije potvrđeno. Provjeri vezu.");
          } finally {
            wait(false);
          }
        }}
      >
        {socialNetworks.map((n) => (
          <label key={n} className="social-profile-field">
            {socialNames[n]}
            <input
              type="text"
              inputMode="url"
              name={n}
              autoComplete="url"
              maxLength={2048}
              placeholder={placeholders[n]}
              disabled={busy}
              value={links[n]}
              onChange={(e) => {
                setLinks((old) => ({ ...old, [n]: e.target.value }));
                say("");
              }}
            />
          </label>
        ))}
        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Spremam…" : "Spremi društvene mreže"}
        </button>
        {status && <p role="status">{status}</p>}
      </form>
    </details>
  );
}
