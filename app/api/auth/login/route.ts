import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { findUserByUsername } from "@/lib/db";
import { createSession } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const ct = req.headers.get("content-type") ?? "";
  let username = "";
  let password = "";
  if (ct.includes("application/json")) {
    const body = await req.json().catch(() => null);
    username = typeof body?.username === "string" ? body.username.trim() : "";
    password = typeof body?.password === "string" ? body.password : "";
  } else {
    // Form-encoded fallback for the case where the React form failed to hydrate.
    const form = await req.formData().catch(() => null);
    username = String(form?.get("username") ?? "").trim();
    password = String(form?.get("password") ?? "");
  }

  if (!username || !password) {
    return NextResponse.json({ error: "Username and password required." }, { status: 400 });
  }

  const user = await findUserByUsername(username);
  if (!user) {
    return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
  }
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    return NextResponse.json({ error: "Invalid username or password." }, { status: 401 });
  }

  await createSession(user);
  // If this was a form post (non-XHR), redirect to the dashboard so the
  // browser navigates instead of showing JSON.
  if (!ct.includes("application/json")) {
    return NextResponse.redirect(new URL("/", req.url), { status: 303 });
  }
  return NextResponse.json({ ok: true, username: user.username });
}
