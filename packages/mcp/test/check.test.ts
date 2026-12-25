import { parse, serialize } from "parse5";
import { describe, expect, test } from "vitest";
import { checkClassNames, checkHtml } from "../src/check.js";
import { attr, classes, matches, walk, type Element } from "../src/dom.js";
import { loadManifest, type Requirement } from "../src/manifest.js";

const { manifest } = loadManifest(import.meta.dirname);
const page = (body: string, head = "") => `<!doctype html>\n<html lang="en"><head><title>x</title>${head}</head><body>\n${body}\n</body></html>`;
const check = (html: string) => checkHtml(html, manifest);
const short = (html: string) => check(html).map(({ rule, level }) => `${level} ${rule}`);

describe("the examples of the library", () => {
  const examples = manifest.components.flatMap((c) => c.examples.map((e) => ({ name: `${c.name}: ${e.title}`, html: e.html })));
  test.each(examples)("$name", ({ html }) => {
    expect(check(html)).toEqual([]);
    expect(check(page(html))).toEqual([]);
    expect(checkClassNames(html, manifest)).toEqual([]);
  });
});

// takes the example of a class and breaks one thing in it, for every requirement that the manifest has
describe("every requirement of the library, broken", () => {
  const cases = manifest.components.flatMap((component) =>
    component.classes.flatMap(({ name, on, requires }) => [
      ...(on ? [{ title: `${name} on the wrong element`, name, component, requirement: undefined }] : []),
      ...requires.map((requirement) => ({
        title: `${name} ${requirement.rule} ${requirement.name ?? requirement.selector ?? ""}`,
        name,
        component,
        requirement: requirement as Requirement | undefined,
      })),
    ]),
  );
  expect(cases.length).toBeGreaterThan(30);

  test.each(cases)("$title", ({ name, component, requirement }) => {
    const example = component.examples.find(({ html }) => new RegExp(`["\\s]${name}["\\s]`).test(html))!;
    const document = parse(page(example.html));
    const all = [...walk(document)];
    const element = all.find((e) => classes(e).includes(name))!;
    breakIt(element, all, requirement);
    const found = check(serialize(document));
    const rule = requirement?.rule ?? "wrong-element";
    expect(found.map((f) => [f.rule, f.level, f.message.split(/[ :]/)[0]])).toContainEqual([rule, requirement?.level ?? "error", name]);
  });

  const without = (element: Element, ...names: string[]) => (element.attrs = element.attrs.filter((a) => !names.includes(a.name)));

  function breakIt(element: Element, all: Element[], requirement: Requirement | undefined) {
    if (!requirement) {
      element.tagName = element.nodeName = "blockquote";
      return;
    }
    const { rule, name = "", selector = "" } = requirement;
    if (rule === "attribute") without(element, name);
    if (rule === "class") element.attrs.find((a) => a.name === "class")!.value = classes(element).filter((c) => c !== name).join(" ");
    if (rule === "child") element.childNodes = element.childNodes.filter((node) => !("tagName" in node && matches(node, selector)));
    if (rule === "inside") for (const other of all) if (other !== element && matches(other, selector)) {
      without(other, "class");
      if (other.tagName === "nav") other.tagName = other.nodeName = "div";
    }
    if (rule === "accessible-name") {
      without(element, "aria-label", "aria-labelledby", "title");
      const fromContent = ["a", "button", "label", "summary"].includes(element.tagName);
      if (fromContent) element.childNodes = [];
      else element.childNodes = element.childNodes.filter((node) => node.nodeName !== "legend");
      for (const label of all) if (label.tagName === "label" && attr(label, "for") === attr(element, "id")) without(label, "for");
    }
  }
});

test("a class that does not exist, with the one that was meant", () => {
  const [finding, ...rest] = check(page('<p>\n  <span class="x dnr-bagde">New</span></p>'));
  expect(rest).toEqual([]);
  expect(finding).toMatchObject({ rule: "unknown-class", level: "error", line: 4, column: 9, fix: "Did you mean dnr-badge?" });
  expect(check('<div class="dnr-tooltip">x</div>')[0]!.fix).toBeUndefined();
});

test("a class that the page defines itself is fine", () => {
  expect(short(page('<div class="dnr-own">x</div>', "<style>.dnr-own { color: red }</style>"))).toEqual([]);
});

test("values of the attributes", () => {
  expect(check('<span class="dnr-badge" data-dnr-tone="error">x</span>')[0]).toMatchObject({ rule: "unknown-value", level: "error", fix: "Use one of: accent, ok, warn, danger." });
  expect(check('<span class="dnr-badge" data-dnr-tone="wran">x</span>')[0]!.fix).toBe('Did you mean "warn"?');
  expect(check('<html data-dnr-theme="retro" data-dnr-scheme="dark"></html>')).toEqual([]);
  expect(short('<b data-dnr-color="red">x</b>')).toEqual(["warning unknown-attribute"]);
});

test("another theme is a warning: a page may have its own", () => {
  // poster left in 4.0.0
  expect(short('<html data-dnr-theme="poster"></html>')).toEqual(["warning unknown-value"]);
  expect(short(page('<div data-dnr-theme="mine"></div>', '<style>[data-dnr-theme="mine"] { --dnr-text: red }</style>'))).toEqual([]);
});

describe("names", () => {
  const field = (html: string) => short(page(html));
  test.each([
    '<label for="a">A</label><input class="dnr-input" id="a">',
    '<label>A <input class="dnr-input"></label>',
    '<input class="dnr-input" aria-label="A">',
    '<p id="t">A</p><input class="dnr-input" aria-labelledby="t">',
    '<input class="dnr-input" title="A">',
    '<input class="dnr-btn" type="submit">',
    '<button class="dnr-btn"><img src="a.png" alt="Edit"></button>',
    '<button class="dnr-btn"><svg aria-label="Edit"></svg></button>',
    '<button class="dnr-btn" aria-label="Edit"><svg></svg></button>',
    '<fieldset><legend>View</legend><div class="dnr-segment"><label><input type="radio" name="v">List</label></div></fieldset>',
    '<p id="s">Share</p><div role="radiogroup" aria-labelledby="s"><div class="dnr-segment"><label><input type="radio" name="s">On</label></div></div>',
  ])("fine: %s", (html) => expect(field(html)).toEqual([]));

  test.each([
    '<label>A</label><input class="dnr-input" id="a">',
    '<label for="b">A</label><input class="dnr-input" id="a">',
    '<label><input class="dnr-input"></label>',
    '<input class="dnr-input" aria-label=" ">',
    '<input class="dnr-input" aria-labelledby="nothing">',
    '<button class="dnr-btn"><img src="a.png" alt=""></button>',
    '<button class="dnr-btn"><span aria-hidden="true">✎</span></button>',
    '<nav class="dnr-segment"><a href="/">EN</a></nav>',
    '<fieldset><legend>Page</legend><nav class="dnr-segment"><a href="/">EN</a></nav></fieldset>',
    '<fieldset><div class="dnr-segment"><label><input type="radio" name="v">List</label></div></fieldset>',
    '<fieldset><legend>View</legend><label><input class="dnr-input"></label></fieldset>',
  ])("missing: %s", (html) => expect(field(html)).toEqual(["error accessible-name"]));

  test("a placeholder is a warning", () => expect(field('<input class="dnr-input" placeholder="A">')).toEqual(["warning accessible-name"]));
});

test("what is missing in a piece of a page may be outside of it: a warning, not an error", () => {
  const pieces = ['<input class="dnr-input" id="a">', '<ol class="dnr-crumbs"><li>Home</li></ol>', '<dialog class="dnr-dialog" aria-labelledby="t"></dialog>'];
  for (const html of pieces) {
    expect(short(html).map((f) => f.split(" ")[0])).toEqual(["warning"]);
    expect(short(page(html)).map((f) => f.split(" ")[0])).toEqual(["error"]);
  }
});

test("templates: classes still count, the rest is a warning", () => {
  const html = `{% extends "base.html" %}
{% block main %}
<a class="dnr-btn{% if big %} dnr-btn--accent{% endif %} dnr-{{ kind }}" data-dnr-tone="{{ tone }}" href="/">{{ name }}</a>
<label class="dnr-file">{{ name }}</label>
<b class="dnr-bagde">x</b>
{% endblock %}`;
  expect(check(html).map(({ rule, level, line }) => `${line} ${level} ${rule}`)).toEqual([
    "4 warning class",
    "4 warning child",
    "5 error unknown-class",
  ]);
});

test("template values with quotes in them, and other template languages", () => {
  expect(short(page('<a class="dnr-btn {{ big ? "dnr-btn--accent" : "" }}" href="{{ url("home") }}">{{ name }}</a>'))).toEqual([]);
  expect(short(page('<label class="dnr-file"><?= $name ?></label>'))).toEqual(["warning class", "warning child"]);
  expect(short(page('<label class="dnr-file"><%= name %></label>'))).toEqual(["warning class", "warning child"]);
});

test("a script does not make a page a template", () => {
  const script = "<script>const a = `${b}`; const c = '{{ x }} {% y %} <b class=\"dnr-bagde\">';</script>";
  expect(short(page(`${script}<button class="dnr-btn"></button>`))).toEqual(["error accessible-name"]);
});

test("the content of <template> is checked too", () => {
  expect(short(page('<template><b class="dnr-bagde">x</b></template>'))).toEqual(["error unknown-class"]);
});

test("other kinds of files: classes only, not variables, attributes and names put together", () => {
  const text = `<style>.dnr-mine { --dnr-accent: red }</style>
<button class="dnr-btn dnr-btn--\${size}" data-dnr-tone="x">A</button>
<p className={\`dnr-mine dnr-badge\`} class='dnr-alret'>dnr-text</p>`;
  expect(checkClassNames(text, manifest)).toEqual([
    expect.objectContaining({ rule: "unknown-class", line: 3, column: 44, fix: "Did you mean dnr-alert?" }),
  ]);
});

test("a selector that is not understood stops the check", () => {
  const [element] = [...walk(parse("<p>"))];
  expect(() => matches(element!, "a > b")).toThrow("not supported");
  for (const { classes: list } of manifest.components) for (const { requires } of list) for (const { selector } of requires) if (selector) matches(element!, selector);
});
