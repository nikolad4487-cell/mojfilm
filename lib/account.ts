export type AccountPreferences = {
  firstName: string;
  lastName: string;
  marketing: boolean;
};

function validName(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length <= 80 &&
    !value.includes("@") &&
    !/[\x00-\x1f\x7f]/.test(value)
  );
}
export function parseAccount(input: unknown): AccountPreferences | null {
  if (!input || typeof input !== "object") return null;
  const { firstName, lastName, marketing } =
    input as Partial<AccountPreferences>;
  if (
    !validName(firstName) ||
    !validName(lastName) ||
    typeof marketing !== "boolean"
  )
    return null;
  return { firstName: firstName.trim(), lastName: lastName.trim(), marketing };
}
// Podržavamo i starije Supabase račune s metapodacima pružatelja prijave
// ili postojećim javnim imenom u tablici profiles. E-pošta nikada nije nadimak.
function safeFullName(value: unknown): string {
  return typeof value === "string" &&
    value.trim().length <= 161 &&
    !/[@\x00-\x1f\x7f]/.test(value)
    ? value.trim().replace(/ +/g, " ")
    : "";
}
function splitFullName(value: string) {
  const [firstName = "", ...rest] = value.split(" ");
  const lastName = rest.join(" ");
  return { firstName: firstName.slice(0, 80), lastName: lastName.slice(0, 80) };
}
export function readAccount(
  metadata: Record<string, unknown> = {},
  profileName?: unknown,
): AccountPreferences {
  const firstName = validName(metadata.first_name)
    ? metadata.first_name.trim()
    : "";
  const lastName = validName(metadata.last_name)
    ? metadata.last_name.trim()
    : "";
  const givenName = validName(metadata.given_name)
    ? metadata.given_name.trim()
    : "";
  const familyName = validName(metadata.family_name)
    ? metadata.family_name.trim()
    : "";
  const names =
    firstName || lastName
      ? { firstName, lastName }
      : givenName || familyName
        ? { firstName: givenName, lastName: familyName }
        : splitFullName(
            safeFullName(metadata.full_name) ||
              safeFullName(metadata.name) ||
              safeFullName(metadata.display_name) ||
              safeFullName(profileName),
          );
  return { ...names, marketing: metadata.marketing_opt_in === true };
}
export function accountDisplayName(
  metadata: Record<string, unknown> = {},
  profileName?: unknown,
) {
  const { firstName, lastName } = readAccount(metadata, profileName);
  return (
    [firstName, lastName].filter(Boolean).join(" ") ||
    safeFullName(metadata.nickname) ||
    "Gledatelj"
  );
}
export function accountMetadata(
  p: AccountPreferences,
  previous?: Record<string, unknown>,
  now = new Date(),
) {
  const change = !previous || readAccount(previous).marketing !== p.marketing;
  return {
    first_name: p.firstName,
    last_name: p.lastName,
    marketing_opt_in: p.marketing,
    ...(change
      ? {
          marketing_changed_at: now.toISOString(),
          marketing_consent_version: p.marketing ? "newsletter-v1" : null,
        }
      : {}),
  };
}
