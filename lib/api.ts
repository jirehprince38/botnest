import { NextRequest, NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export const clientIp = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";

/** Wraps a route handler: uniform JSON errors, never leaks stack traces. */
export function route<C = unknown>(fn: (req: NextRequest, ctx: C) => Promise<Response | object>) {
  return async (req: NextRequest, ctx: C) => {
    try {
      const r = await fn(req, ctx);
      return r instanceof Response ? r : NextResponse.json(r);
    } catch (e) {
      if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) {
        const first = e.issues[0];
        return NextResponse.json({ error: `${first?.path.join(".") || "input"}: ${first?.message ?? "invalid"}` }, { status: 400 });
      }
      console.error(e);
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

export async function body<T>(req: Request, schema: ZodType<T, any, any>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
  return schema.parse(json);
}

export type Ctx = { params: { id: string } };
