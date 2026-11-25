import { App } from "@capacitor/app"
import { Browser } from "@capacitor/browser"
import { Capacitor } from "@capacitor/core"
import { supabase } from "@/lib/supabase"
import { consumePendingAuthRedirect } from "@/lib/auth-redirect"

function navigateTo(path: string) {
  window.history.replaceState(null, "", path)
  window.dispatchEvent(new PopStateEvent("popstate"))
}

async function handleNativeUrl(rawUrl: string) {
  let url: URL
  try {
    url = new URL(rawUrl)
  } catch {
    return
  }

  if (url.protocol !== "safetag:" || url.hostname !== "auth" || url.pathname !== "/callback") return

  const error = url.searchParams.get("error")
  const code = url.searchParams.get("code")
  if (error || !code) {
    navigateTo("/login?error=oauth_failed")
    await Browser.close().catch(() => undefined)
    return
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
  if (exchangeError) {
    console.error("Native OAuth callback exchange failed", exchangeError)
    navigateTo("/login?error=oauth_failed")
    await Browser.close().catch(() => undefined)
    return
  }

  navigateTo(consumePendingAuthRedirect("/dashboard"))
  await Browser.close().catch(() => undefined)
}

async function routeNativeStartup() {
  if (window.location.pathname !== "/" && window.location.pathname !== "/landing") return

  const { data, error } = await supabase.auth.getSession()
  if (error) console.warn("Could not restore native SafeTag session", error)
  navigateTo(data.session ? "/dashboard" : "/login")
}

/**
 * Installs native lifecycle and OAuth deep-link handling.
 * Web builds return immediately and retain their existing browser callback flow.
 */
export async function initializeNativeRuntime() {
  if (!Capacitor.isNativePlatform()) return

  await App.addListener("appUrlOpen", ({ url }) => {
    void handleNativeUrl(url)
  })

  await App.addListener("backButton", ({ canGoBack }) => {
    if (canGoBack) {
      window.history.back()
    } else if (window.location.pathname.startsWith("/dashboard/")) {
      navigateTo("/dashboard")
    } else {
      void App.exitApp()
    }
  })

  const launch = await App.getLaunchUrl()
  if (launch?.url) await handleNativeUrl(launch.url)
  await routeNativeStartup()
}
