import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { supabase } from "../lib/supabase";

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().finally(() => { if (alive) setReady(true); });
    const { data: listener } = supabase.auth.onAuthStateChange(() => {
      if (alive) setReady(true);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, []);
  if (!ready) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F7F8FA" }}><ActivityIndicator size="large" color="#2563EB" /></View>;
  return <><StatusBar style="dark" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F7F8FA" } }} /></>;
}
