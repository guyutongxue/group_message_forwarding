import { useInfiniteQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, MessageSquare } from "lucide-react";
import * as z from "zod";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";

import { OB11MessageData, OB11MessageDataType } from "@/types";
import { createServerFn } from "@tanstack/react-start";

type MessagePayload = {
  id: number;
  time: string;
  message_id: number;
  user_id: number;
  user_nickname: string | null;
  user_role: string | null;
  message: OB11MessageData[] | string;
  recalled: boolean | null;
  isEssence: boolean | null;
};

type MessagesResponse = {
  messages: MessagePayload[];
  hasMore: boolean;
  nextCursor: string | null;
  pages: MessagesResponse[];
};

export const Route = createFileRoute("/")({ component: App });

function App() {
  const scrollRef = useRef<HTMLDivElement>(null);
  const autoScrollDone = useRef(false);
  const [isAtTop, setIsAtTop] = useState(false);

  const query = useInfiniteQuery<
    MessagesResponse,
    Error,
    MessagesResponse,
    ["messages"],
    string | undefined
  >({
    queryKey: ["messages"],
    queryFn: ({ pageParam }) => fetchMessages(pageParam),
    initialPageParam: undefined,
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? (lastPage.nextCursor ?? undefined) : undefined,
    staleTime: 5_000,
    refetchOnWindowFocus: false,
  });

  const hasMore =
    query.data?.pages[query.data.pages.length - 1]?.hasMore ?? false;

  const allMessages = useMemo(() => {
    const rows = query.data?.pages.flatMap((page) => page.messages) ?? [];
    return [...rows].sort(
      (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime(),
    );
  }, [query.data]);

  useEffect(() => {
    const node = scrollRef.current;
    if (!node) return;

    const handleScroll = () => {
      setIsAtTop(node.scrollTop <= 12);
    };

    node.addEventListener("scroll", handleScroll);
    handleScroll();

    return () => node.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (autoScrollDone.current) return;
    if (!query.data || query.isFetching) return;

    const node = scrollRef.current;
    if (!node) return;

    node.scrollTo({ top: node.scrollHeight });
    autoScrollDone.current = true;
  }, [query.data, query.isFetching]);

  const handleLoadMore = () => {
    if (!hasMore || query.isFetchingNextPage) return;

    if (!isAtTop) {
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    query.fetchNextPage();
  };

  return (
    <div className="flex min-h-screen justify-center bg-slate-100 px-4 py-6">
      <div className="flex w-full max-w-5xl flex-col gap-4">
        <header className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
            <MessageSquare className="h-5 w-5" />
          </span>
          <div>
            <div className="text-lg font-semibold text-slate-900">群聊记录</div>
            <p className="text-sm text-slate-600">只读模式，最新消息在底部</p>
          </div>
        </header>

        <div className="relative flex h-[calc(100vh-160px)] flex-col overflow-hidden rounded-3xl bg-white shadow-lg ring-1 ring-slate-200">
          <div
            ref={scrollRef}
            className="relative flex flex-1 flex-col overflow-y-auto"
          >
            {hasMore ? (
              <div className="sticky top-0 z-10 flex justify-center bg-gradient-to-b from-white via-white/95 to-transparent px-4 py-3">
                <button
                  onClick={handleLoadMore}
                  disabled={query.isFetchingNextPage || !hasMore || !isAtTop}
                  className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
                >
                  {query.isFetchingNextPage ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : null}
                  {isAtTop ? "加载更早的消息" : "滑到顶部后可加载"}
                </button>
              </div>
            ) : null}

            <div className="flex flex-1 flex-col gap-3 px-4 pb-6 pt-2">
              {query.isLoading ? (
                <LoadingState />
              ) : query.isError ? (
                <ErrorState onRetry={() => query.refetch()} />
              ) : allMessages.length === 0 ? (
                <EmptyState hasMore={hasMore} onLoadMore={handleLoadMore} />
              ) : (
                allMessages.map((item) => (
                  <MessageBubble key={item.id} message={item} />
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function MessageBubble({ message }: { message: MessagePayload }) {
  const segments = normalizeSegments(message.message);

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-slate-50 px-4 py-3 shadow-sm ring-1 ring-slate-200">
      <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
        <div className="flex items-center gap-2 text-slate-700">
          <span className="font-semibold">
            {message.user_nickname || `用户 ${message.user_id}`}
          </span>
          {message.user_role ? (
            <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-medium text-indigo-700">
              {message.user_role}
            </span>
          ) : null}
          {message.isEssence ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-700">
              精华
            </span>
          ) : null}
        </div>
        <span>{formatTime(message.time)}</span>
      </div>

      {message.recalled ? (
        <div className="text-xs font-medium text-amber-700">已撤回</div>
      ) : (
        <div className="text-sm leading-relaxed text-slate-800">{segments}</div>
      )}
    </div>
  );
}

function LoadingState() {
  return (
    <div className="flex flex-1 items-center justify-center text-sm text-slate-500">
      正在加载消息...
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-center gap-2 py-10 text-sm text-slate-600">
      <div className="text-slate-800">加载失败，请重试</div>
      <button
        onClick={onRetry}
        className="rounded-full bg-slate-900 px-3 py-1.5 text-white shadow-sm hover:bg-slate-800"
      >
        重新加载
      </button>
    </div>
  );
}

function EmptyState({
  hasMore,
  onLoadMore,
}: {
  hasMore: boolean;
  onLoadMore: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-slate-600">
      <div>最近 24 小时内没有消息</div>
      {hasMore ? (
        <button
          onClick={onLoadMore}
          className="rounded-full bg-slate-900 px-4 py-2 text-white shadow-sm hover:bg-slate-800"
        >
          加载更早的消息
        </button>
      ) : null}
    </div>
  );
}

function normalizeSegments(payload: OB11MessageData[] | string): ReactNode {
  if (typeof payload === "string") {
    return payload;
  }

  if (!Array.isArray(payload)) return <></>;

  return (
    <>
      {payload.map((segment, index) => {
        switch (segment.type) {
          case OB11MessageDataType.text:
            return <span key={index}>{segment.data.text}</span>;
          case OB11MessageDataType.image:
            return (
              <img
                src={`/api/proxy?url=${encodeURIComponent(segment.data.url || segment.data.file)}`}
                alt={segment.data.summary || "图片"}
                key={index}
                className="inline-block max-h-40 max-w-xs"
              />
            );
          default:
            return (
              <span key={index} className="text-amber-700">
                [不支持的消息类型: {segment.type}]
              </span>
            );
        }
      })}
    </>
  );
}

function formatTime(value: string) {
  const date = new Date(value);
  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

async function fetchMessages(before?: string) {
  const params = new URLSearchParams();
  if (before) params.set("before", before);
  const query = params.toString();
  const res = await fetch(`/api/messages${query ? `?${query}` : ""}`);

  if (!res.ok) {
    throw new Error("Failed to load messages");
  }

  return (await res.json()) as MessagesResponse;
}
