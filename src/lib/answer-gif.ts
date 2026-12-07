import { NextResponse } from "next/server";
import { getBlob } from "@/lib/blob-storage";

/** Azure container holding the question GIFs; ansGif is the blob name in it. */
export const GIF_CONTAINER = process.env.AZURE_STORAGE_GIF_CONTAINER || "grammar11";

const TYPES: Record<string, string> = {
  gif: "image/gif",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

/**
 * Serves a question's ansGif as image bytes. The value is either a blob path
 * in Azure (e.g. "grammar11/nvr/1.gif") or a base64 data URI. Either way the
 * browser only ever talks to this site.
 */
export async function answerGifResponse(
  ansGif: string | null | undefined,
  cacheControl = "private, max-age=3600"
): Promise<NextResponse> {
  const value = ansGif?.trim();
  if (!value) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const headers = { "Cache-Control": cacheControl, "X-Content-Type-Options": "nosniff" };

  const dataUri = value.match(/^data:(image\/(?:gif|png|jpeg|webp));base64,([\s\S]+)$/);
  if (dataUri) {
    const bytes = Buffer.from(dataUri[2], "base64");
    return new NextResponse(bytes, {
      headers: { ...headers, "Content-Type": dataUri[1], "Content-Length": String(bytes.length) },
    });
  }

  const type = TYPES[value.split(".").pop()?.toLowerCase() ?? ""];
  if (!type || value.includes("..")) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const blob = await getBlob(value, GIF_CONTAINER);
    const bytes = Buffer.from(await blob.arrayBuffer());
    return new NextResponse(bytes, {
      headers: { ...headers, "Content-Type": type, "Content-Length": String(bytes.length) },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
