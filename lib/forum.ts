export const forumGroups = [
  {
    name: "MojFilm",
    categories: [
      {
        id: "novosti",
        name: "Novosti i obavijesti",
        description: "Novosti o MojFilmu i razgovor o razvoju stranice.",
        icon: "megaphone",
      },
      {
        id: "pomoc",
        name: "Pomoć i prijedlozi",
        description: "Pitanja, prijava poteškoća i ideje za poboljšanja.",
        icon: "help",
      },
      {
        id: "zahtjevi",
        name: "Zahtjevi za sadržajem",
        description: "Predloži film, seriju ili crtić koji bi želio gledati.",
        icon: "plus",
      },
    ],
  },
  {
    name: "Filmovi, serije i crtići",
    categories: [
      {
        id: "filmovi",
        name: "Filmovi",
        description: "Rasprave o filmovima, glumcima i filmskim žanrovima.",
        icon: "film",
      },
      {
        id: "serije",
        name: "Serije",
        description: "Razgovaraj o omiljenim serijama, sezonama i epizodama.",
        icon: "tv",
      },
      {
        id: "crtici",
        name: "Crtići i animacija",
        description: "Animirani filmovi, anime i omiljeni likovi.",
        icon: "sparkles",
      },
      {
        id: "preporuke",
        name: "Preporuke i recenzije",
        description: "Podijeli što vrijedi pogledati i svoje dojmove.",
        icon: "star",
      },
    ],
  },
  {
    name: "Zajednica",
    categories: [
      {
        id: "upoznavanje",
        name: "Upoznajmo se",
        description: "Predstavi se ostalim članovima zajednice.",
        icon: "users",
      },
      {
        id: "opcenito",
        name: "Slobodne rasprave",
        description: "Razgovori o svemu ostalom.",
        icon: "messages",
      },
    ],
  },
] as const;
export type ForumCategory = (typeof forumGroups)[number]["categories"][number];
export const forumCategories: readonly ForumCategory[] = forumGroups.flatMap(
  (group) => [...group.categories],
);
export const categoryById = (id: unknown) =>
  forumCategories.find((category) => category.id === id);
export const forumUuid = (id: unknown): id is string =>
  typeof id === "string" &&
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
export function forumPath(path: string) {
  if (path === "forum") return { kind: "index" } as const;
  const parts = path.split("/");
  if (parts[0] !== "forum") return null;
  if (parts.length === 2 && (parts[1] === "sve" || categoryById(parts[1])))
    return { kind: "category", category: parts[1] } as const;
  if (parts.length === 3 && parts[1] === "tema" && forumUuid(parts[2]))
    return { kind: "topic", id: parts[2] } as const;
  return null;
}
export const forumSorts = ["activity", "newest", "replies", "views"] as const;
export const forumPageSize = 20;
export function forumOffset(value: unknown) {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= 0 &&
    value <= 100000
    ? value
    : 0;
}
export function forumPost(body: unknown, subject?: unknown) {
  const text = typeof body === "string" ? body.trim() : "";
  const name = typeof subject === "string" ? subject.trim() : "";
  if (
    !text ||
    text.length > 3000 ||
    (subject !== undefined && (!name || name.length > 150))
  )
    return null;
  return { body: text, subject: name };
}
export type ForumTopic = {
  id: string;
  category: string;
  author: string;
  subject: string;
  body: string;
  created_at: string;
  pinned: boolean;
  locked: boolean;
  views: number;
  reply_count: number;
  last_activity: string;
  last_author: string;
  canDelete: boolean;
  canEdit: boolean;
};
export type ForumReply = {
  id: string;
  author: string;
  body: string;
  created_at: string;
  canDelete: boolean;
  canEdit: boolean;
};
export type ForumStats = {
  category: string;
  topics: number;
  replies: number;
  last_id: string | null;
  last_subject: string | null;
  last_author: string | null;
  last_activity: string | null;
};
