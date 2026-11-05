import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./safetag-redesign.css";
import { registerSafeTagServiceWorker } from "@/lib/web-push";

if (typeof window !== "undefined") {
  void registerSafeTagServiceWorker().catch((error) => {
    console.warn("SafeTag service worker registration skipped", error);
  });
}

createRoot(document.getElementById("root")!).render(<App />);
