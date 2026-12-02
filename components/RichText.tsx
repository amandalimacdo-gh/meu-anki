"use client";

import { useEffect, useRef, useState } from "react";

const COLORS = [
  { label: "Preto", value: "#202124" },
  { label: "Vermelho", value: "#d93025" },
  { label: "Laranja", value: "#e37400" },
  { label: "Amarelo", value: "#f9ab00" },
  { label: "Verde", value: "#188038" },
  { label: "Azul", value: "#1a73e8" },
  { label: "Roxo", value: "#9334e6" },
  { label: "Rosa", value: "#d01884" },
];

function cleanHtml(input: string): string {
  if (typeof window === "undefined") return input;
  const doc = new DOMParser().parseFromString(input, "text/html");
  doc.querySelectorAll("script,style,iframe,object,embed,form,svg,math").forEach((el) => el.remove());
  doc.body.querySelectorAll("*").forEach((el) => {
    [...el.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();
      if (name.startsWith("on") || name === "srcdoc" || ((name === "href" || name === "src") && value.startsWith("javascript:"))) {
        el.removeAttribute(attr.name);
      }
      if (name === "style") {
        const safe = attr.value.split(";").filter((rule) => /^(color|background-color|text-align|font-size|font-weight|font-style|text-decoration)\s*:/i.test(rule.trim()) && !/url\s*\(|expression|javascript/i.test(rule)).join(";");
        if (safe) el.setAttribute("style", safe); else el.removeAttribute("style");
      }
    });
  });
  return doc.body.innerHTML;
}

function looksLikeHtml(value: string) {
  return /<\/?(p|div|br|strong|b|em|i|u|s|h[1-6]|ul|ol|li|span|blockquote)\b/i.test(value);
}

export function RichTextContent({ value, className = "" }: { value: string; className?: string }) {
  const [html, setHtml] = useState("");
  useEffect(() => {
    const source = looksLikeHtml(value) ? value : value.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>");
    setHtml(cleanHtml(source));
  }, [value]);
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export default function RichTextEditor({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder?: string }) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [color, setColor] = useState("");
  const [highlight, setHighlight] = useState("");
  const savedRange = useRef<Range | null>(null);

  function rememberSelection() {
    const selection = window.getSelection();
    if (selection && selection.rangeCount && editorRef.current?.contains(selection.anchorNode)) {
      savedRange.current = selection.getRangeAt(0).cloneRange();
    }
  }

  useEffect(() => {
    const initialHtml = looksLikeHtml(value)
      ? value
      : value.replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r?\n/g, "<br>");
    if (editorRef.current && editorRef.current.innerHTML !== initialHtml) editorRef.current.innerHTML = initialHtml;
    // A atualização externa só ocorre ao carregar, limpar ou cancelar a edição.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function command(name: string, arg?: string) {
    editorRef.current?.focus();
    const selection = window.getSelection();
    if (savedRange.current && selection) { selection.removeAllRanges(); selection.addRange(savedRange.current); }
    document.execCommand(name, false, arg);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  }

  function block(tag: string) {
    editorRef.current?.focus();
    document.execCommand("formatBlock", false, tag);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  }

  function sync() {
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  }

  return (
    <div className="rich-editor">
      <div className="rich-toolbar" aria-label="Ferramentas de formatação">
        <button type="button" title="Negrito" aria-label="Negrito" onMouseDown={(e) => e.preventDefault()} onClick={() => command("bold")}><b>B</b></button>
        <button type="button" title="Itálico" aria-label="Itálico" onMouseDown={(e) => e.preventDefault()} onClick={() => command("italic")}><i>I</i></button>
        <button type="button" title="Sublinhado" aria-label="Sublinhado" onMouseDown={(e) => e.preventDefault()} onClick={() => command("underline")}><u>U</u></button>
        <button type="button" title="Tachado" aria-label="Tachado" onMouseDown={(e) => e.preventDefault()} onClick={() => command("strikeThrough")}><s>S</s></button>
        <span className="rich-tool-separator" />
        <select aria-label="Estilo do parágrafo" title="Títulos" defaultValue="p" onChange={(e) => block(e.target.value)}>
          <option value="p">Texto</option><option value="h2">Título</option><option value="h3">Subtítulo</option><option value="h4">Título menor</option>
        </select>
        <button type="button" title="Lista com marcadores" aria-label="Lista com marcadores" onMouseDown={(e) => { e.preventDefault(); rememberSelection(); }} onClick={() => command("insertUnorderedList")}>• Lista</button>
        <button type="button" title="Lista numerada" aria-label="Lista numerada" onMouseDown={(e) => { e.preventDefault(); rememberSelection(); }} onClick={() => command("insertOrderedList")}>1. Lista</button>
        <span className="rich-tool-separator" />
        <label className="rich-color" title="Cor do texto">A <select onMouseDown={rememberSelection} aria-label="Cor do texto" value={color} onChange={(e) => { const selected = e.target.value; command("foreColor", selected); setColor(""); }}><option value="" disabled>Cor</option>{COLORS.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}</select></label>
        <label className="rich-color" title="Marca-texto">▰ <select onMouseDown={rememberSelection} aria-label="Marca-texto" value={highlight} onChange={(e) => { const selected = e.target.value; command("hiliteColor", selected); setHighlight(""); }}><option value="" disabled>Marca-texto</option>{["#fff2a8", "#c9f0d2", "#cfe4ff", "#f7d4ec", "#e8d7ff", "#ffd9c2"].map((c) => <option key={c} value={c}>{({"#fff2a8":"Amarelo", "#c9f0d2":"Verde", "#cfe4ff":"Azul", "#f7d4ec":"Rosa", "#e8d7ff":"Lilás", "#ffd9c2":"Pêssego"} as Record<string,string>)[c]}</option>)}</select></label>
        <button type="button" title="Remover formatação" aria-label="Remover formatação" onMouseDown={(e) => e.preventDefault()} onClick={() => command("removeFormat")}>Limpar</button>
      </div>
      <div
        ref={editorRef}
        className="rich-editable"
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder || "Digite o conteúdo do cartão…"}
        onInput={sync}
        onBlur={sync}
      />
    </div>
  );
}
