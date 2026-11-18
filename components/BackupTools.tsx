"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function BackupTools() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ t: "ok" | "error"; s: string } | null>(null);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const res = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Falha ao importar.");
      setMsg({
        t: "ok",
        s:
          d.mode === "restore"
            ? `Backup restaurado: ${d.decks} baralhos, ${d.cards} cards (com histórico).`
            : `Adicionado como baralhos novos: ${d.decks} baralhos, ${d.cards} cards.`,
      });
      router.refresh();
    } catch (err: any) {
      setMsg({ t: "error", s: err.message || "Arquivo inválido." });
    }
  }

  return (
    <div className="card stack">
      <p className="muted small" style={{ marginBottom: 0 }}>
        O backup (JSON) guarda baralhos, cards, agendamento e histórico. Importar num app vazio restaura tudo; se já houver
        baralhos, o conteúdo é adicionado como baralhos novos (sem o histórico).
      </p>
      <div className="row wrap">
        <a className="btn" href="/api/backup" download>Baixar backup</a>
        <button className="btn" onClick={() => input.current?.click()}>Importar backup</button>
        <input ref={input} type="file" accept="application/json,.json" hidden onChange={onFile} />
      </div>
      {msg && <div className={msg.t}>{msg.s}</div>}
    </div>
  );
}
