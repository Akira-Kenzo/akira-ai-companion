import { createConversation, listConversations } from "@/db/repositories/conversations";
import { protectedRoute, readJson } from "@/lib/http";

export const dynamic = "force-dynamic";

export const GET = protectedRoute(async () => {
  return Response.json({ conversations: await listConversations() });
});

export const POST = protectedRoute(async (req) => {
  const body = await readJson<{ title?: string }>(req);
  const title = typeof body?.title === "string" && body.title.trim() ? body.title.trim().slice(0, 80) : "New chat";
  return Response.json({ conversation: await createConversation(title) }, { status: 201 });
});
