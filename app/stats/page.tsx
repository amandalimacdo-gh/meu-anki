import { statsData } from "@/lib/queries";
import { dayLabel } from "@/lib/time";

export const dynamic = "force-dynamic";

function shortDate(day: number) {
  const [, m, d] = dayLabel(day).split("-");
  return `${d}/${m}`;
}

export default async function StatsPage() {
  const s = await statsData();
  const maxDaily = Math.max(1, ...s.days.map((d) => d.total));
  const maxFc = Math.max(1, ...s.forecast.map((d) => d.n));
  const sum30 = s.days.reduce((a, d) => a + d.total, 0);
  const todayRow = s.days[s.days.length - 1];

  return (
    <main className="shell">
      <h1>Estatísticas</h1>

      <div className="stats-grid" style={{ margin: "12px 0" }}>
        <div className="card stat"><div className="muted small">Revisões hoje</div><div className="v">{todayRow.total}</div></div>
        <div className="card stat"><div className="muted small">Sequência</div><div className="v">{s.streak} {s.streak === 1 ? "dia" : "dias"}</div></div>
        <div className="card stat">
          <div className="muted small">Retenção (30 dias)</div>
          <div className="v">{s.retention === null ? "—" : `${Math.round(s.retention * 100)}%`}</div>
          <div className="muted small">{s.retentionSample} revisões de cards maduros/jovens</div>
        </div>
        <div className="card stat"><div className="muted small">Revisões (30 dias)</div><div className="v">{sum30}</div></div>
      </div>

      <h2>Revisões por dia (30 dias)</h2>
      <div className="card">
        <div className="bars">
          {s.days.map((d) => (
            <div key={d.day} className={`bar ${d.total === 0 ? "zero" : ""}`} style={{ height: `${(d.total / maxDaily) * 100}%` }} title={`${shortDate(d.day)}: ${d.total} (${d.total - d.correct} erros)`}>
              {d.total > d.correct && <div className="wrong" style={{ height: `${((d.total - d.correct) / d.total) * 100}%` }} />}
            </div>
          ))}
        </div>
        <div className="axis"><span>{shortDate(s.days[0].day)}</span><span>vermelho = erros</span><span>hoje</span></div>
      </div>

      <h2>Previsão de revisões (próximos 30 dias)</h2>
      <div className="card">
        <div className="bars">
          {s.forecast.map((d) => (
            <div key={d.day} className={`bar ${d.n === 0 ? "zero" : ""}`} style={{ height: `${(d.n / maxFc) * 100}%`, background: "var(--review)" }} title={`${shortDate(d.day)}: ${d.n}`} />
          ))}
        </div>
        <div className="axis"><span>hoje</span><span>só cards em revisão</span><span>{shortDate(s.forecast[s.forecast.length - 1].day)}</span></div>
      </div>

      <h2>Seus cards</h2>
      <div className="stats-grid">
        <div className="card stat"><div className="muted small">Total</div><div className="v">{s.totals.total}</div></div>
        <div className="card stat"><div className="muted small">Novos</div><div className="v c-new">{s.totals.newCards}</div></div>
        <div className="card stat"><div className="muted small">Aprendendo</div><div className="v c-learn">{s.totals.learning}</div></div>
        <div className="card stat"><div className="muted small">Jovens (&lt; 21 dias)</div><div className="v c-review">{s.totals.young}</div></div>
        <div className="card stat"><div className="muted small">Maduros (≥ 21 dias)</div><div className="v c-review">{s.totals.mature}</div></div>
        <div className="card stat"><div className="muted small">Suspensos</div><div className="v">{s.totals.suspended}</div></div>
        <div className="card stat"><div className="muted small">Sanguessugas</div><div className="v">{s.totals.leeches}</div></div>
      </div>
    </main>
  );
}
