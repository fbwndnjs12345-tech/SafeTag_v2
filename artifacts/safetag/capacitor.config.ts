import type { CapacitorConfig } from "@capacitor/cli"

const config: CapacitorConfig = {
  appId: "kr.safetag.owner",
  appName: "SafeTag",
  webDir: "dist/public",
  backgroundColor: "#ffffff",
  ios: {
    contentInset: "automatic",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
      backgroundColor: "#ffffff",
    },
  },
}

export default config
