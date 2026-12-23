import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

// Garde : aucun texte d'interface écrit en dur dans les composants, tout passe par les dictionnaires (#99).
// Pourquoi l'arbre syntaxique : une recherche textuelle confondrait commentaires, classes CSS et vrais textes.

const SRC = join(__dirname, "..");

// Attributs techniques : leur valeur n'est jamais lue par l'utilisateur.
const TECHNICAL_ATTRIBUTES = new Set([
  "className",
  "id",
  "key",
  "type",
  "role",
  "href",
  "src",
  "name",
  "method",
  "action",
  "target",
  "rel",
  "lang",
  "htmlFor",
  "value",
  "defaultValue",
  "autoComplete",
  "inputMode",
  "pattern",
  "level",
  "tone",
  "variant",
  "size",
  "scope",
  "dateTime",
  "viewBox",
  "d",
  "fill",
  "stroke",
  "strokeWidth",
  "strokeLinecap",
  "strokeLinejoin",
  "strokeDasharray",
  "preserveAspectRatio",
  "textAnchor",
  "dominantBaseline",
  "fontSize",
  "x",
  "y",
  "width",
  "height",
  "points",
  "transform",
  "aria-hidden",
  "aria-live",
  "aria-current",
  "aria-sort",
  "aria-haspopup",
  "aria-orientation",
  "aria-controls",
  "aria-modal",
  "aria-expanded",
  "aria-pressed",
  "aria-selected",
  "aria-invalid",
  "aria-required",
  "aria-busy",
  "aria-atomic",
  "aria-relevant",
  "aria-disabled",
  "aria-labelledby",
  "aria-describedby",
  "data-testid",
  "spellCheck",
  "align",
  "width",
  "status",
  "kind",
  "mode",
  "as",
  "icon",
  "unit",
  "cpuUnit",
  "memoryUnit",
  "metric",
]);

// Propriétés d'objet qui portent un texte affiché (colonnes, onglets, libellés, métadonnées).
const TEXT_PROPERTIES = new Set([
  "header",
  "label",
  "title",
  "description",
  "caption",
  "message",
  "placeholder",
  "emptyTitle",
  "emptyDescription",
  "srDescription",
  "hint",
  "help",
  "text",
]);

// Une lettre au moins : « / », « · », « — » ou un nombre seul ne sont pas des textes à traduire.
const HAS_LETTER = /\p{L}/u;

// Textes neutres admis tels quels : le nom du produit, identique dans toutes les langues.
const NEUTRAL = new Set(["devzone"]);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      return entry === "i18n" ? [] : sourceFiles(path);
    }
    return /\.tsx?$/.test(entry) &&
      !/\.test\.tsx?$/.test(entry) &&
      !entry.endsWith(".d.ts")
      ? [path]
      : [];
  });
}

// Vrai si ce littéral est une clé de traduction ou un opérande de comparaison (valeur technique, jamais affichée).
function isTechnicalLiteral(node: ts.Node): boolean {
  let parent = node.parent;
  // Un choix entre deux clés (« t(cond ? "a" : "b") ») reste un argument de traduction.
  while (
    ts.isConditionalExpression(parent) ||
    ts.isParenthesizedExpression(parent) ||
    (ts.isBinaryExpression(parent) &&
      parent.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken)
  ) {
    if (ts.isConditionalExpression(parent) && parent.condition === node) {
      break;
    }
    node = parent;
    parent = parent.parent;
  }
  // Argument d'appel : clé de traduction (t, tp) ou valeur technique (unité, format) passée à une fonction.
  if (ts.isCallExpression(parent)) {
    return true;
  }
  if (ts.isBinaryExpression(parent)) {
    const op = parent.operatorToken.kind;
    return (
      op === ts.SyntaxKind.EqualsEqualsEqualsToken ||
      op === ts.SyntaxKind.ExclamationEqualsEqualsToken
    );
  }
  if (ts.isCaseClause(parent) || ts.isElementAccessExpression(parent)) {
    return true;
  }
  // Valeur d'une propriété technique d'objet (« level: "unknown" ») : seules les propriétés textuelles comptent.
  if (ts.isPropertyAssignment(parent) && parent.initializer === node) {
    return !TEXT_PROPERTIES.has(parent.name.getText());
  }
  return false;
}

function findings(path: string): string[] {
  const text = readFileSync(path, "utf8");
  const file = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const report = (node: ts.Node, value: string) => {
    const trimmed = value.trim();
    if (!HAS_LETTER.test(trimmed) || NEUTRAL.has(trimmed)) {
      return;
    }
    const { line } = file.getLineAndCharacterOfPosition(node.getStart());
    found.push(`${relative(SRC, path)}:${line + 1} ${JSON.stringify(trimmed)}`);
  };
  // Littéraux d'une expression affichée (enfant JSX ou attribut lisible), hors JSX imbriqué visité à part.
  const literalsIn = (expression: ts.Node) => {
    const walk = (node: ts.Node) => {
      // Le JSX imbriqué est visité à part ; le corps d'une fonction (map…) n'est pas affiché tel quel.
      if (
        ts.isJsxElement(node) ||
        ts.isJsxSelfClosingElement(node) ||
        ts.isJsxFragment(node) ||
        ts.isArrowFunction(node) ||
        ts.isFunctionExpression(node)
      ) {
        return;
      }
      if (
        (ts.isStringLiteral(node) ||
          ts.isNoSubstitutionTemplateLiteral(node)) &&
        !isTechnicalLiteral(node)
      ) {
        report(node, node.text);
      } else if (ts.isTemplateExpression(node) && !isTechnicalLiteral(node)) {
        report(node.head, node.head.text);
        node.templateSpans.forEach((span) => report(span, span.literal.text));
      }
      ts.forEachChild(node, walk);
    };
    walk(expression);
  };
  const visit = (node: ts.Node) => {
    if (
      ts.isPropertyAssignment(node) &&
      TEXT_PROPERTIES.has(node.name.getText(file)) &&
      (ts.isStringLiteral(node.initializer) ||
        ts.isNoSubstitutionTemplateLiteral(node.initializer) ||
        ts.isTemplateExpression(node.initializer))
    ) {
      literalsIn(node.initializer);
    } else if (ts.isJsxText(node)) {
      // Contenu d'un bloc de code (chemin, commande) : identique dans toutes les langues.
      const parent = node.parent;
      const tag = ts.isJsxElement(parent)
        ? parent.openingElement.tagName.getText(file)
        : "";
      if (!["code", "pre", "kbd", "samp"].includes(tag)) {
        report(node, node.text);
      }
    } else if (ts.isJsxAttribute(node) && node.initializer) {
      const name = node.name.getText(file);
      if (!TECHNICAL_ATTRIBUTES.has(name) && !name.startsWith("on")) {
        const init = node.initializer;
        if (ts.isStringLiteral(init)) {
          report(init, init.text);
        } else if (ts.isJsxExpression(init) && init.expression) {
          literalsIn(init.expression);
        }
      }
    } else if (
      ts.isJsxExpression(node) &&
      node.expression &&
      (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent))
    ) {
      literalsIn(node.expression);
    }
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

describe("interface texts", () => {
  it("come from the dictionaries, never written in components", () => {
    const all = sourceFiles(SRC).flatMap(findings);
    expect(all).toEqual([]);
  });
});
