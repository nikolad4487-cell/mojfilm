/** @param {unknown} value */
export function durationMinutes(value) {
  if (value === undefined || value === "") return undefined;
  if (typeof value !== "string" || !/^[1-9]\d{0,3}$/.test(value))
    throw Error("Trajanje mora biti cijeli broj od 1 do 9999 minuta.");
  return Number(value);
}
