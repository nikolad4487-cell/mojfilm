export type Episode = {
  season: number;
  number: number;
  name: string;
  url: string;
  offline?: boolean;
  thumbnail?: string;
  description?: string;
  duration?: number;
};
export type Film = {
  id?: string;
  path: string;
  title: string;
  kind: string;
  description: string;
  language: string;
  translation: string;
  genre: string;
  year: string;
  age: string;
  art: number;
  poster?: string;
  originalPoster?: string;
  banner?: string;
  episodes: Episode[];
};
export const sections: Record<string, string> = {
  "": "Početna",
  crtici: "Crtići",
  filmovi: "Filmovi",
  serije: "Serije",
  najnovije: "Najnovije",
  lista: "Moja lista",
  forum: "Forum",
};
export const demo: Film[] = [
  "Posljednja orbita",
  "Grad sjena",
  "Puna brzina",
  "Lisac Luka",
  "Crvena soba",
  "Nemirno more",
  "Iznad oblaka",
].map((title, i) => {
  const kind = [
    "filmovi",
    "serije",
    "filmovi",
    "crtici",
    "serije",
    "filmovi",
    "filmovi",
  ][i];
  return {
    title,
    kind,
    path:
      "/" +
      kind +
      "/hrvatski/" +
      ["orbita", "grad", "brzina", "lisac", "soba", "more", "oblaci"][i] +
      "/",
    language: "HR",
    translation: i === 3 ? "Sinkronizirano" : "",
    genre: [
      "Znanstvena fantastika",
      "Kriminalistička",
      "Akcija",
      "Animacija",
      "Misterij",
      "Avantura",
      "Drama",
    ][i],
    age: i === 3 ? "6+" : "12+",
    year: String(2026 - (i % 3)),
    art: i,
    description: [
      "Nakon što izgubi vezu sa Zemljom, astronautkinja na udaljenom planetu otkriva signal koji bi je mogao odvesti kući.",
      "Nestanak svjedoka vraća detektiva na ulice grada koji nikad ne spava.",
      "Posljednja utrka kroz pustinju mijenja pravila igre.",
      "Mali lisac kreće u potragu za izgubljenom zvijezdom.",
      "U staroj palači svaka vrata skrivaju novu tajnu.",
      "Oluja odvodi mladu posadu daleko od poznatih ruta.",
      "Dvije sestre pokušavaju dovršiti uspon koji je započeo njihov otac.",
    ][i],
    episodes: Array.from({ length: kind === "filmovi" ? 1 : 5 }, (_, j) => ({
      season: j < 3 ? 1 : 2,
      number: kind === "filmovi" ? 0 : (j % 3) + 1,
      name:
        kind === "filmovi"
          ? title
          : ["Početak", "Trag", "Odluka", "Povratak", "Susret"][j],
      url: "/proba.mp4",
    })),
  };
});
