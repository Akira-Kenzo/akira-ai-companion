import { MAX_MEMORIES, createMemory, deleteAllMemories, listMemories } from "@/db/repositories/memories";
import { jsonError, protectedRoute, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = protectedRoute(async () => {
  const rows = await listMemories();
  return Response.json({ memories: rows });
});

export const POST = protectedRoute(async (req) => {
  const body = await readJson<{ category?: string; content?: string; importance?: number }>(req);
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  if (content.length < 2) return jsonError("Memory text is too short.", 400);
  if (content.length > 600) return jsonError("Memory text is too long (max 600 characters).", 400);
  const existing = await listMemories();
  if (existing.length >= MAX_MEMORIES) return jsonError("Memory is full. Delete some memories first.", 409);
  const row = await createMemory({
    category: body?.category ?? "other",
    content,
    importance: body?.importance,
    source: "manual",
  });
  return Response.json({ memory: row }, { status: 201 });
});

/** DELETE /api/memories?all=true wipes all memories. */
export const DELETE = protectedRoute(async (req) => {
  if (new URL(req.url).searchParams.get("all") !== "true") return jsonError("Missing ?all=true", 400);
  await deleteAllMemories();
  return Response.json({ ok: true });
});
