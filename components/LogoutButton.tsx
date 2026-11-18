"use client";

export default function LogoutButton() {
  return (
    <button
      className="btn"
      onClick={async () => {
        await fetch("/api/logout", { method: "POST" });
        window.location.href = "/login";
      }}
    >
      Sair deste dispositivo
    </button>
  );
}
