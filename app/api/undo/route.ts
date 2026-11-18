import { fail, ok } from "@/lib/api";
import { undoLastReview } from "@/lib/queries";

export async function POST() {
  const card = await undoLastReview();
  if (!card) return fail("Nada para desfazer.", 404);
  return ok({ card });
}
