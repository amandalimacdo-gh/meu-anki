import { body, fail, ok, toId } from "@/lib/api";
import { applyReview } from "@/lib/queries";
import type { Rating } from "@/lib/scheduler";

export async function POST(req: Request) {
  const b = await body<{ cardId?: number; rating?: number }>(req);
  const id = toId(String(b.cardId));
  const rating = Number(b.rating);
  if (!id || ![1, 2, 3, 4].includes(rating)) return fail("Dados inválidos.");
  const card = await applyReview(id, rating as Rating);
  if (!card) return fail("Card não encontrado.", 404);
  return ok({ card });
}
