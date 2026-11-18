import { ok, toId } from "@/lib/api";
import { studyQueue } from "@/lib/queries";

export async function GET(req: Request) {
  const deck = new URL(req.url).searchParams.get("deck");
  return ok(await studyQueue(deck && deck !== "all" ? toId(deck) : null));
}
