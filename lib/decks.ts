// Funções puras para a hierarquia de baralhos (sem banco), usadas no servidor e no navegador.
export interface FlatDeck {
  id: number;
  name: string;
  parentId: number | null;
  newPerDay: number;
  total: number;
  newCount: number;
  learnCount: number;
  reviewCount: number;
}

export interface DeckNode extends FlatDeck {
  depth: number;
  path: string; // "Medicina › Anatomia › Ossos"
  children: DeckNode[];
  // somas incluindo todos os sub-baralhos
  totalAll: number;
  newAll: number;
  learnAll: number;
  reviewAll: number;
}

export const PATH_SEP = " › ";

export function buildTree(flat: FlatDeck[]): DeckNode[] {
  const byId = new Map<number, DeckNode>();
  for (const d of flat) {
    byId.set(d.id, {
      ...d,
      depth: 0,
      path: d.name,
      children: [],
      totalAll: d.total,
      newAll: d.newCount,
      learnAll: d.learnCount,
      reviewAll: d.reviewCount,
    });
  }
  const roots: DeckNode[] = [];
  for (const node of byId.values()) {
    const parent = node.parentId !== null ? byId.get(node.parentId) : undefined;
    if (parent && parent !== node) parent.children.push(node);
    else roots.push(node);
  }
  const byName = (a: DeckNode, b: DeckNode) => a.name.localeCompare(b.name, "pt-BR", { numeric: true, sensitivity: "base" });
  const walk = (node: DeckNode, depth: number, prefix: string, seen: Set<number>) => {
    seen.add(node.id);
    node.depth = depth;
    node.path = prefix ? prefix + PATH_SEP + node.name : node.name;
    node.children = node.children.filter((c) => !seen.has(c.id)).sort(byName);
    for (const c of node.children) {
      walk(c, depth + 1, node.path, seen);
      node.totalAll += c.totalAll;
      node.newAll += c.newAll;
      node.learnAll += c.learnAll;
      node.reviewAll += c.reviewAll;
    }
  };
  roots.sort(byName);
  const seen = new Set<number>();
  for (const r of roots) walk(r, 0, "", seen);
  return roots;
}

// Lista "achatada" em ordem de árvore (pai antes dos filhos).
export function flatten(nodes: DeckNode[]): DeckNode[] {
  const out: DeckNode[] = [];
  const go = (n: DeckNode) => {
    out.push(n);
    n.children.forEach(go);
  };
  nodes.forEach(go);
  return out;
}

export function findNode(nodes: DeckNode[], id: number): DeckNode | null {
  for (const n of flatten(nodes)) if (n.id === id) return n;
  return null;
}

// Cadeia de pais até o baralho (para o "caminho" no topo da página)
export function ancestors(nodes: DeckNode[], id: number): DeckNode[] {
  const all = flatten(nodes);
  const byId = new Map(all.map((n) => [n.id, n]));
  const chain: DeckNode[] = [];
  let cur = byId.get(id);
  while (cur) {
    chain.unshift(cur);
    cur = cur.parentId !== null ? byId.get(cur.parentId) : undefined;
  }
  return chain;
}
