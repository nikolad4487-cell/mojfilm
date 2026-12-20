import {
  socialNames,
  socialNetworks,
  type SocialLinks,
  type SocialNetwork,
} from "../lib/social-links";

function Icon({ network }: { network: SocialNetwork }) {
  if (network === "instagram")
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      {network === "facebook" ? (
        <path d="M14 21v-8h2.7l.5-3.1H14v-2c0-.9.4-1.6 1.7-1.6h1.7V3.5a21 21 0 0 0-2.5-.2c-2.7 0-4.4 1.6-4.4 4.5v2.1H8v3.1h2.5v8H14Z" />
      ) : (
        <path d="M15.2 2c.2 2.5 1.7 4.5 4.8 4.8v3.4a9.3 9.3 0 0 1-4.8-1.5v6.8a6.1 6.1 0 1 1-6.1-6.1c.4 0 .8 0 1.1.1V13a2.8 2.8 0 1 0 1.6 2.5V2h3.4Z" />
      )}
    </svg>
  );
}

export default function SocialIcons({ links }: { links: SocialLinks }) {
  const active = socialNetworks.filter((network) => links[network]);
  if (!active.length) return null;
  return (
    <div className="social-links" role="group" aria-label="Društvene mreže">
      {active.map((network) => (
        <a
          key={network}
          href={links[network]}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={socialNames[network]}
          title={socialNames[network]}
        >
          <Icon network={network} />
        </a>
      ))}
    </div>
  );
}
