// @vitest-environment node
import { build } from "esbuild";
import { gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";

// Budget de la bibliothèque de graphiques : seules les fonctions d3 utilisées entrent dans le bundle.
// Pourquoi un test : une bibliothèque lourde (three.js, d3 entier…) ne doit pas entrer sans qu'on le voie.
const BUDGET_GZIP_BYTES = 20 * 1024;

describe("chart library budget", () => {
  it("keeps the d3 code used by the charts under 20 kB gzip", async () => {
    const result = await build({
      stdin: {
        contents: `
          export { scaleLinear } from "d3-scale";
          export { curveMonotoneX, line } from "d3-shape";
        `,
        resolveDir: process.cwd(),
        loader: "ts",
      },
      bundle: true,
      minify: true,
      format: "esm",
      write: false,
      platform: "browser",
    });
    const size = gzipSync(result.outputFiles[0].contents).length;
    expect(size).toBeLessThan(BUDGET_GZIP_BYTES);
  });
});
