/** Escape a string for safe insertion into HTML text or an attribute value. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Escape only what's unsafe inside a double-quoted HTML attribute. */
export function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

// A single unicode "private use" placeholder region so we can stash rendered
// spans (code, links) and re-insert them after the inline passes, without the
// inline regexes chewing through already-rendered HTML.
const OPEN = "";
const CLOSE = "";

/**
 * Render a subset of Discord message markdown to safe HTML: fenced + inline
 * code, bold, italics, underline, strikethrough, spoilers, block quotes, and
 * autolinked URLs. Everything is HTML-escaped first, so raw input can never
 * inject markup.
 */
export function renderMarkdown(input: string): string {
  if (!input) return "";

  const stash: string[] = [];
  const keep = (html: string): string => {
    stash.push(html);
    return `${OPEN}${stash.length - 1}${CLOSE}`;
  };

  let text = input;

  // Fenced code blocks first (```lang\n...```), before escaping their body.
  text = text.replace(/```(?:[\w+-]*\n)?([\s\S]*?)```/g, (_m, code: string) =>
    keep(`<pre class="dt-code-block"><code>${escapeHtml(code.replace(/\n$/, ""))}</code></pre>`),
  );

  // Now escape the remaining text.
  text = escapeHtml(text);

  // Inline code — protect its contents from the other inline passes.
  text = text.replace(/`([^`\n]+?)`/g, (_m, code: string) => keep(`<code class="dt-code">${code}</code>`));

  // Autolink bare URLs.
  text = text.replace(/(https?:\/\/[^\s<]+[^\s<.,:;"')\]}])/g, (url) =>
    keep(`<a class="dt-link" href="${escapeAttr(url)}" target="_blank" rel="noreferrer noopener">${url}</a>`),
  );

  // Spoilers, then the emphasis marks (longest markers first).
  text = text.replace(/\|\|([\s\S]+?)\|\|/g, '<span class="dt-spoiler">$1</span>');
  text = text.replace(/\*\*([\s\S]+?)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/__([\s\S]+?)__/g, "<u>$1</u>");
  text = text.replace(/~~([\s\S]+?)~~/g, "<s>$1</s>");
  text = text.replace(/\*([^*\n]+?)\*/g, "<em>$1</em>");
  text = text.replace(/(^|[^\w])_([^_\n]+?)_(?=[^\w]|$)/g, "$1<em>$2</em>");

  // Block quotes ("> " at the start of a line).
  text = text.replace(/^&gt; ?(.*)$/gm, '<span class="dt-quote">$1</span>');

  // Newlines → <br>, then restore the stashed spans.
  text = text.replace(/\n/g, "<br>");
  text = text.replace(new RegExp(`${OPEN}(\\d+)${CLOSE}`, "g"), (_m, i: string) => stash[Number(i)] ?? "");

  return text;
}
