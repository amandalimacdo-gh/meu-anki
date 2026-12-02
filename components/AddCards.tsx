"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import RichTextEditor from "./RichText";

function hasText(value: string) {
  return value.replace(/<[^>]*>/g, "").replace(/&nbsp;|&#160;/gi, " ").trim().length > 0;
}

async function post(deckId: number, cards: { front: string; back: string }[], reverse: boolean) {
  const res = await fetch("/api/cards", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deckId, cards, reverse }),
  });
  const d = await res.json().catch(() => ({}));
  return { ok: res.ok, ...d } as { ok: boolean; created?: number; error?: string };
}

// Aceita "frente<TAB>verso" (exportação do Anki em texto) ou "frente;verso".
function parse(text: string): { front: string; back: string }[] {
  const out: { front: string; back: string }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    let parts: string[];
    if (line.includes("\t")) parts = line.split("\t");
    else if (line.includes(";")) parts = line.split(/;(.*)/s);
    else continue;
    const front = (parts[0] ?? "").trim();
    const back = (parts[1] ?? "").trim();
    if (front && back) out.push({ front, back });
  }
  return out;
}

export default function AddCards({ deckId }: { deckId: number }) {
  const router = useRouter();
  const [tab, setTab] = useState<"one" | "bulk">("one");
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [reverse, setReverse] = useState(false);
  const [bulk, setBulk] = useState("");
  const [msg, setMsg] = useState<{ t: "ok" | "error"; s: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function addOne(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const r = await post(deckId, [{ front, back }], reverse);
    setBusy(false);
    if (!r.ok) return setMsg({ t: "error", s: r.error || "Erro ao salvar." });
    setFront("");
    setBack("");
    setMsg({ t: "ok", s: r.created === 2 ? "2 cards adicionados (frente→verso e verso→frente)." : "Card adicionado." });
    router.refresh();
  }

  async function addBulk() {
    const items = parse(bulk);
    if (items.length === 0) return setMsg({ t: "error", s: "Não encontrei nenhuma linha no formato frente;verso." });
    setBusy(true);
    setMsg(null);
    const r = await post(deckId, items, reverse);
    setBusy(false);
    if (!r.ok) return setMsg({ t: "error", s: r.error || "Erro ao importar." });
    setBulk("");
    setMsg({ t: "ok", s: `${r.created} cards importados.` });
    router.refresh();
  }

  return (
    <div className="card">
      <div className="tabs">
        <button type="button" className={`tab ${tab === "one" ? "on" : ""}`} onClick={() => setTab("one")}>Adicionar</button>
        <button type="button" className={`tab ${tab === "bulk" ? "on" : ""}`} onClick={() => setTab("bulk")}>Importar em lote</button>
      </div>

      {tab === "one" ? (
        <form onSubmit={addOne}>
          <div className="field">
            <label>Frente</label>
            <RichTextEditor value={front} onChange={setFront} placeholder="Escreva a pergunta ou conceito…" />
          </div>
          <div className="field">
            <label>Verso</label>
            <RichTextEditor value={back} onChange={setBack} placeholder="Escreva a resposta…" />
          </div>
          <div className="row spread wrap">
            <label className="check" style={{ marginBottom: 0 }}>
              <input type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} />
              Criar também o card inverso
            </label>
            <button className="btn primary" disabled={busy || !hasText(front) || !hasText(back)}>Adicionar</button>
          </div>
        </form>
      ) : (
        <div>
          <p className="muted small">
            Cole uma linha por card, no formato <code>frente;verso</code> (ou separado por TAB, como na exportação “Notes in
            Plain Text” do Anki).
          </p>
          <textarea style={{ minHeight: 160 }} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={"cachorro;dog\ngato;cat"} />
          <div className="row spread wrap" style={{ marginTop: 10 }}>
            <label className="check" style={{ marginBottom: 0 }}>
              <input type="checkbox" checked={reverse} onChange={(e) => setReverse(e.target.checked)} />
              Criar também os inversos
            </label>
            <button className="btn primary" disabled={busy || !bulk.trim()} onClick={addBulk}>
              Importar {bulk.trim() ? `(${parse(bulk).length})` : ""}
            </button>
          </div>
        </div>
      )}
      {msg && <div className={msg.t}>{msg.s}</div>}
    </div>
  );
}
