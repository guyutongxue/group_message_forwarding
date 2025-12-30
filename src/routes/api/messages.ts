import { db } from "@/db";
import { messages } from "@/db/schema";
import { createFileRoute } from "@tanstack/react-router";
import { desc, gte, lt } from "drizzle-orm";

const DEFAULT_WINDOW_MS = 24 * 60 * 60 * 1000; // 24h
const PAGE_SIZE = 50;

type MessageRow = typeof messages.$inferSelect;

interface MessagesResponse {
  messages: MessageRow[];
  hasMore: boolean;
  nextCursor: string | null;
}

export const Route = createFileRoute("/api/messages")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const before = parseDate(url.searchParams.get("before"));

        if (before === undefined) {
          return jsonResponse({ message: "Invalid before parameter" }, 400);
        }

        const payload = before
          ? await fetchOlder(before)
          : await fetchRecent();

        return jsonResponse(payload, 200);
      },
    },
  },
});

async function fetchRecent(): Promise<MessagesResponse> {
  const since = new Date(Date.now() - DEFAULT_WINDOW_MS);

  const rows = await db
    .select()
    .from(messages)
    .where(gte(messages.time, since))
    .orderBy(messages.time);

  const olderExists = await db
    .select({ id: messages.id })
    .from(messages)
    .where(lt(messages.time, since))
    .limit(1);

  const nextCursor = rows.length
    ? rows[0].time.toISOString()
    : olderExists.length > 0
      ? since.toISOString()
      : null;

  return {
    messages: rows,
    hasMore: olderExists.length > 0,
    nextCursor,
  };
}

async function fetchOlder(before: Date): Promise<MessagesResponse> {
  const rows = await db
    .select()
    .from(messages)
    .where(lt(messages.time, before))
    .orderBy(desc(messages.time))
    .limit(PAGE_SIZE + 1);

  const hasMore = rows.length > PAGE_SIZE;
  const page = rows.slice(0, PAGE_SIZE).reverse();

  return {
    messages: page,
    hasMore,
    nextCursor: hasMore && page.length ? page[0].time.toISOString() : null,
  };
}

function parseDate(value: string | null): Date | null | undefined {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return undefined;
  return parsed;
}

function jsonResponse(data: unknown, status: number) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}
