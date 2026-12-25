import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

// manifest.json of doner-tiles-ui, described in its README, "For tools"; only what is used here
export interface Requirement {
  rule: "attribute" | "accessible-name" | "class" | "inside" | "child";
  level: "error" | "warning";
  name?: string;
  value?: string;
  selector?: string;
  text?: string;
}

export interface ManifestClass {
  name: string;
  summary: string;
  on?: string[];
  attributes: { name: string; values?: string[]; text?: string }[];
  requires: Requirement[];
}

export interface ManifestComponent {
  name: string;
  file: string;
  summary: string;
  needsBase: boolean;
  needs: string[];
  extra?: boolean;
  classes: ManifestClass[];
  childAttributes: ManifestClass["attributes"];
  notes: string[];
  examples: { title: string; html: string }[];
}

export interface Manifest {
  schema: number;
  name: string;
  version: string;
  file: string;
  defaultTheme: string;
  attributes: { name: string; values: string[]; open?: boolean; summary: string }[];
  variables: { name: string; group: string; summary: string }[];
  themes: { name: string; file: string; variables: Record<string, string> }[];
  base: { file: string; summary: string };
  components: ManifestComponent[];
}

export interface LoadedManifest {
  manifest: Manifest;
  // "project": the version the project has installed; "bundled": the one this package came with
  source: "project" | "bundled";
}

// the format this code knows; another number may mean something else under the same names
export const SUPPORTED_SCHEMA = 1;

export class ManifestError extends Error {}

const NAME = "doner-tiles-ui/manifest.json";

// undefined: no doner-tiles-ui there, or one older than 4.1.0, which has no manifest
function find(from: string): string | undefined {
  try {
    return createRequire(from).resolve(NAME);
  } catch (error) {
    const { code } = error as NodeJS.ErrnoException;
    if (code === "MODULE_NOT_FOUND" || code === "ERR_PACKAGE_PATH_NOT_EXPORTED") return undefined;
    throw error;
  }
}

function read(file: string): Manifest {
  let manifest: Manifest;
  try {
    manifest = JSON.parse(readFileSync(file, "utf8")) as Manifest;
  } catch (error) {
    throw new ManifestError(`Cannot read ${file}: ${(error as Error).message}`);
  }
  if (manifest?.schema !== SUPPORTED_SCHEMA) {
    throw new ManifestError(
      `${file} has format ${manifest?.schema}, this version of doner-tiles-mcp knows ${SUPPORTED_SCHEMA}. Update doner-tiles-mcp.`,
    );
  }
  return manifest;
}

// The manifest of the doner-tiles-ui that the project has installed, else of the one that came with this package.
export function loadManifest(projectDir: string = process.cwd()): LoadedManifest {
  const own = find(path.join(path.resolve(projectDir), "package.json"));
  if (own) return { manifest: read(own), source: "project" };
  const bundled = find(import.meta.url);
  if (!bundled) throw new ManifestError(`${NAME} is missing, install doner-tiles-mcp again`);
  return { manifest: read(bundled), source: "bundled" };
}
