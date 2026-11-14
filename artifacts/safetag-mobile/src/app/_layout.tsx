import { Stack, Redirect, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { supabase } from "../lib/supabase";

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const segments = useSegments();
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data }) => {
      if (alive) { setAuthenticated(!!data.session); setReady(true); }
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (alive) { setAuthenticated(!!session); setReady(true); }
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);
  if (!ready) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F7F8FA" }}><ActivityIndicator size="large" color="#2563EB" /></View>;
  const publicEntry = segments.length === 0 || ["index", "signup", "verify-email", "forgot-password"].includes(String(segments[0]));
  if (!authenticated && !publicEntry) return <Redirect href="/" />;
  if (authenticated && (segments[0] === "signup" || segments[0] === "verify-email")) return <Redirect href="/complete-signup" />;
  return <><StatusBar style="dark" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F7F8FA" } }} /></>;
}
