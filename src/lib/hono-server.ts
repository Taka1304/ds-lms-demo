import "server-only";
import { env } from "@/lib/env";
import { hc } from "hono/client";
import { type AppType, app } from "~/app";

/**
 * サーバーコンポーネント用の API クライアント。
 * 自分自身への HTTP 通信をせず、同じプロセスの中で API を呼び出す。
 */
export const client = hc<AppType>(env.NEXT_PUBLIC_APP_URL, {
  fetch: (input: RequestInfo | URL, init?: RequestInit) => app.request(input, init),
});
