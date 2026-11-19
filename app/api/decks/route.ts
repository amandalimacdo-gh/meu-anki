import { body, fail, ok } from "@/lib/api";
import { createDeck, deckSummaries } from "@/lib/queries";

export async function GET() {
  return ok(await deckSummaries());
}

export async function POST(req: Request) {
  const { name, parentId } = await body<{ name?: string; parentId?: number | null }>(req);
  const clean = String(name ?? "").trim();
  if (!clean) return fail("Dê um nome ao baralho.");
  if (clean.length > 120) return fail("Nome muito longo.");
  const pid = parentId === null || parentId === undefined ? null : Number(parentId);
  if (pid !== null && (!Number.isInteger(pid) || pid < 1)) return fail("Baralho pai inválido.");
  try {
    return ok({ id: await createDeck(clean, pid) });
  } catch (e: any) {
    return fail(e.message || "Erro ao criar.");
  }
}
