
"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";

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

const HIGHLIGHTS = [
  { label: "Amarelo", value: "#fff2a8" },
  { label: "Verde", value: "#c9f0d2" },
  { label: "Azul", value: "#cfe4ff" },
  { label: "Rosa", value: "#f7d4ec" },
  { label: "Lilás", value: "#e8d7ff" },
  { label: "Pêssego", value: "#ffd9c2" },
];

function cleanHtml(input: string): string {
  if (typeof window === "undefined") return input;

  const doc = new DOMParser().parseFromString(input, "text/html");

  doc.querySelectorAll("script,style,iframe,object,embed,form,svg,math")
    .forEach((el) => el.remove());

  doc.body.querySelectorAll("*").forEach((el) => {
    [...el.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      const value = attr.value.trim().toLowerCase();

      if (
        name.startsWith("on") ||
        name === "srcdoc" ||
        ((name === "href" || name === "src") && value.startsWith("javascript:"))
      ) {
        el.removeAttribute(attr.name);
      }

      if (name === "style") {
        const safe = attr.value
          .split(";")
          .filter((rule) =>
            /^(color|background-color|text-align|font-size|font-weight|font-style|text-decoration)\s*:/i.test(rule.trim()) &&
            !/url\s*\(|expression|javascript/i.test(rule)
          )
          .join(";");

        if (safe) el.setAttribute("style", safe);
        else el.removeAttribute("style");
      }
    });
  });

  return doc.body.innerHTML;
}

function looksLikeHtml(value: string) {
  return /<\/?(p|div|br|strong|b|em|i|u|s|h[1-6]|ul|ol|li|span|blockquote)\b/i.test(value);
}

export function RichTextContent({
  value,
  className = "",
}: {
  value: string;
  className?: string;
}) {
  const [html, setHtml] = useState("");

  useEffect(() => {
    const source = looksLikeHtml(value)
      ? value
      : value
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/\r?\n/g, "<br>");

    setHtml(cleanHtml(source));
  }, [value]);

  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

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
  const savedRange = useRef<Range | null>(null);
  const lastHighlight = useRef("#fff2a8");

  const [color, setColor] = useState("");
  const [highlight, setHighlight] = useState("");
  const [heading, setHeading] = useState("");

  function rememberSelection() {
    const selection = window.getSelection();

    if (
      selection &&
      selection.rangeCount &&
      editorRef.current?.contains(selection.anchorNode)
    ) {
      savedRange.current = selection.getRangeAt(0).cloneRange();
    }
  }

  function restoreSelection() {
    const editor = editorRef.current;
    const selection = window.getSelection();

    if (!editor || !selection) return;

    editor.focus();

    if (
      savedRange.current &&
      editor.contains(savedRange.current.commonAncestorContainer)
    ) {
      selection.removeAllRanges();
      selection.addRange(savedRange.current);
    }
  }

  useEffect(() => {
    const initialHtml = looksLikeHtml(value)
      ? value
      : value
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/\r?\n/g, "<br>");

    if (
      editorRef.current &&
      editorRef.current.innerHTML !== initialHtml
    ) {
      editorRef.current.innerHTML = initialHtml;
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function sync() {
    if (editorRef.current) {
      rememberSelection();
      onChange(editorRef.current.innerHTML);
    }
  }

  function command(name: string, arg?: string) {
    restoreSelection();

    document.execCommand(name, false, arg);

    sync();
  }

  function block(tag: string) {
    restoreSelection();

    document.execCommand("formatBlock", false, tag);

    sync();
  }

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();

    // Atalho para aplicar a última cor de marca-texto
    if (mod && e.shiftKey && key === "h") {
      e.preventDefault();
      command("hiliteColor", lastHighlight.current);
      return;
    }

    // Atalhos para hierarquia
    if (mod && e.altKey && ["1", "2", "3"].includes(key)) {
      e.preventDefault();

      const tags: Record<string, string> = {
        "1": "h2",
        "2": "h3",
        "3": "h4",
      };

      block(tags[key]);
      return;
    }

    // Atalhos de formatação
    if (mod && !e.altKey) {
      const commands: Record<string, string> = {
        b: "bold",
        i: "italic",
        u: "underline",
      };

      if (commands[key]) {
        e.preventDefault();
        command(commands[key]);
        return;
      }
    }

    // Conversão automática de #, ## e ### em títulos
    if (e.key === " ") {
      const selection = window.getSelection();

      if (!selection || !selection.rangeCount) return;

      const range = selection.getRangeAt(0);

      if (
        !range.collapsed ||
        !editorRef.current?.contains(range.startContainer) ||
        range.startContainer.nodeType !== Node.TEXT_NODE
      ) {
        return;
      }

      const node = range.startContainer as Text;
      const beforeCaret = node.textContent?.slice(0, range.startOffset) || "";
      const match = beforeCaret.match(/^(#{1,3})$/);

      if (match) {
        e.preventDefault();

        const tag = match[1].length === 1
          ? "h2"
          : match[1].length === 2
            ? "h3"
            : "h4";

        range.setStart(node, range.startOffset - match[1].length);
        range.deleteContents();

        document.execCommand("formatBlock", false, tag);

        sync();
      }
    }
  }

  return (
    <div className="rich-editor">
      <div className="rich-toolbar" aria-label="Ferramentas de formatação">

        <button
          type="button"
          title="Negrito (Ctrl+B)"
          aria-label="Negrito"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => command("bold")}
        >
          <b>B</b>
        </button>

        <button
          type="button"
          title="Itálico (Ctrl+I)"
          aria-label="Itálico"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => command("italic")}
        >
          <i>I</i>
        </button>

        <button
          type="button"
          title="Sublinhado (Ctrl+U)"
          aria-label="Sublinhado"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => command("underline")}
        >
          <u>U</u>
        </button>

        <button
          type="button"
          title="Tachado"
          aria-label="Tachado"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => command("strikeThrough")}
        >
          <s>S</s>
        </button>

        <span className="rich-tool-separator" />

        <select
          aria-label="Estilo do parágrafo"
          title="Hierarquia do texto"
          value={heading}
          onMouseDown={rememberSelection}
          onChange={(e) => {
            const selected = e.target.value;
            if (selected) block(selected);
            setHeading("");
          }}
        >
          <option value="" disabled>Estilo</option>
          <option value="p">Texto</option>
          <option value="h2">Título</option>
          <option value="h3">Subtítulo</option>
          <option value="h4">Título menor</option>
        </select>

        <button
          type="button"
          title="Lista com marcadores"
          aria-label="Lista com marcadores"
          onMouseDown={(e) => {
            e.preventDefault();
            rememberSelection();
          }}
          onClick={() => command("insertUnorderedList")}
        >
          • Lista
        </button>

        <button
          type="button"
          title="Lista numerada"
          aria-label="Lista numerada"
          onMouseDown={(e) => {
            e.preventDefault();
            rememberSelection();
          }}
          onClick={() => command("insertOrderedList")}
        >
          1. Lista
        </button>

        <span className="rich-tool-separator" />

        <label className="rich-color" title="Cor do texto">
          A
          <select
            aria-label="Cor do texto"
            value={color}
            onMouseDown={rememberSelection}
            onChange={(e) => {
              const selected = e.target.value;
              if (selected) command("foreColor", selected);
              setColor("");
            }}
          >
            <option value="" disabled>Cor</option>
            {COLORS.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </label>

        <label className="rich-color" title="Marca-texto">
          ▰
          <select
            aria-label="Marca-texto"
            value={highlight}
            onMouseDown={rememberSelection}
            onChange={(e) => {
              const selected = e.target.value;

              if (selected) {
                lastHighlight.current = selected;
                command("hiliteColor", selected);
              }

              setHighlight("");
            }}
          >
            <option value="" disabled>Marca-texto</option>
            {HIGHLIGHTS.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
        </label>

        <button
          type="button"
          title="Aplicar a última cor de marca-texto (Ctrl+Shift+H)"
          aria-label="Repetir última cor de marca-texto"
          onMouseDown={(e) => {
            e.preventDefault();
            rememberSelection();
          }}
          onClick={() => command("hiliteColor", lastHighlight.current)}
        >
          ↻
        </button>

        <button
          type="button"
          title="Remover formatação"
          aria-label="Remover formatação"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => command("removeFormat")}
        >
          Limpar
        </button>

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
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}
