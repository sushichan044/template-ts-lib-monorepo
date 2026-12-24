import { isDeepStrictEqual } from "node:util";

import semver from "semver";
import { parseDocument, YAMLMap } from "yaml";

type JsonObject = Record<string, unknown>;

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseObject = (contents: string, name: string): JsonObject => {
  const value: unknown = JSON.parse(contents);
  if (!isObject(value)) {
    throw new TypeError(`${name} is not a JSON object.`);
  }
  return value;
};

/**
 * Adds what is missing from `defaults`, and keeps every value the project already has.
 */
const fillMissing = (current: JsonObject, defaults: JsonObject): JsonObject => {
  const result = { ...current };
  for (const [key, value] of Object.entries(defaults)) {
    const existing = result[key];
    if (existing === undefined) {
      result[key] = value;
    } else if (isObject(existing) && isObject(value)) {
      result[key] = fillMissing(existing, value);
    }
  }
  return result;
};

/**
 * Reads the version from specs such as `1.2.3`, `pnpm@1.2.3` and `npm:@scope/name@1.2.3`.
 */
const versionOf = (spec: string): semver.SemVer | null =>
  semver.parse(spec.slice(spec.lastIndexOf("@") + 1));

/**
 * Never downgrades a project that is already ahead of the template.
 */
export const pickNewer = (current: string, template: string): string => {
  const currentVersion = versionOf(current);
  const templateVersion = versionOf(template);
  return currentVersion && templateVersion && semver.gt(currentVersion, templateVersion)
    ? current
    : template;
};

/**
 * Leaves the file's formatting alone when the merge changes nothing.
 */
const stringify = (merged: JsonObject, currentJson: JsonObject, current: string): string =>
  isDeepStrictEqual(merged, currentJson) ? current : `${JSON.stringify(merged, null, 2)}\n`;

const sortKeys = (value: JsonObject): JsonObject =>
  Object.fromEntries(Object.entries(value).toSorted(([a], [b]) => (a < b ? -1 : 1)));

export const mergePackageJson = (current: string, template: string): string => {
  const currentJson = parseObject(current, "package.json");
  const templateJson = parseObject(template, "package.json");
  const merged = fillMissing(currentJson, templateJson);

  // The template owns how its own tools are resolved, so these always win.
  const runtime = isObject(currentJson["dependencies"]) ? currentJson["dependencies"] : {};
  const tools = Object.entries(
    isObject(templateJson["devDependencies"]) ? templateJson["devDependencies"] : {},
  ).filter(([name]) => !(name in runtime));
  merged["devDependencies"] = sortKeys({
    ...(isObject(currentJson["devDependencies"]) ? currentJson["devDependencies"] : {}),
    ...Object.fromEntries(tools),
  });

  const { packageManager } = currentJson;
  if (typeof packageManager === "string" && typeof templateJson["packageManager"] === "string") {
    merged["packageManager"] = pickNewer(packageManager, templateJson["packageManager"]);
  }
  return stringify(merged, currentJson, current);
};

export const mergeTsconfig = (current: string, template: string): string => {
  const currentJson = parseObject(current, "tsconfig.json");
  const merged = fillMissing(currentJson, parseObject(template, "tsconfig.json"));
  return stringify(merged, currentJson, current);
};

/**
 * Merges `pnpm-workspace.yaml` in place, so the project's comments and extra entries survive.
 */
export const mergeWorkspace = (current: string, template: string): string => {
  const document = parseDocument(current);
  const [error] = document.errors;
  if (error) {
    throw error;
  }
  const visit = (path: string[], value: unknown): void => {
    if (isObject(value)) {
      if (!document.hasIn(path)) {
        document.setIn(path, new YAMLMap());
      }
      for (const [key, child] of Object.entries(value)) {
        visit([...path, key], child);
      }
      return;
    }
    const existing: unknown = document.getIn(path);
    if (existing === undefined) {
      document.setIn(path, value);
    } else if (
      path[0] === "catalogs" &&
      typeof existing === "string" &&
      typeof value === "string"
    ) {
      document.setIn(path, pickNewer(existing, value));
    }
  };
  for (const [key, value] of Object.entries(parseDocument(template).toJS() as JsonObject)) {
    visit([key], value);
  }
  return document.toString({ lineWidth: 0 });
};

const vitePlusBlock = /<!--VITE PLUS START-->[\s\S]*<!--VITE PLUS END-->/u;

/**
 * Replaces only the Vite+ section, and appends it when the project has none.
 */
export const mergeAgents = (current: string, template: string): string => {
  const block = vitePlusBlock.exec(template)?.[0];
  if (block === undefined) {
    return current;
  }
  return vitePlusBlock.test(current)
    ? current.replace(vitePlusBlock, () => block)
    : `${current.trimEnd()}\n\n${block}\n`;
};
