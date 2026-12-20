import { lazy, Suspense } from "react"

const FinderApp = lazy(() => import("./FinderApp"))
const OwnerApp = lazy(() => import("./OwnerApp"))

function isPublicFinderPath(pathname: string) {
  return /^\/scan(?:\/[^/]+(?:\/(?:chat|contact))?)?\/?$/.test(pathname)
    || /^\/organization-scan\/[^/]+\/?$/.test(pathname)
}

export default function App() {
  const SelectedApp = isPublicFinderPath(window.location.pathname) ? FinderApp : OwnerApp
  return <Suspense fallback={<div role="status" className="min-h-[100dvh] p-6 text-sm text-[#475467]">SafeTag를 준비하는 중…</div>}><SelectedApp /></Suspense>
}
