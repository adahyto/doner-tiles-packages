# doner-tiles-mcp

Checks HTML written with [doner-tiles-ui](https://github.com/adahyto/doner_tiles_ui). Not published.
There is no MCP server in it, [`llms.txt` is enough for assistants](../../docs/gate/README.md).

```sh
npx doner-tiles-mcp check index.html "dist/**/*.html"
```

```
dist/index.html:14:9  error  dnr-bagde does not exist in doner-tiles-ui 4.1.0  (unknown-class)
    Did you mean dnr-badge?
```

The exit code is 0 without errors, 1 with errors and 2 when it could not check, so it can stop a build. `--json` prints the findings as
JSON, `check -` reads HTML from the standard input.

## What it finds

- classes `dnr-*` and values of `data-dnr-*` that do not exist,
- a class on the wrong element, for example `dnr-input` on a `<div>`,
- what a component needs: another class, an element around it or inside it, `popover`, `aria-label`…,
- fields, buttons and groups without a name for a screen reader.

An **error** is something certainly wrong. A **warning** is something that may be right: a theme of your own, or something missing in a
piece of a page or in a template, where the rest is elsewhere. Classes that the page defines in its own `<style>` are fine.

It is not an accessibility audit: it does not see colours, focus or what scripts do.

## Files

`.html` and `.htm` files get the whole check, also with Jinja, Twig, PHP or EJS in them. In any other file (`.jsx`, `.vue`, `.svelte`,
`.js`…) only unknown classes in `class="…"` and `className="…"` are found; check the HTML your build makes for the rest.

What it knows about the library comes from `doner-tiles-ui/manifest.json` of the version installed in your project. If there is none, or it is
older than 4.1.0, it uses the version it came with. The last line of the output says which one.
