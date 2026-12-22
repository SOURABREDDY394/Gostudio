import { NextRequest, NextResponse } from "next/server";
import { fal } from "@/lib/fal";

export const runtime = "nodejs";

/**
 * POST /api/upload (multipart, field "file")
 * Uploads a reference image to fal storage and returns its URL.
 * The URL is then sent as an input_image part in /api/chat; the agent
 * runtime fetches it from there.
 */
export async function POST(req: NextRequest) {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "file is required" }, { status: 400 });
  }
  try {
    const url = await fal.storage.upload(file);
    return NextResponse.json({ url });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 502 },
    );
  }
}
