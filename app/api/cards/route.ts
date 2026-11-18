import { body, fail, ok, toId } from "@/lib/api";
import { createCards } from "@/lib/queries";

export async function POST(req: Request) {
  const b = await body<{ deckId?: number; cards?: { front: string; back: string }[]; reverse?: boolean }>(req);
  const deckId = toId(String(b.deckId));
  if (!deckId) return fail("Baralho inválido.");
  if (!Array.isArray(b.cards) || b.cards.length === 0) return fail("Nenhum card enviado.");
  if (b.cards.length > 20000) return fail("Máximo de 20.000 cards por vez.");
  const n = await createCards(deckId, b.cards, !!b.reverse);
  if (n === 0) return fail("Preencha a frente e o verso.");
  return ok({ created: n });
}
