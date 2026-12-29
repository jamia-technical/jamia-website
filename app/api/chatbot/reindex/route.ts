import { NextResponse } from "next/server";
import { reindexChatbot } from "../../../../lib/chatbotIndex";

export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await reindexChatbot());
}

export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json(await reindexChatbot());
}

function authorized(request: Request) {
  const token = process.env.CHATBOT_REINDEX_SECRET || process.env.CRON_SECRET;
  return Boolean(token && (request.headers.get("x-chatbot-reindex-secret") === token || request.headers.get("authorization") === `Bearer ${token}`));
}
