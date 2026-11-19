"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

interface Opt {
  id: number;
  path: string;
}

export default function DeckSettings({
  deckId,
  name,
  newPerDay,
  parentId,
  parentOptions,
  childCount,
  cardCount,
}: {
  deckId: number;
  name: string;
  newPerDay: number;
  parentId: number | null;
  parentOptions: Opt[];
  childCount: number;
  cardCount: number;
}) {
  const router = useRouter();
  const [n, setN] = useState(name);
  const [perDay, setPerDay] = useState(String(newPerDay));
  const [parent, setParent] = useState(parentId ? String(parentId) : "");
  const [msg, setMsg] = useState<{ t: "ok" | "error"; s: string } | null>(null);

  async function save() {
    setMsg(null);
    const res = await fetch(`/api/decks/${deckId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: n, newPerDay: Number(perDay), parentId: parent ? Number(parent) : null }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg({ t: "error", s: d.error || "Erro ao salvar." });
    setMsg({ t: "ok", s: "Salvo." });
    router.refresh();
  }

  async function remove() {
    const subs =
      childCount > 0 ? `, ${childCount === 1 ? "o sub-baralho" : `os ${childCount} sub-baralhos`} dentro dele` : "";
    if (!confirm(`Apagar o baralho “${name}”${subs} e ${cardCount === 1 ? "1 card" : `${cardCount} cards`}? Isso não pode ser desfeito.`)) return;
    const res = await fetch(`/api/decks/${deckId}`, { method: "DELETE" });
    if (!res.ok) return setMsg({ t: "error", s: "Não consegui apagar." });
    router.push(parentId ? `/deck/${parentId}` : "/");
    router.refresh();
  }

  return (
    <div className="card stack">
      <div className="field">
        <label>Nome</label>
        <input value={n} onChange={(e) => setN(e.target.value)} />
      </div>
      <div className="field">
        <label>Fica dentro de</label>
        <select value={parent} onChange={(e) => setParent(e.target.value)}>
          <option value="">Nenhum (baralho principal)</option>
          {parentOptions.map((o) => (
            <option key={o.id} value={o.id}>{o.path}</option>
          ))}
        </select>
        <div className="hint">Para mover este baralho, com seus sub-baralhos e cards, para outra disciplina.</div>
      </div>
      <div className="field">
        <label>Novos cards por dia</label>
        <input type="number" min={0} value={perDay} onChange={(e) => setPerDay(e.target.value)} />
        <div className="hint">Vale para os cards deste baralho. Cada sub-baralho tem o seu próprio limite.</div>
      </div>
      {msg && <div className={msg.t}>{msg.s}</div>}
      <div className="row spread">
        <button className="btn primary" onClick={save}>Salvar</button>
        <button className="btn danger" onClick={remove}>Apagar baralho</button>
      </div>
    </div>
  );
}
