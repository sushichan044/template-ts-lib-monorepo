import { produceTemplate } from "bingo";
import { assert, expect, test } from "vite-plus/test";
import { parse } from "yaml";

import template from "./template.ts";

const produce = async (kind: "monorepo" | "polyrepo", mode: "setup" | "transition") => {
  const { files } = await produceTemplate(template, {
    mode,
    offline: true,
    options: { kind, name: "my-lib", owner: "me", repository: "my-repo" },
  });
  assert(files);
  return files;
};

test.for(["monorepo", "polyrepo"] as const)("%s leaves no placeholder behind", async (kind) => {
  expect(JSON.stringify(await produce(kind, "setup"))).not.toMatch(/__[A-Z_]+__/u);
});

test("transition does not write starter files", async () => {
  const files = await produce("polyrepo", "transition");
  expect(files).toHaveProperty(["package.json"]);
  expect(files).not.toHaveProperty(["vite.config.ts"]);
  expect(files).not.toHaveProperty(["src"]);
});

test("both kinds pin the same tool versions", async () => {
  const [monorepo, polyrepo] = await Promise.all(
    (["monorepo", "polyrepo"] as const).map(async (kind) => {
      const files = await produce(kind, "transition");
      const workspace = files["pnpm-workspace.yaml"];
      assert(typeof workspace === "string");
      const { catalogs } = parse(workspace) as { catalogs: { dev: Record<string, string> } };
      return catalogs.dev;
    }),
  );
  assert(monorepo);
  assert(polyrepo);
  // `polyrepo` also pins the release tools that only it uses.
  expect(polyrepo).toMatchObject(monorepo);
});
