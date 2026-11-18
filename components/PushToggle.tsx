"use client";
import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

export default function PushToggle({ vapidKey }: { vapidKey: string }) {
  const [supported, setSupported] = useState(true);
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setSupported(false);
      return;
    }
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => setOn(!!sub))
      .catch(() => {});
  }, []);

  async function enable() {
    setMsg("");
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setMsg("Permissão negada. Libere as notificações nas configurações do navegador.");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
      if (!res.ok) throw new Error("Falha ao registrar no servidor.");
      setOn(true);
      setMsg("Pronto! Você vai receber um lembrete diário quando houver cards para estudar.");
    } catch (e: any) {
      setMsg(e.message || "Não foi possível ativar.");
    }
  }

  async function disable() {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await fetch("/api/push/subscribe", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: sub.endpoint }),
      });
      await sub.unsubscribe();
    }
    setOn(false);
    setMsg("Notificações desativadas neste dispositivo.");
  }

  if (!vapidKey) {
    return (
      <div className="card muted small">
        Notificações não configuradas. Defina <code>NEXT_PUBLIC_VAPID_PUBLIC_KEY</code>, <code>VAPID_PRIVATE_KEY</code> e{" "}
        <code>CRON_SECRET</code> na Vercel (veja o README).
      </div>
    );
  }
  if (!supported) {
    return (
      <div className="card muted small">
        Este navegador não suporta notificações. No iPhone, adicione o app à Tela de Início primeiro (Compartilhar → Adicionar
        à Tela de Início) e abra por lá.
      </div>
    );
  }
  return (
    <div className="card stack">
      <p className="muted small" style={{ marginBottom: 0 }}>
        Receba um lembrete diário no celular ou no computador quando houver cards para revisar. Ative em cada dispositivo
        que quiser.
      </p>
      <div className="row">
        {on ? (
          <button className="btn" onClick={disable}>Desativar neste dispositivo</button>
        ) : (
          <button className="btn primary" onClick={enable}>Ativar lembretes</button>
        )}
        {on && <span className="badge">ativo</span>}
      </div>
      {msg && <div className="muted small">{msg}</div>}
    </div>
  );
}
