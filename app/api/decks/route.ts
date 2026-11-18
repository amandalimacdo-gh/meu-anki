import { body, fail, ok } from "@/lib/api";
import { createDeck, deckSummaries } from "@/lib/queries";

export async function GET() {
  return ok(await deckSummaries());
}

export async function POST(req: Request) {
  const { name } = await body<{ name?: string }>(req);
  const clean = String(name ?? "").trim();
  if (!clean) return fail("Dê um nome ao baralho.");
  return ok({ id: await createDeck(clean) });
}
