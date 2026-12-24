import fs from "node:fs";
import path from "node:path";

import { createTemplate } from "bingo";
import { parse } from "yaml";
import { z } from "zod";

import { mergeAgents, mergePackageJson, mergeTsconfig, mergeWorkspace } from "./merge.ts";

type Kind = "monorepo" | "polyrepo";

interface Directory {
  [name: string]: Directory | string;
}

/**
 * Files that both the template and the project change. Everything else in `owned` is overwritten.
 */
const mergers = {
  "AGENTS.md": mergeAgents,
  "package.json": mergePackageJson,
  "pnpm-workspace.yaml": mergeWorkspace,
  "tsconfig.json": mergeTsconfig,
} as const;

/**
 * The files of an existing project that the template reads.
 */
export const EXISTING_FILES = Object.keys(mergers);

/**
 * Npm renames or drops these when it packs them, so they are stored with an underscore.
 */
const packedNames: Record<string, string> = {
  _gitignore: ".gitignore",
  _npmignore: ".npmignore",
  _npmrc: ".npmrc",
};

const templatesRoot = path.join(import.meta.dirname, "../templates");

const readTemplates = (directory: string): Map<string, string> => {
  const root = path.join(templatesRoot, directory);
  const files = new Map<string, string>();
  for (const entry of fs.readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (entry.isFile()) {
      const name = packedNames[entry.name] ?? entry.name;
      const relative = path.relative(root, path.join(entry.parentPath, name));
      files.set(
        relative.split(path.sep).join("/"),
        fs.readFileSync(path.join(entry.parentPath, entry.name), "utf8"),
      );
    }
  }
  return files;
};

const toDirectory = (files: ReadonlyMap<string, string>): Directory => {
  const root: Directory = {};
  for (const [file, contents] of files) {
    const names = file.split("/");
    const last = names.pop() ?? file;
    let parent = root;
    for (const name of names) {
      const child = parent[name];
      const next: Directory = typeof child === "object" ? child : {};
      parent[name] = next;
      parent = next;
    }
    parent[last] = contents;
  }
  return root;
};

const workspaceSchema = z.object({
  catalogs: z.object({ dev: z.object({ "vite-plus": z.string() }) }),
});

interface RenderOptions {
  kind: Kind;
  name: string;
  owner: string;
  repository: string;
}

const render = (
  files: ReadonlyMap<string, string>,
  { kind, name, owner, repository }: RenderOptions,
  vitePlusVersion: string,
): Map<string, string> => {
  const values: Record<string, string> = {
    __BUILD_COMMAND__: kind === "monorepo" ? "vp run build" : "vp pack",
    __NAME__: name,
    __OWNER__: owner,
    __REPOSITORY__: repository,
    __VITE_PLUS_VERSION__: vitePlusVersion,
  };
  return new Map(
    Array.from(files, ([file, contents]) => [
      file,
      contents.replaceAll(/__[A-Z]+(?:_[A-Z]+)*__/gu, (token) => values[token] ?? token),
    ]),
  );
};

const packageJsonSchema = z.looseObject({
  name: z.string().optional(),
  repository: z.union([z.string(), z.looseObject({ url: z.string() })]).optional(),
});

const inferRepository = (contents: string | undefined) => {
  if (contents === undefined) {
    return {};
  }
  const { name, repository } = packageJsonSchema.parse(JSON.parse(contents));
  const url = typeof repository === "string" ? repository : repository?.url;
  const match = /github(?:\.com[/:]|:)(?<owner>[^/]+)\/(?<repository>[^/#]+?)(?:\.git)?$/u.exec(
    url ?? "",
  );
  return { name, owner: match?.groups?.["owner"], repository: match?.groups?.["repository"] };
};

export default createTemplate({
  about: {
    description: "TypeScript library, as a single package or a monorepo.",
    name: "create-ts-lib",
  },
  options: {
    existing: z
      .record(z.string(), z.string())
      .optional()
      .describe("Existing files that the template merges into"),
    kind: z
      .union([z.literal("polyrepo"), z.literal("monorepo")])
      .describe("Whether the repository holds one package or several"),
    name: z.string().describe("Package name"),
    owner: z.string().describe("GitHub owner"),
    repository: z.string().describe("GitHub repository name"),
  },
  prepare({ files }) {
    const existing: Record<string, string> = {};
    for (const file of EXISTING_FILES) {
      const entry = files?.[file];
      const contents = Array.isArray(entry) ? entry[0] : entry;
      if (typeof contents === "string") {
        existing[file] = contents;
      }
    }
    const packageJson = existing["package.json"];
    if (packageJson === undefined) {
      return {};
    }
    const workspace: unknown = parse(existing["pnpm-workspace.yaml"] ?? "");
    const isMonorepo = z.object({ packages: z.array(z.string()).min(1) }).safeParse(workspace);
    return {
      ...inferRepository(packageJson),
      existing,
      kind: isMonorepo.success ? "monorepo" : "polyrepo",
    };
  },
  produce({ options }) {
    const { existing = {}, kind } = options;
    const files = new Map([...readTemplates("shared/owned"), ...readTemplates(`${kind}/owned`)]);
    for (const [file, merge] of Object.entries(mergers)) {
      const current = existing[file];
      const template = files.get(file);
      if (current !== undefined && template !== undefined) {
        files.set(file, merge(current, template));
      }
    }
    // Mise installs the global `vp`, so its version follows the one the project resolves.
    const { catalogs } = workspaceSchema.parse(parse(files.get("pnpm-workspace.yaml") ?? ""));
    return { files: toDirectory(render(files, options, catalogs.dev["vite-plus"])) };
  },
  setup({ options }) {
    return { files: toDirectory(render(readTemplates(`${options.kind}/starter`), options, "")) };
  },
});
