import { useEffect, useState } from "react";
import { Capacitor } from "@capacitor/core";
import {
  Bell,
  MessageCircle,
  Smartphone,
  Headphones,
  Share2,
  ShoppingBag,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import {
  disableWebPush,
  enableWebPush,
  getWebPushPermission,
  getWebPushSupport,
  setPushPreference,
  syncWebPushSubscription,
} from "@/lib/web-push";

type PreferenceKey =
  | "push_scan_notifications_enabled"
  | "push_message_notifications_enabled"
  | "push_support_notifications_enabled"
  | "push_share_notifications_enabled"
  | "push_order_notifications_enabled";

type PreferenceSetter = (value: boolean) => void;

export function PushNotificationSettings({ userId }: { userId: string }) {
  const { toast } = useToast();
  const isNativeApp = Capacitor.isNativePlatform();
  const webSupport = getWebPushSupport();
  const canUseWebPush = !isNativeApp && webSupport.supported;

  const [enabled, setEnabled] = useState(false);
  const [scanEnabled, setScanEnabled] = useState(true);
  const [messageEnabled, setMessageEnabled] = useState(true);
  const [supportEnabled, setSupportEnabled] = useState(true);
  const [shareEnabled, setShareEnabled] = useState(true);
  const [orderEnabled, setOrderEnabled] = useState(true);
  const [permission, setPermission] = useState(getWebPushPermission());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [preferenceBusy, setPreferenceBusy] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function loadPreferences() {
      setLoading(true);
      setLoadError(null);
      try {
        const { data, error } = await supabase
          .from("users")
          .select(
            "push_notifications_enabled,push_scan_notifications_enabled,push_message_notifications_enabled,push_support_notifications_enabled,push_share_notifications_enabled,push_order_notifications_enabled",
          )
          .eq("id", userId)
          .maybeSingle();

        if (error) throw error;
        if (!data) throw new Error("알림 설정을 찾을 수 없습니다.");
        if (!mounted) return;

        setScanEnabled(data.push_scan_notifications_enabled !== false);
        setMessageEnabled(data.push_message_notifications_enabled !== false);
        setSupportEnabled(data.push_support_notifications_enabled !== false);
        setShareEnabled(data.push_share_notifications_enabled !== false);
        setOrderEnabled(data.push_order_notifications_enabled !== false);
        setPermission(getWebPushPermission());

        // The database preference alone does not prove this browser has an
        // active endpoint. Do not display "enabled" when no subscription
        // exists, otherwise users can believe push is working when it is not.
        let hasActiveSubscription = false;
        if (
          !isNativeApp &&
          data.push_notifications_enabled === true &&
          getWebPushPermission() === "granted"
        ) {
          const subscription = await syncWebPushSubscription(userId).catch((error) => {
            console.warn("SafeTag push subscription sync failed", error);
            return null;
          });
          hasActiveSubscription = Boolean(subscription);
        }
        if (!mounted) return;
        setEnabled(data.push_notifications_enabled === true && hasActiveSubscription);
      } catch (error) {
        if (!mounted) return;
        setLoadError(
          error instanceof Error ? error.message : "알림 설정을 불러오지 못했습니다.",
        );
      } finally {
        if (mounted) setLoading(false);
      }
    }

    void loadPreferences();
    return () => {
      mounted = false;
    };
  }, [userId, isNativeApp]);

  const handleEnabled = async (next: boolean) => {
    if (busy || loading || !canUseWebPush) return;
    setBusy(true);
    const previous = enabled;
    setEnabled(next);

    try {
      if (next) {
        await enableWebPush(userId);
        setPermission(getWebPushPermission());
        toast({ title: "푸시 알림이 켜졌습니다." });
      } else {
        await disableWebPush(userId);
        setPermission(getWebPushPermission());
        toast({ title: "푸시 알림이 꺼졌습니다." });
      }
    } catch (error) {
      setEnabled(previous);
      toast({
        title: "푸시 알림 설정을 변경하지 못했습니다.",
        description:
          error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.",
        variant: "destructive",
      });
    } finally {
      setBusy(false);
    }
  };

  const updatePreference = async (
    key: PreferenceKey,
    next: boolean,
    setter: PreferenceSetter,
    previous: boolean,
    title: string,
  ) => {
    if (preferenceBusy || loading || !enabled || !canUseWebPush) return;
    setter(next);
    setPreferenceBusy(true);
    try {
      await setPushPreference(userId, key, next);
      toast({
        title: next
          ? `${title} 알림이 켜졌습니다.`
          : `${title} 알림이 꺼졌습니다.`,
      });
    } catch (error) {
      setter(previous);
      toast({
        title: "알림 설정을 저장하지 못했습니다.",
        description:
          error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.",
        variant: "destructive",
      });
    } finally {
      setPreferenceBusy(false);
    }
  };

  const permissionText =
    permission === "granted"
      ? "이 브라우저에서 알림 허용됨"
      : permission === "denied"
        ? "브라우저 설정에서 알림이 차단됨"
        : permission === "default"
          ? "알림 권한을 아직 선택하지 않음"
          : webSupport.reason;

  const unavailableMessage = isNativeApp
    ? "현재 Android 앱에는 FCM 기반 네이티브 푸시 연동이 아직 포함되어 있지 않습니다. 웹 브라우저 알림 설정만으로는 앱을 종료했을 때 알림을 받을 수 없습니다."
    : webSupport.reason;

  return (
    <div className="space-y-3" aria-busy={loading || busy || preferenceBusy}>
      <div className="rounded-2xl border border-border bg-card p-4">
        <div className="flex items-start gap-3">
          <IconBox>
            <Bell />
          </IconBox>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold">휴대폰 푸시 알림</p>
              {isNativeApp && (
                <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                  Android 앱
                </span>
              )}
              {!isNativeApp && canUseWebPush && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  <CheckCircle2 className="h-3 w-3" />
                  웹 푸시 지원
                </span>
              )}
            </div>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {isNativeApp
                ? "앱을 종료한 상태에서도 알림을 받으려면 Android 네이티브 푸시 연결이 필요합니다."
                : "브라우저에서 SafeTag를 열어두지 않아도 선택한 활동을 알림으로 받을 수 있습니다."}
            </p>
            <p className="mt-2 text-xs font-medium text-muted-foreground">
              {isNativeApp ? "네이티브 푸시 미연결" : permissionText}
            </p>
          </div>
          {canUseWebPush && (
            <Switch
              checked={enabled}
              onCheckedChange={handleEnabled}
              disabled={loading || busy}
              aria-label="휴대폰 푸시 알림"
            />
          )}
        </div>

        {!canUseWebPush && (
          <div
            className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-xs leading-5 text-amber-800 dark:text-amber-300"
            role="status"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{unavailableMessage}</p>
          </div>
        )}
      </div>

      {loading ? (
        <div className="rounded-2xl border border-border bg-muted/20 p-4 text-sm text-muted-foreground">
          알림 설정을 불러오는 중입니다.
        </div>
      ) : loadError ? (
        <div
          className="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 text-sm text-destructive"
          role="alert"
        >
          알림 설정을 불러오지 못했습니다. {loadError}
        </div>
      ) : (
        <>
          <PreferenceRow
            icon={<Smartphone />}
            label="QR 스캔"
            description="내 QR 코드가 스캔되면 알려드립니다."
            checked={scanEnabled && enabled}
            disabled={!canUseWebPush || !enabled || busy || preferenceBusy}
            onChange={(next) =>
              void updatePreference(
                "push_scan_notifications_enabled",
                next,
                setScanEnabled,
                scanEnabled,
                "QR 스캔",
              )
            }
          />
          <PreferenceRow
            icon={<MessageCircle />}
            label="새 메시지"
            description="습득자가 메시지를 보내면 알려드립니다."
            checked={messageEnabled && enabled}
            disabled={!canUseWebPush || !enabled || busy || preferenceBusy}
            onChange={(next) =>
              void updatePreference(
                "push_message_notifications_enabled",
                next,
                setMessageEnabled,
                messageEnabled,
                "새 메시지",
              )
            }
          />
          <PreferenceRow
            icon={<Headphones />}
            label="고객센터 답변"
            description="1:1 문의에 관리자가 답변하면 알려드립니다."
            checked={supportEnabled && enabled}
            disabled={!canUseWebPush || !enabled || busy || preferenceBusy}
            onChange={(next) =>
              void updatePreference(
                "push_support_notifications_enabled",
                next,
                setSupportEnabled,
                supportEnabled,
                "고객센터 답변",
              )
            }
          />
          <PreferenceRow
            icon={<Share2 />}
            label="공유·공동 사용"
            description="물품 공유 요청과 처리 결과를 알려드립니다."
            checked={shareEnabled && enabled}
            disabled={!canUseWebPush || !enabled || busy || preferenceBusy}
            onChange={(next) =>
              void updatePreference(
                "push_share_notifications_enabled",
                next,
                setShareEnabled,
                shareEnabled,
                "공유·공동 사용",
              )
            }
          />
          <PreferenceRow
            icon={<ShoppingBag />}
            label="QR 스티커 주문"
            description="결제·배송·취소 등 주문 상태 변경을 알려드립니다."
            checked={orderEnabled && enabled}
            disabled={!canUseWebPush || !enabled || busy || preferenceBusy}
            onChange={(next) =>
              void updatePreference(
                "push_order_notifications_enabled",
                next,
                setOrderEnabled,
                orderEnabled,
                "QR 스티커 주문",
              )
            }
          />
        </>
      )}
    </div>
  );
}

function IconBox({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
      {children}
    </div>
  );
}

function PreferenceRow({
  icon,
  label,
  description,
  checked,
  disabled,
  onChange,
}: {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-2xl border border-border bg-card p-4">
      <div className="flex min-w-0 items-start gap-3">
        <IconBox>{icon}</IconBox>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{label}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
        disabled={disabled}
        aria-label={`${label} 알림`}
      />
    </div>
  );
}
