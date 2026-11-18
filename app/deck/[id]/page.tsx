import Link from "next/link";
import { notFound } from "next/navigation";
import { getDeck, listCards } from "@/lib/queries";
import AddCards from "@/components/AddCards";
import CardRow from "@/components/CardRow";
import DeckSettings from "@/components/DeckSettings";

export const dynamic = "force-dynamic";

export default async function DeckPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ q?: string }>;
}) {
  const id = Number((await params).id);
  const q = ((await searchParams).q ?? "").trim();
  const deck = Number.isInteger(id) ? await getDeck(id) : null;
  if (!deck) notFound();
  const cards = await listCards(id, q);

  return (
    <main className="shell">
      <div className="row spread wrap" style={{ marginBottom: 16 }}>
        <div>
          <Link href="/" className="muted small">← Baralhos</Link>
          <h1>{deck.name}</h1>
        </div>
        <Link href={`/study/${id}`} className="btn primary">Estudar</Link>
      </div>

      <AddCards deckId={id} />

      <h2>Cards {q ? `com “${q}”` : ""} ({cards.length}{cards.length === 500 ? "+" : ""})</h2>
      <form className="row" style={{ marginBottom: 12 }}>
        <input name="q" defaultValue={q} placeholder="Buscar na frente ou no verso" />
        <button className="btn">Buscar</button>
      </form>

      {cards.length === 0 && <p className="muted">Nenhum card {q ? "encontrado" : "ainda"}.</p>}
      {cards.map((c) => (
        <CardRow key={c.id} card={c} />
      ))}

      <h2>Opções do baralho</h2>
      <DeckSettings deckId={id} name={deck.name} newPerDay={deck.newPerDay} />
    </main>
  );
}
