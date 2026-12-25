import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, test } from "vitest";

// the built command, as people run it
const CLI = path.join(import.meta.dirname, "../dist/cli.js");
let dir: string;
beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), "doner-cli-"));
  mkdirSync(path.join(dir, "site/node_modules/x"), { recursive: true });
  writeFileSync(path.join(dir, "site/good.html"), '<span class="dnr-badge">New</span>');
  writeFileSync(path.join(dir, "site/bad.html"), '<p>\n<span class="dnr-bagde">New</span></p>');
  writeFileSync(path.join(dir, "site/warn.html"), '<html data-dnr-theme="mine"></html>');
  writeFileSync(path.join(dir, "site/App.jsx"), '<b className="dnr-bagde">x</b>');
  writeFileSync(path.join(dir, "site/node_modules/x/bad.html"), '<b class="dnr-nothing">x</b>');
});
afterAll(() => rmSync(dir, { recursive: true }));

const run = (args: string[], input?: string) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: "utf8", input });
  return { status, stdout, stderr };
};

test("errors: where, what, how to fix it, and exit code 1", () => {
  const { status, stdout, stderr } = run(["check", "site/bad.html"]);
  expect(status).toBe(1);
  expect(stdout).toContain("site/bad.html:2:7  error  dnr-bagde does not exist");
  expect(stdout).toContain("Did you mean dnr-badge?");
  expect(stdout).toMatch(/1 file\(s\), 1 error\(s\), 0 warning\(s\), doner-tiles-ui 4\.\d+\.\d+ that came with doner-tiles-mcp/);
  expect(stderr).toBe("");
});

test("no errors, or warnings only: exit code 0", () => {
  expect(run(["check", "site/good.html"]).status).toBe(0);
  const { status, stdout } = run(["check", "site/warn.html"]);
  expect(status).toBe(0);
  expect(stdout).toContain("1 warning(s)");
});

test("a folder and a pattern, without node_modules", () => {
  for (const target of ["site", "site/**/*.html"]) {
    const { files, errors } = JSON.parse(run(["check", "--json", target]).stdout);
    expect(files.map((file: { file: string }) => path.basename(file.file))).toEqual(["bad.html", "good.html", "warn.html"]);
    expect(errors).toBe(1);
  }
});

test("other files and the standard input", () => {
  expect(run(["check", "site/App.jsx"]).status).toBe(1);
  expect(run(["check", "-"], '<b class="dnr-nothing">x</b>').stdout).toContain("-:1:4  error");
});

test("nothing to check is not a success", () => {
  expect(run(["check", "site/*.htm"])).toMatchObject({ status: 2, stderr: "No files: site/*.htm\n" });
  expect(run([]).status).toBe(2);
  expect(run(["check", "--wrong", "site"]).status).toBe(2);
  expect(run(["--help"])).toMatchObject({ status: 0, stderr: "" });
  expect(run(["--version"]).stdout).toMatch(/^\d+\.\d+\.\d+\n$/);
});
