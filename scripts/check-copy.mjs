import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const roots = ["artifacts/safetag/src/pages", "artifacts/safetag/src/components"];
const forbidden = [
  ["absolute assurance", /절대|100\s*%|완벽(?:하게|히)?/],
  ["unqualified privacy promise", /수집하지 않습니다/],
  ["protection guarantee", /실시간 보호 가동 중|안전하게 지키고 있어요|보안 연결됨/],
  ["unsupported protection state", /보호 중/],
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

let failures = 0;
for (const file of (await Promise.all(roots.map(walk))).flat()) {
  const source = await readFile(file, "utf8");
  for (const [label, pattern] of forbidden) {
    pattern.lastIndex = 0;
    const match = pattern.exec(source);
    if (match) {
      const line = source.slice(0, match.index).split("\n").length;
      console.error(`${file}:${line}: ${label}: ${match[0]}`);
      failures++;
    }
  }
}
if (failures) process.exitCode = 1;
else console.log("Copy lint passed.");
