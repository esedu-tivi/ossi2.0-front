import type { Descendant } from "platejs"

interface SlateText {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  [key: string]: unknown;
}

interface SlateElement {
  type?: string;
  url?: string;
  /** A link's target, e.g. "_blank" for a new tab. */
  target?: string;
  listStyleType?: string;
  indent?: number;
  children: (SlateElement | SlateText)[];
  [key: string]: unknown;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function serializeLeaf(node: SlateText): string {
  let text = escapeHtml(node.text);
  if (!text) return "";
  if (node.bold) text = `<strong>${text}</strong>`;
  if (node.italic) text = `<em>${text}</em>`;
  if (node.underline) text = `<u>${text}</u>`;
  return text;
}

function serializeChildren(children: (SlateElement | SlateText)[]): string {
  return children.map((child) => serializeNode(child)).join("");
}

function serializeNode(node: SlateElement | SlateText): string {
  if ("text" in node) return serializeLeaf(node as SlateText);

  const el = node as SlateElement;
  const inner = serializeChildren(el.children);

  if (el.listStyleType) {
    const tag = el.listStyleType === "disc" ? "ul" : "ol";
    return `<${tag}><li>${inner}</li></${tag}>`;
  }

  switch (el.type) {
    case "media_embed":
      return `<div style="margin:1.5rem 0;"><iframe src="${escapeHtml(
        el.url ?? ""
      )}" style="width:100%;aspect-ratio:16/9;border-radius:8px;border:none;" allowfullscreen></iframe></div>`;
    case "img":
    case "image": {
      // An image still uploading (a blob: address in this browser only) is not saved.
      if (!el.url || el.url.startsWith("blob:")) return "";
      const alt = typeof el.alt === "string" && el.alt.trim() ? ` alt="${escapeHtml(el.alt.trim())}"` : "";
      return `<div style="margin:1.5rem 0;text-align:center;"><img src="${escapeHtml(
        el.url
      )}"${alt} style="max-width:100%;border-radius:8px;" /></div>`;
    }
    case "h1":
      return `<h1>${inner}</h1>`;
    case "h2":
      return `<h2>${inner}</h2>`;
    case "h3":
      return `<h3>${inner}</h3>`;
    case "blockquote":
      return `<blockquote>${inner}</blockquote>`;
    case "a":
      // A link opened in a new tab gets rel too, so the new page cannot reach this one. OSSI's
      // own links ("/themes/12") always open in the same tab: the login is kept per tab.
      return el.target === "_blank" && !(el.url ?? "").startsWith("/")
        ? `<a href="${escapeHtml(el.url ?? "")}" target="_blank" rel="noopener noreferrer">${inner}</a>`
        : `<a href="${escapeHtml(el.url ?? "")}">${inner}</a>`;
    default:
      return `<p>${inner}</p>`;
  }
}

/**
 * Plate keeps a list as paragraphs with listStyleType and indent (1 = top level). Consecutive
 * ones become one <ul>/<ol>; a deeper indent is a list nested in the previous item.
 */
export function serializeToHtml(nodes: Descendant[]): string {
  let html = "";
  const open: string[] = []; // the open lists' tags, each with an open <li>
  const closeTo = (level: number) => {
    while (open.length > level) html += `</li></${open.pop()}>`;
  };

  for (const node of nodes as (SlateElement | SlateText)[]) {
    const el = node as SlateElement;
    if (!("text" in node) && el.listStyleType) {
      const tag = el.listStyleType === "decimal" ? "ol" : "ul";
      const level = Math.max(1, el.indent ?? 1);
      closeTo(level);
      if (open.length === level && open[level - 1] !== tag) closeTo(level - 1);
      if (open.length === level) html += "</li><li>";
      while (open.length < level) {
        open.push(tag);
        html += `<${tag}><li>`;
      }
      html += serializeChildren(el.children);
    } else {
      closeTo(0);
      html += serializeNode(node);
    }
  }
  closeTo(0);
  return html;
}

/**
 * Plate's list plugin reads <ul>/<li> only when pasting; loading a saved text drops the lists.
 * This marks each <li> the way the plugin's paste does: its list style and nesting level, and
 * a nested list after its item. A loose Markdown list's <li><p>…</p></li> is unwrapped.
 */
export function prepareListsForPlate(html: string): string {
  if (!/<li[\s>]/i.test(html) || typeof DOMParser === "undefined") return html;
  const { body } = new DOMParser().parseFromString(html, "text/html");

  // A nested list goes right after its item, keeping the order of several.
  for (const li of Array.from(body.querySelectorAll("li"))) {
    let previous: Element = li;
    for (const child of Array.from(li.children)) {
      if (child.tagName === "UL" || child.tagName === "OL") {
        previous.after(child);
        previous = child;
      }
    }
  }
  for (const li of Array.from(body.querySelectorAll("li"))) {
    for (const child of Array.from(li.children)) {
      if (child.tagName === "P" || child.tagName === "DIV") child.replaceWith(...Array.from(child.childNodes));
    }
    let level = 0;
    for (let parent = li.parentElement; parent && parent !== body; parent = parent.parentElement) {
      if (parent.tagName === "UL" || parent.tagName === "OL") level++;
    }
    const list = li.closest("ul, ol");
    li.dataset.indent = String(Math.max(1, level));
    li.dataset.listStyleType = list?.tagName === "OL" ? "decimal" : "disc";
  }
  return body.innerHTML;
}

// ---------------------------------------------------------------------------
// Toolbar Button
// ---------------------------------------------------------------------------

/**
 * Puts the images' alternative texts back into the editor's nodes: Plate's HTML parser keeps
 * only an image's address. The images are matched in order.
 */
export function restoreImageAlts(html: string, nodes: unknown): unknown {
  if (!/<img\b/i.test(html) || !Array.isArray(nodes)) return nodes;
  const alts = [...new DOMParser().parseFromString(html, "text/html").querySelectorAll("img")].map(img => img.getAttribute("alt"));
  let index = 0;
  const visit = (list: unknown[]): unknown[] => list.map(node => {
    if (!node || typeof node !== "object") return node;
    const el = node as SlateElement;
    if (el.type === "img" || el.type === "image") {
      const alt = alts[index++];
      return alt ? { ...el, alt } : el;
    }
    return Array.isArray(el.children) ? { ...el, children: visit(el.children) } : el;
  });
  return visit(nodes);
}
