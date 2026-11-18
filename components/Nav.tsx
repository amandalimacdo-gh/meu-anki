"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/", label: "Baralhos", ico: "▤" },
  { href: "/errors", label: "Erros", ico: "✕" },
  { href: "/stats", label: "Estatísticas", ico: "▥" },
  { href: "/settings", label: "Ajustes", ico: "⚙" },
];

export default function Nav() {
  const path = usePathname();
  if (path === "/login" || path.startsWith("/study")) return null;
  return (
    <nav className="nav">
      {items.map((i) => {
        const active = i.href === "/" ? path === "/" || path.startsWith("/deck") : path.startsWith(i.href);
        return (
          <Link key={i.href} href={i.href} className={active ? "active" : ""}>
            <span className="ico">{i.ico}</span>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
