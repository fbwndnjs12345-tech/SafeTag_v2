const config = {
  appId: "com.safetag.owner",
  appName: "SafeTag",
  webDir: "dist/public",
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: "automatic",
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
    },
  },
};

export default config;
