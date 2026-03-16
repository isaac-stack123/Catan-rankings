
import { Redis } from "@upstash/redis";

const redis = Redis.fromEnv();

export default async function handler(req, res) {
  if (req.method === "GET") {
    const raw = await redis.lrange("catan:games", 0, 199);
    const games = raw.map((g) => (typeof g === "string" ? JSON.parse(g) : g));
    return res.status(200).json({ games });
  }

  if (req.method === "POST") {
    const { game } = req.body;
    if (!game) return res.status(400).json({ error: "No game provided" });
    await redis.lpush("catan:games", JSON.stringify(game));
    return res.status(200).json({ success: true, game });
  }

  if (req.method === "DELETE") {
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
