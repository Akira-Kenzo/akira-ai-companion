import { clearConversation, getConversation } from "@/db/repositories/conversations";
import { listMessages } from "@/db/repositories/messages";
import { jsonError, protectedRoute } from "@/lib/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ id: string }> };

export const GET = protectedRoute<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  const conversation = await getConversation(id);
  if (!conversation) return jsonError("Conversation not found.", 404);
  const rows = await listMessages(id);
  return Response.json({
    conversation: { id: conversation.id, title: conversation.title },
    messages: rows.map((m) => ({ id: m.id, role: m.role, content: m.content, createdAt: m.createdAt })),
  });
});

/** Clear the chat (messages + rolling summary). Long-term memories are untouched. */
export const DELETE = protectedRoute<Ctx>(async (_req, { params }) => {
  const { id } = await params;
  if (!(await getConversation(id))) return jsonError("Conversation not found.", 404);
  await clearConversation(id);
  return Response.json({ ok: true });
});
