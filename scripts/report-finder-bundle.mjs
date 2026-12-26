import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { gzipSync } from "node:zlib"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const dist = path.join(root, "artifacts/safetag/dist/public")

function warn(message) {
  console.warn("Finder bundle report skipped: " + message)
}

try {
  const manifestPaths = [path.join(dist, ".vite/manifest.json"), path.join(dist, "manifest.json")]
  const manifestPath = manifestPaths.find(file => fs.existsSync(file))
  if (!manifestPath) {
    warn("Vite manifest not found.")
    process.exit(0)
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"))
  const keys = Object.keys(manifest)
  const findSource = (source, suffix, chunkPrefix) => {
    const exact = keys.filter(key => manifest[key]?.src === source)
    if (exact.length === 1) return exact[0]
    if (exact.length > 1) { warn("Ambiguous exact manifest source " + source + "; skipping."); return null }
    const fallback = keys.filter(key => key.endsWith(suffix))
    if (fallback.length === 1) return fallback[0]
    if (fallback.length > 1) { warn("Ambiguous fallback manifest source " + suffix + "; skipping."); return null }
    if (chunkPrefix) {
      const chunks = keys.filter(key => key.startsWith(chunkPrefix) && key.endsWith(".js"))
      if (chunks.length === 1) return chunks[0]
      if (chunks.length > 1) { warn("Ambiguous shared chunk " + chunkPrefix + "; skipping."); return null }
    }
    return null
  }
  const entryKey = keys.find(key => key === "index.html") ?? keys.find(key => key.endsWith("/main.tsx"))
  const finderAppKey = findSource("src/FinderApp.tsx", "/FinderApp.tsx", "_FinderApp-")
  if (!entryKey || !finderAppKey) {
    warn("app entry or FinderApp chunk is missing from manifest.")
    process.exit(0)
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
    return gzipSync(fs.readFileSync(fullPath), { level: 9 }).byteLength
  }

  function reportRoute(label, source, suffix) {
    const routeKey = findSource(source, suffix, null)
    if (!routeKey) {
      warn(label + " route is missing (" + source + ").")
      return
    }

    const modules = new Set([...collect(entryKey), ...collect(finderAppKey), ...collect(routeKey)])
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
    console.log(`\n[${label}] JS ${(jsBytes / 1024).toFixed(2)} kB gzip level 9 / ${js.length} files; CSS ${(cssBytes / 1024).toFixed(2)} kB gzip level 9 / ${cssFiles.size} files.`)
    for (const item of js.slice(0, 15)) console.log(`  ${(item.bytes / 1024).toFixed(2)} kB gzip level 9  ${item.file}`)
  }

  reportRoute("/scan", "src/pages/scan.tsx", "/pages/scan.tsx")
  reportRoute("/scan/:token/chat", "src/pages/scan-contact.tsx", "/pages/scan-contact.tsx")
  reportRoute("/organization-scan/:token", "src/pages/organization-scan.tsx", "/pages/organization-scan.tsx")
} catch (error) {
  warn(error instanceof Error ? error.message : String(error))
  process.exit(0)
}
