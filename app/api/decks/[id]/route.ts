import { body, fail, ok, toId } from "@/lib/api";
import { deleteDeck, updateDeck } from "@/lib/queries";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const id = toId((await params).id);
  if (!id) return fail("id inválido");
  const b = await body<{ name?: string; newPerDay?: number; parentId?: number | null }>(req);
  const patch: { name?: string; newPerDay?: number; parentId?: number | null } = {};

  if (typeof b.name === "string" && b.name.trim()) patch.name = b.name.trim().slice(0, 120);
  if (b.newPerDay !== undefined) {
    const n = Number(b.newPerDay);
    if (!Number.isInteger(n) || n < 0 || n > 9999) return fail("Limite de novos por dia inválido.");
    patch.newPerDay = n;
  }
  if (b.parentId !== undefined) {
    if (b.parentId === null) patch.parentId = null;
    else {
      const p = Number(b.parentId);
      if (!Number.isInteger(p) || p < 1) return fail("Baralho pai inválido.");
      if (p === id) return fail("Um baralho não pode ficar dentro dele mesmo.");
      patch.parentId = p;
    }
  }

  try {
    await updateDeck(id, patch);
    return ok();
  } catch (e: any) {
    return fail(e.message || "Erro ao salvar.");
  }
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const id = toId((await params).id);
  if (!id) return fail("id inválido");
  await deleteDeck(id);
  return ok();
}
