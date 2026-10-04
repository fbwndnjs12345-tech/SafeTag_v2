import { useEffect, useState } from "react";
import { Bell, Mail, Smartphone } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { disableWebPush, enableWebPush, getWebPushPermission, isWebPushSupported, setPushScanPreference } from "@/lib/web-push";

export function PushNotificationSettings({ userId }: { userId: string }) {
  const { toast } = useToast();
  const [enabled, setEnabled] = useState(true);
  const [scanEnabled, setScanEnabled] = useState(true);
  const [emailScanEnabled, setEmailScanEnabled] = useState(true);
  const [permission, setPermission] = useState(getWebPushPermission());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let mounted = true;
    supabase.from("users").select("push_notifications_enabled,push_scan_notifications_enabled,scan_notifications_enabled").eq("id", userId).maybeSingle().then(({ data }) => {
      if (!mounted || !data) return;
      setEnabled(data.push_notifications_enabled !== false);
      setScanEnabled(data.push_scan_notifications_enabled !== false);
      setEmailScanEnabled(data.scan_notifications_enabled !== false);
      setPermission(getWebPushPermission());
    });
    return () => { mounted = false };
  }, [userId]);

  const handleEnabled = async (next: boolean) => {
    if (busy) return;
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
      toast({ title: "푸시 알림 설정을 변경하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" });
    } finally { setBusy(false); }
  };

  const handleScan = async (next: boolean) => {
    const previous = scanEnabled;
    setScanEnabled(next);
    try {
      await setPushScanPreference(userId, next);
      toast({ title: next ? "QR 스캔 푸시 알림이 켜졌습니다." : "QR 스캔 푸시 알림이 꺼졌습니다." });
    } catch (error) {
      setScanEnabled(previous);
      toast({ title: "알림 설정을 저장하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" });
    }
  };

  const handleEmailScan = async (next: boolean) => {
    const previous = emailScanEnabled;
    setEmailScanEnabled(next);
    try {
      const { error } = await supabase.from("users").update({ scan_notifications_enabled: next, updated_at: new Date().toISOString() }).eq("id", userId);
      if (error) throw new Error(error.message);
      toast({ title: next ? "QR 스캔 이메일 알림이 켜졌습니다." : "QR 스캔 이메일 알림이 꺼졌습니다." });
    } catch (error) {
      setEmailScanEnabled(previous);
      toast({ title: "이메일 알림 설정을 저장하지 못했습니다.", description: error instanceof Error ? error.message : "잠시 후 다시 시도해주세요.", variant: "destructive" });
    }
  };

  const permissionText = permission === "granted" ? "이 기기에서 허용됨" : permission === "denied" ? "브라우저에서 차단됨" : permission === "prompt" ? "허용 여부를 선택하지 않음" : "이 브라우저에서 지원되지 않음";

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4 rounded-2xl border border-border p-4">
        <div className="flex min-w-0 items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"><Bell className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0"><p className="text-sm font-semibold">휴대폰 푸시 알림</p><p className="mt-1 text-xs leading-5 text-muted-foreground">SafeTag를 열어두지 않아도 중요한 알림을 휴대폰과 브라우저 알림으로 받을 수 있습니다.</p><p className="mt-2 text-xs font-medium text-muted-foreground">{permissionText}</p></div></div>
        <Switch checked={enabled} onCheckedChange={handleEnabled} disabled={!isWebPushSupported() || busy} />
      </div>
      <div className="flex items-start justify-between gap-4 rounded-2xl border border-border p-4">
        <div className="flex min-w-0 items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"><Smartphone className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0"><p className="text-sm font-semibold">QR 스캔 푸시 알림</p><p className="mt-1 text-xs leading-5 text-muted-foreground">내 SafeTag QR이 스캔되면 푸시 알림을 보냅니다.</p></div></div>
        <Switch checked={scanEnabled && enabled} onCheckedChange={handleScan} disabled={!enabled || busy} />
      </div>
      <div className="flex items-start justify-between gap-4 rounded-2xl border border-border p-4">
        <div className="flex min-w-0 items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-muted"><Mail className="h-4 w-4 text-muted-foreground" /></div><div className="min-w-0"><p className="text-sm font-semibold">QR 스캔 이메일 알림</p><p className="mt-1 text-xs leading-5 text-muted-foreground">QR 스캔 알림을 이메일로도 받습니다. Resend 발송량을 줄이려면 필요할 때만 켜세요.</p></div></div>
        <Switch checked={emailScanEnabled} onCheckedChange={handleEmailScan} disabled={busy} />
      </div>
    </div>
  );
}
