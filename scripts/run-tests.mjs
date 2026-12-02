import esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const outDir = path.resolve(process.cwd(), ".test-dist");
const outFile = path.join(outDir, "parser.test.mjs");

fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  entryPoints: ["tests/parser.test.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node18",
  outfile: outFile,
});

const result = spawnSync(process.execPath, [outFile], {
  stdio: "inherit",
});

fs.rmSync(outDir, { recursive: true, force: true });

process.exit(result.status ?? 1);
