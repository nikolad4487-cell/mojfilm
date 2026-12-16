import { Unzip, UnzipInflate, zipSync } from "fflate";
// Provjereni parovi prema sadržaju datoteke. Imena u izvornom ZIP-u nisu jedinstvena među izvozima.
const aliases: Record<string, string> = {
  "633016895736d7c6b349d185c0275b6814519463f44875549d9252390807d017":
    "wednesday",
  b8535edd4127d12591a27eb1f35d94a1834c344ac74ce5f4c61405c2845dbfff:
    "akademija-gospodina-kleksa",
  a1ec0584d227d1a1c18e4c56a695bbd3d690c0da1ef0370b671198781002b325:
    "probudila-sam-se-kao-vampirica",
  "1bb5d43518f96b5edfc22870c10c0f2061a589f20faa71d7b1c5935685785ae4":
    "heartstopper",
  "0c1ca93af34cae6261e2695db993372da0bac4910a428b0a1be95874eda33a80":
    "mladi-kraljevici",
  b77453260370d593efe578ed2be401f82bd6f397a9e9f16502c54f58a3c4dc40:
    "plasljive-mace",
  "1b974d6eac65069ee2e0c5cfd86f51c66b611cb2e29e3c9ed08571a58377203f":
    "SKICA - Sailor Moon - Parallel Story",
  ec4d89f1b22131323a2f2777e563683392ce24c41bb1f564a86e8b9bbb6c43ba:
    "akademija-za-vjescice",
  "66295d532cd76d0adcddfee88f3687957c00ba0bbd1d1b86029f5d6d76ddf56e":
    "resident-evil-2026-s-prijevodom",
  ee61f20987c549b9855610a20e14ad51a176083da4495fd0ff670f4c9a3b5a35:
    "the-conjuring-4-last-rites",
  cb78d1c24e38a4d10fb7c75a7e85eaffcda64bcf730046ca3e2098376396de78:
    "resident-evil-death-island-s-prijevodom",
  "7a7522bcdceb819ad5ab033887b8732c66d7da4169a1f91f4844056baa45dba7":
    "dora-u-potrazi-za-sol-doradom-sr",
  f0912a6e93d29e179811764f7b9465b24e63ce8121f5c9b3caa9106880112782:
    "deadpool-and-wolverine",
  "772be84a6bba87f3db146d082e08f8ae44b7bf9c20d747052bc5a75b0a91f3a7":
    "red-white-and-royal-blue-s-prijevodom",
  "2f3e7dd5dbf4b8c355ceb375b8e74bdd59aafd4660db0c2a7dbf5b702ac31092":
    "SKICA - Pero Djetlic u ljetnom kampu",
  ab3e4bb4a93231020913d6139dc1f140820a1cd382516dbbec793981f3938e8c: "the-nun-2",
  "7147fc1d844ac4fcb8290bd8211baa67d75e44543adc4abe8fdb924ba0fcaee4": "the-nun",
  "03bf1db4c5b797aacacced7023056baf1116069aae3135ff2066b9eadc366be1":
    "the-conjuring-3",
  "9e21faab6a4acd2ee11856764c1f99c6ed4372186464927bbbce36531468ba15":
    "the-conjuring-2",
  bb73be87b4b9d627f21cc69f854247fcc4a7d24c77b72d24b2aae067476f271b:
    "the-conjuring",
  b1824a25ecf4e8d06a99fb7353da1c6f0e91b41839f72795a6a73d6d218cd455:
    "SKICA - Annabelle",
  ffd4a716ccf10e7d46bc8e345f585cf39668e82bd915a4116f290584f7b0fd5f:
    "SKICA - Annabelle Comes Home",
  "52df44cd0b52e4ef8f42d2ecaee75cb463431d479ff0a0affcea1bf25e266110":
    "SKICA - Annabelle Creation",
  "43d7e4cffc0d8cf350486b81cf8d7d88b0ef80d541866a3268db497a50fb2e65":
    "curse-of-la-llorona-prokletstvo-tugujuce-zene",
  "615859cef74cae0e8a8ac5d0c3e3aa68881d24f292d76e51f934be5332131f2c":
    "lil-lil-krokodil",
  "4eb66299166ca0e144848d95f4b1a148237cad45f1a7242489260914920f7453":
    "SKICA - Winnie the Pooh - Blood and Honey",
  e08daa5d3ada8172aa5e7c5d52fa66a24810a916b055992b8288f9a8b6c3268c:
    "doktor-strange",
  e213e1a7a2ea5aa466a19b76f6612e510c8b5da2835352045f03e4f5a9f40c60:
    "doktor-strange-u-multiverzumu-ludila",
  ba339b252c3eb9b6627d90f246a2f039d07a7569c202c7462bbe9a311e59358d:
    "the-chronicles-of-narnia-the-lion-the-witch-and-the-wardrobe",
};
const types: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};
export async function readPosters(zip: File) {
  if (zip.size > 32000000) throw Error("ZIP smije imati do 32 MB.");
  const files: File[] = [];
  let total = 0,
    count = 0;
  const reader = new Unzip((entry) => {
    if (++count > 300) throw Error("Arhiva ima previše zapisa.");
    const name = entry.name.split(/[\\/]/).pop() || "";
    const ext = name.split(".").pop()?.toLowerCase() || "";
    if (
      !Object.hasOwn(types, ext) ||
      name.startsWith(".") ||
      entry.name.includes("__MACOSX")
    )
      return;
    let size = 0;
    const parts: BlobPart[] = [];
    entry.ondata = (err, bytes, last) => {
      if (err) throw err;
      total += bytes.length;
      size += bytes.length;
      if (total > 64000000 || size > 10000000)
        throw Error("Prevelike slike u arhivi.");
      parts.push(bytes.slice());
      if (last) files.push(new File(parts, name, { type: types[ext] }));
    };
    entry.start();
  });
  reader.register(UnzipInflate);
  const data = new Uint8Array(await zip.arrayBuffer());
  for (let i = 0; i < data.length; i += 16384)
    reader.push(data.subarray(i, i + 16384), i + 16384 >= data.length);
  if (!files.length) throw Error("ZIP nema podržanih slika.");
  const prepared: File[] = [];
  for (const file of files) {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      await file.arrayBuffer(),
    );
    const alias =
      aliases[
        Array.from(new Uint8Array(digest), (n) =>
          n.toString(16).padStart(2, "0"),
        ).join("")
      ];
    const base = alias || file.name.replace(/\.[^.]+$/, "");
    if (alias && file.size > 4000000) {
      const bitmap = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1800 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas
        .getContext("2d")!
        .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/webp", 0.94),
      );
      if (!blob) throw Error("Slika se ne može pripremiti.");
      prepared.push(
        new File(
          [blob],
          base + (blob.type === "image/png" ? ".png" : ".webp"),
          { type: blob.type },
        ),
      );
    } else
      prepared.push(
        alias
          ? new File([file], base + "." + file.name.split(".").pop(), {
              type: file.type,
            })
          : file,
      );
  }
  return prepared;
}
export async function posterZip(files: File[]) {
  const entries: Record<string, Uint8Array> = Object.create(null);
  for (const file of files) {
    const name = file.name.replace(/[^\p{L}\p{N}_. -]/gu, "_");
    let key = name,
      i = 1;
    while (Object.hasOwn(entries, key)) key = i++ + "-" + name;
    entries[key] = new Uint8Array(await file.arrayBuffer());
  }
  return URL.createObjectURL(
    new Blob([zipSync(entries, { level: 0 }).slice()], {
      type: "application/zip",
    }),
  );
}
