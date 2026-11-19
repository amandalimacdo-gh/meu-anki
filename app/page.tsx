import Link from "next/link";
import { deckSummaries } from "@/lib/queries";
import { buildTree, flatten } from "@/lib/decks";
import { TZ } from "@/lib/time";
import NewDeck from "@/components/NewDeck";
import DeckTree from "@/components/DeckTree";
import Icon from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function Home() {
  let flat;
  try {
    flat = await deckSummaries();
  } catch (e: any) {
    return (
      <main className="shell">
        <h1>Configuração pendente</h1>
        <div className="card">
          <p className="error">Não consegui acessar o banco de dados: {e?.message}</p>
          <p className="muted">Confira a variável DATABASE_URL na Vercel (veja o README).</p>
        </div>
      </main>
    );
  }

  const tree = buildTree(flat);
  const totals = tree.reduce(
    (a, d) => ({ n: a.n + d.newAll, l: a.l + d.learnAll, r: a.r + d.reviewAll }),
    { n: 0, l: 0, r: 0 },
  );
  const due = totals.l + totals.r;
  const anything = totals.n + due > 0;
  const options = flatten(tree).map((d) => ({ id: d.id, path: d.path }));
  const today = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(new Date());

  return (
    <main className="shell">
      <header className="page-head">
        <div>
          <div className="eyebrow">{today}</div>
          <h1>Baralhos</h1>
        </div>
      </header>

      {tree.length > 0 && (
        <section className={`hero ${anything ? "" : "done"}`}>
          <div className="hero-text">
            <div className="hero-title">{anything ? "Estudo de hoje" : "Tudo em dia 🎉"}</div>
            <div className="hero-sub">
              {anything
                ? `${due} ${due === 1 ? "card" : "cards"} para revisar${totals.n ? ` e ${totals.n} novos` : ""}.`
                : "Volte mais tarde para novas revisões."}
            </div>
          </div>
          {anything && (
            <>
              <div className="hero-stats">
                <div className="hero-stat"><b>{totals.n}</b><span>novos</span></div>
                <div className="hero-stat"><b>{totals.l}</b><span>aprendendo</span></div>
                <div className="hero-stat"><b>{totals.r}</b><span>revisar</span></div>
              </div>
              <Link href="/study/all" className="btn hero-btn">
                <Icon name="play" /> Estudar tudo
              </Link>
            </>
          )}
        </section>
      )}

      <div className="section-head">
        <h2>Seus baralhos</h2>
        {tree.length > 0 && (
          <div className="legend">
            <span className="c-new"><i />novos</span>
            <span className="c-learn"><i />aprendendo</span>
            <span className="c-review"><i />revisar</span>
          </div>
        )}
      </div>

      {tree.length === 0 ? (
        <div className="card empty">
          <div className="empty-ico"><Icon name="decks" /></div>
          <strong>Nenhum baralho ainda</strong>
          <p className="muted small" style={{ marginTop: 4 }}>
            Comece criando uma disciplina (ex.: “Medicina”) e depois os assuntos dentro dela.
          </p>
        </div>
      ) : (
        <DeckTree nodes={tree} />
      )}

      <h2>Novo baralho</h2>
      <div className="card">
        <NewDeck options={options} />
      </div>
    </main>
  );
}
