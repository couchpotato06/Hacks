import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createUser, findUserByUsername } from "@/lib/db";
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
    const form = await req.formData().catch(() => null);
    username = String(form?.get("username") ?? "").trim();
    password = String(form?.get("password") ?? "");
  }

  if (username.length < 3 || username.length > 32) {
    return NextResponse.json(
      { error: "Username must be 3–32 characters." },
      { status: 400 },
    );
  }
  if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
    return NextResponse.json(
      { error: "Username can only contain letters, numbers, _ . -" },
      { status: 400 },
    );
  }
  if (password.length < 6) {
    return NextResponse.json(
      { error: "Password must be at least 6 characters." },
      { status: 400 },
    );
  }

  if (await findUserByUsername(username)) {
    return NextResponse.json({ error: "Username already taken." }, { status: 409 });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  let user;
  try {
    user = await createUser(username, passwordHash);
  } catch (err) {
    if ((err as Error).message === "USERNAME_TAKEN") {
      return NextResponse.json({ error: "Username already taken." }, { status: 409 });
    }
    throw err;
  }

  await createSession(user);
  if (!ct.includes("application/json")) {
    return NextResponse.redirect(new URL("/", req.url), { status: 303 });
  }
  return NextResponse.json({ ok: true, username: user.username });
}
