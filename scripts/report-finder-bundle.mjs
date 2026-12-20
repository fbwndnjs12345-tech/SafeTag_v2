import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { gzipSync } from "node:zlib"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const dist = path.join(root, "artifacts/safetag/dist/public")
const manifestPaths = [path.join(dist, ".vite/manifest.json"), path.join(dist, "manifest.json")]
const manifestPath = manifestPaths.find(file => fs.existsSync(file))

if (!manifestPath) {
  console.error("Finder bundle report skipped: Vite manifest not found.")
  process.exit(1)
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"))
const keys = Object.keys(manifest)
const entryKey = keys.find(key => key === "index.html") ?? keys.find(key => key.endsWith("/main.tsx"))
const scanKey = keys.find(key => key.endsWith("/pages/scan.tsx"))
if (!entryKey || !scanKey) {
  console.error("Finder bundle report failed: entry or scan route is missing from manifest.")
  process.exit(1)
}

function collect(entry, visited = new Set()) {
  if (visited.has(entry)) return visited
  visited.add(entry)
  for (const imported of manifest[entry]?.imports ?? []) collect(imported, visited)
  return visited
}

const modules = new Set([...collect(entryKey), ...collect(scanKey)])
const jsFiles = new Set()
const cssFiles = new Set()
for (const key of modules) {
  const item = manifest[key]
  if (!item) continue
  if (item.file?.endsWith(".js")) jsFiles.add(item.file)
  for (const css of item.css ?? []) cssFiles.add(css)
}

function gzipTotal(files) {
  let total = 0
  for (const file of files) {
    const fullPath = path.join(dist, file)
    if (!fs.existsSync(fullPath)) throw new Error("Missing build asset: " + file)
    total += gzipSync(fs.readFileSync(fullPath)).byteLength
  }
  return total
}

const jsBytes = gzipTotal(jsFiles)
const cssBytes = gzipTotal(cssFiles)
console.log(`Finder first-load bundle (entry + /scan route): JS ${(jsBytes / 1024).toFixed(2)} kB gzip / ${jsFiles.size} files; CSS ${(cssBytes / 1024).toFixed(2)} kB gzip / ${cssFiles.size} files.`)
