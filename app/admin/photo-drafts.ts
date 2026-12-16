export type Draft = { id: string; file: File };
export async function makeDraft(file: File): Promise<Draft> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    await file.arrayBuffer(),
  );
  return {
    id: Array.from(new Uint8Array(digest), (n) =>
      n.toString(16).padStart(2, "0"),
    ).join(""),
    file,
  };
}

// Keep unsaved posters on this device, separate for each signed-in administrator.
export function drafts(
  actor: string,
  add: Draft[] = [],
  remove?: string,
): Promise<Draft[]> {
  return new Promise((resolve, reject) => {
    if (!actor) return reject(new Error("Potrebna je prijava."));
    const request = indexedDB.open("mojfilm-posteri-" + actor, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("slike", { keyPath: "id" });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction("slike", "readwrite");
        tx.onabort = () => reject(tx.error);
        const store = tx.objectStore("slike");
        for (const entry of add) store.put(entry);
        if (remove) store.delete(remove);
        const all = store.getAll();
        tx.oncomplete = () => resolve(all.result);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}
