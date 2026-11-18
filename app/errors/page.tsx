import { errorsData } from "@/lib/queries";
import CardRow from "@/components/CardRow";

export const dynamic = "force-dynamic";

export default async function ErrorsPage() {
  const { todayErrors, items } = await errorsData();
  const week = items.filter((i) => i.recentErrors > 0);
  const history = items.filter((i) => i.recentErrors === 0);

  return (
    <main className="shell">
      <h1>Erros</h1>
      <p className="muted">
        Cards que você errou. Os erros são reagendados automaticamente (o card volta em minutos e depois com intervalo menor),
        mas aqui você acompanha os mais problemáticos.
      </p>

      <div className="stats-grid" style={{ marginBottom: 8 }}>
        <div className="card stat"><div className="muted small">Erros hoje</div><div className="v c-learn">{todayErrors}</div></div>
        <div className="card stat"><div className="muted small">Cards errados (7 dias)</div><div className="v">{week.length}</div></div>
        <div className="card stat"><div className="muted small">Já erraram alguma vez</div><div className="v">{items.length}</div></div>
      </div>

      <h2>Últimos 7 dias</h2>
      {week.length === 0 && <p className="muted">Nenhum erro nos últimos 7 dias. 👏</p>}
      {week.map((c) => (
        <div key={c.id}>
          <div className="muted small" style={{ margin: "8px 0 4px" }}>
            {c.recentErrors} {c.recentErrors === 1 ? "erro" : "erros"} na semana
          </div>
          <CardRow card={c} showDeck />
        </div>
      ))}

      {history.length > 0 && (
        <>
          <h2>Histórico (mais erros primeiro)</h2>
          {history.map((c) => (
            <CardRow key={c.id} card={c} showDeck />
          ))}
        </>
      )}
    </main>
  );
}
