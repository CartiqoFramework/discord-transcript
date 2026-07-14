import { escapeAttr, escapeHtml, renderMarkdown } from "./markdown.js";

/**
 * @cartiqo/discord-transcript
 *
 * Turn a list of Discord messages into a single, self-contained HTML file that
 * looks just like Discord — powered by the `@skyra/discord-components-core` web
 * components. Give it plain data (author, content, timestamp, attachments,
 * embeds) and get back an HTML string you can save, upload, or serve.
 */

/** The version of `@skyra/discord-components-core` loaded by the output HTML. */
export const COMPONENTS_VERSION = "4.0.2";

export interface TranscriptUser {
  id?: string;
  /** Display name shown on the message. */
  name: string;
  /** Avatar image URL. */
  avatarURL?: string;
  /** Show the "BOT" tag. */
  bot?: boolean;
  /** Show the verified-bot checkmark (implies `bot`). */
  verified?: boolean;
  /** The member's top role colour, as a hex string (e.g. `#7c5cff`). */
  color?: string;
}

export interface TranscriptAttachment {
  url: string;
  name?: string;
  /** MIME type, e.g. `image/png`. Used to decide inline image vs. file link. */
  contentType?: string;
  width?: number;
  height?: number;
  /** Size in bytes (shown on file attachments). */
  size?: number;
}

export interface TranscriptEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface TranscriptEmbed {
  title?: string;
  description?: string;
  url?: string;
  /** Accent colour as a hex string. */
  color?: string;
  authorName?: string;
  authorIconURL?: string;
  authorURL?: string;
  fields?: TranscriptEmbedField[];
  imageURL?: string;
  thumbnailURL?: string;
  footerText?: string;
  footerIconURL?: string;
  timestamp?: string | Date;
}

export interface TranscriptReaction {
  /** A unicode emoji, or a name like `:custom:`. */
  emoji: string;
  /** Custom-emoji image URL, if any. */
  imageURL?: string;
  count: number;
}

export interface TranscriptReply {
  author: string;
  color?: string;
  bot?: boolean;
  content?: string;
}

export interface TranscriptMessage {
  id?: string;
  author: TranscriptUser;
  content?: string;
  timestamp: string | Date;
  edited?: boolean;
  attachments?: TranscriptAttachment[];
  embeds?: TranscriptEmbed[];
  reactions?: TranscriptReaction[];
  /** The message this one replies to. */
  reply?: TranscriptReply;
}

export interface TranscriptChannel {
  id?: string;
  name?: string;
  topic?: string;
}

export interface TranscriptGuild {
  id?: string;
  name?: string;
  iconURL?: string;
}

export interface RenderOptions {
  messages: TranscriptMessage[];
  channel?: TranscriptChannel;
  guild?: TranscriptGuild;
  /** When the transcript was produced. Defaults to now. */
  generatedAt?: Date;
  /** Document `<title>`. Defaults to the channel name. */
  title?: string;
  /** Render the light theme instead of dark. */
  light?: boolean;
  /** Show a small footer credit line. Defaults to `true`. */
  footerCredit?: boolean;
  /** Override the `@skyra/discord-components-core` version loaded from the CDN. */
  componentsVersion?: string;
}

const asDate = (value: string | Date | undefined): Date | null => {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
};

const fmtTimestamp = (value: string | Date): string => {
  const d = asDate(value);
  if (!d) return "";
  // Fixed ISO-ish, locale-independent so transcripts render the same everywhere.
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(
    d.getUTCHours(),
  )}:${pad(d.getUTCMinutes())} UTC`;
};

const isImage = (a: TranscriptAttachment): boolean =>
  (a.contentType?.startsWith("image/") ?? false) ||
  /\.(png|jpe?g|gif|webp|avif|bmp)(\?|$)/i.test(a.url);

const humanSize = (bytes?: number): string => {
  if (!bytes || bytes <= 0) return "";
  const units = ["B", "KB", "MB", "GB"];
  let n = bytes;
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(n < 10 && i > 0 ? 1 : 0)} ${units[i]}`;
};

function renderAttachment(a: TranscriptAttachment): string {
  const url = escapeAttr(a.url);
  if (isImage(a)) {
    const dims = a.width && a.height ? ` width="${a.width}" height="${a.height}"` : "";
    return `<discord-attachment slot="attachments" url="${url}" alt="${escapeAttr(
      a.name ?? "attachment",
    )}"${dims}></discord-attachment>`;
  }
  const label = `${escapeHtml(a.name ?? "attachment")}${a.size ? ` — ${humanSize(a.size)}` : ""}`;
  return `<a slot="attachments" class="dt-file" href="${url}" target="_blank" rel="noreferrer noopener">📎 ${label}</a>`;
}

function renderEmbed(embed: TranscriptEmbed): string {
  const attrs: string[] = ['slot="embeds"'];
  if (embed.color) attrs.push(`color="${escapeAttr(embed.color)}"`);
  if (embed.title) attrs.push(`embed-title="${escapeAttr(embed.title)}"`);
  if (embed.url) attrs.push(`url="${escapeAttr(embed.url)}"`);
  if (embed.authorName) attrs.push(`author-name="${escapeAttr(embed.authorName)}"`);
  if (embed.authorIconURL) attrs.push(`author-image="${escapeAttr(embed.authorIconURL)}"`);
  if (embed.authorURL) attrs.push(`author-url="${escapeAttr(embed.authorURL)}"`);
  if (embed.thumbnailURL) attrs.push(`thumbnail="${escapeAttr(embed.thumbnailURL)}"`);
  if (embed.imageURL) attrs.push(`image="${escapeAttr(embed.imageURL)}"`);

  const parts: string[] = [];
  if (embed.description) {
    parts.push(
      `<discord-embed-description slot="description">${renderMarkdown(
        embed.description,
      )}</discord-embed-description>`,
    );
  }
  if (embed.fields?.length) {
    const fields = embed.fields
      .map(
        (f) =>
          `<discord-embed-field field-title="${escapeAttr(f.name)}"${
            f.inline ? " inline" : ""
          }>${renderMarkdown(f.value)}</discord-embed-field>`,
      )
      .join("");
    parts.push(`<discord-embed-fields slot="fields">${fields}</discord-embed-fields>`);
  }
  if (embed.footerText) {
    const footerImg = embed.footerIconURL ? ` footer-image="${escapeAttr(embed.footerIconURL)}"` : "";
    parts.push(
      `<discord-embed-footer slot="footer"${footerImg}>${escapeHtml(
        embed.footerText,
      )}</discord-embed-footer>`,
    );
  }
  return `<discord-embed ${attrs.join(" ")}>${parts.join("")}</discord-embed>`;
}

function renderReactions(reactions: TranscriptReaction[]): string {
  const items = reactions
    .map((r) => {
      const emoji = r.imageURL ? ` emoji="${escapeAttr(r.imageURL)}"` : "";
      return `<discord-reaction name="${escapeAttr(r.emoji)}"${emoji} count="${Math.max(
        1,
        r.count,
      )}"></discord-reaction>`;
    })
    .join("");
  return `<discord-reactions slot="reactions">${items}</discord-reactions>`;
}

function renderReply(reply: TranscriptReply): string {
  const attrs: string[] = ['slot="reply"', `author="${escapeAttr(reply.author)}"`];
  if (reply.bot) attrs.push("bot");
  if (reply.color) attrs.push(`role-color="${escapeAttr(reply.color)}"`);
  return `<discord-reply ${attrs.join(" ")}>${renderMarkdown(reply.content ?? "")}</discord-reply>`;
}

function renderMessage(msg: TranscriptMessage): string {
  const a = msg.author;
  const attrs: string[] = [`author="${escapeAttr(a.name)}"`];
  if (a.avatarURL) attrs.push(`avatar="${escapeAttr(a.avatarURL)}"`);
  if (a.bot || a.verified) attrs.push("bot");
  if (a.verified) attrs.push("verified");
  if (a.color) attrs.push(`role-color="${escapeAttr(a.color)}"`);
  if (msg.edited) attrs.push("edited");
  const ts = fmtTimestamp(msg.timestamp);
  if (ts) attrs.push(`timestamp="${escapeAttr(ts)}"`);

  const body: string[] = [];
  if (msg.reply) body.push(renderReply(msg.reply));
  if (msg.content) body.push(renderMarkdown(msg.content));
  for (const embed of msg.embeds ?? []) body.push(renderEmbed(embed));
  if (msg.attachments?.length) {
    const inner = msg.attachments.map(renderAttachment).join("");
    body.push(`<discord-attachments slot="attachments">${inner}</discord-attachments>`);
  }
  if (msg.reactions?.length) body.push(renderReactions(msg.reactions));

  return `<discord-message ${attrs.join(" ")}>${body.join("")}</discord-message>`;
}

// Styling for the page chrome around the Discord components (which style
// themselves). Kept minimal and theme-aware.
const STYLES = `
:root { color-scheme: dark; }
* { box-sizing: border-box; }
body { margin: 0; background: #313338; color: #dbdee1; font-family: "gg sans", "Noto Sans", system-ui, sans-serif; }
body.dt-light { background: #ffffff; color: #313338; }
.dt-wrap { max-width: 960px; margin: 0 auto; padding: 24px 16px 64px; }
.dt-header { display: flex; align-items: center; gap: 14px; padding: 16px 18px; margin-bottom: 18px;
  border-radius: 12px; background: #2b2d31; }
body.dt-light .dt-header { background: #f2f3f5; }
.dt-header img { width: 48px; height: 48px; border-radius: 14px; object-fit: cover; }
.dt-header .dt-icon-fallback { width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center;
  background: #5865f2; color: #fff; font-weight: 700; font-size: 18px; }
.dt-title { font-size: 18px; font-weight: 700; color: #f2f3f5; }
body.dt-light .dt-title { color: #060607; }
.dt-sub { font-size: 13px; color: #b5bac1; margin-top: 2px; }
body.dt-light .dt-sub { color: #4e5058; }
.dt-topic { font-size: 13px; color: #949ba4; margin-top: 6px; max-width: 60ch; }
.dt-code-block { background: #1e1f22; border: 1px solid #232428; border-radius: 6px; padding: 8px 10px;
  overflow-x: auto; font-family: "gg mono", ui-monospace, Menlo, Consolas, monospace; font-size: 13px; }
code.dt-code { background: #1e1f22; border-radius: 4px; padding: 1px 4px; font-family: ui-monospace, Menlo, Consolas, monospace; font-size: 0.9em; }
.dt-link { color: #00a8fc; text-decoration: none; }
.dt-link:hover { text-decoration: underline; }
.dt-quote { display: inline-block; border-left: 4px solid #4e5058; padding-left: 8px; color: #dbdee1; }
.dt-spoiler { background: #1e1f22; border-radius: 4px; padding: 0 2px; }
.dt-file { display: inline-flex; align-items: center; gap: 6px; margin-top: 4px; padding: 8px 12px;
  border-radius: 8px; background: #2b2d31; color: #00a8fc; text-decoration: none; font-size: 14px; }
.dt-footer { text-align: center; margin-top: 32px; font-size: 12px; color: #949ba4; }
.dt-footer a { color: #949ba4; }
.dt-empty { text-align: center; padding: 48px 0; color: #949ba4; }
`.trim();

/**
 * Render a Discord transcript to a complete, self-contained HTML document.
 *
 * @example
 * ```ts
 * import { renderTranscript } from "@cartiqo/discord-transcript";
 *
 * const html = renderTranscript({
 *   channel: { name: "ticket-0042" },
 *   guild: { name: "My Server" },
 *   messages: [
 *     { author: { name: "Ada" }, content: "Hello **there**", timestamp: new Date() },
 *   ],
 * });
 * ```
 */
export function renderTranscript(options: RenderOptions): string {
  const {
    messages,
    channel,
    guild,
    generatedAt = new Date(),
    light = false,
    footerCredit = true,
    componentsVersion = COMPONENTS_VERSION,
  } = options;

  const docTitle = options.title ?? (channel?.name ? `#${channel.name}` : "Discord transcript");
  const cdn = `https://cdn.jsdelivr.net/npm/@skyra/discord-components-core@${escapeAttr(
    componentsVersion,
  )}/+esm`;

  const iconBlock = guild?.iconURL
    ? `<img src="${escapeAttr(guild.iconURL)}" alt="">`
    : `<div class="dt-icon-fallback">${escapeHtml((guild?.name ?? channel?.name ?? "#")[0] ?? "#")}</div>`;

  const header = `<div class="dt-header">
    ${iconBlock}
    <div>
      <div class="dt-title">${channel?.name ? "#" + escapeHtml(channel.name) : escapeHtml(docTitle)}</div>
      <div class="dt-sub">${guild?.name ? escapeHtml(guild.name) + " · " : ""}${
        messages.length
      } message${messages.length === 1 ? "" : "s"} · exported ${escapeHtml(fmtTimestamp(generatedAt))}</div>
      ${channel?.topic ? `<div class="dt-topic">${escapeHtml(channel.topic)}</div>` : ""}
    </div>
  </div>`;

  const body = messages.length
    ? `<discord-messages${light ? " light-theme" : ""}>${messages.map(renderMessage).join("")}</discord-messages>`
    : `<div class="dt-empty">No messages in this channel.</div>`;

  const footer = footerCredit
    ? `<div class="dt-footer">Transcript generated with <a href="https://github.com/cartiqoframework/discord-transcript" target="_blank" rel="noreferrer noopener">@cartiqo/discord-transcript</a></div>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${escapeHtml(docTitle)}</title>
<script type="module">import "${cdn}";</script>
<style>${STYLES}</style>
</head>
<body class="${light ? "dt-light" : ""}">
<div class="dt-wrap">
${header}
${body}
${footer}
</div>
</body>
</html>`;
}
