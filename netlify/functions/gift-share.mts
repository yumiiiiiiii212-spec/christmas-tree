import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const MAX_PHOTOS = 24;
const VALID_SHARE_ID_RE = /^[a-z0-9]{8,24}$/;
const VALID_IMAGE_URL_RE = /^\/api\/gift-image\/[a-f0-9-]{16,64}$/;
const ALLOWED_GIFT_IDS = new Set(["gift-emerald", "gift-ruby", "gift-champagne", "gift-pine"]);

function openManifestStore(context: Context) {
  const storeName =
    context.deploy?.context === "production" ? "noel-gift-shares" : "noel-gift-shares-preview";
  return getStore({ name: storeName, consistency: "strong" });
}

function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

function safeHashEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  return timingSafeEqual(Buffer.from(a, "utf8"), Buffer.from(b, "utf8"));
}

function generateShareId(): string {
  return randomBytes(6).toString("hex"); // 12 lowercase hex chars
}

function generateEditToken(): string {
  return randomBytes(24).toString("base64url");
}

function sanitizeImageRef(raw: unknown): string {
  if (typeof raw !== "string") return "";
  if (VALID_IMAGE_URL_RE.test(raw)) return raw;
  // Allow small inline data URLs (e.g. sample cards) up to 400 KB; user photos upload via /api/gift-image
  if (raw.startsWith("data:image/") && raw.length <= 420_000) return raw;
  return "";
}

function sanitizePayload(body: any) {
  const rawPhotos = Array.isArray(body?.photos) ? body.photos.slice(0, MAX_PHOTOS) : [];
  const photos = rawPhotos
    .map((p: any, idx: number) => ({
      id: typeof p?.id === "string" ? p.id.slice(0, 64) : `photo-${idx}`,
      title: typeof p?.title === "string" ? p.title.trim().slice(0, 18) : "冬日瞬间",
      note: typeof p?.note === "string" ? p.note.trim().slice(0, 48) : "",
      date: typeof p?.date === "string" ? p.date.trim().slice(0, 16) : "",
      imageData: sanitizeImageRef(p?.imageData),
      isSample: Boolean(p?.isSample),
      order: idx,
      createdAt: Number.isFinite(p?.createdAt) ? Number(p.createdAt) : Date.now() + idx,
    }))
    .filter((p: any) => Boolean(p.imageData));

  const rawGifts = Array.isArray(body?.gifts) ? body.gifts : [];
  const gifts = rawGifts
    .filter((g: any) => typeof g?.id === "string" && ALLOWED_GIFT_IDS.has(g.id))
    .map((g: any) => ({
      id: g.id,
      imageData: sanitizeImageRef(g.imageData),
      title: typeof g?.title === "string" ? g.title.trim().slice(0, 24) : "",
      message: typeof g?.message === "string" ? g.message.trim().slice(0, 120) : "",
      from: typeof g?.from === "string" ? g.from.trim().slice(0, 24) : "",
      updatedAt: Number.isFinite(g?.updatedAt) ? Number(g.updatedAt) : Date.now(),
    }));

  const cs = body?.cardSettings && typeof body.cardSettings === "object" ? body.cardSettings : {};
  const cardSettings = {
    recipient: typeof cs.recipient === "string" ? cs.recipient.slice(0, 26) : "To 最特别的你",
    headline: typeof cs.headline === "string" ? cs.headline.slice(0, 28) : "Merry Christmas",
    message: typeof cs.message === "string" ? cs.message.slice(0, 100) : "",
    signature: typeof cs.signature === "string" ? cs.signature.slice(0, 32) : "",
    aspect: cs.aspect === "landscape" ? "landscape" : "portrait",
  };

  return {
    version: 1,
    updatedAt: Date.now(),
    photos,
    gifts,
    cardSettings,
  };
}

export default async (req: Request, context: Context) => {
  const store = openManifestStore(context);

  if (req.method === "GET") {
    const id = (context.params?.id ?? "").toLowerCase();
    if (!VALID_SHARE_ID_RE.test(id)) {
      return Response.json({ error: "Invalid share id" }, { status: 400 });
    }

    const data = await store.get(id, { type: "json" });
    if (data === null) {
      return Response.json({ error: "Share not found" }, { status: 404 });
    }

    return Response.json(data, {
      status: 200,
      headers: {
        "cache-control": "no-store",
      },
    });
  }

  if (req.method === "POST") {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const manifest = sanitizePayload(body);
    const id = generateShareId();
    const editToken = generateEditToken();
    const editTokenHash = sha256Hex(editToken);

    await store.setJSON(id, manifest, {
      metadata: {
        editTokenHash,
        createdAt: manifest.updatedAt,
        updatedAt: manifest.updatedAt,
      },
    });

    return Response.json(
      {
        ok: true,
        id,
        editToken,
        updatedAt: manifest.updatedAt,
      },
      {
        status: 201,
        headers: { "cache-control": "no-store" },
      },
    );
  }

  if (req.method === "PUT") {
    const id = (context.params?.id ?? "").toLowerCase();
    if (!VALID_SHARE_ID_RE.test(id)) {
      return Response.json({ error: "Invalid share id" }, { status: 400 });
    }

    const token = (req.headers.get("x-edit-token") ?? "").trim();
    if (!token) {
      return Response.json({ error: "Missing edit token" }, { status: 401 });
    }

    const existing = await store.getMetadata(id);
    if (existing === null) {
      return Response.json({ error: "Share not found" }, { status: 404 });
    }

    const expectedHash = typeof existing.metadata?.editTokenHash === "string" ? existing.metadata.editTokenHash : "";
    if (!safeHashEqual(sha256Hex(token), expectedHash)) {
      return Response.json({ error: "Invalid edit token" }, { status: 403 });
    }

    let body: any;
    try {
      body = await req.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const manifest = sanitizePayload(body);
    await store.setJSON(id, manifest, {
      metadata: {
        editTokenHash: expectedHash,
        createdAt: existing.metadata?.createdAt ?? manifest.updatedAt,
        updatedAt: manifest.updatedAt,
      },
    });

    return Response.json(
      {
        ok: true,
        id,
        updatedAt: manifest.updatedAt,
      },
      {
        status: 200,
        headers: { "cache-control": "no-store" },
      },
    );
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config: Config = {
  path: ["/api/gift-share", "/api/gift-share/:id"],
  method: ["GET", "POST", "PUT"],
};
