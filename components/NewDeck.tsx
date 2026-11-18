"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewDeck() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    const res = await fetch("/api/decks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(d.error || "Erro ao criar.");
    setName("");
    router.push(`/deck/${d.id}`);
  }

  return (
    <form onSubmit={submit} className="row">
      <input className="grow" placeholder="Nome do baralho" value={name} onChange={(e) => setName(e.target.value)} />
      <button className="btn primary" disabled={busy || !name.trim()}>Criar</button>
      {error && <span className="error">{error}</span>}
    </form>
  );
}
