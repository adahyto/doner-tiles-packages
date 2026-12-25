// The little that the checks need on top of parse5: reading elements, simple selectors, the name a screen reader reads.
import type { DefaultTreeAdapterTypes as Tree } from "parse5";

export type Element = Tree.Element;
type Node = Tree.Node;

export const isElement = (node: Node | null | undefined): node is Element => !!node && "tagName" in node;

export const attr = (element: Element, name: string) => element.attrs.find((a) => a.name === name)?.value;

export const classes = (element: Element) => (attr(element, "class") ?? "").split(/\s+/).filter(Boolean);

export const children = (element: Element): Element[] => element.childNodes.filter(isElement);

// the content of a <template> is in a tree of its own
export function* walk(node: Node): Generator<Element> {
  if (isElement(node)) yield node;
  if ("content" in node) yield* walk(node.content);
  if ("childNodes" in node) for (const child of node.childNodes) yield* walk(child);
}

export function* ancestors(element: Element): Generator<Element> {
  for (let node = element.parentNode; isElement(node); node = node.parentNode) yield node;
}

const SIMPLE = /^([a-z][\w-]*)?((?:\.[\w-]+|\[[\w-]+(?:="?[\w-]+"?)?\])*)$/;

// "nav", ".dnr-tile,.dnr-dialog", "input[type=checkbox]": no spaces, no pseudo-classes. The manifest uses nothing more,
// and a selector that is not understood stops the check instead of passing
export function matches(element: Element, selector: string): boolean {
  return selector.split(",").some((part) => {
    const parsed = SIMPLE.exec(part.trim());
    if (!parsed || !parsed[0]) throw new Error(`Selector not supported: ${part}`);
    const [, tag, rest = ""] = parsed;
    if (tag && element.tagName !== tag) return false;
    return (rest.match(/\.[\w-]+|\[[^\]]+\]/g) ?? []).every((piece) => {
      if (piece.startsWith(".")) return classes(element).includes(piece.slice(1));
      const [name = "", value] = piece.slice(1, -1).split("=");
      const found = attr(element, name);
      return found !== undefined && (value === undefined || found.toLowerCase() === value.replaceAll('"', ""));
    });
  });
}

const HIDDEN_CONTENT = new Set(["script", "style", "template", "noscript"]);

// what a screen reader makes of the content: texts, alternatives of pictures and names given with aria-label
export function textOf(node: Node): string {
  if (node.nodeName === "#text") return (node as Tree.TextNode).value;
  if (isElement(node)) {
    if (HIDDEN_CONTENT.has(node.tagName) || attr(node, "aria-hidden") === "true" || attr(node, "hidden") !== undefined) return "";
    const label = attr(node, "aria-label")?.trim();
    if (label) return label;
    if (node.tagName === "img") return attr(node, "alt") ?? "";
  }
  return "childNodes" in node ? node.childNodes.map(textOf).join(" ") : "";
}

const LABELABLE = new Set(["input", "select", "textarea", "meter", "progress"]);
const FROM_CONTENT = new Set(["button", "a", "label", "summary"]);

const isChoice = (element: Element) => element.tagName === "input" && /^(radio|checkbox)$/i.test(attr(element, "type") ?? "");

// "missing": certainly no name. "outside": it points to an id that is not in this HTML. "placeholder": only a placeholder
export type Name = "named" | "missing" | "outside" | "placeholder";

export function nameOf(element: Element, all: Element[]): Name {
  if (attr(element, "aria-label")?.trim()) return "named";
  const ids = (attr(element, "aria-labelledby") ?? "").split(/\s+/).filter(Boolean);
  if (ids.length) {
    const found = ids.flatMap((id) => all.filter((other) => attr(other, "id") === id));
    if (!found.length) return "outside";
    // an empty one may be filled by a script
    return "named";
  }
  if (LABELABLE.has(element.tagName)) {
    const id = attr(element, "id");
    const label = all.some((other) => other.tagName === "label" && id && attr(other, "for") === id);
    if (label || [...ancestors(element)].some((other) => other.tagName === "label" && textOf(other).trim())) return "named";
    if (element.tagName === "input") {
      const type = attr(element, "type")?.toLowerCase();
      if (type === "hidden" || type === "submit" || type === "reset") return "named";
      if (type === "button" && attr(element, "value")?.trim()) return "named";
      if (type === "image" && attr(element, "alt")?.trim()) return "named";
    }
  }
  if (FROM_CONTENT.has(element.tagName) && textOf(element).trim()) return "named";
  if (element.tagName === "fieldset" && children(element).some((child) => child.tagName === "legend" && textOf(child).trim())) return "named";
  if (attr(element, "title")?.trim()) return "named";
  // <fieldset><legend>View</legend><div class="dnr-segment">: the group around the choices has the name
  if ([...walk(element)].some(isChoice)) {
    const group = [...ancestors(element)].find((other) => other.tagName === "fieldset" || /^(radio)?group$/.test(attr(other, "role") ?? ""));
    if (group && nameOf(group, all) === "named") return "named";
  }
  return attr(element, "placeholder")?.trim() ? "placeholder" : "missing";
}
