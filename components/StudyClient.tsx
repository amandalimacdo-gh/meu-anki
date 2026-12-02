"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { previewLabels, type Options, type SchedCard } from "@/lib/scheduler";
import Icon from "./Icons";
import { RichTextContent } from "./RichText";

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
  deckName?: string;
}

interface Payload {
  today: number;
  options: Options;
  title: string;
  cards: QCard[];
}

const LOOKAHEAD = 20 * 60_000;

const BUTTONS = [
  { name: "Errei", cls: "again" },
  { name: "Difícil", cls: "hard" },
  { name: "Bom", cls: "good" },
  { name: "Fácil", cls: "easy" },
] as const;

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

  const backHref = deck === "all" ? "/" : `/deck/${deck}`;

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
        const withDeck: QCard = { ...card, deckName: cur.deckName };
        let next = pool.filter((c) => c.id !== card.id);
        const stillToday = card.state !== 2 && card.dueAt && new Date(card.dueAt).getTime() <= Date.now() + LOOKAHEAD;
        if (stillToday) next = [...next, withDeck];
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
      const old = data?.cards.find((c) => c.id === card.id);
      const restored: QCard = { ...card, deckName: old?.deckName };
      const next = [restored, ...pool.filter((c) => c.id !== card.id)];
      setPool(next);
      setCur(restored);
      setShowBack(false);
      setAnswered((a) => Math.max(0, a - 1));
      setCanUndo(false);
    } catch (e: any) {
      setError(e.message || "Erro.");
    } finally {
      setBusy(false);
    }
  }, [canUndo, busy, pool, data]);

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
    return (
      <div className="study">
        <div className="study-loading"><span className="spinner" /> Carregando…</div>
      </div>
    );
  }

  const total = answered + pool.length;
  const pct = cur ? (total > 0 ? Math.round((answered / total) * 100) : 0) : answered > 0 ? 100 : 0;
  const kind = cur ? (cur.state === 0 ? "n" : cur.state === 2 ? "r" : "l") : null;

  return (
    <div className="study">
      <div className="study-top">
        <Link href={backHref} className="btn small ghost">
          <Icon name="back" /> Sair
        </Link>
        <div className="study-title">{data?.title}</div>
        <button className="btn small ghost" onClick={undo} disabled={!canUndo || busy} title="Desfazer (Z)">
          <Icon name="undo" /> <span className="hide-sm">Desfazer</span>
        </button>
      </div>

      <div className="progress" title={`${pct}% concluído`}>
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>

      <div className="study-counts">
        <span className={`pill c-new ${kind === "n" ? "cur" : ""} ${counts.n ? "" : "zero"}`} title="Novos">{counts.n}</span>
        <span className={`pill c-learn ${kind === "l" ? "cur" : ""} ${counts.l ? "" : "zero"}`} title="Aprendendo">{counts.l}</span>
        <span className={`pill c-review ${kind === "r" ? "cur" : ""} ${counts.r ? "" : "zero"}`} title="Revisar">{counts.r}</span>
      </div>

      {error && <div className="error" style={{ textAlign: "center" }}>{error}</div>}

      {cur ? (
        <>
          <div
            key={`${cur.id}-${cur.reps}`}
            className={`card study-card enter ${showBack ? "" : "ask"}`}
            onClick={() => !showBack && setShowBack(true)}
          >
            {cur.deckName && cur.deckName !== data?.title && <div className="study-deck">{cur.deckName}</div>}
            <RichTextContent className="study-text rich-content" value={cur.front} />
            {showBack && (
              <div className="reveal">
                <div className="divider" />
                <RichTextContent className="study-text back rich-content" value={cur.back} />
              </div>
            )}
          </div>

          {!showBack ? (
            <button className="btn primary show" onClick={() => setShowBack(true)}>
              Mostrar resposta <kbd>Espaço</kbd>
            </button>
          ) : (
            <div className="answers">
              {BUTTONS.map((b, i) => (
                <button
                  key={b.name}
                  className={`ans ${b.cls}`}
                  disabled={busy}
                  onClick={() => answer((i + 1) as 1 | 2 | 3 | 4)}
                >
                  <kbd>{i + 1}</kbd>
                  <span className="t">{labels[i]}</span>
                  <span className="l">{b.name}</span>
                </button>
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="card study-card enter">
          <div className="done-badge">🎉</div>
          <div>
            <div className="done-title">{answered > 0 ? "Sessão concluída!" : "Nada para estudar agora"}</div>
            <p className="muted">
              {answered > 0 ? `Você respondeu ${answered} ${answered === 1 ? "card" : "cards"}. ` : ""}
              Os próximos cards aparecem quando chegar a hora.
            </p>
          </div>
          <div className="row wrap" style={{ justifyContent: "center" }}>
            <button className="btn" onClick={load}>Verificar de novo</button>
            <Link href={backHref} className="btn primary">Voltar</Link>
          </div>
        </div>
      )}
    </div>
  );
}
