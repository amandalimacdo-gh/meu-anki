import Link from "next/link";
import { notFound } from "next/navigation";
import { deckSummaries, listCards } from "@/lib/queries";
import { ancestors, buildTree, findNode, flatten } from "@/lib/decks";
import AddCards from "@/components/AddCards";
import CardRow from "@/components/CardRow";
import DeckSettings from "@/components/DeckSettings";
import DeckTree, { Counts } from "@/components/DeckTree";
import NewDeck from "@/components/NewDeck";
import Icon from "@/components/Icons";

export const dynamic = "force-dynamic";

export default async function DeckPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string; sub?: string }>;
}) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  if (!Number.isInteger(id) || id < 1) notFound();

  const tree = buildTree(await deckSummaries());
  const node = findNode(tree, id);
  if (!node) notFound();

  const hasChildren = node.children.length > 0;
  const withSub = hasChildren && sp.sub === "1";
  const cards = await listCards(id, q, 500, withSub);
  const chain = ancestors(tree, id).slice(0, -1);
  const inside = flatten([node]);
  const blocked = new Set(inside.map((n) => n.id));
  const parentOptions = flatten(tree)
    .filter((n) => !blocked.has(n.id))
    .map((n) => ({ id: n.id, path: n.path }));
  const due = node.newAll + node.learnAll + node.reviewAll;
  const qPart = q ? `q=${encodeURIComponent(q)}` : "";
  const subCount = node.children.length;

  return (
    <main className="shell">
      <nav className="crumbs">
        <Link href="/">Baralhos</Link>
        {chain.map((a) => (
          <span key={a.id}>
            <Icon name="chevron" className="crumb-sep" />
            <Link href={`/deck/${a.id}`}>{a.name}</Link>
          </span>
        ))}
      </nav>

      <header className="card deck-head">
        <div className="deck-head-ico"><Icon name={hasChildren ? "folder" : "cards"} /></div>
        <div className="grow">
          <h1>{node.name}</h1>
          <div className="muted small">
            {node.totalAll} {node.totalAll === 1 ? "card" : "cards"}
            {hasChildren && ` · ${subCount} ${subCount === 1 ? "sub-baralho" : "sub-baralhos"}`}
          </div>
        </div>
        <Counts n={node.newAll} l={node.learnAll} r={node.reviewAll} />
        <Link href={`/study/${id}`} className={`btn ${due ? "primary" : ""}`}>
          <Icon name="play" /> Estudar
        </Link>
      </header>

      <div className="section-head">
        <h2>Sub-baralhos</h2>
      </div>
      {hasChildren ? (
        <DeckTree nodes={node.children} />
      ) : (
        <p className="muted small">Nenhum sub-baralho ainda. Crie um abaixo para dividir este baralho em assuntos.</p>
      )}
      <div className="card" style={{ marginTop: 10 }}>
        <NewDeck parentId={id} placeholder="Nome do sub-baralho (ex.: Anatomia)" />
      </div>

      <h2>Adicionar cards</h2>
      <AddCards deckId={id} />

      <div className="section-head">
        <h2>
          Cards {q ? `com “${q}”` : ""} ({cards.length}
          {cards.length === 500 ? "+" : ""})
        </h2>
        {hasChildren && (
          <div className="tabs">
            <Link href={`/deck/${id}${qPart ? `?${qPart}` : ""}`} className={`tab ${withSub ? "" : "on"}`}>
              Só deste
            </Link>
            <Link href={`/deck/${id}?sub=1${qPart ? `&${qPart}` : ""}`} className={`tab ${withSub ? "on" : ""}`}>
              Com sub-baralhos
            </Link>
          </div>
        )}
      </div>
      <form className="search">
        {withSub && <input type="hidden" name="sub" value="1" />}
        <input name="q" defaultValue={q} placeholder="Buscar na frente ou no verso" />
        <button className="btn">Buscar</button>
      </form>

      {cards.length === 0 && <p className="muted">Nenhum card {q ? "encontrado" : "ainda"}.</p>}
      {cards.map((c) => (
        <CardRow key={c.id} card={c} showDeck={withSub} />
      ))}

      <h2>Opções do baralho</h2>
      <DeckSettings
        deckId={id}
        name={node.name}
        newPerDay={node.newPerDay}
        parentId={node.parentId}
        parentOptions={parentOptions}
        childCount={inside.length - 1}
        cardCount={node.totalAll}
      />
    </main>
  );
}
