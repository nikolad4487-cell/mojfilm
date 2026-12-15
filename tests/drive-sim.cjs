if (
  process.env.SUPABASE_URL !== "http://127.0.0.1:3250" ||
  process.env.SUPABASE_SERVICE_ROLE_KEY !== "mock"
)
  throw Error("Samo za lokalni test");
const original = global.fetch;
global.fetch = async (req, ...args) => {
  const url = String(req.url || req);
  if (url.startsWith("https://drive.google.com/"))
    return new Response(
      "Nažalost, toj stavci ne možete pristupiti jer krši naše <a>Uvjete pružanja usluge</a>.",
      { headers: { "content-type": "text/html" } },
    );
  return original(req, ...args);
};
