/** @param {string} title */
export function titleSlug(title) {
  return title
    .replace(/\s+[-–—]\s+the movie\s*$/i, "")
    .toLowerCase()
    .replaceAll("đ", "dj")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** @param {string} slug */
export function validSlug(slug) {
  return slug.length <= 300 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
}
