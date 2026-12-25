import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { loadManifest, ManifestError, SUPPORTED_SCHEMA } from "../src/index.js";

let project: string;
beforeEach(() => {
  project = mkdtempSync(path.join(tmpdir(), "doner-"));
});
afterEach(() => rmSync(project, { recursive: true }));

// a doner-tiles-ui in the project's node_modules
function install(manifest: string | undefined) {
  const dir = path.join(project, "node_modules/doner-tiles-ui");
  mkdirSync(dir, { recursive: true });
  const exports = { ".": "./x.css", ...(manifest !== undefined && { "./manifest.json": "./manifest.json" }) };
  writeFileSync(path.join(dir, "package.json"), JSON.stringify({ name: "doner-tiles-ui", exports }));
  if (manifest !== undefined) writeFileSync(path.join(dir, "manifest.json"), manifest);
}

test("a project without doner-tiles-ui gets the manifest of this package", () => {
  const { manifest, source } = loadManifest(project);
  expect(source).toBe("bundled");
  expect(manifest.schema).toBe(SUPPORTED_SCHEMA);
  expect(manifest.components.find((component) => component.name === "field")?.classes.map((c) => c.name)).toContain("dnr-input");
});

test("a project with doner-tiles-ui gets the manifest of its own version", () => {
  install(JSON.stringify({ schema: 1, version: "4.9.9", components: [] }));
  const { manifest, source } = loadManifest(project);
  expect([source, manifest.version]).toEqual(["project", "4.9.9"]);
});

test("a version from before the manifest falls back to the one of this package", () => {
  install(undefined);
  expect(loadManifest(project).source).toBe("bundled");
});

test("an unknown format is refused, not guessed", () => {
  install(JSON.stringify({ schema: 2, version: "9.0.0" }));
  expect(() => loadManifest(project)).toThrow(ManifestError);
  expect(() => loadManifest(project)).toThrow(/has format 2, .* knows 1/);
});

test("a broken file says which one it is", () => {
  install("{");
  expect(() => loadManifest(project)).toThrow(/Cannot read .*manifest\.json/);
});

// fails when a new version of the library uses a rule that this code would silently skip
test("every rule of the library is a known one", () => {
  const known = ["attribute", "accessible-name", "class", "inside", "child"];
  const rules = loadManifest(project).manifest.components.flatMap((c) => c.classes.flatMap((k) => k.requires.map((r) => r.rule)));
  expect(rules.length).toBeGreaterThan(0);
  for (const rule of rules) expect(known).toContain(rule);
});
