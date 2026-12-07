// Reads the React Server Components ("flight") data that Next.js pages carry.
// Works with a full HTML page (data inside self.__next_f.push(...) scripts)
// or with the raw text/x-component answer you get when sending the "RSC: 1" header.

const PUSH = /self\.__next_f\.push\((\[[\s\S]*?\])\)<\/script>/g;

/** The flight text inside an HTML page; raw flight text is returned as is. */
function flightText(body) {
  const text = String(body || "");
  if (!/^\s*</.test(text)) return text;
  let out = "";
  for (const match of text.matchAll(PUSH)) {
    try {
      const chunk = JSON.parse(match[1]);
      if (chunk[0] === 1 && typeof chunk[1] === "string") out += chunk[1];
    } catch {
      // Not a data chunk.
    }
  }
  return out;
}

/** Splits flight text into rows: Map(id -> parsed JSON or text). */
function parseRows(flight) {
  const buf = Buffer.from(flight, "utf8");
  const rows = new Map();
  let pos = 0;
  const readUntil = (byte) => {
    const end = buf.indexOf(byte, pos);
    const stop = end === -1 ? buf.length : end;
    const value = buf.toString("utf8", pos, stop);
    pos = stop + 1;
    return value;
  };

  while (pos < buf.length) {
    if (buf[pos] === 0x0a) {
      pos += 1;
      continue;
    }
    const id = readUntil(0x3a); // ':'
    if (buf[pos] === 0x54) {
      // T<hex length>,<text of that many bytes>
      pos += 1;
      const length = parseInt(readUntil(0x2c), 16); // ','
      rows.set(id, buf.toString("utf8", pos, pos + length));
      pos += length;
      continue;
    }
    let tag = "";
    while (pos < buf.length && buf[pos] >= 0x41 && buf[pos] <= 0x5a) {
      tag += String.fromCharCode(buf[pos]);
      pos += 1;
    }
    const line = readUntil(0x0a);
    if (tag) continue; // module imports, hints, debug info: not page data
    try {
      rows.set(id, JSON.parse(line));
    } catch {
      // Skip a row we can't read rather than failing the whole page.
    }
  }
  return rows;
}

const isElement = (node) => Array.isArray(node) && node[0] === "$" && node.length === 4 && typeof node[1] === "string";
const ELEMENT_FIELDS = { type: 1, key: 2, props: 3 };

/** Resolves "$L1a", "$1a:props:children:0" and the other references between rows. */
function createResolver(rows) {
  const done = new Map();
  const busy = new Set();

  function follow(value, path) {
    let node = value;
    for (const part of path) {
      if (node == null) return undefined;
      if (isElement(node) && part in ELEMENT_FIELDS) node = node[ELEMENT_FIELDS[part]];
      else node = node[part];
    }
    return node;
  }

  function row(id) {
    if (done.has(id)) return done.get(id);
    if (!rows.has(id) || busy.has(id)) return undefined;
    busy.add(id);
    const value = resolve(rows.get(id));
    busy.delete(id);
    done.set(id, value);
    return value;
  }

  function resolveString(text) {
    if (text[0] !== "$") return text;
    if (text === "$undefined") return undefined;
    if (text.startsWith("$$")) return text.slice(1);
    if (text.startsWith("$D")) return text.slice(2);
    const ref = text.match(/^\$[L@]?([0-9a-f]+)((?::[^:]+)*)$/);
    if (!ref) return text; // symbols ($Sreact.fragment) and other markers stay as text
    // Client components ("I" rows) are not data: keep their marker as the element type.
    if (!rows.has(ref[1])) return text;
    const target = row(ref[1]);
    return ref[2] ? follow(target, ref[2].slice(1).split(":")) : target;
  }

  function resolve(value) {
    if (typeof value === "string") return resolveString(value);
    if (Array.isArray(value)) return value.map(resolve);
    if (value && typeof value === "object") {
      const out = {};
      for (const [key, inner] of Object.entries(value)) out[key] = resolve(inner);
      return out;
    }
    return value;
  }

  return { row, resolve };
}

/**
 * Every row of the page, resolved. Rows reuse the same objects for shared
 * references, so walking the list visits each element once.
 */
function pageTree(body) {
  const rows = parseRows(flightText(body));
  const resolver = createResolver(rows);
  return [...rows.keys()].map((id) => resolver.row(id));
}

/** Calls visit(node, parent) for every element, array and object in the tree. */
function walk(node, visit, parent = null, seen = new Set()) {
  if (!node || typeof node !== "object" || seen.has(node)) return;
  seen.add(node);
  if (visit(node, parent) === false) return;
  const children = Array.isArray(node) ? node : Object.values(node);
  for (const child of children) walk(child, visit, node, seen);
}

/** Every element matching a test, in document order. */
function findElements(root, test) {
  const found = [];
  walk(root, (node) => {
    if (isElement(node) && test(node)) found.push(node);
  });
  return found;
}

/** Every plain object (usually component props) matching a test. */
function findObjects(root, test) {
  const found = [];
  walk(root, (node) => {
    if (!Array.isArray(node) && test(node)) found.push(node);
  });
  return found;
}

/** The visible text of a node, children only. */
function textOf(node) {
  if (node == null || node === false || node === true) return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (isElement(node)) return textOf(node[3]?.children);
  if (Array.isArray(node)) return node.map(textOf).join("");
  return "";
}

const propsOf = (element) => (isElement(element) && element[3]) || {};
const classOf = (element) => String(propsOf(element).className || "");

module.exports = { flightText, parseRows, createResolver, pageTree, walk, findElements, findObjects, textOf, isElement, propsOf, classOf };
