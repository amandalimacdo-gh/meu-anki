"use client";
import { useState } from "react";
import type { Options } from "@/lib/scheduler";

const parseSteps = (s: string) => s.split(/[\s,;]+/).filter(Boolean).map(Number);

export default function SettingsForm({ initial }: { initial: Options }) {
  const [f, setF] = useState({
    learningSteps: initial.learningSteps.join(" "),
    lapseSteps: initial.lapseSteps.join(" "),
    graduatingInterval: String(initial.graduatingInterval),
    easyInterval: String(initial.easyInterval),
    startingEase: String(initial.startingEase),
    easyBonus: String(initial.easyBonus),
    hardInterval: String(initial.hardInterval),
    intervalModifier: String(initial.intervalModifier),
    newInterval: String(Math.round(initial.newInterval * 100)),
    maximumInterval: String(initial.maximumInterval),
    leechThreshold: String(initial.leechThreshold),
  });
  const [msg, setMsg] = useState<{ t: "ok" | "error"; s: string } | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function save() {
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        learningSteps: parseSteps(f.learningSteps),
        lapseSteps: parseSteps(f.lapseSteps),
        graduatingInterval: Number(f.graduatingInterval),
        easyInterval: Number(f.easyInterval),
        startingEase: Number(f.startingEase),
        easyBonus: Number(f.easyBonus),
        hardInterval: Number(f.hardInterval),
        intervalModifier: Number(f.intervalModifier),
        newInterval: Number(f.newInterval) / 100,
        maximumInterval: Number(f.maximumInterval),
        leechThreshold: Number(f.leechThreshold),
      }),
    });
    const d = await res.json().catch(() => ({}));
    setMsg(res.ok ? { t: "ok", s: "Salvo. Vale para as próximas respostas." } : { t: "error", s: d.error || "Erro ao salvar." });
  }

  return (
    <div className="card stack">
      <p className="muted small" style={{ marginBottom: 0 }}>
        Os padrões são os mesmos do Anki. Se você não tem certeza, deixe como está.
      </p>
      <div className="field"><label>Etapas de aprendizado (minutos, separados por espaço)</label><input value={f.learningSteps} onChange={set("learningSteps")} /></div>
      <div className="field"><label>Etapas de reaprendizado após errar (minutos)</label><input value={f.lapseSteps} onChange={set("lapseSteps")} /></div>
      <div className="row wrap">
        <div className="field grow"><label>Intervalo de graduação (dias)</label><input type="number" value={f.graduatingInterval} onChange={set("graduatingInterval")} /></div>
        <div className="field grow"><label>Intervalo “Fácil” (dias)</label><input type="number" value={f.easyInterval} onChange={set("easyInterval")} /></div>
      </div>
      <div className="row wrap">
        <div className="field grow"><label>Facilidade inicial (%)</label><input type="number" value={f.startingEase} onChange={set("startingEase")} /></div>
        <div className="field grow"><label>Bônus do “Fácil”</label><input type="number" step="0.05" value={f.easyBonus} onChange={set("easyBonus")} /></div>
      </div>
      <div className="row wrap">
        <div className="field grow"><label>Intervalo do “Difícil”</label><input type="number" step="0.05" value={f.hardInterval} onChange={set("hardInterval")} /></div>
        <div className="field grow"><label>Modificador de intervalo</label><input type="number" step="0.05" value={f.intervalModifier} onChange={set("intervalModifier")} /></div>
      </div>
      <div className="row wrap">
        <div className="field grow"><label>Intervalo após erro (% do anterior)</label><input type="number" value={f.newInterval} onChange={set("newInterval")} /></div>
        <div className="field grow"><label>Intervalo máximo (dias)</label><input type="number" value={f.maximumInterval} onChange={set("maximumInterval")} /></div>
      </div>
      <div className="field"><label>Marcar como sanguessuga após quantos erros</label><input type="number" value={f.leechThreshold} onChange={set("leechThreshold")} /></div>
      {msg && <div className={msg.t}>{msg.s}</div>}
      <div><button className="btn primary" onClick={save}>Salvar</button></div>
    </div>
  );
}
