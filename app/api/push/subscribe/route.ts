import { body, fail, ok } from "@/lib/api";
import { query } from "@/lib/db";

export async function POST(req: Request) {
  const sub = await body<any>(req);
  if (!sub?.endpoint) return fail("Inscrição inválida.");
  await query(
    `insert into push_subs (endpoint, data) values ($1, $2::jsonb)
     on conflict (endpoint) do update set data = excluded.data`,
    [sub.endpoint, JSON.stringify(sub)],
  );
  return ok();
}

export async function DELETE(req: Request) {
  const { endpoint } = await body<{ endpoint?: string }>(req);
  if (endpoint) await query(`delete from push_subs where endpoint = $1`, [endpoint]);
  return ok();
}
