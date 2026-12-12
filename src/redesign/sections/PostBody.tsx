import React from "react";
import { parseBlocks, type Block, type InlineToken } from "@/lib/blog-markdown";
import { KangaPlate } from "@/redesign/patterns/Patterns";

/** Renders a blog post's real markdown (from the Post table) in the redesign's prose style. */
function inline(tokens: InlineToken[]): React.ReactNode {
  return tokens.map((t, i) => {
    switch (t.type) {
      case "bold":
        return <strong key={i}>{t.text}</strong>;
      case "italic":
        return <em key={i}>{t.text}</em>;
      case "code":
        return <code key={i}>{t.text}</code>;
      case "link": {
        const external = /^https?:\/\//.test(t.href);
        return (
          <a key={i} href={t.href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
            {t.text}
          </a>
        );
      }
      case "image":
        // eslint-disable-next-line @next/next/no-img-element
        return <img key={i} src={t.src} alt={t.alt} className="my-6 rounded-[var(--card-radius-media)]" />;
      default:
        return <React.Fragment key={i}>{t.text}</React.Fragment>;
    }
  });
}

function plain(tokens: InlineToken[]): string {
  return tokens.map((t) => ("text" in t ? t.text : t.alt)).join("");
}

function block(b: Block, i: number, author: string): React.ReactNode {
  switch (b.type) {
    case "hr":
      return <hr key={i} className="my-10 border-sand-2" />;
    case "heading":
      return b.level === 2 ? <h2 key={i}>{inline(b.tokens)}</h2> : <h3 key={i}>{inline(b.tokens)}</h3>;
    case "image":
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={b.src} alt={b.alt} className="my-8 w-full rounded-[var(--card-radius-media)]" />
      );
    case "quote":
      return <KangaPlate key={i} quote={plain(b.tokens)} attribution={author} className="my-10" />;
    case "code":
      return (
        <pre key={i} className="my-6 overflow-x-auto rounded-[var(--card-radius-media)] bg-night p-5 font-mono text-sm text-on-dark">
          <code>{b.code}</code>
        </pre>
      );
    case "list": {
      const items = b.items.map((it, j) => <li key={j}>{inline(it)}</li>);
      return b.ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
    }
    case "table":
      return (
        <div key={i} className="my-6 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr>{b.header.map((c, j) => <th key={j} scope="col" className="border-b border-sand-2 px-3 py-2">{inline(c)}</th>)}</tr>
            </thead>
            <tbody>
              {b.rows.map((row, r) => (
                <tr key={r} className="border-b border-sand-2 last:border-b-0">
                  {row.map((c, j) => <td key={j} className="px-3 py-2 align-top">{inline(c)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    default:
      return <p key={i}>{inline(b.tokens)}</p>;
  }
}

export function PostBody({ markdown, fallback, author }: { markdown: string; fallback: string; author: string }) {
  const blocks = parseBlocks(markdown || "");
  if (!blocks.length) return <p>{fallback}</p>;
  return <>{blocks.map((b, i) => block(b, i, author))}</>;
}
