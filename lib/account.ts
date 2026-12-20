export type AccountPreferences = {
  firstName: string;
  lastName: string;
  marketing: boolean;
};

function validName(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length <= 80 &&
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
export function readAccount(
  metadata: Record<string, unknown> = {},
): AccountPreferences {
  return {
    firstName: validName(metadata.first_name) ? metadata.first_name.trim() : "",
    lastName: validName(metadata.last_name) ? metadata.last_name.trim() : "",
    marketing: metadata.marketing_opt_in === true,
  };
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
