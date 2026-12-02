import fs from "node:fs";
import path from "node:path";

function loadEnvLocalPluginsDir(cwd) {
  const envPath = path.resolve(cwd, ".env.local");
  if (!fs.existsSync(envPath)) return null;
  const raw = fs.readFileSync(envPath, "utf8");
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex <= 0) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    if (key !== "OBSIDIAN_VAULT_PLUGINS_DIR") continue;
    let value = trimmed.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (value) return value;
  }
  return null;
}

const pluginsRoot =
  process.env.OBSIDIAN_VAULT_PLUGINS_DIR?.trim() || loadEnvLocalPluginsDir(process.cwd());

if (!pluginsRoot) {
  console.error(
    [
      "Missing OBSIDIAN_VAULT_PLUGINS_DIR.",
      "Please set OBSIDIAN_VAULT_PLUGINS_DIR in your environment or in .env.local (for example:",
      '  OBSIDIAN_VAULT_PLUGINS_DIR="/path/to/YourVault/.obsidian/plugins")',
    ].join("\n")
  );
  process.exit(1);
}

const targetDir = path.join(pluginsRoot, "five-year-folio");
const files = ["main.js", "manifest.json", "styles.css"];

fs.mkdirSync(targetDir, { recursive: true });

for (const file of files) {
  const src = path.resolve(process.cwd(), file);
  const dest = path.join(targetDir, file);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing build artifact: ${src}`);
  }
  fs.copyFileSync(src, dest);
  console.log(`Copied ${file} -> ${dest}`);
}
