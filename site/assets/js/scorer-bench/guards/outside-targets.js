// Finds the pictures and links of a Markdown text that point outside, with the parsers a Markdown
// viewer uses. Text inside code is neither, so it is not found. Ports outside_links.py.
import {
  autolinkRule,
  HtmlParser,
  htmlInlineRule,
  imageRule,
  linkRule,
  MarkdownIt,
} from "../parsers/parsers.min.js";
import { splitUrl } from "../python/url.js";

const WEB_SCHEMES = new Set(["http", "https", "ftp", "ws", "wss"]);
/** The HTML attributes a browser takes an address from. */
const ADDRESS_ATTRIBUTES = new Set(["src", "href", "srcset", "poster", "action", "background", "data"]);
const LINK_TAGS = new Set(["a", "area", "form"]);
const SOURCED_TOKENS = ["image", "link_open", "html_inline"];

const strip = (text) => text.replace(/^[\s\x1c-\x1f\x85]+|[\s\x1c-\x1f\x85]+$/g, "");

/** Whether following the address sends a request or a message to another machine. */
export function pointsOutside(url) {
  // Browsers read a backslash as a slash. An address that cannot be read counts as outside.
  const parts = splitUrl(strip(url).replaceAll("\\", "/"));
  if (!parts) return true;
  return Boolean(parts.netloc) || WEB_SCHEMES.has(parts.scheme) || Boolean(parts.scheme && parts.query);
}

/** A parser rule that also notes which piece of the text its token came from. */
const withSource = (rule) => (state, silent) => {
  const start = state.pos;
  const first = state.tokens.length;
  const matched = rule(state, silent);
  if (matched && !silent) {
    const token = state.tokens.slice(first).find((made) => SOURCED_TOKENS.includes(made.type));
    if (token) token.meta = { ...token.meta, source: state.src.slice(start, state.pos) };
  }
  return matched;
};

const markdown = new MarkdownIt("commonmark").enable("table");
markdown.inline.ruler.at("image", withSource(imageRule));
markdown.inline.ruler.at("link", withSource(linkRule));
markdown.inline.ruler.at("autolink", withSource(autolinkRule));
markdown.inline.ruler.at("html_inline", withSource(htmlInlineRule));
// Keep addresses as written.
markdown.normalizeLink = (url) => url;

/** The outside addresses of a piece of raw HTML; removing them removes the whole piece. */
function htmlTargets(source) {
  const found = [];
  const reader = new HtmlParser(
    {
      onopentag(tag, attributes) {
        for (const [name, value] of Object.entries(attributes)) {
          const styled = name === "style" && value.toLowerCase().includes("url(");
          if (styled || (ADDRESS_ATTRIBUTES.has(name) && pointsOutside(value))) {
            found.push({ kind: LINK_TAGS.has(tag) ? "link" : "image", url: value, source });
          }
        }
      },
    },
    { decodeEntities: true, recognizeSelfClosing: true },
  );
  reader.write(source);
  reader.end();
  return found;
}

/** The outside targets of one token and of the tokens inside it. */
function tokenTargets(token) {
  const source = token.meta?.source ?? "";
  if (token.type === "html_inline" || token.type === "html_block") {
    return htmlTargets(source || token.content);
  }
  const found = [];
  if (token.type === "image" || token.type === "link_open") {
    const kind = token.type === "image" ? "image" : "link";
    const url = token.attrGet(kind === "image" ? "src" : "href") ?? "";
    if (pointsOutside(url)) found.push({ kind, url, source });
  }
  // The tokens inside a picture are its alternative text, which a viewer never renders.
  if (token.type !== "image") {
    for (const child of token.children ?? []) found.push(...tokenTargets(child));
  }
  return found;
}

/** Every picture and link of the text that points outside, in order, as { kind, url, source }. */
export const outsideTargets = (text) => markdown.parse(text, {}).flatMap(tokenTargets);
