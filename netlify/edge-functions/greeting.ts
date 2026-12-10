import type { Config, Context } from "@netlify/edge-functions";

function getDaysUntilChristmas(now: Date): number {
  const year = now.getUTCFullYear();
  const target = Date.UTC(year, 11, 25);
  const today = Date.UTC(year, now.getUTCMonth(), now.getUTCDate());
  const nextChristmas = today > target ? Date.UTC(year + 1, 11, 25) : target;
  return Math.round((nextChristmas - today) / 86_400_000);
}

export default async (request: Request, context: Context) => {
  const url = new URL(request.url);
  const rawName = (url.searchParams.get("name") ?? "").trim().slice(0, 40);
  const recipient = rawName || "friend";
  const now = new Date();
  const daysUntilChristmas = getDaysUntilChristmas(now);

  const payload = {
    ok: true,
    message:
      daysUntilChristmas === 0
        ? `Merry Christmas, ${recipient}!`
        : `Merry Christmas in advance, ${recipient}!`,
    recipient,
    daysUntilChristmas,
    geo: {
      city: context.geo.city ?? null,
      country: context.geo.country?.name ?? null,
      countryCode: context.geo.country?.code ?? null,
    },
    region: context.server.region ?? null,
    timestamp: now.toISOString(),
  };

  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
    },
  });
};

export const config: Config = {
  path: "/api/greeting",
  method: ["GET"],
};
