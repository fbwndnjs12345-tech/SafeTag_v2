import { Stack, Redirect, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Alert, View } from "react-native";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const segments = useSegments();

  const syncSession = useCallback(async (session: Session | null) => {
    if (!session) {
      setAuthenticated(false);
      setNeedsOnboarding(false);
      setReady(true);
      return;
    }
    setAuthenticated(true);
    try {
      const { error: ensureError } = await supabase.rpc("ensure_current_user_profile");
      if (ensureError) throw ensureError;
      const { data, error } = await supabase.from("users")
        .select("onboarding_completed,is_active").eq("id", session.user.id).maybeSingle();
      if (error) throw error;
      if (data?.is_active === false) {
        await supabase.auth.signOut();
        setAuthenticated(false);
        setNeedsOnboarding(false);
        Alert.alert("계정 이용 제한", "현재 이용이 제한된 계정입니다. 운영팀에 문의해주세요.");
        setReady(true);
        return;
      }
      setNeedsOnboarding(data?.onboarding_completed !== true);
    } catch (error) {
      console.warn("SafeTag account state could not be verified", error);
      setNeedsOnboarding(true);
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) {
        setAuthenticated(false);
        setReady(true);
        return;
      }
      void syncSession(data.session);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      // Defer network calls until after the auth callback returns to avoid
      // blocking Supabase Auth's internal lock while profile RPCs run.
      setTimeout(() => { if (alive) void syncSession(session); }, 0);
    });
    return () => { alive = false; listener.subscription.unsubscribe(); };
  }, [syncSession]);

  if (!ready) return <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#F7F8FA" }}><ActivityIndicator size="large" color="#2563EB" /></View>;
  const publicEntry = ["index", "signup", "verify-email", "forgot-password", "legal"].includes(String(segments[0]));
  if (!authenticated && !publicEntry) return <Redirect href="/" />;
  if (authenticated && needsOnboarding && !["complete-signup", "legal"].includes(String(segments[0]))) return <Redirect href="/complete-signup" />;
  if (authenticated && !needsOnboarding && ["signup", "verify-email", "complete-signup"].includes(String(segments[0]))) return <Redirect href="/(tabs)" />;
  return <><StatusBar style="dark" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: "#F7F8FA" } }} /></>;
}
