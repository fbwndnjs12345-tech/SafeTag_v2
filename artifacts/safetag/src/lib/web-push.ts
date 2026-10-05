import { supabase } from "@/lib/supabase";

export const WEB_PUSH_VAPID_PUBLIC_KEY =
  "BFd32BjvkXbBXv7UwCnvpMCBNFd2wkS1PRzxRlMmOwRpAXzCAqxvTnjbeQC8L6M-6nkElwJQeL4M0evLqKFc1s4";

export type PushPermissionState = NotificationPermission | "unsupported";

function getBasePath() {
  return import.meta.env.BASE_URL || "/";
}

function urlBase64ToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  return Uint8Array.from(Array.from(raw).map((char) => char.charCodeAt(0)));
}

export function isWebPushSupported() {
  return typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window &&
    window.isSecureContext;
}

export function getWebPushPermission(): PushPermissionState {
  if (!isWebPushSupported()) return "unsupported";
  return Notification.permission;
}

export async function registerSafeTagServiceWorker() {
  if (!isWebPushSupported()) return null;
  const scope = getBasePath();
  const scriptUrl = `${scope.endsWith("/") ? scope : `${scope}/`}sw.js`;
  return navigator.serviceWorker.register(scriptUrl, { scope });
}

export async function getCurrentPushSubscription() {
  if (!isWebPushSupported()) return null;
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export async function enableWebPush(userId: string) {
  if (!isWebPushSupported()) throw new Error("이 브라우저에서는 푸시 알림을 사용할 수 없습니다.");

  const permission = Notification.permission === "granted"
    ? "granted"
    : await Notification.requestPermission();

  if (permission !== "granted") {
    throw new Error(permission === "denied"
      ? "브라우저에서 알림 권한이 차단되어 있습니다. 브라우저 설정에서 SafeTag 알림을 허용해주세요."
      : "알림 권한이 허용되지 않았습니다.");
  }

  const registration = await registerSafeTagServiceWorker();
  if (!registration) throw new Error("푸시 서비스 워커를 시작하지 못했습니다.");

  await registration.update?.().catch(() => undefined);
  const existing = await registration.pushManager.getSubscription();
  const subscription = existing ?? await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(WEB_PUSH_VAPID_PUBLIC_KEY),
  });

  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!subscription.endpoint || !p256dh || !auth) {
    throw new Error("브라우저 푸시 구독 정보를 읽지 못했습니다.");
  }

  const { error } = await supabase.from("push_subscriptions").upsert({
    user_id: userId,
    endpoint: subscription.endpoint,
    p256dh,
    auth,
    user_agent: navigator.userAgent.slice(0, 500),
    last_seen_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: "endpoint" });

  if (error) throw new Error(error.message);

  const { error: preferenceError } = await supabase
    .from("users")
    .update({ push_notifications_enabled: true })
    .eq("id", userId);

  if (preferenceError) throw new Error(preferenceError.message);
  return subscription;
}

export async function syncWebPushSubscription(userId: string) {
  if (!isWebPushSupported() || Notification.permission !== "granted") return null;
  const registration = await registerSafeTagServiceWorker();
  if (!registration) return null;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return null;
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!subscription.endpoint || !p256dh || !auth) return null;
  const { error } = await supabase.from("push_subscriptions").upsert({
    user_id: userId,
    endpoint: subscription.endpoint,
    p256dh,
    auth,
    user_agent: navigator.userAgent.slice(0, 500),
    last_seen_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: "endpoint" });
  if (error) throw new Error(error.message);
  return subscription;
}

export async function disableWebPush(userId: string) {
  if (!isWebPushSupported()) return;

  const subscription = await getCurrentPushSubscription();
  if (subscription?.endpoint) {
    const { error } = await supabase.from("push_subscriptions")
      .delete().eq("user_id", userId).eq("endpoint", subscription.endpoint);
    if (error) throw new Error(error.message);
    try { await subscription.unsubscribe(); } catch {}
  }

  const { error: preferenceError } = await supabase.from("users")
    .update({ push_notifications_enabled: false }).eq("id", userId);
  if (preferenceError) throw new Error(preferenceError.message);
}

export async function setPushScanPreference(userId: string, enabled: boolean) {
  const { error } = await supabase.from("users")
    .update({ push_scan_notifications_enabled: enabled }).eq("id", userId);
  if (error) throw new Error(error.message);
}
