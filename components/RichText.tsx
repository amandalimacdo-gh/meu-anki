"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

/* =====================================================================
   Paletas
   As cores foram escolhidas para ficarem legíveis no tema claro e no escuro.
   ===================================================================== */

const TEXT_COLORS = [
  { label: "Vermelho", value: "#e5484d" },
  { label: "Laranja", value: "#f76b15" },
  { label: "Verde", value: "#12a150" },
  { label: "Azul", value: "#2f7df6" },
  { label: "Roxo", value: "#8b5cf6" },
  { label: "Rosa", value: "#e93d82" },
  { label: "Cinza", value: "#8a92a6" },
];

const HIGHLIGHTS = [
  { label: "Amarelo", value: "#fff2a8" },
  { label: "Verde", value: "#c9f0d2" },
  { label: "Azul", value: "#cfe4ff" },
  { label: "Rosa", value: "#f7d4ec" },
  { label: "Lilás", value: "#e8d7ff" },
  { label: "Pêssego", value: "#ffd9c2" },
];

// Cores da versão antiga do editor, para cards já salvos continuarem coloridos.
// (O antigo "Preto" #202124 foi retirado de propósito: some no tema escuro.)
const LEGACY_TEXT_COLORS = ["#d93025", "#e37400", "#f9ab00", "#188038", "#1a73e8", "#9334e6", "#d01884"];

// Cor "marcadora" usada para remover cor/marca-texto: é aplicada e logo depois apagada.
const CLEAR_SENTINEL = "#010203";

type Block = "div" | "h2" | "h3" | "h4";

const BLOCKS: { tag: Block; label: string; key: string }[] = [
  { tag: "div", label: "Texto normal", key: "0" },
  { tag: "h2", label: "Título", key: "1" },
  { tag: "h3", label: "Subtítulo", key: "2" },
  { tag: "h4", label: "Tópico", key: "3" },
];

const BLOCK_LABEL: Record<Block, string> = { div: "Texto", h2: "Título", h3: "Subtítulo", h4: "Tópico" };

/* =====================================================================
   Cores: normalização e listas permitidas
   ===================================================================== */

function colorKey(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const v = raw.trim().toLowerCase();

  let m = v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(",");
  }

  m = v.match(/^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?\s*\)$/);
  if (m) {
    if (m[4] !== undefined && parseFloat(m[4]) === 0) return null;
    return `${+m[1]},${+m[2]},${+m[3]}`;
  }

  return null;
}

function buildMap(values: string[]) {
  const map = new Map<string, string>();
  for (const v of values) {
    const k = colorKey(v);
    if (k) map.set(k, v);
  }
  return map;
}

const TEXT_MAP = buildMap([...TEXT_COLORS.map((c) => c.value), ...LEGACY_TEXT_COLORS]);
const HIGHLIGHT_MAP = buildMap(HIGHLIGHTS.map((c) => c.value));

/* =====================================================================
   Limpeza do HTML (lista do que é permitido; todo o resto é descartado)
   ===================================================================== */

// Removidos junto com todo o conteúdo.
const DROP = new Set([
  "script", "style", "iframe", "object", "embed", "svg", "math", "template", "noscript",
  "link", "meta", "title", "head", "img", "picture", "video", "audio", "canvas",
  "input", "textarea", "select", "button", "form",
]);

// Mantidos como estão.
const KEEP = new Set([
  "p", "div", "br", "b", "strong", "i", "em", "u", "s", "span",
  "h2", "h3", "h4", "ul", "ol", "li", "blockquote", "sub", "sup", "code", "pre", "hr",
]);

// Trocados por uma tag equivalente.
const RENAME: Record<string, string> = {
  strike: "s", del: "s", ins: "u", h1: "h2", h5: "h4", h6: "h4", font: "span", mark: "span",
  section: "div", article: "div", header: "div", footer: "div", main: "div", aside: "div",
  nav: "div", figure: "div", figcaption: "div", address: "div", center: "div",
  dt: "div", dd: "div", table: "div", thead: "div", tbody: "div", tfoot: "div", tr: "div", caption: "div",
};

function cleanStyle(el: HTMLElement, keepColors: boolean): string {
  const st = el.style;
  if (!st) return "";
  const tag = el.tagName.toLowerCase();
  const out: string[] = [];

  if (keepColors) {
    const rawColor = st.color || (tag === "font" ? el.getAttribute("color") : "");
    const color = TEXT_MAP.get(colorKey(rawColor) ?? "");
    if (color) out.push(`color: ${color}`);

    const rawBg = st.backgroundColor || (tag === "mark" ? HIGHLIGHTS[0].value : "");
    const bg = HIGHLIGHT_MAP.get(colorKey(rawBg) ?? "");
    if (bg) out.push(`background-color: ${bg}`);
  }

  const fw = st.fontWeight;
  if (fw) {
    const n = fw === "bold" || fw === "bolder" ? 700 : fw === "normal" || fw === "lighter" ? 400 : parseInt(fw, 10);
    if (n >= 600) out.push("font-weight: bold");
    else if (n > 0) out.push("font-weight: normal");
  }

  if (st.fontStyle === "italic" || st.fontStyle === "oblique") out.push("font-style: italic");
  else if (st.fontStyle === "normal") out.push("font-style: normal");

  const deco = `${st.textDecorationLine || ""} ${st.textDecoration || ""}`;
  const lines = [/underline/.test(deco) && "underline", /line-through/.test(deco) && "line-through"].filter(Boolean);
  if (lines.length) out.push(`text-decoration: ${lines.join(" ")}`);

  return out.join("; ");
}

function copyChildren(from: Node, to: Node, doc: Document, keepColors: boolean, collapseSpaces: boolean) {
  from.childNodes.forEach((child) => {
    if (child.nodeType === Node.TEXT_NODE) {
      let text = child.nodeValue || "";
      if (collapseSpaces && !(child.parentElement && child.parentElement.closest("pre"))) {
        text = text.replace(/[\t\n\r ]+/g, " ");
      }
      to.appendChild(doc.createTextNode(text));
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;

    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (DROP.has(tag)) return;

    const name = RENAME[tag] ?? (KEEP.has(tag) ? tag : null);

    // Tag desconhecida (link, tabela etc.): mantém só o conteúdo.
    if (!name) {
      copyChildren(el, to, doc, keepColors, collapseSpaces);
      if (tag === "td" || tag === "th") to.appendChild(doc.createTextNode(" "));
      return;
    }

    const isVoid = name === "br" || name === "hr";
    const style = isVoid ? "" : cleanStyle(el, keepColors);

    // <span> sem nenhum estilo útil não serve para nada.
    if (name === "span" && !style) {
      copyChildren(el, to, doc, keepColors, collapseSpaces);
      return;
    }

    const copy = doc.createElement(name);
    if (style) copy.setAttribute("style", style);
    if (!isVoid) copyChildren(el, copy, doc, keepColors, collapseSpaces);
    to.appendChild(copy);
  });
}

/**
 * "store": o que vai para o banco (mantém só as cores da paleta).
 * "paste": conteúdo colado de fora (descarta cores, mantém negrito, listas, títulos...).
 */
function sanitize(html: string, mode: "store" | "paste"): string {
  if (typeof window === "undefined") return "";
  const doc = new DOMParser().parseFromString(html, "text/html");
  const out = doc.createElement("div");
  copyChildren(doc.body, out, doc, mode === "store", mode === "paste");

  const text = (out.textContent || "").replace(/ /g, " ").trim();
  if (!text && !out.querySelector("hr")) return "";
  return out.innerHTML;
}

function escapeHtml(text: string) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function textToHtml(text: string) {
  return escapeHtml(text).replace(/\r?\n/g, "<br>");
}

// Cards antigos ou importados em lote podem ser texto puro.
function looksLikeHtml(value: string) {
  return (
    /<\/?(p|div|br|b|strong|i|em|u|s|strike|del|ins|span|font|mark|h[1-6]|ul|ol|li|blockquote|sub|sup|code|pre|hr|a|img|table|thead|tbody|tr|td|th|script|style|iframe|object|embed|svg)\b[^>]*>/i.test(value) ||
    /&(?:#\d+|#x[0-9a-f]+|nbsp|amp|lt|gt|quot|apos);/i.test(value)
  );
}

function toSafeHtml(value: string) {
  if (!value) return "";
  return looksLikeHtml(value) ? sanitize(value, "store") : textToHtml(value);
}

/** Limpa estilos indesejados direto no editor, sem mexer na posição do cursor. */
function normalizeLive(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("[style]").forEach((el) => {
    const style = cleanStyle(el, true);
    if (!style) el.removeAttribute("style");
    else if (el.getAttribute("style") !== style) el.setAttribute("style", style);
  });
  root.querySelectorAll("font[color]").forEach((el) => {
    const key = colorKey(el.getAttribute("color"));
    if (!key || !TEXT_MAP.has(key)) el.removeAttribute("color");
  });
}

function isEditorEmpty(root: HTMLElement) {
  const text = (root.textContent || "").replace(/ /g, " ").trim();
  return !text && !root.querySelector("h2,h3,h4,ul,ol,li,hr,blockquote");
}

/* =====================================================================
   Exibição (cards na lista e na tela de estudo)
   ===================================================================== */

export function RichTextContent({ value, className = "" }: { value: string; className?: string }) {
  const [html, setHtml] = useState("");

  useEffect(() => {
    setHtml(toSafeHtml(value));
  }, [value]);

  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

/* =====================================================================
   Ícones
   ===================================================================== */

function Svg({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const IconBold = () => (
  <Svg>
    <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z" />
    <path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z" />
  </Svg>
);
const IconItalic = () => (
  <Svg>
    <path d="M19 4h-9M14 20H5M15 4 9 20" />
  </Svg>
);
const IconUnderline = () => (
  <Svg>
    <path d="M6 4v6a6 6 0 0 0 12 0V4M4 20h16" />
  </Svg>
);
const IconStrike = () => (
  <Svg>
    <path d="M16 6.5C15.2 5 13.7 4 12 4c-2.5 0-4.2 1.5-4.2 3.3 0 1.2.6 2.1 1.9 2.7" />
    <path d="M4 12h16" />
    <path d="M15.6 14.5c.5.6.7 1.2.7 1.9 0 2.1-1.9 3.6-4.5 3.6-2 0-3.7-1-4.4-2.6" />
  </Svg>
);
const IconBullets = () => (
  <Svg>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="12" r="1" fill="currentColor" stroke="none" />
    <circle cx="4.5" cy="18" r="1" fill="currentColor" stroke="none" />
  </Svg>
);
const IconNumbers = () => (
  <Svg>
    <path d="M10 6h10M10 12h10M10 18h10" />
    <path d="M4 4.5h1.2V9" strokeWidth={1.8} />
    <path d="M3.6 14.6c.3-.6.9-.9 1.5-.9.8 0 1.4.5 1.4 1.2 0 1-2.9 2.1-2.9 3.6h3" strokeWidth={1.8} />
  </Svg>
);
const IconClear = () => (
  <Svg>
    <path d="M4 7V5h12v2M10 5 8 19M6 19h4" />
    <path d="m15 14 5 5M20 14l-5 5" />
  </Svg>
);
const IconChevron = () => (
  <Svg size={14}>
    <path d="m6 9 6 6 6-6" />
  </Svg>
);
const IconCheck = () => (
  <Svg size={16}>
    <path d="m5 12 5 5 9-10" />
  </Svg>
);
const IconTextColor = ({ color }: { color: string }) => (
  <svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6.5 16 5.5-12 5.5 12M8.6 11.5h6.8" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    <rect x="3" y="19" width="18" height="3.5" rx="1.2" fill={color} />
  </svg>
);
const IconHighlight = ({ color }: { color: string }) => (
  <svg width={18} height={18} viewBox="0 0 24 24" aria-hidden="true">
    <g fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d="m14.5 3.5 5 5-7.8 7.8H6.7v-5z" />
      <path d="m6.7 16.3-2.2 1.9" />
    </g>
    <rect x="3" y="19" width="18" height="3.5" rx="1.2" fill={color} stroke="rgba(0,0,0,.15)" strokeWidth={0.6} />
  </svg>
);

/* =====================================================================
   Peças da barra
   ===================================================================== */

// Impede que clicar na barra tire o foco (e a seleção) do texto.
function keepFocus(e: ReactPointerEvent | ReactMouseEvent) {
  e.preventDefault();
}

function ToolButton({
  label,
  shortcut,
  pressed,
  expanded,
  className = "",
  onPress,
  children,
}: {
  label: string;
  shortcut?: string;
  pressed?: boolean;
  expanded?: boolean;
  className?: string;
  onPress: (e: ReactMouseEvent<HTMLButtonElement>) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      tabIndex={-1}
      className={`rt-btn ${className}`}
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-label={label}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-haspopup={expanded === undefined ? undefined : "true"}
      onPointerDown={keepFocus}
      onMouseDown={keepFocus}
      onClick={onPress}
    >
      {children}
    </button>
  );
}

type Menu = "style" | "color" | "highlight" | null;

interface Active {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strike: boolean;
  ul: boolean;
  ol: boolean;
  block: Block;
}

const NO_ACTIVE: Active = { bold: false, italic: false, underline: false, strike: false, ul: false, ol: false, block: "div" };

function sameActive(a: Active, b: Active) {
  return (Object.keys(a) as (keyof Active)[]).every((k) => a[k] === b[k]);
}

function readStored(key: string, fallback: string, allowed: Map<string, string>) {
  try {
    const v = localStorage.getItem(key);
    if (v && allowed.has(colorKey(v) ?? "")) return v;
  } catch {
    /* localStorage indisponível */
  }
  return fallback;
}

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* localStorage indisponível */
  }
}

/* =====================================================================
   Editor
   ===================================================================== */

export default function RichTextEditor({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const savedRange = useRef<Range | null>(null);
  const lastEmitted = useRef<string | null>(null);
  const onChangeRef = useRef(onChange);

  const [active, setActive] = useState<Active>(NO_ACTIVE);
  const [empty, setEmpty] = useState(true);
  const [focused, setFocused] = useState(false);
  const [menu, setMenu] = useState<Menu>(null);
  const [menuRight, setMenuRight] = useState(false);
  const [lastColor, setLastColor] = useState(TEXT_COLORS[0].value);
  const [lastHighlight, setLastHighlight] = useState(HIGHLIGHTS[0].value);
  const [mod, setMod] = useState("Ctrl");

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    setLastColor(readStored("rt:color", TEXT_COLORS[0].value, TEXT_MAP));
    setLastHighlight(readStored("rt:highlight", HIGHLIGHTS[0].value, HIGHLIGHT_MAP));
    if (/Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent)) setMod("⌘");
  }, []);

  /* ---------- Valor vindo de fora (carregar card, limpar após salvar) ---------- */
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    // Se o valor é o mesmo que o próprio editor acabou de enviar, não mexe:
    // reescrever o HTML faria o cursor pular para o início.
    if (value === lastEmitted.current) return;
    el.innerHTML = toSafeHtml(value);
    lastEmitted.current = value;
    savedRange.current = null;
    setEmpty(isEditorEmpty(el));
  }, [value]);

  const emit = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    setEmpty(isEditorEmpty(el));
    const html = sanitize(el.innerHTML, "store");
    if (html !== lastEmitted.current) {
      lastEmitted.current = html;
      onChangeRef.current(html);
    }
  }, []);

  /* ---------- Estado dos botões (negrito ligado etc.) ---------- */
  const refreshActive = useCallback(() => {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;

    let block: Block = "div";
    let ul = false;
    let ol = false;
    let blockFound = false;
    let listFound = false;

    for (let n: Node | null = range.startContainer; n && n !== el; n = n.parentNode) {
      if (n.nodeType !== Node.ELEMENT_NODE) continue;
      const tag = (n as Element).tagName.toLowerCase();
      if (!blockFound && (tag === "h2" || tag === "h3" || tag === "h4")) {
        block = tag;
        blockFound = true;
      }
      if (!listFound && (tag === "ul" || tag === "ol")) {
        ul = tag === "ul";
        ol = tag === "ol";
        listFound = true;
      }
    }

    const q = (cmd: string) => {
      try {
        return document.queryCommandState(cmd);
      } catch {
        return false;
      }
    };

    const next: Active = {
      bold: q("bold"),
      italic: q("italic"),
      underline: q("underline"),
      strike: q("strikeThrough"),
      ul,
      ol,
      block,
    };
    setActive((prev) => (sameActive(prev, next) ? prev : next));
  }, []);

  useEffect(() => {
    function onSelectionChange() {
      const el = editorRef.current;
      const sel = window.getSelection();
      if (!el || !sel || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      if (!el.contains(range.commonAncestorContainer)) return;
      savedRange.current = range.cloneRange();
      refreshActive();
    }
    document.addEventListener("selectionchange", onSelectionChange);
    return () => document.removeEventListener("selectionchange", onSelectionChange);
  }, [refreshActive]);

  /* ---------- Fechar menus ao clicar fora ou apertar Esc ---------- */
  useEffect(() => {
    if (!menu) return;
    function onDown(e: PointerEvent) {
      if (toolbarRef.current && !toolbarRef.current.contains(e.target as Node)) setMenu(null);
    }
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") {
        setMenu(null);
        restoreSelection();
      }
    }
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [menu]);

  /* ---------- Seleção ---------- */
  function restoreSelection() {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel) return;

    const inside = sel.rangeCount > 0 && el.contains(sel.getRangeAt(0).commonAncestorContainer);
    if (inside && document.activeElement === el) return;

    el.focus({ preventScroll: true });

    const saved = savedRange.current;
    sel.removeAllRanges();
    if (saved && el.contains(saved.commonAncestorContainer)) {
      sel.addRange(saved);
    } else {
      const r = document.createRange();
      r.selectNodeContents(el);
      r.collapse(false);
      sel.addRange(r);
    }
  }

  function currentBlock(): Block {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || !sel.rangeCount) return "div";
    for (let n: Node | null = sel.getRangeAt(0).startContainer; n && n !== el; n = n.parentNode) {
      if (n.nodeType === Node.ELEMENT_NODE) {
        const tag = (n as Element).tagName.toLowerCase();
        if (tag === "h2" || tag === "h3" || tag === "h4") return tag;
      }
    }
    return "div";
  }

  function insideListItem(): boolean {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || !sel.rangeCount) return false;
    for (let n: Node | null = sel.getRangeAt(0).startContainer; n && n !== el; n = n.parentNode) {
      if (n.nodeType === Node.ELEMENT_NODE && (n as Element).tagName === "LI") return true;
    }
    return false;
  }

  /* ---------- Comandos ---------- */
  function run(cmd: string, arg?: string, css = false) {
    restoreSelection();
    try {
      document.execCommand("styleWithCSS", false, css ? "true" : "false");
    } catch {
      /* ignora */
    }
    document.execCommand(cmd, false, arg);
    after();
  }

  function after() {
    const el = editorRef.current;
    if (el) normalizeLive(el);
    emit();
    refreshActive();
  }

  function setBlock(tag: Block) {
    restoreSelection();
    // Clicar de novo no estilo atual volta para texto normal.
    const target = tag !== "div" && currentBlock() === tag ? "div" : tag;
    run("formatBlock", `<${target}>`);
  }

  function applyColor(kind: "color" | "highlight", color: string | null) {
    run(kind === "color" ? "foreColor" : "hiliteColor", color ?? CLEAR_SENTINEL, true);
    if (color) {
      if (kind === "color") {
        setLastColor(color);
        store("rt:color", color);
      } else {
        setLastHighlight(color);
        store("rt:highlight", color);
      }
    }
  }

  function clearFormatting() {
    restoreSelection();
    const sel = window.getSelection();
    const collapsed = !sel || !sel.rangeCount || sel.getRangeAt(0).collapsed;

    if (collapsed) {
      // Sem seleção: limpa a linha inteira em que o cursor está.
      const el = editorRef.current;
      const range = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
      if (el && range) {
        let block: Node | null = range.startContainer;
        while (block && block.parentNode !== el && block !== el) block = block.parentNode;
        if (block && block !== el) {
          const r = document.createRange();
          r.selectNodeContents(block);
          sel!.removeAllRanges();
          sel!.addRange(r);
        }
      }
    }

    run("removeFormat");
    // removeFormat não tira cor/marca-texto em todos os navegadores: garante aqui.
    run("foreColor", CLEAR_SENTINEL, true);
    run("hiliteColor", CLEAR_SENTINEL, true);
    if (currentBlock() !== "div") run("formatBlock", "<div>");

    if (collapsed && sel && sel.rangeCount) sel.collapseToEnd();
    after();
  }

  function toggleMenu(which: Exclude<Menu, null>, e: ReactMouseEvent<HTMLButtonElement>) {
    if (menu === which) {
      setMenu(null);
      return;
    }
    const anchor = e.currentTarget.closest(".rt-anchor");
    if (anchor) {
      const r = anchor.getBoundingClientRect();
      setMenuRight(r.left + 240 > window.innerWidth - 8);
    }
    setMenu(which);
  }

  /* ---------- Teclado ---------- */
  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.nativeEvent.isComposing) return;

    const altGr = e.getModifierState && e.getModifierState("AltGraph");
    const mod = (e.ctrlKey || e.metaKey) && !altGr;
    const key = e.key.toLowerCase();

    if (mod && !e.altKey && !e.shiftKey) {
      const map: Record<string, string> = { b: "bold", i: "italic", u: "underline" };
      if (map[key]) {
        e.preventDefault();
        run(map[key]);
        return;
      }
    }

    if (mod && e.shiftKey && !e.altKey) {
      if (key === "x") {
        e.preventDefault();
        run("strikeThrough");
        return;
      }
      if (key === "h") {
        e.preventDefault();
        applyColor("highlight", lastHighlight);
        return;
      }
      if (e.code === "Digit8") {
        e.preventDefault();
        run("insertUnorderedList");
        return;
      }
      if (e.code === "Digit7") {
        e.preventDefault();
        run("insertOrderedList");
        return;
      }
    }

    if (mod && e.altKey && !e.shiftKey) {
      const byCode: Record<string, Block> = { Digit0: "div", Digit1: "h2", Digit2: "h3", Digit3: "h4" };
      const tag = byCode[e.code];
      if (tag) {
        e.preventDefault();
        setBlock(tag);
        return;
      }
    }

    // Tab dentro de lista: aumenta/diminui o recuo.
    if (e.key === "Tab" && !mod && !e.altKey && insideListItem()) {
      e.preventDefault();
      run(e.shiftKey ? "outdent" : "indent");
      return;
    }

    // Atalhos estilo Markdown no começo da linha: "# ", "## ", "### ", "- ", "* ", "1. "
    if (e.key === " " && !mod && !e.altKey) markdownShortcut(e);
  }

  function markdownShortcut(e: KeyboardEvent<HTMLDivElement>) {
    const el = editorRef.current;
    const sel = window.getSelection();
    if (!el || !sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    if (!range.collapsed || !el.contains(range.startContainer)) return;

    let block: Node = range.startContainer;
    while (block !== el) {
      if (block.nodeType === Node.ELEMENT_NODE && /^(DIV|P|H[1-6]|LI|BLOCKQUOTE)$/.test((block as Element).tagName)) break;
      block = block.parentNode as Node;
    }
    if (block.nodeType === Node.ELEMENT_NODE && (block as Element).tagName === "LI") return;

    const before = document.createRange();
    before.setStart(block, 0);
    before.setEnd(range.startContainer, range.startOffset);
    const typed = before.toString();

    let action: (() => void) | null = null;
    if (/^#{1,3}$/.test(typed)) {
      const tag: Block = typed.length === 1 ? "h2" : typed.length === 2 ? "h3" : "h4";
      action = () => document.execCommand("formatBlock", false, `<${tag}>`);
    } else if (typed === "-" || typed === "*") {
      action = () => document.execCommand("insertUnorderedList");
    } else if (/^1[.)]$/.test(typed)) {
      action = () => document.execCommand("insertOrderedList");
    }
    if (!action) return;

    e.preventDefault();
    sel.removeAllRanges();
    sel.addRange(before);
    document.execCommand("delete");
    action();
    after();
  }

  /* ---------- Colar ---------- */
  function handlePaste(e: ClipboardEvent<HTMLDivElement>) {
    const dt = e.clipboardData;
    if (!dt) return;
    const html = dt.getData("text/html");
    const text = dt.getData("text/plain");
    e.preventDefault();
    if (!html && !text) return; // imagens/arquivos não são suportados

    const clean = html ? sanitize(html, "paste") : textToHtml(text);
    if (!clean) return;
    document.execCommand("insertHTML", false, clean);
    after();
  }

  /* ---------- Render ---------- */
  const k = mod;
  const altKey = mod === "⌘" ? "⌥" : "Alt";

  return (
    <div className={`rt${focused ? " is-focused" : ""}${menu ? " menu-open" : ""}`}>
      <div className="rt-toolbar" ref={toolbarRef} role="toolbar" aria-label="Formatação do texto">
        {/* Estilo do parágrafo */}
        <div className="rt-anchor">
          <ToolButton
            className="rt-style-btn"
            label="Estilo do parágrafo"
            expanded={menu === "style"}
            onPress={(e) => toggleMenu("style", e)}
          >
            <span>{BLOCK_LABEL[active.block]}</span>
            <IconChevron />
          </ToolButton>
          {menu === "style" && (
            <div className={`rt-pop rt-pop-list${menuRight ? " right" : ""}`} role="menu">
              {BLOCKS.map((b) => (
                <button
                  key={b.tag}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active.block === b.tag}
                  tabIndex={-1}
                  className={`rt-pop-item rt-pv-${b.tag}`}
                  onPointerDown={keepFocus}
                  onMouseDown={keepFocus}
                  onClick={() => {
                    setMenu(null);
                    setBlock(b.tag);
                  }}
                >
                  <span className="rt-check">{active.block === b.tag && <IconCheck />}</span>
                  <span className="rt-pv-label">{b.label}</span>
                  <kbd>
                    {k}+{altKey}+{b.key}
                  </kbd>
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="rt-sep" />

        <ToolButton label="Negrito" shortcut={`${k}+B`} pressed={active.bold} onPress={() => run("bold")}>
          <IconBold />
        </ToolButton>
        <ToolButton label="Itálico" shortcut={`${k}+I`} pressed={active.italic} onPress={() => run("italic")}>
          <IconItalic />
        </ToolButton>
        <ToolButton label="Sublinhado" shortcut={`${k}+U`} pressed={active.underline} onPress={() => run("underline")}>
          <IconUnderline />
        </ToolButton>
        <ToolButton label="Tachado" shortcut={`${k}+Shift+X`} pressed={active.strike} onPress={() => run("strikeThrough")}>
          <IconStrike />
        </ToolButton>

        <span className="rt-sep" />

        <ToolButton label="Lista com marcadores" shortcut={`${k}+Shift+8`} pressed={active.ul} onPress={() => run("insertUnorderedList")}>
          <IconBullets />
        </ToolButton>
        <ToolButton label="Lista numerada" shortcut={`${k}+Shift+7`} pressed={active.ol} onPress={() => run("insertOrderedList")}>
          <IconNumbers />
        </ToolButton>

        <span className="rt-sep" />

        {/* Cor do texto */}
        <div className="rt-anchor rt-split">
          <ToolButton label="Cor do texto" onPress={() => applyColor("color", lastColor)}>
            <IconTextColor color={lastColor} />
          </ToolButton>
          <ToolButton
            className="rt-caret"
            label="Escolher cor do texto"
            expanded={menu === "color"}
            onPress={(e) => toggleMenu("color", e)}
          >
            <IconChevron />
          </ToolButton>
          {menu === "color" && (
            <ColorMenu
              title="Cor do texto"
              colors={TEXT_COLORS}
              current={lastColor}
              clearLabel="Cor automática"
              right={menuRight}
              kind="color"
              onPick={(c) => {
                setMenu(null);
                applyColor("color", c);
              }}
            />
          )}
        </div>

        {/* Marca-texto */}
        <div className="rt-anchor rt-split">
          <ToolButton label="Marca-texto" shortcut={`${k}+Shift+H`} onPress={() => applyColor("highlight", lastHighlight)}>
            <IconHighlight color={lastHighlight} />
          </ToolButton>
          <ToolButton
            className="rt-caret"
            label="Escolher marca-texto"
            expanded={menu === "highlight"}
            onPress={(e) => toggleMenu("highlight", e)}
          >
            <IconChevron />
          </ToolButton>
          {menu === "highlight" && (
            <ColorMenu
              title="Marca-texto"
              colors={HIGHLIGHTS}
              current={lastHighlight}
              clearLabel="Sem marca-texto"
              right={menuRight}
              kind="highlight"
              onPick={(c) => {
                setMenu(null);
                applyColor("highlight", c);
              }}
            />
          )}
        </div>

        <span className="rt-sep" />

        <ToolButton label="Limpar formatação" onPress={clearFormatting}>
          <IconClear />
        </ToolButton>
      </div>

      <div
        ref={editorRef}
        className={`rt-editable${empty ? " is-empty" : ""}`}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        spellCheck
        data-placeholder={placeholder || "Digite o conteúdo do cartão…"}
        onInput={(e) => {
          const composing = (e.nativeEvent as InputEvent).isComposing;
          if (!composing && editorRef.current) normalizeLive(editorRef.current);
          emit();
        }}
        onFocus={() => {
          setFocused(true);
          try {
            document.execCommand("defaultParagraphSeparator", false, "div");
          } catch {
            /* ignora */
          }
        }}
        onBlur={() => {
          setFocused(false);
          setActive(NO_ACTIVE);
          emit();
        }}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        onDrop={(e) => {
          if (e.dataTransfer?.files?.length) e.preventDefault();
        }}
      />
    </div>
  );
}

function ColorMenu({
  title,
  colors,
  current,
  clearLabel,
  right,
  kind,
  onPick,
}: {
  title: string;
  colors: { label: string; value: string }[];
  current: string;
  clearLabel: string;
  right: boolean;
  kind: "color" | "highlight";
  onPick: (color: string | null) => void;
}) {
  return (
    <div className={`rt-pop${right ? " right" : ""}`} role="menu" aria-label={title}>
      <div className="rt-pop-title">{title}</div>
      <div className="rt-swatches">
        {colors.map((c) => (
          <button
            key={c.value}
            type="button"
            role="menuitem"
            tabIndex={-1}
            title={c.label}
            aria-label={c.label}
            className={`rt-swatch rt-swatch-${kind}${c.value === current ? " is-current" : ""}`}
            style={kind === "color" ? { color: c.value } : { background: c.value }}
            onPointerDown={keepFocus}
            onMouseDown={keepFocus}
            onClick={() => onPick(c.value)}
          >
            {kind === "color" ? <span style={{ background: c.value }} /> : "A"}
          </button>
        ))}
      </div>
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        className="rt-pop-item rt-clear"
        onPointerDown={keepFocus}
        onMouseDown={keepFocus}
        onClick={() => onPick(null)}
      >
        <span className="rt-none" aria-hidden="true" />
        {clearLabel}
      </button>
    </div>
  );
}
