import { body, fail, ok, toId } from "@/lib/api";
import { deleteCard, forgetCard, reinforceCard, updateCard } from "@/lib/queries";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const id = toId((await params).id);
  if (!id) return fail("id inválido");
  const b = await body<{ front?: string; back?: string; suspended?: boolean; action?: string }>(req);

  if (b.action === "reinforce") {
    await reinforceCard(id);
    return ok();
  }
  if (b.action === "forget") {
    await forgetCard(id);
    return ok();
  }
  const patch: { front?: string; back?: string; suspended?: boolean } = {};
  if (typeof b.front === "string") {
    if (!b.front.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;/gi, " ").trim()) return fail("A frente não pode ficar vazia.");
    patch.front = b.front.trim();
  }
  if (typeof b.back === "string") {
    if (!b.back.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;/gi, " ").trim()) return fail("O verso não pode ficar vazio.");
    patch.back = b.back.trim();
  }
  if (typeof b.suspended === "boolean") patch.suspended = b.suspended;
  await updateCard(id, patch);
  return ok();
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const id = toId((await params).id);
  if (!id) return fail("id inválido");
  await deleteCard(id);
  return ok();
}
