// Checks HTML against manifest.json of doner-tiles-ui: classes and values that do not exist, classes on the wrong element,
// what a component needs to work and to be read by a screen reader. Not an accessibility audit.
import { parse } from "parse5";
import { ancestors, attr, children, classes, matches, nameOf, textOf, walk, type Element } from "./dom.js";
import type { Manifest, ManifestClass, Requirement } from "./manifest.js";

export type Rule = "unknown-class" | "unknown-value" | "unknown-attribute" | "wrong-element" | Requirement["rule"];

export interface Finding {
  rule: Rule;
  level: "error" | "warning";
  line: number;
  column: number;
  message: string;
  // what to do about it
  fix?: string;
}

const SCRIPT = /(<script\b[^>]*>)([\s\S]*?)(?=<\/script)/gi;
// {% … %}, {# … #}, <?php … ?>, <% … %>
const TEMPLATE_BLOCK = /\{%[\s\S]*?%\}|\{#[\s\S]*?#\}|<\?[\s\S]*?\?>|<%[\s\S]*?%>/g;
const TEMPLATE_VALUE = /\{\{([\s\S]*?)\}\}/g;
// a class name put together by a template: dnr-badge--{{ kind }}
const DYNAMIC = /[{}$<>%?]/;

// the number of letters to change, add, drop or swap with the next one, for "did you mean"
function distance(a: string, b: string): number {
  const rows = [Array.from({ length: b.length + 1 }, (_, i) => i)];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min(rows[i - 1]![j]! + 1, row[j - 1]! + 1, rows[i - 1]![j - 1]! + same);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j]!, rows[i - 2]![j - 2]! + 1);
    }
    rows.push(row);
  }
  return rows[a.length]![b.length]!;
}

export function closest(name: string, known: string[]): string | undefined {
  const [best] = known.map((other) => ({ other, cost: distance(name, other) })).sort((a, b) => a.cost - b.cost);
  return best && best.cost <= Math.max(1, Math.floor(name.replace(/^dnr-/, "").length / 3)) ? best.other : undefined;
}

const didYouMean = (name: string, known: string[], quote = "") => {
  const other = closest(name, known);
  return other ? { fix: `Did you mean ${quote}${other}${quote}?` } : {};
};

const known = (manifest: Manifest) => new Map(manifest.components.flatMap((c) => c.classes.map((k) => [k.name, k] as const)));

export function checkHtml(html: string, manifest: Manifest): Finding[] {
  // Scripts and blocks of a template go and values lose their quotes; every line and column stays where it was
  const blank = (text: string, by = " ") => text.replace(/[^\n]/g, by);
  const page = html.replace(SCRIPT, (_, tag: string, code: string) => tag + blank(code));
  const source = page.replace(TEMPLATE_BLOCK, (block) => blank(block)).replace(TEMPLATE_VALUE, (_, value: string) => `{{${blank(value, "x")}}}`);
  const isTemplate = source !== page;
  // a piece of a page, or a template: what is missing here may be somewhere else
  const isPart = isTemplate || !/<html[\s>]/i.test(html);
  const document = parse(source, { sourceCodeLocationInfo: true });
  const all = [...walk(document)];
  const byName = known(manifest);
  const attributes = new Map(manifest.attributes.map((a) => [a.name, a]));

  // names that the page defines itself
  const styles = all.filter((e) => e.tagName === "style").map((e) => e.childNodes.map((n) => ("value" in n ? n.value : "")).join("")).join("\n");
  const ownClasses = new Set([...styles.matchAll(/\.(dnr-[\w-]+)/g)].map(([, name]) => name!));

  const findings: Finding[] = [];
  const report = (element: Element, finding: Omit<Finding, "line" | "column">, attribute?: string) => {
    const location = (attribute && element.sourceCodeLocation?.attrs?.[attribute]) || element.sourceCodeLocation;
    findings.push({ ...finding, line: location?.startLine ?? 1, column: location?.startCol ?? 1 });
  };

  for (const element of all) {
    for (const { name, value } of element.attrs) {
      if (!name.startsWith("data-dnr-")) continue;
      const attribute = attributes.get(name);
      if (!attribute) {
        report(element, { rule: "unknown-attribute", level: "warning", message: `${name} is not an attribute of the library`, ...didYouMean(name, [...attributes.keys()]) }, name);
      } else if (!attribute.values.includes(value) && !DYNAMIC.test(value) && !(isTemplate && !value.trim())) {
        if (attribute.open && styles.includes(`${name}="${value}"`)) continue;
        const suggestion = didYouMean(value, attribute.values, '"');
        report(
          element,
          {
            rule: "unknown-value",
            level: attribute.open ? "warning" : "error",
            message: `${name}="${value}" does not exist in doner-tiles-ui ${manifest.version}`,
            fix: suggestion.fix ?? (attribute.open ? "Fine if it is a theme of your own." : `Use one of: ${attribute.values.join(", ")}.`),
          },
          name,
        );
      }
    }

    for (const name of classes(element)) {
      if (!name.startsWith("dnr-") || DYNAMIC.test(name)) continue;
      const definition = byName.get(name);
      if (!definition) {
        if (ownClasses.has(name)) continue;
        report(
          element,
          { rule: "unknown-class", level: "error", message: `${name} does not exist in doner-tiles-ui ${manifest.version}`, ...didYouMean(name, [...byName.keys()]) },
          "class",
        );
        continue;
      }
      checkClass(element, definition);
    }
  }
  return findings.sort((a, b) => a.line - b.line || a.column - b.column);

  function checkClass(element: Element, { name, on, requires }: ManifestClass) {
    if (on && !on.includes(element.tagName)) {
      report(element, {
        rule: "wrong-element",
        level: "error",
        message: `${name} is on <${element.tagName}>`,
        fix: `It goes on ${on.map((tag) => `<${tag}>`).join(", ")}.`,
      });
      // the rest would only repeat it
      return;
    }
    for (const requirement of requires) {
      const problem = broken(element, name, requirement);
      if (!problem) continue;
      const level = problem.unsure || isTemplate ? "warning" : requirement.level;
      report(element, { rule: requirement.rule, level, message: problem.message, ...((problem.fix ?? requirement.text) && { fix: problem.fix ?? requirement.text }) });
    }
  }

  // unsure: it may be right with what is outside of this HTML
  function broken(element: Element, className: string, { rule, name = "", value, selector = "" }: Requirement): { message: string; fix?: string; unsure?: boolean } | undefined {
    switch (rule) {
      case "attribute": {
        const found = attr(element, name);
        const wanted = value === undefined ? name : `${name}="${value}"`;
        if (found === undefined) return { message: `${className} needs ${wanted}` };
        if (value !== undefined && found !== value && !DYNAMIC.test(found)) return { message: `${className} needs ${wanted}, here it is "${found}"` };
        return;
      }
      case "class":
        return classes(element).includes(name) ? undefined : { message: `${className} needs the class ${name} too` };
      case "inside":
        if ([...ancestors(element)].some((other) => matches(other, selector))) return;
        return { message: `${className} is not inside ${describe(selector)}`, unsure: isPart };
      case "child":
        if (children(element).some((child) => matches(child, selector))) return;
        // a script fills it later
        return { message: `${className} has no ${describe(selector)} straight inside`, unsure: !children(element).length && !textOf(element).trim() };
      case "accessible-name": {
        const result = nameOf(element, all);
        if (result === "named") return;
        if (result === "outside") return { message: `${className}: the id in aria-labelledby is not here`, unsure: isPart };
        if (result === "placeholder") return { message: `${className} has only a placeholder for a name, it goes away when someone types`, unsure: true };
        // <label for> may be in another piece
        const elsewhere = isPart && attr(element, "id") !== undefined;
        return { message: `${className} has no name for a screen reader`, unsure: elsewhere };
      }
      default:
        throw new Error(`Rule not supported: ${rule satisfies never}`);
    }
  }
}

const describe = (selector: string) => selector.split(",").join(" or ");

// Other kinds of files (Svelte, Vue, JSX, Angular, PHP, scripts): only classes that do not exist, in class="…" and className="…"
export function checkClassNames(text: string, manifest: Manifest): Finding[] {
  const byName = known(manifest);
  const findings: Finding[] = [];
  const own = new Set([...text.matchAll(/\.(dnr-[\w-]+)[^{}"'`]*\{/g)].map(([, name]) => name!));
  for (const match of text.matchAll(/\bclass(?:Name)?\s*=\s*\{?\s*\\?(["'`])([\s\S]*?)\1/g)) {
    const start = match.index + match[0].indexOf(match[2]!);
    for (const word of match[2]!.matchAll(/(?<![\w-])dnr-[\w-]*(?![\w${}-])/g)) {
      const name = word[0];
      // dnr-btn--${kind}: the rest is not known here
      if (byName.has(name) || own.has(name) || name.endsWith("-")) continue;
      const before = text.slice(0, start + word.index).split("\n");
      findings.push({
        rule: "unknown-class",
        level: "error",
        line: before.length,
        column: before.at(-1)!.length + 1,
        message: `${name} does not exist in doner-tiles-ui ${manifest.version}`,
        ...didYouMean(name, [...byName.keys()]),
      });
    }
  }
  return findings;
}
