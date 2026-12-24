# @sushichan044/create-ts-lib

Prototype of a [Bingo](https://create.bingo) template that replaces `template-ts-lib-polyrepo` and `template-ts-lib-monorepo`.

## Layout

- `templates/shared`: files for both kinds.
- `templates/polyrepo`, `templates/monorepo`: files for one kind.
- `owned/`: rewritten every time the template is applied.
- `starter/`: written only to a new project.

`package.json`, `pnpm-workspace.yaml`, `tsconfig.json` and `AGENTS.md` are merged into the project's own versions (`src/merge.ts`). Tool versions are never downgraded. Every other file in `owned/` is overwritten.

## Usage

```bash
# New project
node dist/index.mjs --mode setup --offline

# Existing project that has this package installed
vp create @sushichan044/create-ts-lib --transition
```

Without `--offline`, Bingo's setup mode creates a repository on GitHub.

`vite.config.ts` is a starter file, because it cannot be merged. Shared settings reach existing projects through `@sushichan044/vite-config`.
