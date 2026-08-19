import { useEffect } from "react"
import { useLanguage } from "@/lib/language"

const EXTRA_TRANSLATIONS: Record<string, string> = {
  "공동 사용": "Shared",
  "자세히 보기": "View details",
  "스캔 위치": "Scan location",
  "물품 확인": "View item",
  "보기": "View",
  "위치": "Location",
  "알 수 없음": "Unknown",
  "등록 한도 도달": "Item limit reached",
  "물건 등록": "Register item",
  "공유 · 양도": "Share · Transfer",
  "총 표시됨": "shown",
  "물건 검색": "Search items",
  "물건 목록을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load items. Please try again later.",
  "공동 사용 중인 물품을 불러오지 못했습니다. 잠시 후 다시 시도해주세요.": "Failed to load shared items. Please try again later.",
  "필터 초기화": "Reset filters",
  "모든 상태": "All statuses",
  "모든 카테고리": "All categories",
  "내 물건": "My Items",
  "검색 결과가 없습니다.": "No search results.",
  "물품 구분": "Item type",
  "필터": "Filters",
  "상태": "Status",
  "카테고리": "Category",
}

function translateText(value: string, t: (key: string) => string) {
  const leading = value.match(/^\\s*/)?.[0] ?? ""
  const trailing = value.match(/\\s*$/)?.[0] ?? ""
  const core = value.trim()
  if (!core) return value
  const translated = EXTRA_TRANSLATIONS[core] ?? t(core)
  return `${leading}${translated}${trailing}`
}

export default function LanguageDomBridge() {
  const { language, t } = useLanguage()

  useEffect(() => {
    const originals = new WeakMap<Text, string>()
    let restoring = false

    const isTranslatable = (node: Node) => {
      if (node.nodeType !== Node.TEXT_NODE) return false
      const parent = node.parentElement
      if (!parent) return false
      const tag = parent.tagName
      return !["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "OPTION"].includes(tag)
    }

    const walk = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
      const nodes: Text[] = []
      let current: Node | null = walker.nextNode()
      while (current) {
        if (isTranslatable(current)) nodes.push(current as Text)
        current = walker.nextNode()
      }
      return nodes
    }

    const restore = () => {
      restoring = true
      walk(document.body).forEach((node) => {
        const original = originals.get(node)
        if (original !== undefined && node.nodeValue !== original) node.nodeValue = original
      })
      restoring = false
    }

    const translate = () => {
      if (!document.body) return
      if (language === "ko") {
        restore()
        return
      }
      walk(document.body).forEach((node) => {
        const current = node.nodeValue ?? ""
        if (!originals.has(node)) originals.set(node, current)
        const original = originals.get(node) ?? current
        const translated = translateText(original, t)
        if (node.nodeValue !== translated) node.nodeValue = translated
      })
    }

    translate()

    const observer = new MutationObserver((mutations) => {
      if (restoring) return
      const hasNewNodes = mutations.some((mutation) => mutation.type === "childList" && (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0))
      if (hasNewNodes || mutations.some((mutation) => mutation.type === "characterData")) {
        requestAnimationFrame(translate)
      }
    })
    observer.observe(document.body, { subtree: true, childList: true, characterData: true })

    return () => observer.disconnect()
  }, [language, t])

  return null
}
