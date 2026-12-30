import { isUuid } from "@/db/repositories/conversations";
import { deleteMemory, updateMemory } from "@/db/repositories/memories";
import { jsonError, protectedRoute, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = protectedRoute<Ctx>(async (req, { params }) => {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid id.", 400);
  const body = await readJson<{ category?: string; content?: string; importance?: number }>(req);
  if (!body) return jsonError("Invalid request.", 400);
  if (body.content !== undefined) {
    const c = typeof body.content === "string" ? body.content.trim() : "";
    if (c.length < 2 || c.length > 600) return jsonError("Memory text must be 2–600 characters.", 400);
  }
  const row = await updateMemory(id, body);
  if (!row) return jsonError("Memory not found.", 404);
  return Response.json({ memory: row });
});

export const DELETE = protectedRoute<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  if (!isUuid(id)) return jsonError("Invalid id.", 400);
  await deleteMemory(id);
  return Response.json({ ok: true });
});
