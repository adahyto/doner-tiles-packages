#!/usr/bin/env node
import { globSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { checkClassNames, checkHtml, type Finding } from "./check.js";
import { loadManifest, ManifestError } from "./manifest.js";

const HELP = `Usage: doner-tiles-mcp check [--json] <file, folder or pattern>…

Checks HTML written with doner-tiles-ui: classes and values that do not exist, classes on the wrong
element, and what a component needs to work and to be read by a screen reader. It is not an
accessibility audit. In files other than .html and .htm it looks for unknown classes only.

  doner-tiles-mcp check index.html "dist/**/*.html"
  doner-tiles-mcp check -              reads HTML from the standard input
  --json                               prints the findings as JSON
  --version, --help

Exit code: 0 no errors (there may be warnings), 1 errors, 2 it could not check.
`;

class UsageError extends Error {}

const SKIP = /(^|[\\/])(node_modules|\.git)([\\/]|$)/;
const isHtml = (file: string) => /\.html?$/i.test(file);

function filesOf(target: string): string[] {
  const stat = statSync(target, { throwIfNoEntry: false });
  if (stat?.isFile()) return [target];
  const pattern = stat?.isDirectory() ? path.join(target, "**/*.{html,htm}") : target;
  const found = globSync(pattern, { exclude: (file) => SKIP.test(String(file)) }).filter((file) => !SKIP.test(file) && statSync(file).isFile());
  // a typo in a path must not look like a page without errors
  if (!found.length) throw new UsageError(`No files: ${target}`);
  return found.sort();
}

export function main(args: string[]): number {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { json: { type: "boolean" }, help: { type: "boolean", short: "h" }, version: { type: "boolean" } },
  });
  if (values.help) {
    process.stdout.write(HELP);
    return 0;
  }
  if (values.version) {
    console.log((JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string }).version);
    return 0;
  }
  const [command, ...targets] = positionals;
  if (command !== "check" || !targets.length) throw new UsageError(HELP);

  const { manifest, source } = loadManifest();
  const results: { file: string; findings: Finding[] }[] = targets.includes("-")
    ? [{ file: "-", findings: checkHtml(readFileSync(0, "utf8"), manifest) }]
    : [...new Set(targets.flatMap(filesOf))].map((file) => {
        const text = readFileSync(file, "utf8");
        return { file, findings: isHtml(file) ? checkHtml(text, manifest) : checkClassNames(text, manifest) };
      });

  const count = (level: Finding["level"]) => results.reduce((sum, { findings }) => sum + findings.filter((f) => f.level === level).length, 0);
  const errors = count("error");
  const warnings = count("warning");
  if (values.json) {
    console.log(JSON.stringify({ library: manifest.version, source, errors, warnings, files: results }, null, 2));
  } else {
    for (const { file, findings } of results) {
      for (const { line, column, level, message, fix, rule } of findings) {
        console.log(`${file}:${line}:${column}  ${level}  ${message}  (${rule})${fix ? `\n    ${fix}` : ""}`);
      }
    }
    const from = source === "project" ? "installed in this project" : "that came with doner-tiles-mcp";
    console.log(`${results.length} file(s), ${errors} error(s), ${warnings} warning(s), doner-tiles-ui ${manifest.version} ${from}`);
  }
  return errors ? 1 : 0;
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (error) {
  const { code, message } = error as NodeJS.ErrnoException;
  if (!(error instanceof UsageError || error instanceof ManifestError || code?.startsWith("ERR_PARSE_ARGS") || code === "EACCES")) throw error;
  console.error(message);
  process.exitCode = 2;
}
