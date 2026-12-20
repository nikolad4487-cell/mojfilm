export const socialNames = {
  facebook: "Facebook",
  instagram: "Instagram",
  tiktok: "TikTok",
} as const;
export type SocialNetwork = keyof typeof socialNames;
export type SocialLinks = Record<SocialNetwork, string>;
export const socialNetworks = Object.keys(socialNames) as SocialNetwork[];
export const socialKey = "social_links";
export const emptySocialLinks: SocialLinks = {
  facebook: "",
  instagram: "",
  tiktok: "",
};

const hosts: Record<SocialNetwork, readonly string[]> = {
  facebook: [
    "facebook.com",
    "www.facebook.com",
    "m.facebook.com",
    "web.facebook.com",
    "fb.com",
    "www.fb.com",
    "fb.me",
  ],
  instagram: ["instagram.com", "www.instagram.com"],
  tiktok: [
    "tiktok.com",
    "www.tiktok.com",
    "m.tiktok.com",
    "vm.tiktok.com",
    "vt.tiktok.com",
  ],
};

// Prazno polje skriva ikonu. Samo HTTPS adrese na odgovarajućoj mreži.
export function profileUrl(
  network: SocialNetwork,
  input: unknown,
): string | null {
  if (typeof input !== "string") return null;
  const value = input.trim();
  if (!value) return "";
  if (value.length > 2048 || /[\s\\]/.test(value)) return null;
  try {
    const url = new URL(
      /^[a-z][a-z\d+.-]*:/i.test(value) ? value : "https://" + value,
    );
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      !hosts[network].includes(url.hostname) ||
      url.pathname === "/" ||
      (network === "facebook" && url.pathname === "/l.php")
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

export function parseSocialLinks(input: unknown): SocialLinks | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const result = { ...emptySocialLinks };
  for (const network of socialNetworks) {
    const url = profileUrl(network, (input as Partial<SocialLinks>)[network]);
    if (url === null) return null;
    result[network] = url;
  }
  return result;
}
