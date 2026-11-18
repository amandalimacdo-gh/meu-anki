import webpush from "web-push";
import { fail, ok } from "@/lib/api";
import { query } from "@/lib/db";
import { dueTotals } from "@/lib/queries";

export const dynamic = "force-dynamic";

// Chamado todo dia pelo cron da Vercel (veja vercel.json).
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return fail("não autorizado", 401);

  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return fail("Chaves VAPID não configuradas.", 500);
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || "mailto:admin@example.com", pub, priv);

  const t = await dueTotals();
  const total = t.review + t.learn;
  if (total + t.fresh === 0) return ok({ sent: 0, reason: "nada para estudar" });

  const parts: string[] = [];
  if (total > 0) parts.push(`${total} para revisar`);
  if (t.fresh > 0) parts.push(`${t.fresh} novos`);
  const payload = JSON.stringify({ title: "Hora de estudar", body: parts.join(" · "), url: "/" });

  const subs = await query(`select endpoint, data from push_subs`);
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification(s.data, payload);
      sent++;
    } catch (e: any) {
      if (e?.statusCode === 404 || e?.statusCode === 410) {
        await query(`delete from push_subs where endpoint = $1`, [s.endpoint]);
      }
    }
  }
  return ok({ sent });
}
