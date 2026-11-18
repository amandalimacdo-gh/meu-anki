import { sql, query, tx } from "./db";
import { DEFAULT_OPTIONS, schedule, type Options, type Rating, type SchedCard } from "./scheduler";
import { dayNumber } from "./time";

export interface CardDTO {
  id: number;
  deckId: number;
  front: string;
  back: string;
  state: 0 | 1 | 2 | 3;
  step: number;
  dueAt: string | null;
  dueDay: number | null;
  interval: number;
  ease: number;
  reps: number;
  lapses: number;
  suspended: boolean;
  leech: boolean;
  lastReview: string | null;
  deckName?: string;
}

const iso = (v: any): string | null => (v ? new Date(v).toISOString() : null);

export function mapCard(r: any): CardDTO {
  return {
    id: r.id,
    deckId: r.deck_id,
    front: r.front,
    back: r.back,
    state: r.state,
    step: r.step,
    dueAt: iso(r.due_at),
    dueDay: r.due_day,
    interval: r.ivl,
    ease: r.ease,
    reps: r.reps,
    lapses: r.lapses,
    suspended: r.suspended,
    leech: r.leech,
    lastReview: iso(r.last_review),
    deckName: r.deck_name,
  };
}

function toSched(r: any): SchedCard {
  return {
    state: r.state,
    step: r.step,
    dueAt: r.due_at ? new Date(r.due_at) : null,
    dueDay: r.due_day,
    interval: r.ivl,
    ease: r.ease,
    reps: r.reps,
    lapses: r.lapses,
  };
}

// ---------------------------------------------------------------- opções

export async function getOptions(): Promise<Options> {
  const rows = await sql`select value from settings where key = 'options'`;
  return { ...DEFAULT_OPTIONS, ...(rows[0]?.value ?? {}) };
}

export async function saveOptions(o: Partial<Options>): Promise<Options> {
  const merged = { ...(await getOptions()), ...o };
  await query(
    `insert into settings (key, value) values ('options', $1::jsonb)
     on conflict (key) do update set value = excluded.value`,
    [JSON.stringify(merged)],
  );
  return merged;
}

// ---------------------------------------------------------------- baralhos

export interface DeckSummary {
  id: number;
  name: string;
  newPerDay: number;
  total: number;
  newCount: number; // novos disponíveis hoje (respeita o limite diário)
  learnCount: number;
  reviewCount: number;
}

async function introducedToday(today: number): Promise<Record<number, number>> {
  const rows = await sql`
    select deck_id, count(distinct card_id) as n
    from revlog where day = ${today} and state_before = 0 group by deck_id`;
  const out: Record<number, number> = {};
  for (const r of rows) out[r.deck_id] = Number(r.n);
  return out;
}

export async function deckSummaries(): Promise<DeckSummary[]> {
  const now = new Date();
  const today = dayNumber(now);
  const lookahead = new Date(now.getTime() + 20 * 60_000).toISOString();
  const rows = await query(
    `select d.id, d.name, d.new_per_day,
       count(c.id) as total,
       count(c.id) filter (where c.state = 0 and not c.suspended) as new_count,
       count(c.id) filter (where c.state in (1,3) and not c.suspended and c.due_at <= $1::timestamptz) as learn_count,
       count(c.id) filter (where c.state = 2 and not c.suspended and c.due_day <= $2) as review_count
     from decks d left join cards c on c.deck_id = d.id
     group by d.id order by lower(d.name)`,
    [lookahead, today],
  );
  const intro = await introducedToday(today);
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    newPerDay: r.new_per_day,
    total: Number(r.total),
    newCount: Math.min(Number(r.new_count), Math.max(0, r.new_per_day - (intro[r.id] ?? 0))),
    learnCount: Number(r.learn_count),
    reviewCount: Number(r.review_count),
  }));
}

export async function getDeck(id: number) {
  const rows = await sql`select * from decks where id = ${id}`;
  if (!rows[0]) return null;
  return { id: rows[0].id as number, name: rows[0].name as string, newPerDay: rows[0].new_per_day as number };
}

export async function createDeck(name: string) {
  const rows = await sql`insert into decks (name) values (${name}) returning id`;
  return rows[0].id as number;
}

export async function updateDeck(id: number, patch: { name?: string; newPerDay?: number }) {
  await sql`update decks set
      name = coalesce(${patch.name ?? null}, name),
      new_per_day = coalesce(${patch.newPerDay ?? null}, new_per_day)
    where id = ${id}`;
}

export async function deleteDeck(id: number) {
  await sql`delete from decks where id = ${id}`;
}

// ---------------------------------------------------------------- cards

export async function listCards(deckId: number, search = "", limit = 500): Promise<CardDTO[]> {
  const like = `%${search.replace(/[%_\\]/g, (m) => "\\" + m)}%`;
  const rows = await query(
    `select * from cards where deck_id = $1 and ($2 = '%%' or front ilike $2 or back ilike $2)
     order by id desc limit $3`,
    [deckId, like, limit],
  );
  return rows.map(mapCard);
}

export async function createCards(deckId: number, items: { front: string; back: string }[], reverse = false) {
  const list = items
    .map((i) => ({ front: String(i.front ?? "").trim(), back: String(i.back ?? "").trim() }))
    .filter((i) => i.front && i.back);
  const all = reverse ? [...list, ...list.map((i) => ({ front: i.back, back: i.front }))] : list;
  if (all.length === 0) return 0;
  await query(
    `insert into cards (deck_id, front, back)
     select $1::int, x.front, x.back from jsonb_to_recordset($2::jsonb) as x(front text, back text)`,
    [deckId, JSON.stringify(all)],
  );
  return all.length;
}

export async function updateCard(id: number, patch: { front?: string; back?: string; suspended?: boolean }) {
  await sql`update cards set
      front = coalesce(${patch.front ?? null}, front),
      back = coalesce(${patch.back ?? null}, back),
      suspended = coalesce(${patch.suspended ?? null}, suspended),
      updated_at = now()
    where id = ${id}`;
}

export async function deleteCard(id: number) {
  await sql`delete from cards where id = ${id}`;
}

// Reforçar: o card volta para a fila de reaprendizado agora.
export async function reinforceCard(id: number) {
  await sql`update cards set state = 3, step = 0, due_at = now(), due_day = null, updated_at = now()
            where id = ${id} and state in (1, 2, 3)`;
}

// Esquecer: o card volta a ser "novo".
export async function forgetCard(id: number) {
  await sql`update cards set state = 0, step = 0, due_at = null, due_day = null, ivl = 0, ease = 250,
            reps = 0, lapses = 0, leech = false, updated_at = now() where id = ${id}`;
}

// ---------------------------------------------------------------- estudo

export async function studyQueue(deckId: number | null) {
  const now = new Date();
  const today = dayNumber(now);
  const options = await getOptions();
  const lookahead = new Date(now.getTime() + 20 * 60_000).toISOString();

  const decks = deckId ? await sql`select * from decks where id = ${deckId}` : await sql`select * from decks`;
  const ids: number[] = decks.map((d) => d.id);
  const title = deckId ? (decks[0]?.name ?? "Baralho") : "Todos os baralhos";
  if (ids.length === 0) {
    return { now: now.toISOString(), today, options, title, cards: [] as CardDTO[], newCount: 0 };
  }

  const learning = await query(
    `select * from cards where deck_id = any($1::int[]) and not suspended and state in (1,3)
       and due_at <= $2::timestamptz order by due_at limit 500`,
    [ids, lookahead],
  );
  const reviews = await query(
    `select * from cards where deck_id = any($1::int[]) and not suspended and state = 2 and due_day <= $2
     order by due_day, random() limit 1000`,
    [ids, today],
  );

  const intro = await introducedToday(today);
  const news: any[] = [];
  for (const d of decks) {
    const limit = Math.max(0, d.new_per_day - (intro[d.id] ?? 0));
    if (limit === 0) continue;
    const rows = await query(
      `select * from cards where deck_id = $1 and not suspended and state = 0 order by id limit $2`,
      [d.id, limit],
    );
    news.push(...rows);
  }

  return {
    now: now.toISOString(),
    today,
    options,
    title,
    cards: [...learning, ...reviews, ...news].map(mapCard),
    newCount: news.length,
  };
}

export async function applyReview(cardId: number, rating: Rating): Promise<CardDTO | null> {
  const rows = await sql`select * from cards where id = ${cardId}`;
  const row = rows[0];
  if (!row) return null;

  const now = new Date();
  const today = dayNumber(now);
  const o = await getOptions();
  const after = schedule(toSched(row), rating, o, now, today);
  const leech = row.leech || after.lapses >= o.leechThreshold;
  const prev = {
    state: row.state,
    step: row.step,
    due_at: row.due_at ? new Date(row.due_at).toISOString() : null,
    due_day: row.due_day,
    ivl: row.ivl,
    ease: row.ease,
    reps: row.reps,
    lapses: row.lapses,
    leech: row.leech,
    last_review: row.last_review ? new Date(row.last_review).toISOString() : null,
  };

  await tx((s) => [
    s`update cards set state = ${after.state}, step = ${after.step},
        due_at = ${after.dueAt ? after.dueAt.toISOString() : null}::timestamptz,
        due_day = ${after.dueDay}::int, ivl = ${after.interval}, ease = ${after.ease},
        reps = ${after.reps}, lapses = ${after.lapses}, leech = ${leech},
        last_review = ${now.toISOString()}::timestamptz, updated_at = now()
      where id = ${cardId}`,
    s`insert into revlog (card_id, deck_id, reviewed_at, day, rating, state_before, ivl_after, ease_after, prev)
      values (${cardId}, ${row.deck_id}, ${now.toISOString()}::timestamptz, ${today}, ${rating}, ${row.state},
              ${after.interval}, ${after.ease}, ${JSON.stringify(prev)}::jsonb)`,
  ]);

  const out = await sql`select * from cards where id = ${cardId}`;
  return mapCard(out[0]);
}

// Desfaz a última resposta.
export async function undoLastReview(): Promise<CardDTO | null> {
  const last = (await sql`select * from revlog order by id desc limit 1`)[0];
  if (!last || !last.prev) return null;
  const p = last.prev;
  await tx((s) => [
    s`update cards set state = ${p.state}, step = ${p.step}, due_at = ${p.due_at}::timestamptz,
        due_day = ${p.due_day}::int, ivl = ${p.ivl}, ease = ${p.ease}, reps = ${p.reps},
        lapses = ${p.lapses}, leech = ${p.leech}, last_review = ${p.last_review}::timestamptz,
        updated_at = now()
      where id = ${last.card_id}`,
    s`delete from revlog where id = ${last.id}`,
  ]);
  const out = await sql`select * from cards where id = ${last.card_id}`;
  return out[0] ? mapCard(out[0]) : null;
}

// ---------------------------------------------------------------- erros

export async function errorsData() {
  const today = dayNumber();
  const rows = await query(
    `select c.*, d.name as deck_name, coalesce(r.n, 0) as recent_errors, r.last_error
     from cards c
     join decks d on d.id = c.deck_id
     left join (
       select card_id, count(*) as n, max(reviewed_at) as last_error
       from revlog where rating = 1 and day >= $1 group by card_id
     ) r on r.card_id = c.id
     where c.lapses > 0 or r.n > 0
     order by coalesce(r.n, 0) desc, c.lapses desc, c.id desc
     limit 300`,
    [today - 6],
  );
  const todayErrors = await sql`select count(*) as n from revlog where day = ${today} and rating = 1`;
  return {
    todayErrors: Number(todayErrors[0].n),
    items: rows.map((r) => ({
      ...mapCard(r),
      recentErrors: Number(r.recent_errors),
      lastError: iso(r.last_error),
    })),
  };
}

// ---------------------------------------------------------------- estatísticas

export async function statsData() {
  const today = dayNumber();

  const daily = await sql`
    select day, count(*) as total, count(*) filter (where rating > 1) as correct
    from revlog where day >= ${today - 29} group by day order by day`;

  const ret = await sql`
    select count(*) as total, count(*) filter (where rating > 1) as correct
    from revlog where day >= ${today - 29} and state_before = 2`;

  const forecast = await sql`
    select greatest(due_day, ${today}) as d, count(*) as n
    from cards where state = 2 and not suspended and due_day <= ${today + 29}
    group by 1 order by 1`;

  const totals = await sql`
    select count(*) as total,
      count(*) filter (where state = 0) as new_cards,
      count(*) filter (where state in (1,3)) as learning,
      count(*) filter (where state = 2 and ivl < 21) as young,
      count(*) filter (where state = 2 and ivl >= 21) as mature,
      count(*) filter (where suspended) as suspended,
      count(*) filter (where leech) as leeches
    from cards`;

  const allDays = await sql`select distinct day from revlog where day >= ${today - 400} order by day desc`;
  const set = new Set<number>(allDays.map((r) => r.day));
  let streak = 0;
  let cursor = set.has(today) ? today : today - 1;
  while (set.has(cursor)) {
    streak++;
    cursor--;
  }

  const dailyMap = new Map<number, { total: number; correct: number }>();
  for (const r of daily) dailyMap.set(r.day, { total: Number(r.total), correct: Number(r.correct) });
  const days = [];
  for (let d = today - 29; d <= today; d++) days.push({ day: d, ...(dailyMap.get(d) ?? { total: 0, correct: 0 }) });

  const fMap = new Map<number, number>();
  for (const r of forecast) fMap.set(r.d, Number(r.n));
  const fc = [];
  for (let d = today; d <= today + 29; d++) fc.push({ day: d, n: fMap.get(d) ?? 0 });

  const t = totals[0];
  return {
    today,
    days,
    forecast: fc,
    retention: Number(ret[0].total) > 0 ? Number(ret[0].correct) / Number(ret[0].total) : null,
    retentionSample: Number(ret[0].total),
    streak,
    totals: {
      total: Number(t.total),
      newCards: Number(t.new_cards),
      learning: Number(t.learning),
      young: Number(t.young),
      mature: Number(t.mature),
      suspended: Number(t.suspended),
      leeches: Number(t.leeches),
    },
  };
}

// ---------------------------------------------------------------- backup

export async function exportAll() {
  const [decks, cards, revlog, options] = await Promise.all([
    sql`select * from decks order by id`,
    sql`select * from cards order by id`,
    sql`select * from revlog order by id`,
    getOptions(),
  ]);
  return { app: "meu-anki", version: 1, exportedAt: new Date().toISOString(), options, decks, cards, revlog };
}

const CARD_COLS = `deck_id int, front text, back text, state smallint, step int, due_at timestamptz, due_day int,
  ivl int, ease int, reps int, lapses int, suspended boolean, leech boolean, created_at timestamptz,
  last_review timestamptz`;

// Se o banco está vazio, restaura tudo (com histórico). Senão, adiciona como baralhos novos.
export async function importAll(data: any): Promise<{ mode: "restore" | "merge"; decks: number; cards: number }> {
  if (!data || data.app !== "meu-anki" || !Array.isArray(data.decks) || !Array.isArray(data.cards)) {
    throw new Error("Arquivo de backup inválido.");
  }
  const empty = Number((await sql`select count(*) as n from decks`)[0].n) === 0;

  if (empty) {
    await query(
      `insert into decks (id, name, new_per_day, created_at)
       select id, name, new_per_day, created_at from jsonb_to_recordset($1::jsonb)
       as x(id int, name text, new_per_day int, created_at timestamptz)`,
      [JSON.stringify(data.decks)],
    );
    if (data.cards.length) {
      await query(
        `insert into cards (id, deck_id, front, back, state, step, due_at, due_day, ivl, ease, reps, lapses,
                            suspended, leech, created_at, last_review)
         select id, deck_id, front, back, state, step, due_at, due_day, ivl, ease, reps, lapses, suspended, leech,
                coalesce(created_at, now()), last_review
         from jsonb_to_recordset($1::jsonb) as x(id int, ${CARD_COLS})`,
        [JSON.stringify(data.cards)],
      );
    }
    if (Array.isArray(data.revlog) && data.revlog.length) {
      await query(
        `insert into revlog (id, card_id, deck_id, reviewed_at, day, rating, state_before, ivl_after, ease_after, prev)
         select id, card_id, deck_id, reviewed_at, day, rating, state_before, ivl_after, ease_after, prev
         from jsonb_to_recordset($1::jsonb) as x(id bigint, card_id int, deck_id int, reviewed_at timestamptz,
           day int, rating smallint, state_before smallint, ivl_after int, ease_after int, prev jsonb)`,
        [JSON.stringify(data.revlog)],
      );
    }
    await sql`select setval(pg_get_serial_sequence('decks','id'), (select coalesce(max(id),0)+1 from decks), false)`;
    await sql`select setval(pg_get_serial_sequence('cards','id'), (select coalesce(max(id),0)+1 from cards), false)`;
    await sql`select setval(pg_get_serial_sequence('revlog','id'), (select coalesce(max(id),0)+1 from revlog), false)`;
    if (data.options) await saveOptions(data.options);
    return { mode: "restore", decks: data.decks.length, cards: data.cards.length };
  }

  // modo "adicionar": cria baralhos novos e copia os cards com o agendamento
  const map = new Map<number, number>();
  for (const d of data.decks) {
    const r = await sql`insert into decks (name, new_per_day) values (${String(d.name) + " (importado)"}, ${d.new_per_day ?? 20}) returning id`;
    map.set(d.id, r[0].id);
  }
  const cards = data.cards
    .filter((c: any) => map.has(c.deck_id))
    .map((c: any) => ({ ...c, deck_id: map.get(c.deck_id) }));
  if (cards.length) {
    await query(
      `insert into cards (deck_id, front, back, state, step, due_at, due_day, ivl, ease, reps, lapses, suspended, leech,
                          created_at, last_review)
       select deck_id, front, back, state, step, due_at, due_day, ivl, ease, reps, lapses, suspended, leech,
              coalesce(created_at, now()), last_review
       from jsonb_to_recordset($1::jsonb) as x(${CARD_COLS})`,
      [JSON.stringify(cards)],
    );
  }
  return { mode: "merge", decks: data.decks.length, cards: cards.length };
}

// ---------------------------------------------------------------- push

export async function dueTotals() {
  const decks = await deckSummaries();
  return decks.reduce(
    (acc, d) => ({
      review: acc.review + d.reviewCount,
      learn: acc.learn + d.learnCount,
      fresh: acc.fresh + d.newCount,
    }),
    { review: 0, learn: 0, fresh: 0 },
  );
}
