"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { DeckNode } from "@/lib/decks";
import Icon from "./Icons";

const KEY = "decks-open";

export function Counts({ n, l, r }: { n: number; l: number; r: number }) {
  return (
    <div className="counts">
      <span className={`c-new ${n ? "" : "zero"}`} title="Novos">{n}</span>
      <span className={`c-learn ${l ? "" : "zero"}`} title="Aprendendo">{l}</span>
      <span className={`c-review ${r ? "" : "zero"}`} title="Revisar">{r}</span>
    </div>
  );
}

export default function DeckTree({ nodes }: { nodes: DeckNode[] }) {
  const [open, setOpen] = useState<Set<number>>(new Set());

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setOpen(new Set(JSON.parse(raw)));
    } catch {}
  }, []);

  function toggle(id: number) {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(KEY, JSON.stringify([...next]));
      } catch {}
      return next;
    });
  }

  return (
    <div className="tree">
      {nodes.map((n) => (
        <Row key={n.id} node={n} open={open} toggle={toggle} />
      ))}
    </div>
  );
}

function Row({ node, open, toggle }: { node: DeckNode; open: Set<number>; toggle: (id: number) => void }) {
  const has = node.children.length > 0;
  const isOpen = open.has(node.id);
  const due = node.newAll + node.learnAll + node.reviewAll;
  const subs = node.children.length;

  return (
    <div className="tree-item">
      <div className="deck-row">
        {has ? (
          <button
            type="button"
            className={`twisty ${isOpen ? "open" : ""}`}
            onClick={() => toggle(node.id)}
            aria-label={isOpen ? "Recolher" : "Expandir"}
            aria-expanded={isOpen}
          >
            <Icon name="chevron" />
          </button>
        ) : (
          <span className="twisty-spacer" />
        )}
        <Link href={`/deck/${node.id}`} className="deck-main">
          <span className="deck-ico"><Icon name={has ? "folder" : "cards"} /></span>
          <span className="deck-text">
            <span className="deck-name">{node.name}</span>
            <span className="deck-meta">
              {node.totalAll} {node.totalAll === 1 ? "card" : "cards"}
              {has ? ` · ${subs} ${subs === 1 ? "assunto" : "assuntos"}` : ""}
            </span>
          </span>
        </Link>
        <Counts n={node.newAll} l={node.learnAll} r={node.reviewAll} />
        <Link
          href={`/study/${node.id}`}
          className={`btn icon-btn ${due ? "primary" : ""}`}
          aria-label={`Estudar ${node.name}`}
          title="Estudar"
        >
          <Icon name="play" />
        </Link>
      </div>
      {has && isOpen && (
        <div className="tree-children">
          {node.children.map((c) => (
            <Row key={c.id} node={c} open={open} toggle={toggle} />
          ))}
        </div>
      )}
    </div>
  );
}
