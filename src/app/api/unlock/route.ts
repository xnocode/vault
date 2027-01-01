import { NextResponse } from "next/server";
import {
  SITE_LOCK_COOKIE,
  SITE_LOCK_MAX_AGE,
  createUnlockToken,
  verifySiteLockPassword,
} from "@/lib/site-lock";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const rl = rateLimit(`unlock:${getClientIp(request)}`, 10, 15 * 60 * 1000);
  if (!rl.ok) return tooManyRequests(rl.retryAfter);

  try {
    const body = (await request.json().catch(() => null)) as
      | { password?: string; session?: boolean }
      | null;
    const password = typeof body?.password === "string" ? body.password : "";
    const sessionOnly = body?.session === true;

    if (!password) {
      return NextResponse.json(
        { error: "Password is required." },
        { status: 400 }
      );
    }

    if (!verifySiteLockPassword(password)) {
      return NextResponse.json(
        { error: "Incorrect password." },
        { status: 401 }
      );
    }

    const token = await createUnlockToken();
    const res = NextResponse.json({ ok: true });
    res.cookies.set(SITE_LOCK_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      ...(sessionOnly ? {} : { maxAge: SITE_LOCK_MAX_AGE }),
    });
    return res;
  } catch {
    return NextResponse.json(
      { error: "Unable to verify password right now." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SITE_LOCK_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
