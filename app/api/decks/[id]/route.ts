import { body, fail, ok, toId } from "@/lib/api";
import { deleteDeck, updateDeck } from "@/lib/queries";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const id = toId((await params).id);
  if (!id) return fail("id inválido");
  const b = await body<{ name?: string; newPerDay?: number }>(req);
  const patch: { name?: string; newPerDay?: number } = {};
  if (typeof b.name === "string" && b.name.trim()) patch.name = b.name.trim();
  if (b.newPerDay !== undefined) {
    const n = Math.floor(Number(b.newPerDay));
    if (!Number.isFinite(n) || n < 0 || n > 9999) return fail("Limite diário inválido.");
    patch.newPerDay = n;
  }
  await updateDeck(id, patch);
  return ok();
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const id = toId((await params).id);
  if (!id) return fail("id inválido");
  await deleteDeck(id);
  return ok();
}
