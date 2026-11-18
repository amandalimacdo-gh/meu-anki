"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function DeckSettings({ deckId, name, newPerDay }: { deckId: number; name: string; newPerDay: number }) {
  const router = useRouter();
  const [n, setN] = useState(name);
  const [perDay, setPerDay] = useState(String(newPerDay));
  const [msg, setMsg] = useState<{ t: "ok" | "error"; s: string } | null>(null);

  async function save() {
    const res = await fetch(`/api/decks/${deckId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: n, newPerDay: Number(perDay) }),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) return setMsg({ t: "error", s: d.error || "Erro ao salvar." });
    setMsg({ t: "ok", s: "Salvo." });
    router.refresh();
  }

  async function remove() {
    if (!confirm(`Apagar o baralho “${name}” e todos os seus cards? Isso não pode ser desfeito.`)) return;
    const res = await fetch(`/api/decks/${deckId}`, { method: "DELETE" });
    if (res.ok) router.push("/");
  }

  return (
    <div className="card stack">
      <div className="field"><label>Nome</label><input value={n} onChange={(e) => setN(e.target.value)} /></div>
      <div className="field">
        <label>Novos cards por dia</label>
        <input type="number" min={0} value={perDay} onChange={(e) => setPerDay(e.target.value)} />
      </div>
      {msg && <div className={msg.t}>{msg.s}</div>}
      <div className="row spread">
        <button className="btn primary" onClick={save}>Salvar</button>
        <button className="btn danger" onClick={remove}>Apagar baralho</button>
      </div>
    </div>
  );
}
