import { getStore } from "@netlify/blobs";
import type { Config, Context } from "@netlify/functions";
import { randomUUID } from "node:crypto";

const MAX_IMAGE_BYTES = 3.5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const VALID_KEY_RE = /^[a-f0-9-]{16,64}$/;

function openImageStore(context: Context) {
  const storeName =
    context.deploy?.context === "production" ? "noel-gift-images" : "noel-gift-images-preview";
  return getStore({ name: storeName, consistency: "strong" });
}

export default async (req: Request, context: Context) => {
  const store = openImageStore(context);

  if (req.method === "GET") {
    const id = context.params?.id ?? "";
    if (!VALID_KEY_RE.test(id)) {
      return Response.json({ error: "Invalid image id" }, { status: 400 });
    }

    const entry = await store.getWithMetadata(id, { type: "arrayBuffer" });
    if (entry === null || !entry.data) {
      return Response.json({ error: "Image not found" }, { status: 404 });
    }

    const contentType =
      typeof entry.metadata?.contentType === "string" && ALLOWED_TYPES.has(entry.metadata.contentType)
        ? entry.metadata.contentType
        : "image/jpeg";

    return new Response(entry.data as ArrayBuffer, {
      status: 200,
      headers: {
        "content-type": contentType,
        "cache-control": "public, max-age=31536000, immutable",
      },
    });
  }

  if (req.method === "POST") {
    const rawType = (req.headers.get("content-type") ?? "image/jpeg").split(";")[0].trim().toLowerCase();
    const contentType = ALLOWED_TYPES.has(rawType) ? rawType : "image/jpeg";

    const buffer = await req.arrayBuffer();
    if (buffer.byteLength === 0 || buffer.byteLength > MAX_IMAGE_BYTES) {
      return Response.json({ error: "Image size out of bounds (max 3.5 MB)" }, { status: 413 });
    }

    const id = randomUUID();
    await store.set(id, buffer, {
      metadata: {
        contentType,
        uploadedAt: Date.now(),
      },
    });

    return Response.json(
      {
        ok: true,
        id,
        url: `/api/gift-image/${id}`,
      },
      { status: 201 },
    );
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
};

export const config: Config = {
  path: ["/api/gift-image", "/api/gift-image/:id"],
  method: ["GET", "POST"],
};
