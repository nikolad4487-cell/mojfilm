// Vektorski znak i natpis MojFilm za karticu preglednika i društvene mreže.
import sharp from "sharp";
import { writeFile } from "node:fs/promises";

const mark = `<path fill="#ff1d43" fill-rule="evenodd" d="
M467 483L453 447Q439 396 489 380L722 307Q770 292 788 338L800 368Q812 407 774 420L636 463H758Q801 463 801 507V621Q801 671 752 671H510Q459 671 459 621V508Q459 494 467 483Z
M500 506H761V615Q761 629 746 629H515Q500 629 500 615Z
M504 460L495 435Q491 424 504 420L545 408L569 440Z
M585 395L645 377L668 409L608 427Z
M685 365L737 348Q747 345 752 357L760 379L708 396Z"/>`;
const word = `<g fill="white">
<path d="M252 882V735H294L340 814L385 735H426V882H387V802L350 869H330L291 802V882Z"/>
<ellipse cx="492.5" cy="828" rx="57.5" ry="56"/>
<ellipse fill="#020207" cx="492.5" cy="828" rx="20" ry="23.5"/>
<ellipse cx="579.5" cy="745" rx="19.5" ry="19"/>
<path d="M561 774H598V881Q598 937 533 921V889Q561 899 561 877Z"/>
</g>
<g fill="#ff1d43">
<path d="M612 883V735H712V769H652V794H697V828H652V883Z"/>
<ellipse cx="742.5" cy="745" rx="19.5" ry="19"/>
<path d="M724 774H761V883H724Z M777 733H815V883H777Z M830 883V774H867V784C881 768 914 766 929 788C952 759 1005 768 1005 813V883H966V822C966 800 936 800 936 823V883H898V822C898 800 868 800 868 823V883Z"/>
</g>`;
const render = (width, height, content) =>
  sharp(
    Buffer.from(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${content}</svg>`,
    ),
  );
const background = '<rect width="100%" height="100%" fill="#020207"/>';
await render(
  1200,
  630,
  background +
    `<g transform="translate(600 315) scale(.74) translate(-628 -614)">${mark}${word}</g>`,
)
  .png()
  .toFile("public/mojfilm-share.png");
const icon = (size, bg = "") =>
  render(
    size,
    size,
    bg +
      `<g transform="translate(${size / 2} ${size / 2}) scale(${size / 410}) translate(-627 -487)">${mark}</g>`,
  ).png();
await icon(96).toFile("app/icon.png");
await icon(180, background).toFile("app/apple-icon.png");
// ICO s PNG zapisima za različite gustoće zaslona.
const sizes = [16, 32, 48];
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
const parts = [header];
let offset = header.length;
for (const [i, size] of sizes.entries()) {
  const png = await icon(size).toBuffer();
  const entry = 6 + 16 * i;
  header[entry] = header[entry + 1] = size;
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(png.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  parts.push(png);
  offset += png.length;
}
await writeFile("app/favicon.ico", Buffer.concat(parts));
