import { handle } from "hono/vercel";
import { app } from "~/app";

export type { AppType } from "~/app";

export const runtime = "nodejs";

export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const DELETE = handle(app);
export const PATCH = handle(app);
