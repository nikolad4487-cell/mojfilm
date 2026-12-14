import { randomBytes } from "node:crypto";
import { writeFileSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
const dir = resolve("../mojfilm-private");
mkdirSync(dir, { recursive: true, mode: 0o700 });
writeFileSync(
  ".env.local",
  "PRIVATE_DIR=" +
    dir +
    "\nLOCAL_ADMIN_TOKEN=" +
    randomBytes(32).toString("hex") +
    "\n",
  { flag: "wx", mode: 0o600 },
);
console.log(
  "Stvorena je privatna .env.local datoteka. Pristupni ključ upotrijebite samo lokalno.",
);
