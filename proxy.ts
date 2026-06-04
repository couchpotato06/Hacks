import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const COOKIE_NAME = "mm_session";

const PUBLIC_PATHS = new Set(["/login", "/api/auth/login", "/api/auth/signup"]);

function getSecret(): Uint8Array {
  const raw =
    process.env.AUTH_SECRET ??
    "dev-only-secret-change-me-please-32bytes-min-xxxxxxxxxxxxxxxxxxxxx";
  return new TextEncoder().encode(raw);
}

async function isValidSession(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  try {
    await jwtVerify(token, getSecret());
    return true;
  } catch {
    return false;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const authed = await isValidSession(token);

  // Public paths are always allowed. The /login page itself decides whether to
  // bounce an already-logged-in user to the dashboard — done in the page so it
  // can verify the user actually exists in Redis (a JWT alone isn't enough).
  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  if (!authed) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|favicon.ico|.*\\.svg).*)"],
};
