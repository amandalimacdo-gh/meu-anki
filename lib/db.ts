import { neon } from "@neondatabase/serverless";

// Postgres serverless (Neon). A Vercel preenche DATABASE_URL quando você conecta o Neon ao projeto.

const SCHEMA = [
  `create table if not exists decks (
     id serial primary key,
     name text not null,
     new_per_day int not null default 20,
     created_at timestamptz not null default now()
   )`,
  `create table if not exists cards (
     id serial primary key,
     deck_id int not null references decks(id) on delete cascade,
     front text not null,
     back text not null,
     state smallint not null default 0,
     step int not null default 0,
     due_at timestamptz,
     due_day int,
     ivl int not null default 0,
     ease int not null default 250,
     reps int not null default 0,
     lapses int not null default 0,
     suspended boolean not null default false,
     leech boolean not null default false,
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now(),
     last_review timestamptz
   )`,
  `alter table decks add column if not exists parent_id int references decks(id) on delete cascade`,
  `create index if not exists decks_parent_idx on decks(parent_id)`,
  `create index if not exists cards_deck_idx on cards(deck_id)`,
  `create index if not exists cards_state_due_idx on cards(state, due_day)`,
  `create table if not exists revlog (
     id bigserial primary key,
     card_id int not null,
     deck_id int not null,
     reviewed_at timestamptz not null default now(),
     day int not null,
     rating smallint not null,
     state_before smallint not null,
     ivl_after int not null,
     ease_after int not null,
     prev jsonb
   )`,
  `create index if not exists revlog_day_idx on revlog(day)`,
  `create index if not exists revlog_card_idx on revlog(card_id)`,
  `create table if not exists settings (
     key text primary key,
     value jsonb not null
   )`,
  `create table if not exists push_subs (
     endpoint text primary key,
     data jsonb not null,
     created_at timestamptz not null default now()
   )`,
];

let client: any = null;
function raw(): any {
  if (!client) {
    const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!url) throw new Error("DATABASE_URL não configurada. Veja o README.");
    client = neon(url);
  }
  return client;
}

let ready: Promise<void> | null = null;
function init(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      for (const stmt of SCHEMA) await raw().query(stmt);
    })().catch((e) => {
      ready = null;
      throw e;
    });
  }
  return ready;
}

// sql`select ... ${valor}`
export async function sql(strings: TemplateStringsArray, ...values: any[]): Promise<any[]> {
  await init();
  return raw()(strings, ...values);
}

// query("select ... where id = $1", [1])
export async function query(text: string, params: any[] = []): Promise<any[]> {
  await init();
  return raw().query(text, params);
}

// Várias instruções na mesma transação: tx((s) => [s`update ...`, s`insert ...`])
export async function tx(build: (s: any) => any[]): Promise<any[]> {
  await init();
  const s = raw();
  return s.transaction(build(s));
}
