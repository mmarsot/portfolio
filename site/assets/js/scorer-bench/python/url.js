// Addresses read as Python's urllib.parse reads them. The browser's own URL class rewrites an
// address (and refuses others), so the guards would not see what the workbench's guards see.

/** A bracketed host, such as [::1], is the only place brackets may stand. */
const BRACKETED_HOST = /^(?:[^@]*@)?\[(?:[0-9a-fA-F:.]+|v[0-9a-fA-F]+\..+)\](?::.*)?$/;

/** Whether the machine part of an address is one Python accepts. */
function isValidMachine(netloc) {
  if (netloc.includes("[") !== netloc.includes("]")) return false;
  if (netloc.includes("[") && !BRACKETED_HOST.test(netloc)) return false;
  // Characters that normalise into "/", "?" and the like would disguise another host.
  const bare = netloc.replace(/[@:#?]/g, "");
  const normal = bare.normalize("NFKC");
  return normal === bare || !/[/?#@:]/.test(normal);
}

/** urlsplit's parts that the guards read, or null where Python raises ValueError. */
export function splitUrl(url) {
  let rest = url.replace(/^[\x00-\x20]+/, "").replace(/[\t\r\n]/g, "");
  let scheme = "";
  let netloc = "";
  const colon = rest.indexOf(":");
  if (colon > 0 && /^[a-zA-Z][a-zA-Z0-9+.-]*$/.test(rest.slice(0, colon))) {
    scheme = rest.slice(0, colon).toLowerCase();
    rest = rest.slice(colon + 1);
  }
  if (rest.startsWith("//")) {
    const end = rest.slice(2).search(/[/?#]/);
    netloc = end < 0 ? rest.slice(2) : rest.slice(2, 2 + end);
    rest = end < 0 ? "" : rest.slice(2 + end);
    if (!isValidMachine(netloc)) return null;
  }
  rest = rest.split("#")[0];
  const mark = rest.indexOf("?");
  const query = mark < 0 ? "" : rest.slice(mark + 1);
  let host = netloc.slice(netloc.lastIndexOf("@") + 1);
  host = host.startsWith("[") ? host.slice(1, host.indexOf("]")) : host.split(":")[0];
  return { scheme, netloc, query, hostname: host.toLowerCase() };
}

/** urllib.parse.unquote: %41 becomes A, a bad escape stays, bad UTF-8 becomes U+FFFD. */
export function unquote(text) {
  const decoder = new TextDecoder("utf-8", { ignoreBOM: true });
  return text.replace(/(?:%[0-9a-fA-F]{2})+/g, (run) => {
    const bytes = run
      .slice(1)
      .split("%")
      .map((hex) => parseInt(hex, 16));
    return decoder.decode(Uint8Array.from(bytes));
  });
}

/** urllib.parse.unquote_plus: as a server reads a query, "+" is a space. */
export const unquotePlus = (text) => unquote(text.replaceAll("+", " "));
