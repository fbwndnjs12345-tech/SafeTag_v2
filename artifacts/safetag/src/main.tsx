import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import { registerSafeTagServiceWorker } from "@/lib/web-push";
import { initializeNativeRuntime } from "@/lib/native-runtime";
import { Capacitor } from "@capacitor/core";

if (typeof window !== "undefined") {
  void initializeNativeRuntime().catch((error) => {
    console.error("SafeTag native runtime initialization failed", error);
  });
  if (!Capacitor.isNativePlatform()) void registerSafeTagServiceWorker().catch((error) => {
    console.warn("SafeTag service worker registration skipped", error);
  });
}

createRoot(document.getElementById("root")!).render(<App />);
