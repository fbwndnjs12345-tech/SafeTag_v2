import { supabase } from "@/lib/supabase";

export const WEB_PUSH_VAPID_PUBLIC_KEY = "BFd32BjvkXbBXv7UwCnvpMCBNFd2wkS1PRzxRlMmOwRpAXzCAqxvTnjbeQC8L6M-6nkElwJQeL4M0evLqKFc1s4";
export type PushPermissionState = NotificationPermission | "unsupported";

function isIOS() {
  return typeof navigator !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent);
}

function isStandalone() {
  return typeof window !== "undefined" && (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

/**
 * Never trust a caller-provided user ID for a write. Confirm it against the
 * authenticated Supabase user before changing notification preferences or
 * associating a browser subscription with an account.
 */
async function requireCurrentUserId(expectedUserId: string): Promise<string> {
  if (!expectedUserId) throw new Error("로그인이 필요합니다.");
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new Error("로그인 상태를 확인할 수 없습니다. 다시 로그인해주세요.");
  if (data.user.id !== expectedUserId) {
    throw new Error("현재 로그인한 계정과 알림 설정 계정이 일치하지 않습니다.");
  }
  return data.user.id;
}

export function getWebPushSupport() {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return { supported: false, reason: "브라우저 환경이 아닙니다." };
  }
  if (!window.isSecureContext) {
    return { supported: false, reason: "HTTPS 환경에서만 사용할 수 있습니다." };
  }
  if (!("serviceWorker" in navigator)) {
    return { supported: false, reason: "서비스 워커를 지원하지 않는 브라우저입니다." };
  }
  if (!("PushManager" in window)) {
    if (isIOS() && !isStandalone()) {
      return {
        supported: false,
        reason: "iPhone·iPad에서는 먼저 SafeTag를 홈 화면에 추가한 뒤 홈 화면의 SafeTag 앱에서 알림을 켜야 합니다.",
      };
    }
    return {
      supported: false,
      reason: "현재 브라우저가 Web Push를 지원하지 않습니다. Chrome, Edge, Firefox 또는 최신 Safari를 사용해주세요.",
    };
  }
  if (!("Notification" in window)) {
    return { supported: false, reason: "이 브라우저에서는 알림 권한 기능을 사용할 수 없습니다." };
  }
  return { supported: true, reason: "" };
}

export function isWebPushSupported() {
  return getWebPushSupport().supported;
}

export function getWebPushPermission(): PushPermissionState {
  const support = getWebPushSupport();
  return support.supported ? Notification.permission : "unsupported";
}

function urlBase64ToUint8Array(value: string) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const raw = window.atob((value + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
}

export async function registerSafeTagServiceWorker() {
  if (!isWebPushSupported()) return null;
  const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  await navigator.serviceWorker.ready;
  return registration;
}

export async function getCurrentPushSubscription() {
  if (!isWebPushSupported()) return null;
  return (await navigator.serviceWorker.ready).pushManager.getSubscription();
}

async function saveSubscription(userId: string, subscription: PushSubscription) {
  const json = subscription.toJSON();
  const p256dh = json.keys?.p256dh;
  const auth = json.keys?.auth;
  if (!subscription.endpoint || !p256dh || !auth) {
    throw new Error("브라우저 푸시 구독 정보를 읽지 못했습니다.");
  }

  const now = new Date().toISOString();
  const { error } = await supabase.from("push_subscriptions").upsert({
    user_id: userId,
    endpoint: subscription.endpoint,
    p256dh,
    auth,
    user_agent: navigator.userAgent.slice(0, 500),
    last_seen_at: now,
    updated_at: now,
  }, { onConflict: "endpoint" });

  if (error) throw new Error(error.message);
}

export async function enableWebPush(userId: string) {
  const currentUserId = await requireCurrentUserId(userId);
  const support = getWebPushSupport();
  if (!support.supported) throw new Error(support.reason);

  const permission = Notification.permission === "granted"
    ? "granted"
    : await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "브라우저에서 SafeTag 알림이 차단되어 있습니다. 사이트 알림 설정에서 허용해주세요."
        : "알림 권한을 허용해야 웹 푸시를 사용할 수 있습니다.",
    );
  }

  const registration = await registerSafeTagServiceWorker();
  if (!registration) throw new Error("SafeTag 서비스 워커를 시작하지 못했습니다.");
  await registration.update().catch(() => undefined);

  const subscription = await registration.pushManager.getSubscription() ??
    await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(WEB_PUSH_VAPID_PUBLIC_KEY),
    });

  await saveSubscription(currentUserId, subscription);
  const { error } = await supabase
    .from("users")
    .update({ push_notifications_enabled: true })
    .eq("id", currentUserId);

  if (error) {
    // Avoid leaving a newly-created server-side subscription behind when
    // enabling the account preference fails. Do not mask the original error.
    await supabase.from("push_subscriptions")
      .delete()
      .eq("user_id", currentUserId)
      .eq("endpoint", subscription.endpoint)
      .then(({ error: cleanupError }) => {
        if (cleanupError) console.error("Failed to roll back SafeTag push subscription", cleanupError.message);
      });
    await subscription.unsubscribe().catch(() => false);
    throw new Error(error.message);
  }

  return subscription;
}

export async function syncWebPushSubscription(userId: string) {
  const currentUserId = await requireCurrentUserId(userId);
  if (!isWebPushSupported() || Notification.permission !== "granted") return null;

  const registration = await registerSafeTagServiceWorker();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return null;

  await saveSubscription(currentUserId, subscription);
  return subscription;
}

export async function disableWebPush(userId: string) {
  const currentUserId = await requireCurrentUserId(userId);
  const subscription = await getCurrentPushSubscription();

  if (subscription?.endpoint) {
    const { error } = await supabase.from("push_subscriptions")
      .delete()
      .eq("user_id", currentUserId)
      .eq("endpoint", subscription.endpoint);
    if (error) throw new Error(error.message);
    await subscription.unsubscribe().catch(() => false);
  }

  const { error } = await supabase.from("users")
    .update({ push_notifications_enabled: false })
    .eq("id", currentUserId);
  if (error) throw new Error(error.message);
}

export async function setPushPreference(
  userId: string,
  key: "push_scan_notifications_enabled" | "push_message_notifications_enabled" |
    "push_support_notifications_enabled" | "push_share_notifications_enabled" |
    "push_order_notifications_enabled",
  enabled: boolean,
) {
  const currentUserId = await requireCurrentUserId(userId);
  const { error } = await supabase.from("users")
    .update({ [key]: enabled })
    .eq("id", currentUserId);
  if (error) throw new Error(error.message);
}

export async function setPushScanPreference(userId: string, enabled: boolean) {
  return setPushPreference(userId, "push_scan_notifications_enabled", enabled);
}
