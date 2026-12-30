import { deleteConversation, getConversation, renameConversation } from "@/db/repositories/conversations";
import { jsonError, protectedRoute, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = protectedRoute<Ctx>(async (req, { params }) => {
  const { id } = await params;
  if (!(await getConversation(id))) return jsonError("Conversation not found.", 404);
  const body = await readJson<{ title?: string }>(req);
  const title = typeof body?.title === "string" ? body.title.trim().slice(0, 80) : "";
  if (!title) return jsonError("Title can't be empty.", 400);
  return Response.json({ conversation: await renameConversation(id, title) });
});

export const DELETE = protectedRoute<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  if (!(await getConversation(id))) return jsonError("Conversation not found.", 404);
  await deleteConversation(id);
  return Response.json({ ok: true });
});
