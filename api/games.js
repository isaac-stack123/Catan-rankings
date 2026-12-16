import { Redis } from "@upstash/redis";
const redis = Redis.fromEnv();

// Midnight Jan 1, 2027 US Eastern
const SPRING_2027_START = Date.UTC(2027, 0, 1, 5);

export default async function handler(req, res) {
  if (req.method === "GET") {
    const raw = await redis.lrange("catan:games", 0, 199);
    const games = raw.map((g) => (typeof g === "string" ? JSON.parse(g) : g));
    return res.status(200).json({ games });
  }

  if (req.method === "POST") {
    const { game, password } = req.body;
    if (!game) return res.status(400).json({ error: "No game provided" });
    if (password !== process.env.LOG_PASSWORD) {
      return res.status(401).json({ error: "Incorrect password" });
    }
    const now = Date.now();
    game.id = now;
    game.date = new Date(now).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/New_York" });
    game.season = now >= SPRING_2027_START ? "spring2027" : "2025-26";
    await redis.lpush("catan:games", JSON.stringify(game));

    // Send to Google Sheet
    if (process.env.GOOGLE_SHEET_WEBHOOK) {
      try {
        await fetch(process.env.GOOGLE_SHEET_WEBHOOK, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ game })
        });
      } catch(e) {
        console.error('Sheet webhook failed:', e);
      }
    }

    return res.status(200).json({ success: true, game });
  }

  if (req.method === "DELETE") {
    const { password } = req.body;
    if (password !== process.env.DELETE_PASSWORD) {
      return res.status(401).json({ error: "Incorrect password" });
    }
    const id = parseInt(req.query.id);
    const raw = await redis.lrange("catan:games", 0, 199);
    const games = raw.map((g) => (typeof g === "string" ? JSON.parse(g) : g));
    const filtered = games.filter((g) => g.id !== id);
    await redis.del("catan:games");
    if (filtered.length) {
      await redis.rpush("catan:games", ...filtered.map((g) => JSON.stringify(g)));
    }
    return res.status(200).json({ success: true });
  }

  res.status(405).json({ error: "Method not allowed" });
}
