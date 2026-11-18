import { NextResponse } from "next/server";
import { COOKIE, SESSION_MAX_AGE, createSession, safeEqual } from "@/lib/auth";
import { body } from "@/lib/api";

export async function POST(req: Request) {
  const { password } = await body<{ password?: string }>(req);
  const expected = process.env.APP_PASSWORD;
  if (!expected) {
    return NextResponse.json({ error: "APP_PASSWORD não configurada no servidor." }, { status: 500 });
  }
  if (!password || !safeEqual(String(password), expected)) {
    await new Promise((r) => setTimeout(r, 600)); // atrasa tentativas de adivinhar a senha
    return NextResponse.json({ error: "Senha incorreta." }, { status: 401 });
  }
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, await createSession(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
