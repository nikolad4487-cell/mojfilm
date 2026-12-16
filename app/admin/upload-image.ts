export async function uploadImage(
  file: File,
  key: string,
  slot: string,
  onlyMissing: boolean,
) {
  if (file.size > 50000000) throw Error("Slika je veća od 50 MB.");
  if (file.size <= 4000000) {
    const body = new FormData();
    body.set("key", key);
    body.set("image", file);
    body.set("slot", slot);
    if (onlyMissing) body.set("onlyMissing", "1");
    return fetch("/api/import/?action=image", { method: "POST", body });
  }
  const request = (action: string, id?: string) =>
    fetch("/api/import/?action=" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key,
        slot,
        onlyMissing,
        id,
        type: file.type,
        size: file.size,
      }),
    });
  const ticket = await request("image-start");
  if (!ticket.ok) return ticket;
  const { signedUrl, id } = await ticket.json();
  const result = await fetch(signedUrl, {
    method: "PUT",
    body: file,
    headers: { "Content-Type": file.type },
    credentials: "omit",
    referrerPolicy: "no-referrer",
  });
  if (!result.ok)
    throw Error(
      "Prijenos u Supabase nije uspio. Provjeri ograničenje veličine i slobodni prostor.",
    );
  return request("image-finish", id);
}
