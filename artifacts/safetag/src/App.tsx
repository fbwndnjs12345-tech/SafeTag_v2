import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react"
import { useLocation } from "wouter"

const FinderApp = lazy(() => import("./FinderApp"))
const OwnerApp = lazy(() => import("./OwnerApp"))

export function isPublicFinderPath(pathname: string) {
  return /^\/scan(?:\/[^/]+(?:\/(?:chat|contact))?)?\/?$/.test(pathname)
    || /^\/organization-scan\/[^/]+\/?$/.test(pathname)
    || pathname === "/terms"
    || pathname === "/privacy"
    || pathname === "/support"
    || pathname === "/support/chat"
}

class AppChunkBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (this.state.failed) return <main role="alert" className="grid min-h-[100dvh] place-items-center p-6 text-center"><section><h1 className="text-lg font-bold">화면을 불러오지 못했습니다.</h1><p className="mt-2 text-sm text-[#475467]">네트워크 연결을 확인한 뒤 새로고침해 주세요.</p><button className="mt-4 min-h-11 rounded-xl bg-[#1769E8] px-5 text-white" onClick={() => window.location.reload()}>새로고침</button></section></main>
    return this.props.children
  }
}

export default function App() {
  const [location] = useLocation()
  const finderPath = isPublicFinderPath(location.split("?")[0])
  const [ownerActivated, setOwnerActivated] = useState(finderPath)

  useEffect(() => {
    if (!finderPath) setOwnerActivated(true)
  }, [finderPath, setOwnerActivated])

  return <>
    {finderPath && <AppChunkBoundary><Suspense fallback={<div role="status" className="min-h-[100dvh] p-6 text-sm text-[#475467]">습득자 화면을 준비하는 중…</div>}><FinderApp /></Suspense></AppChunkBoundary>}
    {ownerActivated && <div style={{ display: finderPath ? "none" : "contents" }}><AppChunkBoundary><Suspense fallback={<div role="status" className="min-h-[100dvh] p-6 text-sm text-[#475467]">소유자 화면을 준비하는 중…</div>}><OwnerApp /></Suspense></AppChunkBoundary></div>}
  </>
}

