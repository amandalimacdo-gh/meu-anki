import { NextResponse } from "next/server";
import { body, fail, ok } from "@/lib/api";
import { exportAll, importAll } from "@/lib/queries";

export async function GET() {
  const data = await exportAll();
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(JSON.stringify(data), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="meu-anki-backup-${stamp}.json"`,
    },
  });
}

export async function POST(req: Request) {
  const data = await body(req);
  try {
    return ok(await importAll(data));
  } catch (e: any) {
    return fail(e.message || "Falha ao importar.");
  }
}
