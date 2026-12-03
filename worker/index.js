// Cloudflare Worker : reçoit les messages Telegram (webhook), accuse réception
// immédiatement, puis déclenche le traitement dans GitHub Actions.
//
// Variables à définir dans Cloudflare (Settings → Variables and Secrets) :
//   GITHUB_REPO       (texte)  ex. "s47yous42/pensebete"
//   TELEGRAM_BOT_TOKEN (secret) jeton BotFather
//   WEBHOOK_SECRET     (secret) mot de passe aléatoire, le même que dans setWebhook
//   ALLOWED_IDS        (texte)  ex. "5242104367" (IDs séparés par des virgules)
//   GITHUB_PAT         (secret) jeton GitHub (droit « Contents : write » sur le dépôt)

async function telegram(env, method, params) {
  return fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(params),
  });
}

export default {
  async fetch(request, env) {
    if (request.method !== "POST") return new Response("ok");
    if (request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) {
      return new Response("forbidden", { status: 403 });
    }

    let update;
    try { update = await request.json(); } catch { return new Response("ok"); }

    const msg = update.message;
    const allowed = (env.ALLOWED_IDS || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (!msg || !allowed.includes(String(msg.from && msg.from.id))) return new Response("ok");

    const chat_id = msg.chat.id;
    const gh = await fetch(`https://api.github.com/repos/${env.GITHUB_REPO}/dispatches`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.GITHUB_PAT}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "pensebete-worker",
        "content-type": "application/json",
      },
      body: JSON.stringify({ event_type: "telegram", client_payload: { update } }),
    });

    const ack = gh.ok
      ? (msg.voice || msg.audio ? "🎙 Vocal reçu, je traite… (≈1 min)" : "✍️ Reçu, je traite… (≈1 min)")
      : `❌ Impossible de lancer le traitement (GitHub ${gh.status}). Vérifie le jeton GITHUB_PAT.`;
    await telegram(env, "sendMessage", { chat_id, text: ack });
    return new Response("ok");
  },
};
