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
const finderAppKey = keys.find(key => key.endsWith("/FinderApp.tsx"))
if (!entryKey || !finderAppKey) {
  console.error("Finder bundle report failed: app entry or FinderApp is missing from manifest.")
  process.exit(1)
}

function findKey(suffix) {
  return keys.find(key => key.endsWith(suffix))
}

function collect(entry, visited = new Set()) {
  if (visited.has(entry)) return visited
  visited.add(entry)
  for (const imported of manifest[entry]?.imports ?? []) collect(imported, visited)
  return visited
}

function fileGzipBytes(file) {
  const fullPath = path.join(dist, file)
  if (!fs.existsSync(fullPath)) throw new Error("Missing build asset: " + file)
  return gzipSync(fs.readFileSync(fullPath)).byteLength
}

function reportRoute(label, routeSuffix) {
  const routeKey = findKey(routeSuffix)
  if (!routeKey) {
    console.error(`Finder bundle report failed: ${label} route is missing (${routeSuffix}).`)
    process.exitCode = 1
    return
  }

  const modules = new Set([
    ...collect(entryKey),
    ...collect(finderAppKey),
    ...collect(routeKey),
  ])
  const jsFiles = new Set()
  const cssFiles = new Set()
  for (const key of modules) {
    const item = manifest[key]
    if (!item) continue
    if (item.file?.endsWith(".js")) jsFiles.add(item.file)
    for (const css of item.css ?? []) cssFiles.add(css)
  }

  const js = [...jsFiles].map(file => ({ file, bytes: fileGzipBytes(file) })).sort((a, b) => b.bytes - a.bytes)
  const cssBytes = [...cssFiles].reduce((total, file) => total + fileGzipBytes(file), 0)
  const jsBytes = js.reduce((total, item) => total + item.bytes, 0)
  console.log(`\n[${label}] JS ${(jsBytes / 1024).toFixed(2)} kB gzip / ${js.length} files; CSS ${(cssBytes / 1024).toFixed(2)} kB gzip / ${cssFiles.size} files.`)
  for (const item of js.slice(0, 15)) {
    console.log(`  ${(item.bytes / 1024).toFixed(2)} kB gzip  ${item.file}`)
  }
}

reportRoute("/scan", "/pages/scan.tsx")
reportRoute("/scan/:token/chat", "/pages/scan-contact.tsx")
reportRoute("/organization-scan/:token", "/pages/organization-scan.tsx")
if (process.exitCode) process.exit(process.exitCode)
