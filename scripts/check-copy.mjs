import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const roots = ["artifacts/safetag/src/pages", "artifacts/safetag/src/components"].map((root) => path.join(repoRoot, root));
const rules = [
  ["absolute-assurance", /절대|100\s*%|완벽(?:하게|히)?/],
  ["privacy-promise", /수집하지 않습니다/],
  ["protection-guarantee", /실시간 보호 가동 중|안전하게 지키고 있어요|보안 연결됨/],
  ["unsupported-protection-state", /보호\s*중/],
  ["non-glossary-finder", /발견자/],
  ["non-glossary-report-count", /습득\s*제보\s*\d+\s*건/],
];

async function walk(dir) {
  let entries;
  try { entries = await readdir(dir, { withFileTypes: true }); }
  catch { return []; }
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else if (/\.(tsx|ts)$/.test(entry.name)) files.push(full);
  }
  return files;
}

const guidelines = await readFile(path.join(repoRoot, "docs/copy-guidelines.md"), "utf8");
const exceptions = new Set();
const exceptionPattern = /<!--\s*copy-lint-exception:\s*rule=([a-z0-9-]+);\s*file=([^;]+);\s*reason=([^>]+?)\s*-->/g;
for (const match of guidelines.matchAll(exceptionPattern)) {
  const [, rule, file, reason] = match;
  if (reason.trim()) exceptions.add(rule + ":" + file.trim().replaceAll("\\", "/"));
}

let failures = 0;
let scanned = 0;
for (const file of (await Promise.all(roots.map(walk))).flat()) {
  scanned++;
  const source = await readFile(file, "utf8");
  const scanSource = source
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/\b(?:style|animate)\s*=\s*\{\{[\s\S]*?\}\}/g, " ")
    .replace(/\b(?:width|height|minWidth|maxWidth)\s*:\s*["'][^"']*100%[^"']*["']/g, " ");
  const relativePath = path.relative(repoRoot, file).split(path.sep).join("/");
  for (const [rule, pattern] of rules) {
    if (exceptions.has(rule + ":" + relativePath)) continue;
    pattern.lastIndex = 0;
    const match = pattern.exec(scanSource);
    if (match) {
      const line = scanSource.slice(0, match.index).split("\n").length;
      console.error(relativePath + ":" + line + ": " + rule + ": " + match[0]);
      failures++;
    }
  }
}
if (failures) process.exitCode = 1;
else console.log("Copy lint passed (" + scanned + " source files, " + rules.length + " rules).");
