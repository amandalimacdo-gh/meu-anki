"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icons";

const items = [
  { href: "/", label: "Baralhos", ico: "decks" },
  { href: "/errors", label: "Erros", ico: "errors" },
  { href: "/stats", label: "Estatísticas", ico: "stats" },
  { href: "/settings", label: "Ajustes", ico: "settings" },
];

export default function Nav() {
  const path = usePathname();
  if (path === "/login" || path.startsWith("/study")) return null;
  return (
    <nav className="nav">
      <div className="brand">
        <span className="brand-mark">A</span>
        <span>Meu Anki</span>
      </div>
      {items.map((i) => {
        const active = i.href === "/" ? path === "/" || path.startsWith("/deck") : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className={`nav-link ${active ? "active" : ""}`}>
            <Icon name={i.ico} className="ico" />
            <span>{i.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
