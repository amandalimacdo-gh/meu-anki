"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "./Icons";

interface Opt {
  id: number;
  path: string;
}

// Sem parentId: formulário da tela inicial (pode escolher onde criar).
// Com parentId: cria sub-baralho dentro do baralho aberto.
export default function NewDeck({
  options = [],
  parentId,
  placeholder,
}: {
  options?: Opt[];
  parentId?: number;
  placeholder?: string;
}) {
  const router = useRouter();
  const fixed = parentId !== undefined;
  const [name, setName] = useState("");
  const [parent, setParent] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    setError("");
    const pid = fixed ? parentId : parent ? Number(parent) : null;
    const res = await fetch("/api/decks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, parentId: pid ?? null }),
    });
    const d = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setError(d.error || "Erro ao criar.");
    setName("");
    if (fixed) router.refresh();
    else router.push(`/deck/${d.id}`);
  }

  return (
    <form onSubmit={submit} className="newdeck">
      <input
        placeholder={placeholder ?? "Nome do baralho (ex.: Medicina)"}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {!fixed && options.length > 0 && (
        <select value={parent} onChange={(e) => setParent(e.target.value)} aria-label="Onde criar">
          <option value="">Baralho principal</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              Dentro de: {o.path}
            </option>
          ))}
        </select>
      )}
      <button className="btn primary" disabled={busy || !name.trim()}>
        <Icon name="plus" /> {fixed ? "Criar sub-baralho" : "Criar"}
      </button>
      {error && <div className="error">{error}</div>}
    </form>
  );
}
