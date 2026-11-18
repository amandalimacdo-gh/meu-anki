"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { previewLabels, type Options, type SchedCard } from "@/lib/scheduler";

interface QCard {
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
}

interface Payload {
  today: number;
  options: Options;
  title: string;
  cards: QCard[];
}

const LOOKAHEAD = 20 * 60_000;

function toSched(c: QCard): SchedCard {
  return {
    state: c.state,
    step: c.step,
    dueAt: c.dueAt ? new Date(c.dueAt) : null,
    dueDay: c.dueDay,
    interval: c.interval,
    ease: c.ease,
    reps: c.reps,
    lapses: c.lapses,
  };
}

// Ordem como no Anki: aprendizado que já venceu → revisões → novos → aprendizado que vence em até 20 min.
function pick(pool: QCard[]): QCard | null {
  const now = Date.now();
  const due = (c: QCard) => (c.dueAt ? new Date(c.dueAt).getTime() : 0);
  const learning = pool.filter((c) => c.state === 1 || c.state === 3).sort((a, b) => due(a) - due(b));
  const l1 = learning.find((c) => due(c) <= now);
  if (l1) return l1;
  const r = pool.find((c) => c.state === 2);
  if (r) return r;
  const n = pool.find((c) => c.state === 0);
  if (n) return n;
  return learning.find((c) => due(c) <= now + LOOKAHEAD) ?? null;
}

export default function StudyClient({ deck }: { deck: string }) {
  const [data, setData] = useState<Payload | null>(null);
  const [pool, setPool] = useState<QCard[]>([]);
  const [cur, setCur] = useState<QCard | null>(null);
  const [showBack, setShowBack] = useState(false);
  const [answered, setAnswered] = useState(0);
  const [canUndo, setCanUndo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/study?deck=${deck}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Falha ao carregar.");
      const d: Payload = await res.json();
      setData(d);
      setPool(d.cards);
      setCur(pick(d.cards));
      setShowBack(false);
      setCanUndo(false);
    } catch (e: any) {
      setError(e.message || "Erro de conexão.");
    } finally {
      setLoading(false);
    }
  }, [deck]);

  useEffect(() => {
    load();
  }, [load]);

  const labels = useMemo(() => {
    if (!cur || !data) return ["", "", "", ""];
    return previewLabels(toSched(cur), data.options, new Date(), data.today);
  }, [cur, data, showBack]);

  const counts = useMemo(() => {
    let n = 0, l = 0, r = 0;
    for (const c of pool) {
      if (c.state === 0) n++;
      else if (c.state === 2) r++;
      else l++;
    }
    return { n, l, r };
  }, [pool]);

  const answer = useCallback(
    async (rating: 1 | 2 | 3 | 4) => {
      if (!cur || busy) return;
      setBusy(true);
      setError("");
      try {
        const res = await fetch("/api/review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ cardId: cur.id, rating }),
        });
        if (!res.ok) throw new Error("Não consegui salvar a resposta. Tente de novo.");
        const { card } = (await res.json()) as { card: QCard };
        let next = pool.filter((c) => c.id !== card.id);
        const stillToday = card.state !== 2 && card.dueAt && new Date(card.dueAt).getTime() <= Date.now() + LOOKAHEAD;
        if (stillToday) next = [...next, card];
        setPool(next);
        setCur(pick(next));
        setShowBack(false);
        setAnswered((a) => a + 1);
        setCanUndo(true);
      } catch (e: any) {
        setError(e.message || "Erro de conexão.");
      } finally {
        setBusy(false);
      }
    },
    [cur, busy, pool],
  );

  const undo = useCallback(async () => {
    if (!canUndo || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/undo", { method: "POST" });
      if (!res.ok) throw new Error("Nada para desfazer.");
      const { card } = (await res.json()) as { card: QCard };
      const next = [card, ...pool.filter((c) => c.id !== card.id)];
      setPool(next);
      setCur(card);
      setShowBack(false);
      setAnswered((a) => Math.max(0, a - 1));
      setCanUndo(false);
    } catch (e: any) {
      setError(e.message || "Erro.");
    } finally {
      setBusy(false);
    }
  }, [canUndo, busy, pool]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (!cur) return;
      if (e.key === "z" || e.key === "Z") return void undo();
      if (!showBack) {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          setShowBack(true);
        }
        return;
      }
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        answer(3);
      } else if (["1", "2", "3", "4"].includes(e.key)) answer(Number(e.key) as 1 | 2 | 3 | 4);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cur, showBack, answer, undo]);

  if (loading) {
    return <div className="study"><p className="muted" style={{ margin: "30vh auto" }}>Carregando…</p></div>;
  }

  return (
    <div className="study">
      <div className="study-top">
        <Link href="/" className="btn small ghost">← Sair</Link>
        <div className="muted small grow" style={{ textAlign: "center", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {data?.title}
        </div>
        <button className="btn small ghost" onClick={undo} disabled={!canUndo || busy} title="Desfazer (Z)">↶ Desfazer</button>
      </div>

      <div className="counts" style={{ justifyContent: "center", marginBottom: 8 }}>
        <span className="c-new" title="Novos">{counts.n}</span>
        <span className="c-learn" title="Aprendendo">{counts.l}</span>
        <span className="c-review" title="Revisar">{counts.r}</span>
      </div>

      {error && <div className="error" style={{ textAlign: "center" }}>{error}</div>}

      {cur ? (
        <>
          <div className="card study-card">
            <div className="study-text">{cur.front}</div>
            {showBack && (
              <>
                <div className="divider" />
                <div className="study-text back">{cur.back}</div>
              </>
            )}
          </div>

          {!showBack ? (
            <button className="btn primary show" onClick={() => setShowBack(true)}>Mostrar resposta</button>
          ) : (
            <div className="answers">
              {(["Errei", "Difícil", "Bom", "Fácil"] as const).map((name, i) => (
                <button
                  key={name}
                  className={`ans ${["again", "hard", "good", "easy"][i]}`}
                  disabled={busy}
                  onClick={() => answer((i + 1) as 1 | 2 | 3 | 4)}
                >
                  <span className="t">{labels[i]}</span>
                  <span className="l">{name}</span>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="card study-card">
          <div className="study-text">🎉</div>
          <div>
            <strong>{answered > 0 ? "Sessão concluída!" : "Nada para estudar agora."}</strong>
            <p className="muted">
              {answered > 0 ? `Você respondeu ${answered} ${answered === 1 ? "card" : "cards"}.` : "Volte mais tarde."}
              {" "}Os próximos cards aparecem quando chegar a hora.
            </p>
          </div>
          <div className="row" style={{ justifyContent: "center" }}>
            <button className="btn" onClick={load}>Verificar de novo</button>
            <Link href="/" className="btn primary">Voltar aos baralhos</Link>
          </div>
        </div>
      )}
    </div>
  );
}
