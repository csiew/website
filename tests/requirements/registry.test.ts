import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(import.meta.dirname, "../..");
const requirementsDir = resolve(root, "docs/requirements");
const testsDir = resolve(root, "tests");

type AreaRequirement = {
  id: string;
  title: string;
  type: string;
  status: string;
  area: string;
  code: string[];
  tests: string[];
  links: string[];
};

type IndexRequirement = {
  id: string;
  title: string;
  type: string;
  status: string;
  area: string;
};

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const collectTestFiles = (dir: string): string[] => {
  const files: string[] = [];

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = resolve(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectTestFiles(fullPath));
    } else if (entry.name.endsWith(".test.ts") || entry.name.endsWith(".e2e.ts")) {
      files.push(fullPath);
    }
  }

  return files;
};

const parseTests = (body: string): string[] => {
  const match = body.match(/^- Tests: (.+)$/m);
  if (!match) return [];
  return match[1]
    .split(",")
    .map((token) => token.trim().replace(/`/g, ""))
    .filter((token) => token.length > 0);
};

const parseCodePaths = (body: string): string[] => {
  const match = body.match(/^- Code: (.+)$/m);
  if (!match) return [];
  const tokens = match[1].match(/(?:src\/|public\/)[A-Za-z0-9_./[\]-]+|astro\.config\.mjs/g) ?? [];
  return [...new Set(tokens.map((token) => token.replace(/[.,;:]+$/, "")))];
};

const parseLinks = (text: string): string[] => {
  const tokens = text.match(/WEB-[A-Z]+-\d{3}/g) ?? [];
  return [...new Set(tokens)];
};

const parseIndexRequirements = (content: string): IndexRequirement[] => {
  const records: IndexRequirement[] = [];
  const headingPattern = /^### (\S+) \(([^)]+\.md)\)\s*$/;
  const bulletPattern = /^- (WEB-[A-Z]+-\d{3}) · (.+) · (must do|how well) · ([a-z]+)\s*$/;
  let currentArea = "";

  for (const line of content.split(/\r?\n/)) {
    const heading = line.match(headingPattern);
    if (heading) {
      currentArea = heading[1];
      continue;
    }
    const bullet = line.match(bulletPattern);
    if (bullet) {
      records.push({
        id: bullet[1],
        title: bullet[2],
        type: bullet[3],
        status: bullet[4],
        area: currentArea
      });
    }
  }

  return records;
};

const parseAreaRequirements = (area: string, content: string): AreaRequirement[] => {
  const records: AreaRequirement[] = [];
  const headingPattern = /^### (WEB-[A-Z]+-\d{3}) — (.+)$/gm;
  const headings = [...content.matchAll(headingPattern)];

  headings.forEach((heading, index) => {
    const start = (heading.index ?? 0) + heading[0].length;
    const end = headings[index + 1]?.index ?? content.length;
    const body = content.slice(start, end);
    const meta = body.match(/^- Type: (.+?) · Status: ([a-z]+) · Priority: (.+)$/m);
    const linksLine = body.match(/^- Links: (.+)$/m);

    records.push({
      id: heading[1],
      title: heading[2].trim(),
      type: meta?.[1] ?? "",
      status: meta?.[2] ?? "",
      area,
      code: parseCodePaths(body),
      tests: parseTests(body),
      links: linksLine ? parseLinks(linksLine[1]) : []
    });
  });

  return records;
};

const parseIndexLinks = (content: string): string[] => {
  const records: string[] = [];
  const headingMatch = /^## Links\s*$/m.exec(content);
  if (!headingMatch) return records;
  const afterHeading = content.indexOf("\n", headingMatch.index);
  const rest = afterHeading === -1 ? "" : content.slice(afterHeading + 1);
  const nextHeading = rest.search(/^## /m);
  const section = nextHeading === -1 ? rest : rest.slice(0, nextHeading);
  for (const line of section.split(/\r?\n/)) {
    if (/^- .*WEB-[A-Z]+-\d{3}/.test(line)) {
      records.push(...parseLinks(line));
    }
  }
  return [...new Set(records)];
};

const indexContent = readFileSync(resolve(requirementsDir, "index.md"), "utf8");
const areaFiles = readdirSync(requirementsDir)
  .filter((name) => name.endsWith(".md") && name !== "index.md")
  .sort();
const areaRequirements = areaFiles.flatMap((name) =>
  parseAreaRequirements(name.replace(/\.md$/, ""), readFileSync(resolve(requirementsDir, name), "utf8"))
);
const indexRequirements = parseIndexRequirements(indexContent);

describe("requirements registry", () => {
  it("requirements registry: every implemented requirement has a test title and index matches area files", () => {
    // Area headings carry all requirement records with a valid type and status.
    for (const record of areaRequirements) {
      expect(
        record.type === "must do" || record.type === "how well",
        `${record.id} in ${record.area}.md has a valid Type`
      ).toBe(true);
      expect(
        ["implemented", "planned", "partial"].includes(record.status),
        `${record.id} in ${record.area}.md has a valid Status`
      ).toBe(true);
    }

    // Index entries are parsed from the "Requirements by area" bullet list.
    expect(indexRequirements.length, "index.md lists requirement entries").toBeGreaterThan(0);

    // No duplicate ids inside the index or across all area files.
    const indexIds = indexRequirements.map((record) => record.id);
    expect(new Set(indexIds).size, "index.md has no duplicate requirement ids").toBe(indexIds.length);

    const areaIds = areaRequirements.map((record) => record.id);
    expect(new Set(areaIds).size, "area files have no duplicate requirement ids").toBe(areaIds.length);

    // Every area requirement appears in index.md and every index requirement appears once in an area file.
    const indexById = new Map(indexRequirements.map((record) => [record.id, record]));
    const areasById = new Map<string, AreaRequirement[]>();
    for (const record of areaRequirements) {
      areasById.set(record.id, [...(areasById.get(record.id) ?? []), record]);
    }

    const missingFromIndex = areaIds.filter((id) => !indexById.has(id));
    const missingFromAreas = indexIds.filter((id) => !areasById.has(id));
    const duplicatedAcrossAreas = indexIds.filter((id) => (areasById.get(id)?.length ?? 0) > 1);

    expect(missingFromIndex, "area requirement ids missing from index.md").toEqual([]);
    expect(missingFromAreas, "index requirement ids missing from area files").toEqual([]);
    expect(duplicatedAcrossAreas, "index requirement ids appearing in more than one area file").toEqual([]);

    // Index area sections, titles, type and status match the area file records.
    const mismatchedArea: string[] = [];
    const mismatchedTitle: string[] = [];
    const mismatchedType: string[] = [];
    const mismatchedStatus: string[] = [];
    for (const indexRecord of indexRequirements) {
      const areaRecord = areasById.get(indexRecord.id)?.[0];
      if (!areaRecord) continue;
      if (areaRecord.area !== indexRecord.area) mismatchedArea.push(indexRecord.id);
      if (areaRecord.title !== indexRecord.title) mismatchedTitle.push(indexRecord.id);
      if (areaRecord.type !== indexRecord.type) mismatchedType.push(indexRecord.id);
      if (areaRecord.status !== indexRecord.status) mismatchedStatus.push(indexRecord.id);
    }
    expect(mismatchedArea, "index area section vs area file mismatches").toEqual([]);
    expect(mismatchedTitle, "index title vs area heading mismatches").toEqual([]);
    expect(mismatchedType, "index type vs area Type mismatches").toEqual([]);
    expect(mismatchedStatus, "index status vs area Status mismatches").toEqual([]);

    // Every implemented requirement has a matching test title declaration.
    const testContents = collectTestFiles(testsDir).map((file) => readFileSync(file, "utf8"));
    const implementedIds = [
      ...new Set(
        [...areaRequirements, ...indexRequirements]
          .filter((record) => record.status === "implemented")
          .map((record) => record.id)
      )
    ];
    const missingTestTitles = implementedIds.filter((id) => {
      const titlePattern = new RegExp(`(?:^|\\n)\\s*(?:it|test)\\(\\s*["'\`]${escapeRegExp(id)}:`, "m");
      return !testContents.some((content) => titlePattern.test(content));
    });
    expect(missingTestTitles, "implemented requirement ids with no matching test title").toEqual([]);

    // All requirements are implemented; no planned or partial records remain.
    const notImplementedIds = [
      ...new Set(
        [...areaRequirements, ...indexRequirements]
          .filter((record) => record.status !== "implemented")
          .map((record) => record.id)
      )
    ];
    expect(notImplementedIds, "all requirement ids must be implemented").toEqual([]);

    // Every Tests path ends in .ts and exists on disk.
    const invalidTestPaths: string[] = [];
    const missingTestPaths: string[] = [];
    for (const record of areaRequirements) {
      expect(record.tests.length, `${record.id} lists test files`).toBeGreaterThan(0);
      for (const testPath of record.tests) {
        if (!testPath.endsWith(".ts")) invalidTestPaths.push(`${record.id}: ${testPath}`);
        if (!existsSync(resolve(root, testPath))) missingTestPaths.push(`${record.id}: ${testPath}`);
      }
    }
    expect(invalidTestPaths, "Tests entries that are not .ts files").toEqual([]);
    expect(missingTestPaths, "Tests paths missing on disk").toEqual([]);

    // Every referenced Code path exists on disk.
    const missingCodePaths: string[] = [];
    for (const record of areaRequirements) {
      expect(record.code.length, `${record.id} lists code paths`).toBeGreaterThan(0);
      for (const codePath of record.code) {
        if (!existsSync(resolve(root, codePath))) missingCodePaths.push(`${record.id}: ${codePath}`);
      }
    }
    expect(missingCodePaths, "Code paths missing on disk").toEqual([]);

    // Every Links reference in area files and index.md exists in the registry.
    const knownIds = new Set([...areaIds, ...indexIds]);
    const missingLinkTargets: string[] = [];
    for (const record of areaRequirements) {
      for (const linkedId of record.links) {
        if (!knownIds.has(linkedId)) missingLinkTargets.push(`${record.id} -> ${linkedId}`);
      }
    }
    for (const linkedId of parseIndexLinks(indexContent)) {
      if (!knownIds.has(linkedId)) missingLinkTargets.push(`index.md -> ${linkedId}`);
    }
    expect(missingLinkTargets, "Links references to unknown requirement ids").toEqual([]);

    // Guard against an empty index or missing area files.
    expect(areaFiles.length, "area requirement files exist").toBeGreaterThan(0);
    expect(implementedIds.length, "implemented requirement ids exist").toBeGreaterThan(0);
  });
});
