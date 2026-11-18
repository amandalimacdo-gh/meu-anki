import Link from "next/link";
import { deckSummaries } from "@/lib/queries";
import NewDeck from "@/components/NewDeck";

export const dynamic = "force-dynamic";

function Counts({ n, l, r }: { n: number; l: number; r: number }) {
  return (
    <div className="counts">
      <span className={`c-new ${n ? "" : "zero"}`} title="Novos">{n}</span>
      <span className={`c-learn ${l ? "" : "zero"}`} title="Aprendendo">{l}</span>
      <span className={`c-review ${r ? "" : "zero"}`} title="Revisar">{r}</span>
    </div>
  );
}

export default async function Home() {
  let decks;
  try {
    decks = await deckSummaries();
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

  const totals = decks.reduce(
    (a, d) => ({ n: a.n + d.newCount, l: a.l + d.learnCount, r: a.r + d.reviewCount }),
    { n: 0, l: 0, r: 0 },
  );
  const anything = totals.n + totals.l + totals.r > 0;

  return (
    <main className="shell">
      <div className="row spread wrap" style={{ marginBottom: 16 }}>
        <div>
          <h1>Baralhos</h1>
          <div className="muted small">
            <span className="c-new">novos</span> · <span className="c-learn">aprendendo</span> · <span className="c-review">revisar</span>
          </div>
        </div>
        {decks.length > 0 && (
          <Link href="/study/all" className={`btn ${anything ? "primary" : ""}`}>
            Estudar tudo
          </Link>
        )}
      </div>

      {decks.length > 0 && (
        <div className={`card ${anything ? "banner" : ""}`} style={{ marginBottom: 16 }}>
          {anything ? (
            <>
              <strong>Hoje: </strong>
              {totals.r + totals.l} para revisar{totals.n > 0 && <> e {totals.n} novos</>}.
            </>
          ) : (
            <>🎉 Tudo em dia. Volte mais tarde para novas revisões.</>
          )}
        </div>
      )}

      {decks.length === 0 && <p className="muted">Nenhum baralho ainda. Crie o primeiro abaixo.</p>}

      {decks.map((d) => (
        <div key={d.id} className="card deck">
          <Link href={`/deck/${d.id}`} className="grow">
            <div className="name">{d.name}</div>
            <div className="muted small">{d.total} cards</div>
          </Link>
          <Counts n={d.newCount} l={d.learnCount} r={d.reviewCount} />
          <Link href={`/study/${d.id}`} className={`btn small ${d.newCount + d.learnCount + d.reviewCount > 0 ? "primary" : ""}`}>
            Estudar
          </Link>
        </div>
      ))}

      <h2>Novo baralho</h2>
      <NewDeck />
    </main>
  );
}
