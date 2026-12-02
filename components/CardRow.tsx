"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatDays } from "@/lib/scheduler";
import RichTextEditor, { RichTextContent } from "./RichText";

interface Card {
  id: number;
  front: string;
  back: string;
  state: number;
  interval: number;
  ease: number;
  lapses: number;
  suspended: boolean;
  leech: boolean;
  dueDay: number | null;
  dueAt: string | null;
}

const STATE = ["Novo", "Aprendendo", "Revisão", "Reaprendendo"];

export default function CardRow({ card, showDeck }: { card: Card & { deckName?: string }; showDeck?: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [front, setFront] = useState(card.front);
  const [back, setBack] = useState(card.back);
  const [error, setError] = useState("");

  async function call(method: string, payload?: object) {
    const res = await fetch(`/api/cards/${card.id}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined,
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error || "Erro.");
      return false;
    }
    router.refresh();
    return true;
  }

  if (editing) {
    return (
      <div className="card cardrow">
        <div className="field"><label>Frente</label><RichTextEditor value={front} onChange={setFront} /></div>
        <div className="field"><label>Verso</label><RichTextEditor value={back} onChange={setBack} /></div>
        {error && <div className="error">{error}</div>}
        <div className="row">
          <button className="btn primary small" onClick={async () => { if (await call("PATCH", { front, back })) setEditing(false); }}>Salvar</button>
          <button className="btn small" onClick={() => { setEditing(false); setFront(card.front); setBack(card.back); }}>Cancelar</button>
        </div>
      </div>
    );
  }

  return (
    <div className="card cardrow">
      <RichTextContent className="front rich-content" value={card.front} />
      <RichTextContent className="back rich-content" value={card.back} />
      <div className="meta">
        {showDeck && card.deckName && <span className="badge">{card.deckName}</span>}
        <span className="badge">{STATE[card.state]}</span>
        {card.state === 2 && <span className="badge">intervalo {formatDays(card.interval)}</span>}
        {card.state === 2 && <span className="badge">facilidade {card.ease}%</span>}
        {card.lapses > 0 && <span className="badge red">{card.lapses} {card.lapses === 1 ? "erro" : "erros"}</span>}
        {card.leech && <span className="badge warn">sanguessuga</span>}
        {card.suspended && <span className="badge warn">suspenso</span>}
      </div>
      {error && <div className="error">{error}</div>}
      <div className="row wrap" style={{ marginTop: 10 }}>
        <button className="btn small" onClick={() => setEditing(true)}>Editar</button>
        <button className="btn small" onClick={() => call("PATCH", { suspended: !card.suspended })}>{card.suspended ? "Reativar" : "Suspender"}</button>
        {card.state !== 0 && (
          <button className="btn small" title="Colocar na fila de reaprendizado agora" onClick={() => call("PATCH", { action: "reinforce" })}>Reforçar</button>
        )}
        {card.state !== 0 && (
          <button className="btn small" title="Volta a ser um card novo" onClick={() => { if (confirm("Zerar o progresso deste card?")) call("PATCH", { action: "forget" }); }}>Esquecer</button>
        )}
        <button className="btn small danger" onClick={() => { if (confirm("Apagar este card?")) call("DELETE"); }}>Apagar</button>
      </div>
    </div>
  );
}
