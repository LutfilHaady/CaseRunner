import { promises as fs } from "fs";
import path from "path";
import { route, type IdCtx } from "@/lib/api";
import { HttpError } from "@/lib/attempts";
import { audioPath, loadLive } from "@/lib/live/server";

export const dynamic = "force-dynamic";

const MAX_BYTES = 20 * 1024 * 1024;
const KEY = /^(structure|synthesis|brainstorm:[a-z0-9-]+)$/i;

async function resolve(req: Request, user: Parameters<typeof loadLive>[1], ctx: IdCtx) {
  const { attempt } = await loadLive((await ctx.params).id, user);
  const key = new URL(req.url).searchParams.get("key") ?? "";
  if (!KEY.test(key)) throw new HttpError(400, "Unknown recording");
  return { attempt, key, file: audioPath(attempt.id, key) };
}

export const PUT = route<IdCtx>(async (req, user, ctx) => {
  const { file } = await resolve(req, user, ctx);
  const body = Buffer.from(await req.arrayBuffer());
  if (!body.length || body.length > MAX_BYTES) throw new HttpError(400, "Recording is empty or too large");
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, body);
});

export const GET = route<IdCtx>(async (req, user, ctx) => {
  const { attempt, key, file } = await resolve(req, user, ctx);
  const data = await fs.readFile(file).catch(() => null);
  if (!data) throw new HttpError(404, "No audio saved");
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": attempt.recordings[key]?.mimeType ?? "audio/webm" },
  });
});
