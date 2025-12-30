import { createFileRoute } from "@tanstack/react-router";

const serverFetchCache = new Map<string, Blob>();

export const Route = createFileRoute("/api/proxy")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url).searchParams.get("url");
        if (!url) {
          return new Response("Missing url parameter", { status: 400 });
        }
        if (serverFetchCache.has(url)) {
          const blob = serverFetchCache.get(url)!;
          return new Response(blob, {
            headers: { "Content-Type": blob.type },
          });
        }
        const res = await fetch(url);
        const blob = await res.blob();
        serverFetchCache.set(url, blob);
        return new Response(blob, {
          headers: { "Content-Type": blob.type },
        });
      },
    },
  },
});
