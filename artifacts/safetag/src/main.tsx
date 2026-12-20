import { Component, type ErrorInfo, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./design-tokens.css";

// Recover once when an old cached HTML document requests a chunk removed by a
// newer deployment. The reload fetches the current index.html; the marker
// prevents an infinite reload loop if the deployment itself is broken.
const PRELOAD_RECOVERY_KEY = "safetag:vite-preload-recovery";

function showVersionRefreshNotice() {
  if (typeof document === "undefined" || document.getElementById("safetag-version-refresh")) return;
  const notice = document.createElement("aside");
  notice.id = "safetag-version-refresh";
  notice.setAttribute("role", "alert");
  notice.style.cssText = "position:fixed;z-index:2147483000;left:16px;right:16px;bottom:calc(16px + env(safe-area-inset-bottom));display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border:1px solid #D0D5DD;border-radius:16px;background:#FFFFFF;color:#191F28;box-shadow:0 8px 28px rgba(16,24,40,.18);font:600 14px system-ui,sans-serif";
  const message = document.createElement("span");
  message.textContent = "새 버전이 있어요. 새로고침해 주세요.";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "새로고침";
  button.style.cssText = "min-height:44px;padding:0 14px;border:0;border-radius:10px;background:#1769E8;color:#FFFFFF;font-weight:700;cursor:pointer";
  button.addEventListener("click", () => window.location.reload());
  notice.append(message, button);
  document.body.append(notice);
}
if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", (event) => {
    event.preventDefault();
    try {
      if (sessionStorage.getItem(PRELOAD_RECOVERY_KEY) === "1") {
        console.error("[SafeTag] Vite chunk recovery already attempted; showing manual refresh notice.");
        showVersionRefreshNotice();
        return;
      }
      sessionStorage.setItem(PRELOAD_RECOVERY_KEY, "1");
    } catch {
      // Without session storage we cannot prove a reload is one-shot.
      showVersionRefreshNotice();
      return;
    }
    window.location.reload();
  });
}

type BoundaryState = { error: Error | null };

class BootstrapErrorBoundary extends Component<{ children: ReactNode }, BoundaryState> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[SafeTag] React render failed", error, info);
  }

  private reload = () => {
    try {
      window.location.reload();
    } catch {
      window.location.href = "/";
    }
  };

  render() {
    if (this.state.error) {
      return (
        <main role="alert" style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "#F2F4F6", color: "#191F28", fontFamily: "system-ui, sans-serif" }}>
          <section style={{ width: "100%", maxWidth: 560, padding: 24, borderRadius: 20, background: "#fff", boxShadow: "0 8px 32px rgba(25,31,40,.08)" }}>
            <h1 style={{ margin: "0 0 12px", fontSize: 20 }}>SafeTag 화면 오류</h1>
            <p style={{ margin: "0 0 8px", fontWeight: 600 }}>오류 메시지</p>
            <pre style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 13, color: "#B42318" }}>{this.state.error.message || String(this.state.error)}</pre>
            <button type="button" onClick={this.reload} style={{ marginTop: 16, minHeight: 44, padding: "0 20px", border: 0, borderRadius: 12, background: "#3182F6", color: "#fff", fontWeight: 700, cursor: "pointer" }}>새로고침</button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

function showBootstrapError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error("[SafeTag] App bootstrap failed", error);
  const rootElement = document.getElementById("root");
  if (!rootElement) return;
  const main = document.createElement("main");
  main.setAttribute("role", "alert");
  main.style.cssText = "min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;background:#F2F4F6;color:#191F28;font-family:system-ui,sans-serif";
  const panel = document.createElement("section");
  panel.style.cssText = "width:100%;max-width:560px;padding:24px;border-radius:20px;background:#fff;box-shadow:0 8px 32px rgba(25,31,40,.08)";
  const title = document.createElement("h1");
  title.textContent = "SafeTag를 시작하지 못했습니다.";
  title.style.cssText = "margin:0 0 12px;font-size:20px";
  const label = document.createElement("p");
  label.textContent = "오류 메시지";
  label.style.fontWeight = "600";
  const details = document.createElement("pre");
  details.textContent = message;
  details.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;font-size:13px;color:#B42318";
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "새로고침";
  button.style.cssText = "margin-top:16px;min-height:44px;padding:0 20px;border:0;border-radius:12px;background:#3182F6;color:#fff;font-weight:700;cursor:pointer";
  button.addEventListener("click", () => window.location.reload());
  panel.append(title, label, details, button);
  main.append(panel);
  rootElement.replaceChildren(main);
}

async function clearStaleServiceWorkers() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((registration) => registration.unregister()));
  } catch (error) {
    // A blocked Service Worker API must not prevent the application from starting.
    console.warn("[SafeTag] Could not clear stale service workers", error);
  }
}

async function bootstrap() {
  const rootElement = document.getElementById("root");
  if (!rootElement) throw new Error('Root element "#root" was not found.');

  const root = createRoot(rootElement);
  const initialPath = window.location.pathname;
  const isFinderEntry = /^\/scan(?:\/|$)/.test(initialPath) || /^\/organization-scan\//.test(initialPath) || ["/terms", "/privacy", "/support", "/support/chat"].includes(initialPath);
  if (!isFinderEntry) await clearStaleServiceWorkers();
  try {
    // Load the application as a recoverable async boundary. A missing export,
    // broken import, or module-evaluation exception can no longer strand index.html.
    const { default: App } = await import("./App");
    try { sessionStorage.removeItem(PRELOAD_RECOVERY_KEY); } catch { /* Storage is optional. */ }
    root.render(
      <BootstrapErrorBoundary>
        <App />
      </BootstrapErrorBoundary>
    );
  } catch (error) {
    showBootstrapError(error);
  }

  // Finder sessions are anonymous/public: do not initialize push infrastructure
  // or trigger any permission/subscription flow on QR scan routes.
  const isFinderRoute = isFinderEntry;
  if (!isFinderRoute) {
    void import("@/lib/web-push")
      .then(({ registerSafeTagServiceWorker }) => registerSafeTagServiceWorker())
      .catch((error) => console.warn("[SafeTag] Service worker registration skipped", error));
  }
}

void bootstrap().catch(showBootstrapError);
