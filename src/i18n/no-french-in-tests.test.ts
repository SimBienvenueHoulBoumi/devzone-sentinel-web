import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Garde : les tests ne dépendent d'aucune langue. Les textes d'interface s'y lisent par t(), les données
// d'exemple sont en anglais. Pourquoi l'arbre syntaxique : les commentaires, eux, restent en français.

const ROOT = join(__dirname, "..", "..");
const DIRECTORIES = ["src", "e2e"];

// Valeurs accentuées voulues : l'accent est précisément ce que le test vérifie.
const ALLOWED = new Set([
  "Éléa", // filtre insensible aux accents
  "dév", // nom de cluster refusé (caractère hors ASCII)
]);

// Signes d'un texte français : lettre accentuée, ou espace avant le deux-points (typographie française).
const FRENCH = /[àâçéèêëîïôûùüÿœæÀÂÇÉÈÊËÎÏÔÛÙÜŸŒÆ]| :/;

function testFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      return entry === "node_modules" ? [] : testFiles(path);
    }
    const isTest = /\.(test|spec)\.tsx?$/.test(entry);
    const isMock = path.includes(join("e2e", "mock-api"));
    return (isTest || isMock) && path.endsWith(".ts") !== path.endsWith(".tsx")
      ? [path]
      : [];
  });
}

function findings(path: string): string[] {
  const source = ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const found: string[] = [];
  const visit = (node: ts.Node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateLiteralToken(node)) {
      const text = node.text;
      if (FRENCH.test(text) && !ALLOWED.has(text)) {
        const { line } = source.getLineAndCharacterOfPosition(node.getStart());
        found.push(
          `${relative(ROOT, path)}:${line + 1} ${JSON.stringify(text)}`,
        );
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe("test sources", () => {
  it("contain no French text outside comments", () => {
    const self = join(__dirname, "no-french-in-tests.test.ts");
    const all = DIRECTORIES.flatMap((directory) =>
      testFiles(join(ROOT, directory)),
    )
      .filter((path) => path !== self)
      .flatMap(findings);
    expect(all).toEqual([]);
  });
});
